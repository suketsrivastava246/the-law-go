import { NextResponse } from "next/server";
import { getUserFromRequest, db, persistToSupabase, syncFromSupabase } from "@/lib/dataStore";

export async function GET(req: Request) {
  await syncFromSupabase();
  let user = getUserFromRequest(req.headers.get("authorization"));
  if (!user && req.headers.get("authorization")) {
    await syncFromSupabase(true);
    user = getUserFromRequest(req.headers.get("authorization"));
  }
  if (!user) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }

  let lawyerId = null;
  let lawyerProfile = null;

  if (user.role === "lawyer") {
    const lawyer = db.lawyers.find(
      (l) => l.user_id === user.id || l.email.toLowerCase() === user.email.toLowerCase()
    );
    if (lawyer) {
      lawyerId = lawyer.id;
      lawyerProfile = lawyer;
    }
  }

  return NextResponse.json({
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    phone: user.phone,
    role: user.role,
    avatar_url: user.avatar_url || lawyerProfile?.avatar_url || "",
    is_active: user.is_active,
    lawyer_id: lawyerId,
    lawyer_profile: lawyerProfile,
  });
}

export async function PUT(req: Request) {
  try {
    await syncFromSupabase();
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user) {
      return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    if (body.full_name !== undefined && body.full_name.trim()) {
      user.full_name = body.full_name.trim();
    }
    if (body.phone !== undefined) {
      user.phone = body.phone;
    }
    if (body.avatar_url !== undefined) {
      user.avatar_url = body.avatar_url;
    }

    await persistToSupabase("users", user);

    if (user.role === "lawyer") {
      const lawyer = db.lawyers.find(
        (l) => l.user_id === user.id || l.email.toLowerCase() === user.email.toLowerCase()
      );
      if (lawyer) {
        if (body.avatar_url !== undefined) lawyer.avatar_url = body.avatar_url;
        if (body.full_name !== undefined) lawyer.full_name = user.full_name;
        if (body.phone !== undefined) lawyer.phone = user.phone;
        await persistToSupabase("lawyers", lawyer);
      }
    }

    return NextResponse.json({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      phone: user.phone,
      role: user.role,
      avatar_url: user.avatar_url || "",
      is_active: user.is_active,
    });
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Failed to update profile" }, { status: 500 });
  }
}
