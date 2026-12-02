import { NextResponse } from "next/server";
import { db, User, Lawyer, persistToSupabase } from "@/lib/dataStore";
import { validateEnrollmentNumber } from "@/lib/barValidation";
import { notifyLawyerRegistration } from "@/lib/notifications";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { user: userData, lawyer_data } = body;

    if (!userData?.email || !userData?.full_name) {
      return NextResponse.json({ detail: "User data is incomplete" }, { status: 400 });
    }

    if (db.users.some((u) => u.email.toLowerCase() === userData.email.toLowerCase())) {
      return NextResponse.json({ detail: "Email is already registered" }, { status: 400 });
    }

    // Validate Bar Council Enrollment / Registration Number format before creating records
    const barCheck = validateEnrollmentNumber(lawyer_data?.bar_number || "");
    if (!barCheck.valid) {
      return NextResponse.json({ detail: barCheck.error }, { status: 400 });
    }

    if (
      db.lawyers.some(
        (l) => (l.bar_number || "").trim().toUpperCase() === barCheck.normalized
      )
    ) {
      return NextResponse.json(
        { detail: "This Bar Council Enrollment / Registration Number is already registered." },
        { status: 400 }
      );
    }

    const userId = Date.now();
    const newUser: User = {
      id: userId,
      full_name: userData.full_name,
      email: userData.email,
      phone: userData.phone || "",
      password_hash: userData.password || "password123",
      role: "lawyer",
      is_active: true,
    };
    db.users.push(newUser);
    await persistToSupabase("users", newUser);

    const lawyerId = Date.now();
    const newLawyer: Lawyer = {
      id: lawyerId,
      user_id: userId,
      full_name: userData.full_name,
      email: userData.email,
      phone: userData.phone || "",
      specialization: lawyer_data?.specialization || "General Law",
      experience_years: Number(lawyer_data?.experience_years) || 1,
      bar_number: barCheck.normalized,
      qualifications: lawyer_data?.qualifications || "LL.B.",
      location: lawyer_data?.state_bar_council || lawyer_data?.location || "India",
      fee_per_hour: Number(lawyer_data?.fee_per_hour) || 150.0,
      about: lawyer_data?.about || "Verified legal professional",
      avatar_url: lawyer_data?.avatar_url || "",
      rating: 5.0,
      reviews_count: 0,
      languages: lawyer_data?.languages || "English",
      documents: lawyer_data?.documents || [],
      is_verified: false, // Requires admin verification
      is_publicly_visible: true,
      user: {
        id: userId,
        full_name: userData.full_name,
        email: userData.email,
        phone: userData.phone || "",
        role: "lawyer",
      },
    };
    db.lawyers.push(newLawyer);
    await persistToSupabase("lawyers", newLawyer);

    const notifications = await notifyLawyerRegistration({
      user_id: newLawyer.user_id,
      full_name: newLawyer.full_name,
      email: newLawyer.email,
      phone: newLawyer.phone,
      bar_number: newLawyer.bar_number,
      specialization: newLawyer.specialization,
      location: newLawyer.location,
    });

    return NextResponse.json({
      message: "Lawyer registered successfully. Pending admin verification.",
      lawyer: newLawyer,
      notifications,
    });
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Registration failed" }, { status: 500 });
  }
}
