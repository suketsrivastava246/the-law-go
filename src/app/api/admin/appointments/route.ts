import { NextResponse } from "next/server";
import {
  db,
  formatTimeSlot12Hour,
  getAppointmentSessionState,
  getUserFromRequest,
  parseTimeSlotToHoursMinutes,
  persistToSupabase,
  syncFromSupabase,
} from "@/lib/dataStore";

export async function GET(req: Request) {
  await syncFromSupabase();
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { detail: "Unauthorized" },
      { status: user ? 403 : 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const clientIdParam = searchParams.get("clientId");
  const lawyerIdParam = searchParams.get("lawyerId");

  let list = [...db.appointments];

  if (clientIdParam) {
    const cId = Number(clientIdParam);
    list = list.filter((a) => a.client_id === cId);
  }

  if (lawyerIdParam) {
    const lId = Number(lawyerIdParam);
    const matchedLawyer = db.lawyers.find((l) => l.id === lId || l.user_id === lId);
    list = list.filter(
      (a) =>
        a.lawyer_id === lId ||
        (matchedLawyer &&
          (a.lawyer_id === matchedLawyer.id || a.lawyer_id === matchedLawyer.user_id))
    );
  }

  const enriched = list
    .map((app) => {
      const client = db.users.find((u) => u.id === app.client_id);
      const lawyer = db.lawyers.find(
        (l) => l.id === app.lawyer_id || l.user_id === app.lawyer_id
      );
      const timing = getAppointmentSessionState(app);

      return {
        ...app,
        client_name: client?.full_name || `Client #${app.client_id}`,
        client_email: client?.email || "",
        client_phone: client?.phone || "",
        lawyer_name: lawyer?.full_name || `Lawyer #${app.lawyer_id}`,
        lawyer_specialization: lawyer?.specialization || app.specialization,
        timing_state: timing.is_time_over
          ? "ended"
          : timing.is_before_start
          ? "upcoming"
          : "active",
        remaining_minutes: Math.ceil((timing.remaining_seconds || 0) / 60),
      };
    })
    .sort((a, b) => (b.id || 0) - (a.id || 0));

  return NextResponse.json(enriched);
}

export async function PATCH(req: Request) {
  try {
    await syncFromSupabase();
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { detail: "Unauthorized" },
        { status: user ? 403 : 401 }
      );
    }

    const body = await req.json();
    const appointmentId = Number(body.id);
    const app = db.appointments.find((a) => a.id === appointmentId);
    if (!app) {
      return NextResponse.json(
        { detail: "Consultation not found" },
        { status: 404 }
      );
    }

    if (body.status && ["pending", "confirmed", "completed", "cancelled"].includes(body.status)) {
      app.status = body.status;
    }

    if (body.date && /^\d{4}-\d{2}-\d{2}$/.test(String(body.date).trim())) {
      app.date = String(body.date).trim();
    }

    if (body.time_slot) {
      const rawTime = String(body.time_slot).trim();
      if (!parseTimeSlotToHoursMinutes(rawTime)) {
        return NextResponse.json(
          { detail: "Please enter a valid time (e.g., 05:30 PM or 17:30)." },
          { status: 400 }
        );
      }
      app.time_slot = formatTimeSlot12Hour(rawTime);
    }

    if (body.duration_minutes !== undefined) {
      const dur = Number(body.duration_minutes);
      if (dur >= 15 && dur <= 240) {
        app.duration_minutes = dur;
      }
    }

    if (body.brief_subject !== undefined) {
      app.brief_subject = String(body.brief_subject).trim();
    }

    await persistToSupabase("appointments", app);
    return NextResponse.json(app);
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Failed to update consultation" },
      { status: 500 }
    );
  }
}
