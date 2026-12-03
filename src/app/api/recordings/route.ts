import { NextResponse } from "next/server";
import {
  CallRecording,
  db,
  deleteRecordingFromSupabase,
  getUserFromRequest,
  persistRecordingToSupabase,
  syncFromSupabase,
  syncRecordingsFromSupabase,
} from "@/lib/dataStore";

function resolveLawyerIds(userId: number) {
  const lawyerRecord = db.lawyers.find((l) => l.user_id === userId || l.id === userId);
  return {
    lawyerId: lawyerRecord?.id ?? userId,
    lawyerUserId: lawyerRecord?.user_id ?? userId,
    lawyerName: lawyerRecord?.full_name || db.users.find((u) => u.id === userId)?.full_name || "Advocate",
  };
}

function canAccessRecording(user: NonNullable<ReturnType<typeof getUserFromRequest>>, rec: CallRecording): boolean {
  if (user.role === "admin") return true;
  if (user.role === "client") {
    return rec.client_user_id === user.id;
  }
  if (user.role === "lawyer") {
    const { lawyerId, lawyerUserId } = resolveLawyerIds(user.id);
    return (
      rec.lawyer_user_id === user.id ||
      rec.lawyer_user_id === lawyerUserId ||
      rec.lawyer_id === lawyerId ||
      rec.lawyer_id === user.id
    );
  }
  return false;
}

export async function GET(req: Request) {
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }

  if (db.users.length === 0 || db.lawyers.length === 0) {
    await syncFromSupabase();
  }
  await syncRecordingsFromSupabase();

  const recordings = db.recordings
    .filter((rec) => canAccessRecording(user, rec))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return NextResponse.json({ recordings });
}

export async function POST(req: Request) {
  try {
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user) {
      return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
    }

    if (db.users.length === 0 || db.lawyers.length === 0) {
      await syncFromSupabase();
    }
    await syncRecordingsFromSupabase();

    const body = await req.json();
    const {
      call_id,
      conversation_key,
      appointment_id,
      mode = "video",
      duration_seconds = 0,
      mime_type = "video/webm",
      size_label = "0 KB",
      data_url,
    } = body;

    if (!conversation_key || typeof conversation_key !== "string") {
      return NextResponse.json({ detail: "conversation_key is required" }, { status: 400 });
    }
    if (!data_url || typeof data_url !== "string") {
      return NextResponse.json({ detail: "Recording data is required" }, { status: 400 });
    }
    if (data_url.length > 14_000_000) {
      return NextResponse.json({ detail: "Recording exceeds maximum upload size (10MB)." }, { status: 400 });
    }

    const match = conversation_key.match(/^lawyer-(\d+)_client-(\d+)$/);
    if (!match) {
      return NextResponse.json({ detail: "Invalid conversation key" }, { status: 400 });
    }

    const keyLawyerId = Number(match[1]);
    const keyClientId = Number(match[2]);

    const lawyerRecord = db.lawyers.find((l) => l.id === keyLawyerId || l.user_id === keyLawyerId);
    const lawyerUserId =
      lawyerRecord?.user_id ||
      db.users.find((u) => u.id === keyLawyerId && u.role === "lawyer")?.id ||
      keyLawyerId;
    const lawyerId = lawyerRecord?.id ?? keyLawyerId;

    const clientUser = db.users.find((u) => u.id === keyClientId);
    const lawyerUser = db.users.find((u) => u.id === lawyerUserId);

    // Verify caller is a participant (or admin)
    if (user.role === "client" && keyClientId !== user.id) {
      return NextResponse.json({ detail: "Unauthorized for this conversation" }, { status: 403 });
    }
    if (user.role === "lawyer" && user.id !== lawyerUserId && user.id !== keyLawyerId && user.id !== lawyerId) {
      return NextResponse.json({ detail: "Unauthorized for this conversation" }, { status: 403 });
    }

    const nowIso = new Date().toISOString();
    const newRec: CallRecording = {
      id: `rec-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      call_id: String(call_id || `call-${Date.now()}`),
      conversation_key,
      appointment_id: Number(appointment_id) || 0,
      mode: mode === "voice" ? "voice" : "video",
      client_user_id: keyClientId,
      client_name: clientUser?.full_name || "Client",
      lawyer_id: lawyerId,
      lawyer_user_id: lawyerUserId,
      lawyer_name: lawyerRecord?.full_name || lawyerUser?.full_name || "Advocate",
      recorded_by_user_id: user.id,
      recorded_by_role: user.role === "lawyer" ? "lawyer" : user.role === "admin" ? "admin" : "client",
      duration_seconds: Math.max(1, Math.round(Number(duration_seconds) || 1)),
      mime_type: String(mime_type || "video/webm"),
      size_label: String(size_label || "Recording"),
      data_url,
      created_at: nowIso,
    };

    db.recordings.push(newRec);
    await persistRecordingToSupabase(newRec);

    return NextResponse.json({ recording: newRec }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err?.message || "Failed to save recording" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }

  await syncRecordingsFromSupabase();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ detail: "Recording id is required" }, { status: 400 });
  }

  const idx = db.recordings.findIndex((r) => r.id === id);
  if (idx === -1) {
    return NextResponse.json({ detail: "Recording not found" }, { status: 404 });
  }

  const rec = db.recordings[idx];
  if (user.role !== "admin" && !canAccessRecording(user, rec)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 403 });
  }

  db.recordings.splice(idx, 1);
  await deleteRecordingFromSupabase(id);
  return NextResponse.json({ deleted: true, id });
}
