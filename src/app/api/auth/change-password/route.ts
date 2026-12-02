import { NextResponse } from "next/server";
import { getUserFromRequest, persistToSupabase } from "@/lib/dataStore";

export async function POST(req: Request) {
  try {
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user) {
      return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    const { current_password, new_password, confirm_password } = body;

    if (!current_password || !new_password) {
      return NextResponse.json(
        { detail: "Current password and new password are required." },
        { status: 400 }
      );
    }

    if (user.password_hash !== current_password) {
      return NextResponse.json(
        { detail: "Current password is incorrect." },
        { status: 400 }
      );
    }

    if (new_password.length < 6) {
      return NextResponse.json(
        { detail: "New password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    if (confirm_password && new_password !== confirm_password) {
      return NextResponse.json(
        { detail: "New password and confirmation password do not match." },
        { status: 400 }
      );
    }

    // Update in-memory user
    user.password_hash = new_password;

    // Persist to Supabase
    await persistToSupabase("users", user);

    console.log(`[Security] Password successfully changed for user: ${user.email}`);

    return NextResponse.json({
      success: true,
      message: "Administrator password updated successfully!",
    });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Failed to update password." },
      { status: 500 }
    );
  }
}
