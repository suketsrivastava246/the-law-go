import { NextResponse } from "next/server";
import { db, getAppointmentSessionState, getUserFromRequest, persistToSupabase } from "@/lib/dataStore";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user) {
      return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const appId = Number(id);
    const appointment = db.appointments.find((a) => a.id === appId);
    if (!appointment) {
      return NextResponse.json({ detail: "Consultation not found" }, { status: 404 });
    }

    const lawyer = db.lawyers.find(
      (l) => l.id === appointment.lawyer_id || l.user_id === appointment.lawyer_id
    );
    const isClientOwner = user.role === "client" && appointment.client_id === user.id;
    const isLawyerOwner =
      user.role === "lawyer" &&
      (appointment.lawyer_id === user.id ||
        (lawyer ? lawyer.user_id === user.id || lawyer.id === appointment.lawyer_id : false));

    if (!isClientOwner && !isLawyerOwner && user.role !== "admin") {
      return NextResponse.json({ detail: "Unauthorized for this consultation" }, { status: 403 });
    }

    if (appointment.payment_status !== "paid") {
      return NextResponse.json(
        { detail: "Consultation payment is required before starting a session." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || "start";
    const durationMinutes = Number(appointment.duration_minutes) || 60;

    if (action === "end") {
      // Conclude the paid time immediately
      const nowIso = new Date().toISOString();
      if (!appointment.session_started_at) {
        appointment.session_started_at = nowIso;
      }
      appointment.session_expires_at = nowIso;
      appointment.status = "completed";
      await persistToSupabase("appointments", appointment);
    } else if (action === "start") {
      const currentState = getAppointmentSessionState(appointment);
      if (currentState.is_before_start) {
        return NextResponse.json(
          {
            detail: `This consultation opens on ${appointment.date} at ${appointment.time_slot}. You cannot start it before the scheduled time.`,
            code: "SESSION_NOT_STARTED",
            ...currentState,
          },
          { status: 403 }
        );
      }
      if (currentState.is_time_over) {
        return NextResponse.json(
          {
            detail: "Paid consultation time has already expired.",
            code: "SESSION_EXPIRED",
            ...currentState,
          },
          { status: 403 }
        );
      }

      if (!appointment.session_started_at || !appointment.session_expires_at) {
        const now = Date.now();
        appointment.session_started_at = currentState.scheduled_start_at || new Date(now).toISOString();
        appointment.session_expires_at =
          currentState.scheduled_end_at || new Date(now + durationMinutes * 60_000).toISOString();
        await persistToSupabase("appointments", appointment);
      }
    }

    const state = getAppointmentSessionState(appointment);
    return NextResponse.json({
      id: appointment.id,
      status: appointment.status,
      session_started_at: appointment.session_started_at,
      session_expires_at: appointment.session_expires_at,
      ...state,
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err?.message || "Failed to update session timer" },
      { status: 500 }
    );
  }
}
