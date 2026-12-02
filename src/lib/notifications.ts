import { db, NotificationRecord } from "./dataStore";
import { sendEmail, wrapEmailLayout } from "./email";
import { sendDirectWhatsAppText } from "./whatsappClient";

/**
 * Formats a phone number into digits-only E.164 (without '+') for WhatsApp delivery.
 */
export function formatWhatsAppDigits(phone?: string): string {
  if (!phone) return "";
  const cleaned = phone.replace(/[\s\-\(\)]/g, "").trim();
  if (!cleaned) return "";

  if (cleaned.startsWith("+")) {
    return cleaned.slice(1).replace(/\D/g, "");
  }

  const digits = cleaned.replace(/\D/g, "");
  if (!digits) return "";

  if (digits.length === 11 && digits.startsWith("0")) {
    const cc = (process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || "91").replace(/\D/g, "");
    return `${cc}${digits.slice(1)}`;
  }

  if (digits.length === 10) {
    const cc = (process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || "91").replace(/\D/g, "");
    return `${cc}${digits}`;
  }

  return digits;
}

/**
 * Automatically sends a WhatsApp message from the server without requiring any manual click-link.
 * Uses Meta WhatsApp Cloud API if configured, otherwise dispatches directly via the linked WhatsApp Web session.
 */
export async function sendWhatsAppMessage(
  phone: string | undefined,
  text: string
): Promise<{ sent: boolean; error?: string }> {
  const digits = formatWhatsAppDigits(phone);

  if (!digits || digits.length < 10) {
    return { sent: false, error: "Recipient phone number is missing or invalid." };
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  if (accessToken && phoneNumberId) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: digits,
            type: "text",
            text: { body: text },
          }),
        }
      );

      if (res.ok) {
        return { sent: true };
      }

      let msg = `WhatsApp Cloud API failed (${res.status})`;
      try {
        const errJson = await res.json();
        msg = errJson?.error?.message || msg;
      } catch {
        // ignore JSON parse error
      }
      // Fall back to linked Baileys WhatsApp session if Cloud API fails
      const directResult = await sendDirectWhatsAppText(digits, text);
      return directResult.sent ? directResult : { sent: false, error: msg };
    } catch (err: any) {
      const directResult = await sendDirectWhatsAppText(digits, text);
      return directResult.sent
        ? directResult
        : { sent: false, error: err?.message || "Failed to dispatch WhatsApp message" };
    }
  }

  return sendDirectWhatsAppText(digits, text);
}

async function dispatchAndRecord(params: {
  recipientUserId: number;
  recipientRole: "admin" | "lawyer" | "client";
  recipientName: string;
  recipientEmail: string;
  recipientPhone?: string;
  eventType: NotificationRecord["event_type"];
  title: string;
  emailSubject: string;
  emailText: string;
  emailHtml: string;
  whatsappText: string;
  dashboardMessage: string;
}): Promise<NotificationRecord> {
  const [emailResult, waResult] = await Promise.all([
    params.recipientEmail
      ? sendEmail({
          to: params.recipientEmail,
          subject: params.emailSubject,
          text: params.emailText,
          html: params.emailHtml,
        })
      : Promise.resolve({ sent: false, configured: false, error: "No recipient email" }),
    sendWhatsAppMessage(params.recipientPhone, params.whatsappText),
  ]);

  const record: NotificationRecord = {
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    recipient_user_id: params.recipientUserId,
    recipient_role: params.recipientRole,
    recipient_name: params.recipientName,
    recipient_email: params.recipientEmail,
    recipient_phone: params.recipientPhone,
    event_type: params.eventType,
    title: params.title,
    message: params.dashboardMessage,
    email_sent: emailResult.sent,
    email_error: emailResult.error,
    whatsapp_sent: waResult.sent,
    whatsapp_error: waResult.error,
    read: false,
    created_at: new Date().toISOString(),
  };

  db.notifications.unshift(record);
  if (db.notifications.length > 200) {
    db.notifications.length = 200;
  }

  return record;
}

