import { NextResponse } from "next/server";
import {
  CallIceCandidatePayload,
  CallSignalSession,
  db,
  deleteCallFromSupabase,
  findPaidAppointmentsForPair,
  getAppointmentSessionState,
  getUserFromRequest,
  persistCallToSupabase,
  persistIceBatchToSupabase,
  persistToSupabase,
  syncCallsFromSupabase,
  syncFromSupabase,
} from "@/lib/dataStore";

function resolveCallConversation(
  user: ReturnType<typeof getUserFromRequest>,
  conversationKey: string
) {
  if (!user) {
    return { allowed: false, reason: "Authentication required" } as const;
  }

  const match = conversationKey.match(/^lawyer-(\d+)_client-(\d+)$/);
  if (!match) {
    return { allowed: false, reason: "Invalid conversation key" } as const;
  }

  const keyLawyerId = Number(match[1]);
  const keyClientId = Number(match[2]);
  const lawyerRecord = db.lawyers.find(
    (l) => l.id === keyLawyerId || l.user_id === keyLawyerId
  );
  const lawyerUserId =
    lawyerRecord?.user_id ||
    db.users.find((u) => u.id === keyLawyerId && u.role === "lawyer")?.id ||
    keyLawyerId;

  const clientUser = db.users.find((u) => u.id === keyClientId);
  const lawyerUser = db.users.find((u) => u.id === lawyerUserId);

  if (user.role === "client" && keyClientId !== user.id) {
    return { allowed: false, reason: "Unauthorized for this client conversation" } as const;
  }

  if (user.role === "lawyer") {
    const isLawyerParticipant =
      user.id === lawyerUserId ||
      keyLawyerId === user.id ||
      (lawyerRecord ? keyLawyerId === lawyerRecord.id : false);
    if (!isLawyerParticipant) {
      return { allowed: false, reason: "Unauthorized for this lawyer conversation" } as const;
    }
  }

  const paidAppointments = findPaidAppointmentsForPair(keyLawyerId, keyClientId);
  if (user.role !== "admin" && paidAppointments.length === 0) {
    return {
      allowed: false,
      reason: "Voice and video calls require an active paid consultation.",
    } as const;
  }

  const openAppointment = paidAppointments.find((a) => getAppointmentSessionState(a).is_open);
  const upcomingAppointment = paidAppointments.find(
    (a) => getAppointmentSessionState(a).is_before_start
  );
  const activeAppointment =
    openAppointment || upcomingAppointment || paidAppointments[paidAppointments.length - 1];

  const isBeforeStart = user.role === "admin" ? false : !openAppointment && Boolean(upcomingAppointment);
  const isTimeOver =
    user.role === "admin"
      ? false
      : !openAppointment && !upcomingAppointment;

  return {
    allowed: true,
    paidAppointments,
    activeAppointment,
    isBeforeStart,
    isTimeOver,
    keyClientId,
    lawyerUserId,
    clientName: clientUser?.full_name || "Client",
    lawyerName: lawyerRecord?.full_name || lawyerUser?.full_name || "Advocate",
  } as const;
}

async function pruneOldCalls() {
  const cutoff = Date.now() - 10 * 60_000;
  const toDelete: string[] = [];
  for (let i = db.calls.length - 1; i >= 0; i--) {
    const updatedMs = new Date(db.calls[i].updated_at).getTime();
    if (updatedMs < cutoff && db.calls[i].status !== "accepted") {
      toDelete.push(db.calls[i].id);
      db.calls.splice(i, 1);
    }
  }
  for (const id of toDelete) {
    await deleteCallFromSupabase(id);
  }
}

function appendUniqueIceCandidates(
  target: CallIceCandidatePayload[],
  incoming: CallIceCandidatePayload[]
): boolean {
  const seen = new Set(
    target.map((c) => `${c.candidate}|${c.sdpMid ?? ""}|${c.sdpMLineIndex ?? ""}`)
  );
  let added = false;
  for (const cand of incoming) {
    if (!cand || !cand.candidate) continue;
    const key = `${cand.candidate}|${cand.sdpMid ?? ""}|${cand.sdpMLineIndex ?? ""}`;
    if (!seen.has(key)) {
      seen.add(key);
      target.push(cand);
      added = true;
    }
  }
  return added;
}

