import { NextResponse } from "next/server";
import { db, persistToSupabase, getUserFromRequest } from "@/lib/dataStore";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const numId = parseInt(id);

    const currentUser = getUserFromRequest(req.headers.get("Authorization"));

    // Find the admin to delete
    const adminIndex = db.users.findIndex((u) => u.id === numId && u.role === "admin");
    if (adminIndex === -1) {
      return NextResponse.json({ detail: "Administrator not found" }, { status: 404 });
    }

    const targetAdmin = db.users[adminIndex];

    // Cannot delete the primary root superuser
    if (targetAdmin.email.toLowerCase() === "admin@thelawgo.com") {
      return NextResponse.json({ detail: "Cannot remove the primary root administrator account" }, { status: 403 });
    }

    // Cannot delete yourself
    if (currentUser && currentUser.id === numId) {
      return NextResponse.json({ detail: "You cannot delete your own logged-in administrator account" }, { status: 400 });
    }

    // Remove from in-memory db
    db.users.splice(adminIndex, 1);

    return NextResponse.json({ success: true, message: "Administrator account removed successfully" });
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Failed to remove administrator" }, { status: 500 });
  }
}
