import { NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/dataStore";
import { formatWhatsAppDigits, sendWhatsAppMessage } from "@/lib/notifications";
import {
  disconnectWhatsAppSession,
  getWhatsAppStatus,
  hasSavedWhatsAppAuth,
  setWhatsAppDeliveryPolicy,
  startWhatsAppSession,
  type WhatsAppDeliveryMode,
} from "@/lib/whatsappClient";

export async function GET(req: Request) {
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user || user.role !== "admin") {
    return NextResponse.json({ detail: "Admin access required" }, { status: user ? 403 : 401 });
  }

  if (hasSavedWhatsAppAuth() && getWhatsAppStatus().status === "disconnected") {
    await startWhatsAppSession(false);
  }

  return NextResponse.json(getWhatsAppStatus());
}

export async function POST(req: Request) {
  try {
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user || user.role !== "admin") {
      return NextResponse.json({ detail: "Admin access required" }, { status: user ? 403 : 401 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || "connect";

    if (action === "connect") {
      await startWhatsAppSession(Boolean(body.force));
      // Brief wait so QR or open status is often ready on initial response
      await new Promise((r) => setTimeout(r, 1200));
      return NextResponse.json(getWhatsAppStatus());
    }

    if (action === "disconnect") {
      await disconnectWhatsAppSession();
      return NextResponse.json(getWhatsAppStatus());
    }

    if (action === "set_policy") {
      const mode: WhatsAppDeliveryMode =
        body.deliveryMode === "allowlist" || body.deliveryMode === "live"
          ? body.deliveryMode
          : "paused";
      const rawNumbers = Array.isArray(body.allowedNumbers)
        ? body.allowedNumbers
        : typeof body.allowedNumbers === "string"
        ? body.allowedNumbers.split(/[\s,;]+/).filter(Boolean)
        : undefined;
      const formattedList = rawNumbers
        ? rawNumbers.map((n: string) => formatWhatsAppDigits(n)).filter((d: string) => d.length >= 10)
        : undefined;
      setWhatsAppDeliveryPolicy(mode, formattedList);
      return NextResponse.json({
        success: true,
        status: getWhatsAppStatus(),
      });
    }

    if (action === "test") {
      const phone = body.phone;
      const digits = formatWhatsAppDigits(phone);
      if (!digits || digits.length < 10) {
        return NextResponse.json(
          { detail: "Enter a valid phone number with country code (e.g. +919876543210)." },
          { status: 400 }
        );
      }

      const text =
        body.message ||
        "THE LAW GO Test Alert: Automated server-side WhatsApp notifications are connected and working!";
      const result = await sendWhatsAppMessage(phone, text);
      if (!result.sent) {
        return NextResponse.json(
          { detail: result.error || "Failed to send test WhatsApp message", status: getWhatsAppStatus() },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `Test WhatsApp message sent automatically to +${digits}`,
        status: getWhatsAppStatus(),
      });
    }

    return NextResponse.json({ detail: "Unsupported WhatsApp action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err?.message || "WhatsApp gateway error" },
      { status: 500 }
    );
  }
}