export async function notifyClientRegistration(client: {
  id: number;
  full_name: string;
  email: string;
  phone?: string;
}) {
  const emailText = `Hello ${client.full_name},\n\nWelcome to THE LAW GO! Your client account has been registered successfully.\n\nYou can now browse verified attorneys, book consultations, and read official statutory bare acts in our library.\n\nRegards,\nTHE LAW GO Team`;
  const emailHtml = wrapEmailLayout(
    "Client Account Registration Confirmed",
    `<p>Hello <strong>${client.full_name}</strong>,</p>
     <p>Welcome to <strong>THE LAW GO</strong>! Your client account has been successfully created.</p>
     <p>You can now sign in to browse verified advocates, book paid legal consultations, and access official legal documents.</p>`
  );
  const whatsappText = `Hello ${client.full_name}, welcome to THE LAW GO! Your client account (${client.email}) is now registered. You can sign in to browse verified lawyers and book consultations.`;

  const clientNotif = await dispatchAndRecord({
    recipientUserId: client.id,
    recipientRole: "client",
    recipientName: client.full_name,
    recipientEmail: client.email,
    recipientPhone: client.phone,
    eventType: "client_registered",
    title: "Welcome to THE LAW GO",
    emailSubject: "Welcome to THE LAW GO — Account Registered",
    emailText,
    emailHtml,
    whatsappText,
    dashboardMessage: "Your client account was registered successfully.",
  });

  return { client: clientNotif };
}

export async function notifyLawyerRegistration(lawyer: {
  user_id: number;
  full_name: string;
  email: string;
  phone?: string;
  bar_number: string;
  specialization: string;
  location?: string;
}) {
  const lawyerEmailText = `Dear Adv. ${lawyer.full_name},\n\nThank you for applying to join THE LAW GO.\n\nBar Council Number: ${lawyer.bar_number}\nSpecialization: ${lawyer.specialization}\n\nYour application is currently under administrative review. Once an administrator approves your credentials, you will be notified and can open your Practice Dashboard.\n\nRegards,\nTHE LAW GO Verification Team`;
  const lawyerEmailHtml = wrapEmailLayout(
    "Practitioner Application Received",
    `<p>Dear <strong>Adv. ${lawyer.full_name}</strong>,</p>
     <p>Thank you for registering with <strong>THE LAW GO</strong>.</p>
     <ul>
       <li><strong>Bar Registration Number:</strong> ${lawyer.bar_number}</li>
       <li><strong>Specialization:</strong> ${lawyer.specialization}</li>
       <li><strong>Council / Location:</strong> ${lawyer.location || "India"}</li>
     </ul>
     <p>Your account is currently <strong>pending administrative approval</strong>. Once verified, you will receive a confirmation notification and gain full access to your Practice Dashboard.</p>`
  );
  const lawyerWhatsappText = `Dear Adv. ${lawyer.full_name}, your application with THE LAW GO (Bar #: ${lawyer.bar_number}, ${lawyer.specialization}) has been received and is pending admin verification.`;

  const lawyerNotif = await dispatchAndRecord({
    recipientUserId: lawyer.user_id,
    recipientRole: "lawyer",
    recipientName: lawyer.full_name,
    recipientEmail: lawyer.email,
    recipientPhone: lawyer.phone,
    eventType: "lawyer_registered",
    title: "Application Received — Pending Approval",
    emailSubject: "THE LAW GO — Practitioner Application Under Review",
    emailText: lawyerEmailText,
    emailHtml: lawyerEmailHtml,
    whatsappText: lawyerWhatsappText,
    dashboardMessage: `Application submitted for Bar #${lawyer.bar_number}. Pending admin approval.`,
  });

  // Notify system administrator(s)
  const adminRecipients = db.users.filter((u) => u.role === "admin");
  const smtpFallback = process.env.SMTP_EMAIL?.trim();
  const primaryAdmin = adminRecipients[0];
  const adminEmail =
    primaryAdmin?.email && primaryAdmin.email !== "admin@thelawgo.com"
      ? primaryAdmin.email
      : smtpFallback || primaryAdmin?.email || "";

  let adminNotif: NotificationRecord | null = null;
  if (adminEmail || primaryAdmin) {
    adminNotif = await dispatchAndRecord({
      recipientUserId: primaryAdmin?.id || 1,
      recipientRole: "admin",
      recipientName: primaryAdmin?.full_name || "Administrator",
      recipientEmail: adminEmail,
      recipientPhone:
        primaryAdmin?.phone && primaryAdmin.phone !== "+1 800-555-0100"
          ? primaryAdmin.phone
          : undefined,
      eventType: "lawyer_registered",
      title: `New Advocate Application: ${lawyer.full_name}`,
      emailSubject: `New Advocate Verification Request: ${lawyer.full_name}`,
      emailText: `A new advocate has registered and requires approval:\n\nName: ${lawyer.full_name}\nEmail: ${lawyer.email}\nPhone: ${lawyer.phone || "N/A"}\nBar Number: ${lawyer.bar_number}\nSpecialization: ${lawyer.specialization}\n\nOpen the Admin Control Portal to review and approve.`,
      emailHtml: wrapEmailLayout(
        "New Advocate Verification Request",
        `<p>A new lawyer has registered and is awaiting administrative approval:</p>
         <ul>
           <li><strong>Name:</strong> ${lawyer.full_name}</li>
           <li><strong>Email:</strong> ${lawyer.email}</li>
           <li><strong>Phone:</strong> ${lawyer.phone || "N/A"}</li>
           <li><strong>Bar Number:</strong> ${lawyer.bar_number}</li>
           <li><strong>Specialization:</strong> ${lawyer.specialization}</li>
         </ul>
         <p>Please review and approve their credentials in the <strong>Admin Control Portal</strong>.</p>`
      ),
      whatsappText: `Admin Alert (THE LAW GO): New lawyer application from ${lawyer.full_name} (Bar #: ${lawyer.bar_number}, ${lawyer.specialization}). Review in Admin Portal.`,
      dashboardMessage: `${lawyer.full_name} registered (${lawyer.bar_number}) and awaits approval.`,
    });
  }

  return { lawyer: lawyerNotif, admin: adminNotif };
}

