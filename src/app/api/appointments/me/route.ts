import { NextResponse } from "next/server";
import { db, getAppointmentSessionState, getUserFromRequest, syncAppointmentsFromSupabase } from "@/lib/dataStore";

export async function GET(req: Request) {
  await syncAppointmentsFromSupabase();
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json([], { status: 401 });
  }

  let apps = [...db.appointments];

  if (user.role === "lawyer") {
    const lawyer = db.lawyers.find(
      (l) => l.user_id === user.id || l.email.toLowerCase() === user.email.toLowerCase()
    );
    if (!lawyer) {
      return NextResponse.json([]);
    }
    // Strictly share only clients who have booked/paid this specific lawyer
    apps = apps.filter(
      (a) =>
        (a.lawyer_id === lawyer.id || a.lawyer_id === user.id) &&
        a.payment_status !== "unpaid" &&
        a.status !== "cancelled"
    );
  } else if (user.role === "client") {
    apps = apps.filter((a) => a.client_id === user.id);
  }

  // Attach verified real lawyer and client details + live session timer state
  const formatted = apps
    .map((a) => {
      const lawyer = db.lawyers.find(
        (l) => Number(l.id) === Number(a.lawyer_id) || Number(l.user_id) === Number(a.lawyer_id)
      );
      const client = db.users.find((u) => Number(u.id) === Number(a.client_id));

      if (!lawyer && !client) {
        return null;
      }

      const sessionState = getAppointmentSessionState(a);

      return {
        ...a,
        lawyer_id: lawyer?.id ?? a.lawyer_id,
        duration_minutes: sessionState.duration_minutes,
        has_started: sessionState.has_started,
        is_before_start: sessionState.is_before_start,
        is_time_over: sessionState.is_time_over,
        is_open: sessionState.is_open,
        remaining_seconds: sessionState.remaining_seconds,
        starts_in_seconds: sessionState.starts_in_seconds,
        scheduled_start_at: sessionState.scheduled_start_at,
        scheduled_end_at: sessionState.scheduled_end_at,
        client: {
          id: client?.id ?? a.client_id,
          full_name: client?.full_name || `Client #${a.client_id}`,
          email: client?.email || "",
          phone: client?.phone || "",
          avatar_url: client?.avatar_url || "",
        },
        lawyer: {
          id: lawyer?.id ?? a.lawyer_id,
          full_name: lawyer?.full_name || `Advocate #${a.lawyer_id}`,
          email: lawyer?.email || "",
          phone: lawyer?.phone || "",
          specialization: lawyer?.specialization || a.specialization || "Legal Advisory",
          location: lawyer?.location || "",
          bar_number: lawyer?.bar_number || "",
          fee_per_hour: lawyer?.fee_per_hour || 0,
          avatar_url: lawyer?.avatar_url || "",
        },
      };
    })
    .filter(Boolean)
    .sort((a: any, b: any) => Number(b.id) - Number(a.id));

  return NextResponse.json(formatted);
}
