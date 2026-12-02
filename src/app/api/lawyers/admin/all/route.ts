import { NextResponse } from "next/server";
import { db, syncFromSupabase } from "@/lib/dataStore";

export async function GET() {
  await syncFromSupabase();

  const formatted = db.lawyers.map((l) => ({
    ...l,
    user: l.user || {
      id: l.user_id,
      full_name: l.full_name,
      email: l.email,
      phone: l.phone,
      role: "lawyer",
    },
  }));

  return NextResponse.json(formatted);
}
