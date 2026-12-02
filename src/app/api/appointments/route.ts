import { NextResponse } from "next/server";
import {
  Appointment,
  db,
  formatTimeSlot12Hour,
  getTodayLocalDateStr,
  getUserFromRequest,
  parseTimeSlotToHoursMinutes,
  persistToSupabase,
  syncFromSupabase,
} from "@/lib/dataStore";
import { notifyAppointmentBooked } from "@/lib/notifications";

export async function POST(req: Request) {
  try {
    await syncFromSupabase();
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user) {
      return NextResponse.json({ detail: "Please sign in to schedule a consultation" }, { status: 401 });
    }

    const body = await req.json();

    const todayStr = getTodayLocalDateStr();
    const requestedDate = String(body.date || todayStr).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
      return NextResponse.json(
        { detail: "Please provide a valid consultation date (YYYY-MM-DD)." },
        { status: 400 }
      );
    }
    if (requestedDate < todayStr) {
      return NextResponse.json(
        {
          detail:
            "Cannot book a consultation for a previous date. Please select today or a future date.",
        },
        { status: 400 }
      );
    }

    const rawTimeSlot = body.time_slot ? String(body.time_slot).trim() : "";
    const nowTimeStr = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const resolvedTimeSlot = rawTimeSlot ? formatTimeSlot12Hour(rawTimeSlot) : nowTimeStr;
    if (rawTimeSlot && !parseTimeSlotToHoursMinutes(rawTimeSlot)) {
      return NextResponse.json(
        {
          detail:
            "Please enter a valid consultation time (e.g., 05:30 PM, 10:15 AM, or 17:30).",
        },
        { status: 400 }
      );
    }

    let clientId: number;
    let lawyerId: number;
    let paymentStatus: "paid" | "unpaid" = "paid";
    let paidAmount = 0;
    let paymentMethod = body.payment_method || "UPI";
    let paymentRef = body.payment_reference || `PAY-${Date.now()}`;
    let paidAt = new Date().toISOString();

    if (user.role === "lawyer") {
      const lawyer = db.lawyers.find(
        (l) => l.user_id === user.id || l.email.toLowerCase() === user.email.toLowerCase()
      );
      if (!lawyer) {
        return NextResponse.json({ detail: "Practitioner profile not found" }, { status: 404 });
      }
      lawyerId = lawyer.id;

      const targetClient = db.users.find(
        (u) => u.id === Number(body.client_id) && u.role === "client"
      );
      if (!targetClient) {
        return NextResponse.json({ detail: "Please select a valid registered client" }, { status: 400 });
      }

      const paidRecord = db.appointments.find(
        (a) =>
          a.client_id === targetClient.id &&
          (a.lawyer_id === lawyer.id || a.lawyer_id === user.id) &&
          a.payment_status === "paid"
      );

      if (!paidRecord) {
        return NextResponse.json(
          {
            detail:
              "You can only book a consultation with clients who have already paid to you.",
          },
          { status: 403 }
        );
      }

      clientId = targetClient.id;
      paymentStatus = "paid";
      paidAmount = paidRecord.paid_amount || lawyer.fee_per_hour || 0;
      paymentMethod = paidRecord.payment_method || "Verified Client Payment";
      paymentRef = paidRecord.payment_reference || paymentRef;
      paidAt = paidRecord.paid_at || paidAt;
    } else {
      clientId = user.id;
      const requestedLawyerId = body.lawyer_id ? Number(body.lawyer_id) : null;
      const targetLawyer = requestedLawyerId
        ? db.lawyers.find((l) => l.id === requestedLawyerId || l.user_id === requestedLawyerId)
        : db.lawyers.find((l) => l.is_verified);

      if (!targetLawyer) {
        return NextResponse.json(
          { detail: "No verified attorney found for this consultation" },
          { status: 400 }
        );
      }
      lawyerId = targetLawyer.id;
      paymentStatus = body.payment_status === "unpaid" ? "unpaid" : "paid";
      paidAmount = Number(body.paid_amount) || targetLawyer.fee_per_hour || 0;
    }

    const newApp: Appointment = {
      id: Date.now(),
      client_id: clientId,
      lawyer_id: lawyerId,
      specialization: body.specialization || "General Consultation",
      consultation_type: body.consultation_type || "Video Call",
      date: requestedDate,
      time_slot: resolvedTimeSlot,
      brief_subject: body.brief_subject || "Legal Consultation",
      detailed_description: body.detailed_description || "",
      status: body.status || "confirmed",
      payment_status: paymentStatus,
      paid_amount: paidAmount,
      payment_method: paymentMethod,
      payment_reference: paymentRef,
      paid_at: paidAt,
      duration_minutes: Math.max(1, Number(body.duration_minutes) || 60),
    };

    db.appointments.push(newApp);
    await persistToSupabase("appointments", newApp);

    const clientObj = db.users.find((u) => u.id === clientId);
    const lawyerObj = db.lawyers.find((l) => l.id === lawyerId || l.user_id === lawyerId);

    let notifications = null;
    if (clientObj && lawyerObj) {
      notifications = await notifyAppointmentBooked({
        client: {
          id: clientObj.id,
          full_name: clientObj.full_name,
          email: clientObj.email,
          phone: clientObj.phone,
        },
        lawyer: {
          user_id: lawyerObj.user_id,
          full_name: lawyerObj.full_name,
          email: lawyerObj.email,
          phone: lawyerObj.phone,
          specialization: lawyerObj.specialization,
        },
        appointment: {
          id: newApp.id,
          date: newApp.date,
          time_slot: newApp.time_slot,
          consultation_type: newApp.consultation_type,
          brief_subject: newApp.brief_subject,
          paid_amount: newApp.paid_amount,
          payment_reference: newApp.payment_reference,
        },
      });
    }

    return NextResponse.json({ ...newApp, notifications }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Failed to book" }, { status: 500 });
  }
}
