import { NextResponse } from "next/server";
import { db, persistToSupabase } from "@/lib/dataStore";
import { notifyLawyerApproved } from "@/lib/notifications";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const numId = parseInt(id);
  const lawyer = db.lawyers.find((l) => l.id === numId);

  if (!lawyer) {
    return NextResponse.json({ detail: "Lawyer not found" }, { status: 404 });
  }

  lawyer.is_verified = true;
  await persistToSupabase("lawyers", lawyer);

  const notification = await notifyLawyerApproved({
    user_id: lawyer.user_id,
    full_name: lawyer.full_name,
    email: lawyer.email,
    phone: lawyer.phone,
    bar_number: lawyer.bar_number,
  });

  return NextResponse.json({ ...lawyer, notification });
}