function syncCallExpiration(call: CallSignalSession) {
  if (call.status !== "ringing" && call.status !== "accepted") return call;
  const match = call.conversation_key.match(/^lawyer-(\d+)_client-(\d+)$/);
  if (!match) return call;
  const paidApps = findPaidAppointmentsForPair(Number(match[1]), Number(match[2]));
  const hasOpenPaid = paidApps.some((a) => getAppointmentSessionState(a).is_open);
  if (!hasOpenPaid) {
    call.status = "expired";
    call.updated_at = new Date().toISOString();
    persistCallToSupabase(call);
  }
  return call;
}

export async function GET(req: Request) {
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }

  if (db.users.length === 0 || db.lawyers.length === 0 || db.appointments.length === 0) {
    await syncFromSupabase();
  }
  await syncCallsFromSupabase();
  await pruneOldCalls();

  const { searchParams } = new URL(req.url);
  const callId = searchParams.get("call_id");
  const conversationKey = searchParams.get("conversation_key");

  if (callId) {
    const call = db.calls.find((c) => c.id === callId);
    if (!call) {
      return NextResponse.json({ detail: "Call not found" }, { status: 404 });
    }
    if (
      user.role !== "admin" &&
      call.caller_user_id !== user.id &&
      call.callee_user_id !== user.id
    ) {
      return NextResponse.json({ detail: "Unauthorized for this call" }, { status: 403 });
    }
    syncCallExpiration(call);
    return NextResponse.json({ call });
  }

  if (conversationKey) {
    const ctx = resolveCallConversation(user, conversationKey);
    if (!ctx.allowed) {
      return NextResponse.json({ detail: ctx.reason }, { status: 403 });
    }
    const matching = db.calls
      .filter((c) => c.conversation_key === conversationKey)
      .map(syncCallExpiration);
    const active =
      matching.find((c) => c.status === "ringing" || c.status === "accepted") ||
      matching[matching.length - 1] ||
      null;
    return NextResponse.json({ call: active });
  }

  // Return any active ringing/accepted call addressed to the logged-in user
  const myCalls = db.calls
    .filter((c) => c.caller_user_id === user.id || c.callee_user_id === user.id)
    .map(syncCallExpiration);

  const incomingRinging =
    myCalls.find((c) => c.callee_user_id === user.id && c.status === "ringing") || null;
  const activeCall =
    myCalls.find((c) => c.status === "accepted") || incomingRinging || null;

  return NextResponse.json({
    incoming: incomingRinging,
    active: activeCall,
  });
}

