import { NextResponse } from "next/server";
import { db } from "@/lib/dataStore";
import { clearOTP, generateOTP, normalizeEmail } from "@/lib/otpStore";
import { isEmailConfigured, sendEmail, wrapEmailLayout } from "@/lib/email";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { detail: "Please enter a valid email address" },
        { status: 400 }
      );
    }

    const normEmail = normalizeEmail(email);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normEmail)) {
      return NextResponse.json(
        { detail: "Please enter a valid email address (e.g., name@gmail.com)" },
        { status: 400 }
      );
    }

    if (db.users.some((u) => u.email.toLowerCase() === normEmail)) {
      return NextResponse.json(
        { detail: "This email address is already registered. Please sign in instead." },
        { status: 400 }
      );
    }

    if (!isEmailConfigured()) {
      return NextResponse.json(
        {
          detail:
            "Email OTP is not configured yet. Add SMTP_EMAIL and SMTP_APP_PASSWORD (Gmail App Password) or RESEND_API_KEY in .env.local and restart the server.",
        },
        { status: 503 }
      );
    }

    const { code, expiresAt } = generateOTP(normEmail);
    const subject = `${code} is your THE LAW GO verification code`;
    const plainText = `Your THE LAW GO email verification code is ${code}. It is valid for 5 minutes. Do not share this code with anyone.`;
    const html = wrapEmailLayout(
      "Email Verification Code",
      `<p style="margin: 0 0 12px;">Use the verification code below to verify your email address and complete registration:</p>
       <div style="margin: 20px 0; padding: 14px 20px; background: #f8fafc; border: 1px dashed #102a56; border-radius: 8px; text-align: center;">
         <span style="font-family: monospace; font-size: 30px; font-weight: 700; letter-spacing: 8px; color: #102a56;">${code}</span>
       </div>
       <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">This code expires in <strong>5 minutes</strong>. Do not share it with anyone.</p>
       <p style="margin: 0; font-size: 12px; color: #94a3b8;">If you did not request this code, you can safely ignore this email.</p>`
    );

    const emailResult = await sendEmail({
      to: normEmail,
      subject,
      text: plainText,
      html,
    });

    if (!emailResult.sent) {
      clearOTP(normEmail);
      return NextResponse.json(
        { detail: emailResult.error || "Failed to send OTP email" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Verification OTP sent to ${normEmail}`,
      expires_in_seconds: Math.floor((expiresAt - Date.now()) / 1000),
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Failed to send email verification code" },
      { status: 500 }
    );
  }
}
