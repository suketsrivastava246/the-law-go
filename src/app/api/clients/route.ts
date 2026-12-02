import { NextResponse } from "next/server";
import { db, getUserFromRequest, User, persistToSupabase, syncFromSupabase } from "@/lib/dataStore";

export async function GET(req: Request) {
  await syncFromSupabase();
  const requester = getUserFromRequest(req.headers.get("authorization"));
  const { searchParams } = new URL(req.url);
  const paidForLawyer = searchParams.get("paid_for_lawyer") === "true" || requester?.role === "lawyer";

  if (paidForLawyer) {
    if (!requester || requester.role !== "lawyer") {
      return NextResponse.json([], { status: requester ? 403 : 401 });
    }

    const lawyer = db.lawyers.find(
      (l) => l.user_id === requester.id || l.email.toLowerCase() === requester.email.toLowerCase()
    );
    if (!lawyer) {
      return NextResponse.json([]);
    }

    const paidApps = db.appointments.filter(
      (a) =>
        (a.lawyer_id === lawyer.id || a.lawyer_id === requester.id) &&
        a.payment_status !== "unpaid" &&
        a.status !== "cancelled"
    );

    const paidClientIds = new Set(paidApps.map((a) => a.client_id));
    const paidClients = db.users
      .filter((u) => u.role === "client" && paidClientIds.has(u.id))
      .map((u) => {
        const clientPaidApps = paidApps.filter((a) => a.client_id === u.id);
        const latestPaid = clientPaidApps[clientPaidApps.length - 1];
        const totalPaid = clientPaidApps.reduce((sum, a) => sum + (a.paid_amount || 0), 0);
        return {
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          phone: u.phone,
          role: u.role,
          avatar_url: u.avatar_url || "",
          is_active: u.is_active,
          appointments_count: clientPaidApps.length,
          paid_amount: latestPaid?.paid_amount || totalPaid,
          total_paid: totalPaid,
          payment_reference: latestPaid?.payment_reference || "",
          paid_at: latestPaid?.paid_at || "",
        };
      });

    return NextResponse.json(paidClients);
  }

  if (!requester) {
    return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
  }

  const visibleUsers =
    requester.role === "admin"
      ? db.users.filter((u) => u.role === "client")
      : db.users.filter((u) => u.role === "client" && u.id === requester.id);

  const clients = visibleUsers.map((u) => {
    const appCount = db.appointments.filter((a) => a.client_id === u.id).length;
    return {
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      avatar_url: u.avatar_url || "",
      is_active: u.is_active,
      appointments_count: appCount,
    };
  });

  return NextResponse.json(clients);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { full_name, email, phone, password = "password123", avatar_url = "" } = body;

    if (!full_name || !email) {
      return NextResponse.json({ detail: "Full name and email are required" }, { status: 400 });
    }

    if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      return NextResponse.json({ detail: "Email is already registered" }, { status: 400 });
    }

    const newClient: User = {
      id: Date.now(),
      full_name,
      email,
      phone: phone || "",
      password_hash: password,
      role: "client",
      avatar_url: avatar_url || "",
      is_active: true,
    };

    db.users.push(newClient);
    await persistToSupabase("users", newClient);

    return NextResponse.json(newClient, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Failed to create client" }, { status: 500 });
  }
}
