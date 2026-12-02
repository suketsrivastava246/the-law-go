import { NextResponse } from "next/server";
import { db, getUserFromRequest } from "@/lib/dataStore";

export async function GET(req: Request) {
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json([], { status: 401 });
  }

  const list = db.notifications.filter((n) => {
    if (user.role === "admin" && n.recipient_role === "admin") return true;
    return (
      n.recipient_user_id === user.id ||
      (n.recipient_email && n.recipient_email.toLowerCase() === user.email.toLowerCase())
    );
  });

  return NextResponse.json(list);
}

export async function PATCH(req: Request) {
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }

  for (const n of db.notifications) {
    if (
      n.recipient_user_id === user.id ||
      n.recipient_email?.toLowerCase() === user.email.toLowerCase() ||
      (user.role === "admin" && n.recipient_role === "admin")
    ) {
      n.read = true;
    }
  }

  return NextResponse.json({ success: true });
}
