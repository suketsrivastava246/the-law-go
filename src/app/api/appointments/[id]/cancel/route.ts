import { NextResponse } from "next/server";
import {
  db,
  getUserFromRequest,
  persistToSupabase,
  syncAppointmentsFromSupabase,
} from "@/lib/dataStore";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await syncAppointmentsFromSupabase();
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const numId = Number(id);
  const app = db.appointments.find((a) => Number(a.id) === numId);

  if (!app) {
    return NextResponse.json({ detail: "Appointment not found" }, { status: 404 });
  }

  app.status = "cancelled";
  await persistToSupabase("appointments", app);
  return NextResponse.json(app);
}