export async function notifyLawyerApproved(lawyer: {
  user_id: number;
  full_name: string;
  email: string;
  phone?: string;
  bar_number: string;
}) {
  const emailText = `Congratulations Adv. ${lawyer.full_name},\n\nYour practitioner account (Bar #: ${lawyer.bar_number}) has been approved by THE LAW GO administration!\n\nYou can now sign in to access your Practice Dashboard, manage your rates, and chat with paid clients.\n\nRegards,\nTHE LAW GO Team`;
  const emailHtml = wrapEmailLayout(
    "Practitioner Account Approved",
    `<p>Congratulations <strong>Adv. ${lawyer.full_name}</strong>,</p>
     <p>Your Bar Council registration (<strong>${lawyer.bar_number}</strong>) has been verified and approved.</p>
     <p>You now have full access to your <strong>Practice Dashboard</strong> and client consultations.</p>`
  );
  const whatsappText = `Congratulations Adv. ${lawyer.full_name}! Your THE LAW GO advocate profile (Bar #: ${lawyer.bar_number}) is now verified and active.`;

  return dispatchAndRecord({
    recipientUserId: lawyer.user_id,
    recipientRole: "lawyer",
    recipientName: lawyer.full_name,
    recipientEmail: lawyer.email,
    recipientPhone: lawyer.phone,
    eventType: "lawyer_approved",
    title: "Your Advocate Account Is Approved",
    emailSubject: "THE LAW GO — Your Advocate Account Is Approved",
    emailText,
    emailHtml,
    whatsappText,
    dashboardMessage: `Your Bar registration (${lawyer.bar_number}) has been approved.`,
  });
}

