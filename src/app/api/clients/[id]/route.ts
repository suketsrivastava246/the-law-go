import { NextResponse } from "next/server";
import { db, getUserFromRequest } from "@/lib/dataStore";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const requester = getUserFromRequest(req.headers.get("authorization"));
  if (!requester) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  const numId = parseInt(id);
  const client = db.users.find((u) => u.id === numId && u.role === "client");

  if (!client) {
    return NextResponse.json({ detail: "Client not found" }, { status: 404 });
  }

  if (requester.role === "client" && requester.id !== numId) {
    return NextResponse.json({ detail: "Access denied" }, { status: 403 });
  }

  if (requester.role === "lawyer") {
    const lawyer = db.lawyers.find(
      (l) => l.user_id === requester.id || l.email.toLowerCase() === requester.email.toLowerCase()
    );
    const hasPaidThisLawyer =
      lawyer &&
      db.appointments.some(
        (a) =>
          a.client_id === numId &&
          (a.lawyer_id === lawyer.id || a.lawyer_id === requester.id) &&
          a.payment_status === "paid"
      );

    if (!hasPaidThisLawyer) {
      return NextResponse.json(
        { detail: "Access denied: client details are shared only after payment to you." },
        { status: 403 }
      );
    }
  }

  return NextResponse.json({
    id: client.id,
    full_name: client.full_name,
    email: client.email,
    phone: client.phone,
    role: client.role,
    avatar_url: client.avatar_url || "",
    is_active: client.is_active,
  });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const numId = parseInt(id);
    const client = db.users.find((u) => u.id === numId && u.role === "client");

    if (!client) {
      return NextResponse.json({ detail: "Client not found" }, { status: 404 });
    }

    const body = await req.json();
    if (body.full_name !== undefined) client.full_name = body.full_name;
    if (body.email !== undefined) client.email = body.email;
    if (body.phone !== undefined) client.phone = body.phone;
    if (body.avatar_url !== undefined) client.avatar_url = body.avatar_url;
    if (body.is_active !== undefined) client.is_active = Boolean(body.is_active);

    return NextResponse.json(client);
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Failed to update client" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const numId = parseInt(id);
  const idx = db.users.findIndex((u) => u.id === numId && u.role === "client");

  if (idx === -1) {
    return NextResponse.json({ detail: "Client not found" }, { status: 404 });
  }

  db.users.splice(idx, 1);

  // Also remove client appointments
  for (let i = db.appointments.length - 1; i >= 0; i--) {
    if (db.appointments[i].client_id === numId) {
      db.appointments.splice(i, 1);
    }
  }

  return new NextResponse(null, { status: 204 });
}
