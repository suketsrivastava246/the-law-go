import { NextResponse } from "next/server";
import { db, syncFromSupabase } from "@/lib/dataStore";
import { clearOTP, generateOTP, normalizeEmail } from "@/lib/otpStore";
import { isEmailConfigured, sendEmail, wrapEmailLayout } from "@/lib/email";

export async function POST(req: Request) {
  try {
    await syncFromSupabase();
    const { email } = await req.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { detail: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const normEmail = normalizeEmail(email);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normEmail)) {
      return NextResponse.json(
        { detail: "Please enter a valid email address (e.g., name@gmail.com)." },
        { status: 400 }
      );
    }

    const user = db.users.find((u) => u.email.toLowerCase() === normEmail);
    if (!user) {
      return NextResponse.json(
        { detail: "No registered account was found with this email address." },
        { status: 404 }
      );
    }

    if (!isEmailConfigured()) {
      return NextResponse.json(
        {
          detail:
            "Email service is not configured yet. Add SMTP_EMAIL and SMTP_APP_PASSWORD in .env.local and restart the server.",
        },
        { status: 503 }
      );
    }

    const otpKey = `reset:${normEmail}`;
    const { code, expiresAt } = generateOTP(otpKey);
    const subject = `${code} is your THE LAW GO password reset code`;
    const plainText = `Hi ${user.full_name},\n\nYour THE LAW GO password reset code is ${code}. It is valid for 5 minutes.\n\nIf you did not request a password reset, please ignore this email.`;
    const html = wrapEmailLayout(
      "Password Reset Verification Code",
      `<p style="margin: 0 0 12px;">Hi <strong>${user.full_name}</strong>,</p>
       <p style="margin: 0 0 12px;">Use the 6-digit verification code below to reset your THE LAW GO account password:</p>
       <div style="margin: 20px 0; padding: 14px 20px; background: #f8fafc; border: 1px dashed #102a56; border-radius: 8px; text-align: center;">
         <span style="font-family: monospace; font-size: 30px; font-weight: 700; letter-spacing: 8px; color: #102a56;">${code}</span>
       </div>
       <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">This code expires in <strong>5 minutes</strong>. Never share this code with anyone.</p>
       <p style="margin: 0; font-size: 12px; color: #94a3b8;">If you did not request a password reset, you can safely ignore this email.</p>`
    );

    const emailResult = await sendEmail({
      to: normEmail,
      subject,
      text: plainText,
      html,
    });

    if (!emailResult.sent) {
      clearOTP(otpKey);
      return NextResponse.json(
        { detail: emailResult.error || "Failed to send password reset OTP email." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Password reset OTP sent to ${normEmail}`,
      expires_in_seconds: Math.floor((expiresAt - Date.now()) / 1000),
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err?.message || "Failed to process password reset request." },
      { status: 500 }
    );
  }
}