export async function POST(req: Request) {
  try {
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user) {
      return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
    }

    if (db.users.length === 0 || db.lawyers.length === 0 || db.appointments.length === 0) {
      await syncFromSupabase();
    }
    await syncCallsFromSupabase();
    await pruneOldCalls();
    const body = await req.json();
    const {
      action,
      call_id,
      conversation_key,
      appointment_id,
      mode = "video",
      offer,
      answer,
      candidate,
      candidates,
    } = body;

    if (action === "initiate") {
      if (!conversation_key || typeof conversation_key !== "string") {
        return NextResponse.json({ detail: "conversation_key is required" }, { status: 400 });
      }
      const ctx = resolveCallConversation(user, conversation_key);
      if (!ctx.allowed) {
        return NextResponse.json({ detail: ctx.reason }, { status: 403 });
      }
      if (ctx.isBeforeStart && ctx.activeAppointment) {
        return NextResponse.json(
          {
            detail: `Consultation opens on ${ctx.activeAppointment.date} at ${ctx.activeAppointment.time_slot}. Calls cannot open before your booked time.`,
            code: "SESSION_NOT_STARTED",
          },
          { status: 403 }
        );
      }
      if (ctx.isTimeOver || !ctx.activeAppointment) {
        return NextResponse.json(
          {
            detail:
              "Paid consultation time has ended. Calls are disabled until you book a new session.",
            code: "SESSION_EXPIRED",
          },
          { status: 403 }
        );
      }

      // Sync the scheduled timer bounds on call initiation
      const app = ctx.activeAppointment;
      const appState = getAppointmentSessionState(app);
      if (!app.session_started_at || !app.session_expires_at) {
        const now = Date.now();
        const durationMin = Math.max(1, Number(app.duration_minutes) || 60);
        app.session_started_at = appState.scheduled_start_at || new Date(now).toISOString();
        app.session_expires_at =
          appState.scheduled_end_at || new Date(now + durationMin * 60_000).toISOString();
        await persistToSupabase("appointments", app);
      }

      // Close any prior active ringing/accepted calls on this conversation
      const nowIso = new Date().toISOString();
      for (const existing of db.calls) {
        if (
          existing.conversation_key === conversation_key &&
          (existing.status === "ringing" || existing.status === "accepted")
        ) {
          existing.status = "ended";
          existing.updated_at = nowIso;
          await persistCallToSupabase(existing);
        }
      }

      const callerIsLawyer = user.role === "lawyer";
      const calleeUserId = callerIsLawyer ? ctx.keyClientId : ctx.lawyerUserId;
      const calleeName = callerIsLawyer ? ctx.clientName : ctx.lawyerName;

      const newCall: CallSignalSession = {
        id: `call-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        conversation_key,
        appointment_id: Number(appointment_id) || app.id,
        mode: mode === "voice" ? "voice" : "video",
        caller_user_id: user.id,
        caller_name: user.full_name,
        caller_role: callerIsLawyer ? "lawyer" : "client",
        callee_user_id: calleeUserId,
        callee_name: calleeName,
        status: "ringing",
        offer: offer || null,
        answer: null,
        caller_candidates: [],
        callee_candidates: [],
        created_at: nowIso,
        updated_at: nowIso,
      };

      db.calls.push(newCall);
      await persistCallToSupabase(newCall);

      return NextResponse.json(
        {
          call: newCall,
          session: {
            id: app.id,
            status: app.status,
            session_started_at: app.session_started_at,
            session_expires_at: app.session_expires_at,
            ...getAppointmentSessionState(app),
          },
        },
        { status: 201 }
      );
    }

    if (!call_id) {
      return NextResponse.json({ detail: "call_id is required" }, { status: 400 });
    }

    const call = db.calls.find((c) => c.id === call_id);
    if (!call) {
      return NextResponse.json({ detail: "Call session not found" }, { status: 404 });
    }

    if (
      user.role !== "admin" &&
      call.caller_user_id !== user.id &&
      call.callee_user_id !== user.id
    ) {
      return NextResponse.json({ detail: "Unauthorized for this call" }, { status: 403 });
    }

    syncCallExpiration(call);
    const nowIso = new Date().toISOString();

    if (action === "answer") {
      if (call.status === "expired") {
        return NextResponse.json(
          { detail: "Paid consultation time has expired.", code: "SESSION_EXPIRED", call },
          { status: 403 }
        );
      }
      if (call.status === "ended" || call.status === "rejected") {
        return NextResponse.json(
          { detail: "Call is no longer active.", call },
          { status: 409 }
        );
      }
      call.answer = answer || null;
      call.status = "accepted";
      call.updated_at = nowIso;
      await persistCallToSupabase(call);
      return NextResponse.json({ call });
    }

    if (action === "ice") {
      const incomingCandidates: CallIceCandidatePayload[] = Array.isArray(candidates)
        ? candidates
        : candidate
        ? [candidate]
        : [];
      if (incomingCandidates.length > 0) {
        const side: "caller" | "callee" = call.caller_user_id === user.id ? "caller" : "callee";
        const target = side === "caller" ? call.caller_candidates : call.callee_candidates;
        if (appendUniqueIceCandidates(target, incomingCandidates)) {
          call.updated_at = nowIso;
          await persistIceBatchToSupabase(call, side, incomingCandidates);
        }
      }
      return NextResponse.json({ call });
    }

    if (action === "reject") {
      if (call.status === "ringing" || call.status === "accepted") {
        call.status = "rejected";
        call.updated_at = nowIso;
        await persistCallToSupabase(call);
      }
      return NextResponse.json({ call });
    }

    if (action === "end") {
      if (call.status === "ringing" || call.status === "accepted") {
        call.status = body.expired ? "expired" : "ended";
        call.updated_at = nowIso;
        await persistCallToSupabase(call);
      }
      return NextResponse.json({ call });
    }

    return NextResponse.json({ detail: "Unsupported call action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err?.message || "Failed to process call signal" },
      { status: 500 }
    );
  }
}
