import { NextResponse } from "next/server";
import { db, getUserFromRequest, syncFromSupabase } from "@/lib/dataStore";

export async function GET(req: Request) {
  await syncFromSupabase();
  const user = getUserFromRequest(req.headers.get("authorization"));

  // Logged-in lawyers cannot browse other lawyers in the directory
  if (user?.role === "lawyer") {
    return NextResponse.json([], { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const specialization = searchParams.get("specialization");
  const location = searchParams.get("location");

  let list = db.lawyers.filter((l) => l.is_verified);

  if (specialization && specialization !== "All") {
    list = list.filter((l) => l.specialization.toLowerCase().includes(specialization.toLowerCase()));
  }
  if (location && location !== "All") {
    list = list.filter((l) => l.location.toLowerCase().includes(location.toLowerCase()));
  }

  // Ensure every lawyer has the nested user object expected by the frontend
  const formatted = list.map((l) => ({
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
