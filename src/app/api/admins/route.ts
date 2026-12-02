import { NextResponse } from "next/server";
import { db, User, persistToSupabase, syncFromSupabase } from "@/lib/dataStore";

export async function GET() {
  try {
    await syncFromSupabase();
    const admins = db.users
      .filter((u) => u.role === "admin")
      .map((u) => ({
        id: u.id,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        is_active: u.is_active,
        created_at: u.created_at || "2026-01-01",
      }));

    return NextResponse.json(admins);
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Failed to retrieve administrators" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await syncFromSupabase();
    const body = await req.json();
    const { full_name, email, password, phone } = body;

    if (!full_name || !full_name.trim()) {
      return NextResponse.json({ detail: "Administrator full name is required" }, { status: 400 });
    }

    if (!email || !email.trim()) {
      return NextResponse.json({ detail: "Administrator email is required" }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();

    if (!password || password.length < 6) {
      return NextResponse.json({ detail: "Password must be at least 6 characters" }, { status: 400 });
    }

    // Check if user with email already exists
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return NextResponse.json({ detail: "An account with this email address already exists" }, { status: 400 });
    }

    const newAdmin: User = {
      id: Date.now(),
      full_name: full_name.trim(),
      email: cleanEmail,
      phone: phone?.trim() || "+1 800-555-0100",
      password_hash: password,
      role: "admin",
      is_active: true,
      created_at: new Date().toISOString().split("T")[0],
    };

    db.users.push(newAdmin);
    await persistToSupabase("users", newAdmin);

    return NextResponse.json({
      id: newAdmin.id,
      full_name: newAdmin.full_name,
      email: newAdmin.email,
      phone: newAdmin.phone,
      role: newAdmin.role,
      is_active: newAdmin.is_active,
      created_at: newAdmin.created_at,
    }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Failed to create administrator account" }, { status: 500 });
  }
}
