import { NextResponse } from "next/server";
import { db, createToken, syncFromSupabase } from "@/lib/dataStore";

export async function POST(req: Request) {
  try {
    await syncFromSupabase();
    let email = "";
    let password = "";

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = await req.formData();
      email = (form.get("username") as string) || (form.get("email") as string) || "";
      password = (form.get("password") as string) || "";
    } else {
      const body = await req.json();
      email = body.username || body.email || "";
      password = body.password || "";
    }

    let user = db.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password_hash === password
    );

    if (!user) {
      await syncFromSupabase(true);
      user = db.users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password_hash === password
      );
    }

    if (!user) {
      return NextResponse.json({ detail: "Invalid email or password" }, { status: 400 });
    }

    let isVerified = true;
    let lawyerProfile = null;
    if (user.role === "lawyer") {
      const lawyer = db.lawyers.find(
        (l) => l.user_id === user.id || l.email.toLowerCase() === user.email.toLowerCase()
      );
      if (lawyer) {
        lawyerProfile = lawyer;
        isVerified = Boolean(lawyer.is_verified);
      }
    }

    const token = createToken({ id: user.id, email: user.email, role: user.role });

    return NextResponse.json({
      access_token: token,
      token_type: "bearer",
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        is_verified: isVerified,
        lawyer_id: lawyerProfile?.id,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Login failed" }, { status: 500 });
  }
}
