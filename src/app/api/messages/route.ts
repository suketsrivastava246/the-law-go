import { NextResponse } from "next/server";
import {
  ChatMessage,
  db,
  findPaidAppointmentsForPair,
  getAppointmentSessionState,
  getUserFromRequest,
  persistToSupabase,
  syncFromSupabase,
} from "@/lib/dataStore";

function resolveConversationAccess(
  user: ReturnType<typeof getUserFromRequest>,
  conversationKey: string
): {
  allowed: boolean;
  reason?: string;
  paidAppointments: ReturnType<typeof findPaidAppointmentsForPair>;
} {
  if (!user) {
    return { allowed: false, reason: "Authentication required", paidAppointments: [] };
  }

  const match = conversationKey.match(/^lawyer-(\d+)_client-(\d+)$/);
  if (!match) {
    return { allowed: false, reason: "Invalid conversation key", paidAppointments: [] };
  }

  const keyLawyerId = Number(match[1]);
  const keyClientId = Number(match[2]);

  if (user.role === "client" && keyClientId !== user.id) {
    return { allowed: false, reason: "You can only access your own chats", paidAppointments: [] };
  }

  if (user.role === "lawyer") {
    const lawyer = db.lawyers.find(
      (l) => l.user_id === user.id || l.email.toLowerCase() === user.email.toLowerCase()
    );
    const isLawyerParticipant =
      keyLawyerId === user.id || (lawyer ? keyLawyerId === lawyer.id : false);
    if (!isLawyerParticipant) {
      return { allowed: false, reason: "You can only access your own paid client chats", paidAppointments: [] };
    }
  }

  const paidAppointments = findPaidAppointmentsForPair(keyLawyerId, keyClientId);
  if (user.role !== "admin" && paidAppointments.length === 0) {
    return {
      allowed: false,
      reason: "Chat is restricted to clients and lawyers with a paid consultation.",
      paidAppointments: [],
    };
  }

  return { allowed: true, paidAppointments };
}

export async function GET(req: Request) {
  await syncFromSupabase();
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json([], { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const conversationKey = searchParams.get("conversation_key");
  const lawyerId = searchParams.get("lawyer_id");
  const clientId = searchParams.get("client_id");

  const resolvedKey =
    conversationKey || (lawyerId && clientId ? `lawyer-${lawyerId}_client-${clientId}` : "");

  if (resolvedKey) {
    const access = resolveConversationAccess(user, resolvedKey);
    if (!access.allowed) {
      return NextResponse.json({ detail: access.reason }, { status: 403 });
    }
    return NextResponse.json(db.messages.filter((m) => m.conversation_key === resolvedKey));
  }

  const list = db.messages.filter((m) => resolveConversationAccess(user, m.conversation_key).allowed);
  return NextResponse.json(list);
}

export async function POST(req: Request) {
  try {
    await syncFromSupabase();
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user) {
      return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const {
      conversation_key,
      appointment_id,
      sender_role,
      sender_name,
      text,
      attachment,
    } = body;

    if (!conversation_key || typeof conversation_key !== "string") {
      return NextResponse.json({ detail: "Valid conversation key is required" }, { status: 400 });
    }

    const access = resolveConversationAccess(user, conversation_key);
    if (!access.allowed) {
      return NextResponse.json(
        { detail: access.reason || "Unauthorized for this conversation" },
        { status: 403 }
      );
    }

    const hasAttachment = Boolean(attachment && typeof attachment.name === "string" && attachment.name.trim());
    if ((!text || !String(text).trim()) && !hasAttachment) {
      return NextResponse.json({ detail: "Message text or document attachment is required" }, { status: 400 });
    }

    let cleanAttachment: ChatMessage["attachment"] | undefined;
    if (hasAttachment) {
      const dataUrl = typeof attachment.data_url === "string" ? attachment.data_url : undefined;
      if (dataUrl && dataUrl.length > 7_500_000) {
        return NextResponse.json(
          { detail: "Document exceeds 5MB limit. Please choose a smaller file." },
          { status: 400 }
        );
      }
      cleanAttachment = {
        name: String(attachment.name).slice(0, 180),
        size: String(attachment.size || "File"),
        type: String(attachment.type || "application/octet-stream"),
        data_url: dataUrl,
      };
    }

    // Check paid scheduled consultation window for non-admin participants
    if (user.role !== "admin") {
      const activeApp = access.paidAppointments.find(
        (a) => getAppointmentSessionState(a).is_open
      );

      if (!activeApp) {
        const upcomingApp = access.paidAppointments.find(
          (a) => getAppointmentSessionState(a).is_before_start
        );
        if (upcomingApp) {
          const st = getAppointmentSessionState(upcomingApp);
          return NextResponse.json(
            {
              detail: `Consultation opens on ${upcomingApp.date} at ${upcomingApp.time_slot}. It cannot open before your booked time.`,
              code: "SESSION_NOT_STARTED",
              scheduled_start_at: st.scheduled_start_at,
            },
            { status: 403 }
          );
        }

        return NextResponse.json(
          {
            detail:
              "Paid consultation time has ended. Chat and calls are disabled until a new paid session is booked.",
            code: "SESSION_EXPIRED",
          },
          { status: 403 }
        );
      }

      const activeState = getAppointmentSessionState(activeApp);
      if (!activeApp.session_started_at || !activeApp.session_expires_at) {
        const now = Date.now();
        const durationMin = Number(activeApp.duration_minutes) || 60;
        activeApp.session_started_at = activeState.scheduled_start_at || new Date(now).toISOString();
        activeApp.session_expires_at =
          activeState.scheduled_end_at || new Date(now + durationMin * 60_000).toISOString();
        await persistToSupabase("appointments", activeApp);
      }
    }

    const timeStr = new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    });

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      conversation_key,
      appointment_id: appointment_id ? Number(appointment_id) : undefined,
      sender_role: user.role === "lawyer" ? "lawyer" : sender_role === "lawyer" ? "lawyer" : "client",
      sender_id: user.id,
      sender_name: sender_name || user.full_name,
      text: (text && String(text).trim()) || `Shared document: ${cleanAttachment?.name || "File"}`,
      created_at: new Date().toISOString(),
      time: timeStr,
      status: "delivered",
      attachment: cleanAttachment,
    };

    db.messages.push(newMsg);
    await persistToSupabase("messages", newMsg);

    return NextResponse.json(newMsg, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Failed to deliver message" },
      { status: 500 }
    );
  }
}
