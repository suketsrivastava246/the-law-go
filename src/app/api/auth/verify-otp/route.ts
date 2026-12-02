import { NextResponse } from "next/server";
import { verifyOTP } from "@/lib/otpStore";

export async function POST(req: Request) {
  try {
    const { email, otp } = await req.json();

    if (!email || !otp) {
      return NextResponse.json(
        { detail: "Both email address and 6-digit OTP code are required" },
        { status: 400 }
      );
    }

    const isValid = verifyOTP(email, otp);

    if (!isValid) {
      return NextResponse.json(
        { detail: "Invalid or expired OTP code. Please check and try again." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      verified: true,
      message: "Email address verified successfully!",
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Failed to verify OTP code" },
      { status: 500 }
    );
  }
}
