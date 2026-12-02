import { NextResponse } from "next/server";
import { db, persistToSupabase, syncFromSupabase } from "@/lib/dataStore";
import { clearOTP, normalizeEmail, verifyOTP } from "@/lib/otpStore";

export async function POST(req: Request) {
  try {
    await syncFromSupabase();
    const body = await req.json();
    const { email, otp, new_password, confirm_password } = body;

    if (!email || typeof email !== "string") {
      return NextResponse.json({ detail: "Email address is required." }, { status: 400 });
    }
    if (!otp || typeof otp !== "string") {
      return NextResponse.json({ detail: "6-digit OTP code is required." }, { status: 400 });
    }
    if (!new_password || typeof new_password !== "string" || new_password.length < 6) {
      return NextResponse.json(
        { detail: "New password must be at least 6 characters long." },
        { status: 400 }
      );
    }
    if (confirm_password !== undefined && new_password !== confirm_password) {
      return NextResponse.json(
        { detail: "New password and confirmation password do not match." },
        { status: 400 }
      );
    }

    const normEmail = normalizeEmail(email);
    const user = db.users.find((u) => u.email.toLowerCase() === normEmail);
    if (!user) {
      return NextResponse.json(
        { detail: "No registered account was found with this email address." },
        { status: 404 }
      );
    }

    const otpKey = `reset:${normEmail}`;
    const isValid = verifyOTP(otpKey, otp);
    if (!isValid) {
      return NextResponse.json(
        { detail: "Invalid or expired OTP code. Please check your email or request a new code." },
        { status: 400 }
      );
    }

    user.password_hash = new_password;
    await persistToSupabase("users", user);
    clearOTP(otpKey);

    console.log(`[Security] Password reset via Email OTP for user: ${user.email}`);

    return NextResponse.json({
      success: true,
      message: "Your password has been reset successfully. You can now sign in with your new password.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err?.message || "Failed to reset password." },
      { status: 500 }
    );
  }
}