export async function notifyAppointmentBooked({
  client,
  lawyer,
  appointment,
}: {
  client: { id: number; full_name: string; email: string; phone?: string };
  lawyer: { user_id: number; full_name: string; email: string; phone?: string; specialization: string };
  appointment: {
    id: number;
    date: string;
    time_slot: string;
    consultation_type: string;
    brief_subject: string;
    paid_amount?: number;
    payment_reference?: string;
  };
}) {
  const feeText = appointment.paid_amount ? `₹${appointment.paid_amount}` : "Paid";

  const clientEmailText = `Hello ${client.full_name},\n\nYour consultation booking is confirmed!\n\nAdvocate: ${lawyer.full_name}\nSpecialization: ${lawyer.specialization}\nDate & Time: ${appointment.date} at ${appointment.time_slot}\nMode: ${appointment.consultation_type}\nTopic: ${appointment.brief_subject}\nPayment: ${feeText} (Ref: ${appointment.payment_reference || "Confirmed"})\n\nYou can message your advocate in WhatsApp Live Chat from your dashboard.\n\nRegards,\nTHE LAW GO`;
  const clientEmailHtml = wrapEmailLayout(
    "Consultation Booking Confirmed",
    `<p>Hello <strong>${client.full_name}</strong>,</p>
     <p>Your legal consultation with <strong>${lawyer.full_name}</strong> has been confirmed.</p>
     <ul>
       <li><strong>Specialization:</strong> ${lawyer.specialization}</li>
       <li><strong>Date & Time:</strong> ${appointment.date} at ${appointment.time_slot}</li>
       <li><strong>Mode:</strong> ${appointment.consultation_type}</li>
       <li><strong>Subject:</strong> ${appointment.brief_subject}</li>
       <li><strong>Payment:</strong> ${feeText} (Ref: ${appointment.payment_reference || "Confirmed"})</li>
     </ul>
     <p>Open <strong>WhatsApp Live Chat</strong> from your dashboard to communicate with your advocate.</p>`
  );
  const clientWhatsappText = `THE LAW GO Booking Confirmed: Your ${appointment.consultation_type} consultation with ${lawyer.full_name} is scheduled for ${appointment.date} at ${appointment.time_slot}. Topic: ${appointment.brief_subject}. Payment: ${feeText}.`;

  const lawyerEmailText = `Hello ${lawyer.full_name},\n\nYou have received a new paid consultation booking!\n\nClient: ${client.full_name}\nClient Email: ${client.email}\nClient Phone: ${client.phone || "N/A"}\nDate & Time: ${appointment.date} at ${appointment.time_slot}\nMode: ${appointment.consultation_type}\nTopic: ${appointment.brief_subject}\nPaid Fee: ${feeText} (Ref: ${appointment.payment_reference || "Confirmed"})\n\nSign in to your Practice Dashboard or open WhatsApp Live Chat to connect with your client.\n\nRegards,\nTHE LAW GO`;
  const lawyerEmailHtml = wrapEmailLayout(
    "New Paid Client Consultation Booked",
    `<p>Hello <strong>${lawyer.full_name}</strong>,</p>
     <p>A client has booked and paid for a consultation with you:</p>
     <ul>
       <li><strong>Client:</strong> ${client.full_name} (${client.email}${client.phone ? ` • ${client.phone}` : ""})</li>
       <li><strong>Date & Time:</strong> ${appointment.date} at ${appointment.time_slot}</li>
       <li><strong>Mode:</strong> ${appointment.consultation_type}</li>
       <li><strong>Topic:</strong> ${appointment.brief_subject}</li>
       <li><strong>Payment Received:</strong> ${feeText} (Ref: ${appointment.payment_reference || "Confirmed"})</li>
     </ul>
     <p>You can review details and message the client directly from your Practice Dashboard.</p>`
  );
  const lawyerWhatsappText = `THE LAW GO New Client Booking: ${client.full_name} booked a ${appointment.consultation_type} consultation for ${appointment.date} at ${appointment.time_slot}. Topic: ${appointment.brief_subject}. Fee Paid: ${feeText}.`;

  const [clientNotif, lawyerNotif] = await Promise.all([
    dispatchAndRecord({
      recipientUserId: client.id,
      recipientRole: "client",
      recipientName: client.full_name,
      recipientEmail: client.email,
      recipientPhone: client.phone,
      eventType: "appointment_booked",
      title: `Appointment Confirmed with ${lawyer.full_name}`,
      emailSubject: `THE LAW GO — Consultation Confirmed (${appointment.date})`,
      emailText: clientEmailText,
      emailHtml: clientEmailHtml,
      whatsappText: clientWhatsappText,
      dashboardMessage: `Consultation with ${lawyer.full_name} on ${appointment.date} at ${appointment.time_slot} (${feeText}).`,
    }),
    dispatchAndRecord({
      recipientUserId: lawyer.user_id,
      recipientRole: "lawyer",
      recipientName: lawyer.full_name,
      recipientEmail: lawyer.email,
      recipientPhone: lawyer.phone,
      eventType: "appointment_booked",
      title: `New Paid Booking from ${client.full_name}`,
      emailSubject: `THE LAW GO — New Client Consultation Booked (${appointment.date})`,
      emailText: lawyerEmailText,
      emailHtml: lawyerEmailHtml,
      whatsappText: lawyerWhatsappText,
      dashboardMessage: `${client.full_name} booked ${appointment.consultation_type} on ${appointment.date} at ${appointment.time_slot} (${feeText}).`,
    }),
  ]);

  return { client: clientNotif, lawyer: lawyerNotif };
}
