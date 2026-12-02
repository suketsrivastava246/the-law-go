import nodemailer from "nodemailer";

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  error?: string;
}

export function isEmailConfigured(): boolean {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = (process.env.SMTP_EMAIL || process.env.SMTP_USER)?.trim();
  const smtpPass = (process.env.SMTP_APP_PASSWORD || process.env.SMTP_PASS)?.trim();
  return Boolean(resendApiKey || (smtpUser && smtpPass));
}

/**
 * Sends a real email via configured Gmail/SMTP (nodemailer) or Resend API.
 */
export async function sendEmail({
  to,
  subject,
  text,
  html,
}: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailSendResult> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = (process.env.SMTP_EMAIL || process.env.SMTP_USER)?.trim();
  const smtpPass = (process.env.SMTP_APP_PASSWORD || process.env.SMTP_PASS)?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (!resendApiKey && (!smtpUser || !smtpPass)) {
    return {
      sent: false,
      configured: false,
      error:
        "Email service is not configured. Add SMTP_EMAIL and SMTP_APP_PASSWORD or RESEND_API_KEY in .env.local.",
    };
  }

  try {
    if (smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass.replace(/\s+/g, ""),
        },
      });

      await transporter.sendMail({
        from: `"THE LAW GO" <${smtpUser}>`,
        to,
        subject,
        text,
        html,
      });
      return { sent: true, configured: true };
    }

    if (resendApiKey) {
      const fromEmail =
        process.env.RESEND_FROM_EMAIL?.trim() || "THE LAW GO <onboarding@resend.dev>";
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [to],
          subject,
          text,
          html,
        }),
      });

      if (!resendRes.ok) {
        let msg = `Email delivery failed (${resendRes.status})`;
        try {
          const errJson = await resendRes.json();
          msg = errJson.message || errJson.error || msg;
        } catch {
          // ignore JSON parse failure
        }
        return { sent: false, configured: true, error: msg };
      }
      return { sent: true, configured: true };
    }

    return { sent: false, configured: false, error: "No email transport configured." };
  } catch (err: any) {
    return {
      sent: false,
      configured: true,
      error: err?.message || "Failed to send email",
    };
  }
}

export function wrapEmailLayout(subtitle: string, bodyHtml: string): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; background: #ffffff;">
      <div style="background: #102a56; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 20px; letter-spacing: 0.5px;">THE LAW GO</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #e2b857;">${subtitle}</p>
      </div>
      <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.6;">
        ${bodyHtml}
      </div>
      <div style="background: #f8fafc; padding: 14px 24px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #64748b;">
        THE LAW GO • Logical Opinion & Digital Legal Practice Platform
      </div>
    </div>
  `;
}
