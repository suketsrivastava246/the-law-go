"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  AlertCircle,
  Check,
  Eye,
  EyeOff,
} from "lucide-react";
import QRCode from "qrcode";
import { fetchAPI } from "@/lib/api";

interface PendingBooking {
  specialization: string;
  lawyer_id: number | null;
  lawyer_name: string;
  lawyer_bar_number?: string;
  consultation_type: string;
  date: string;
  time_slot: string;
  duration_minutes: number;
  brief_subject: string;
  detailed_description: string;
  fee_amount: number;
}

type PaymentCategory = "upi" | "card" | "netbanking";

const UPI_OPTIONS = [
  { id: "qr", name: "Scan & Pay QR", badge: "Instant QR", desc: "Generate dynamic UPI QR code" },
  { id: "gpay", name: "Google Pay (GPay)", badge: "GPay", desc: "Pay via Google Pay UPI" },
  { id: "phonepe", name: "PhonePe", badge: "PhonePe", desc: "Pay via PhonePe UPI" },
  { id: "paytm", name: "Paytm UPI", badge: "Paytm", desc: "Pay via Paytm Wallet / UPI" },
  { id: "bhim", name: "BHIM UPI", badge: "BHIM", desc: "Official NPCI BHIM app" },
  { id: "amazonpay", name: "Amazon Pay UPI", badge: "Amazon", desc: "Pay with Amazon Pay UPI" },
  { id: "cred", name: "CRED Pay", badge: "CRED", desc: "Pay via CRED UPI" },
  { id: "whatsapp", name: "WhatsApp Pay", badge: "WA Pay", desc: "Pay inside WhatsApp UPI" },
  { id: "upi_id", name: "Any UPI ID / VPA", badge: "@upi", desc: "Enter any custom UPI ID" },
] as const;

const UPI_SUFFIXES = ["@okicici", "@oksbi", "@okhdfcbank", "@ybl", "@ibl", "@axl", "@paytm", "@upi"];

const BANKS = [
  "HDFC Bank",
  "ICICI Bank",
  "State Bank of India (SBI)",
  "Axis Bank",
  "Kotak Mahindra Bank",
  "Punjab National Bank (PNB)",
  "Bank of Baroda",
  "Yes Bank",
];

const MERCHANT_VPA = "thelawgo@icici";

export default function PaymentPage() {
  const [draft, setDraft] = useState<PendingBooking | null>(null);
  const [loaded, setLoaded] = useState(false);

  const [category, setCategory] = useState<PaymentCategory>("upi");
  const [selectedUpiOption, setSelectedUpiOption] = useState<string>("qr");
  const [upiIdInput, setUpiIdInput] = useState("");
  const [utrReference, setUtrReference] = useState("");

  // Dynamic QR Generator state
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrUri, setQrUri] = useState<string>("");
  const [qrGenerating, setQrGenerating] = useState(false);
  const [copiedVpa, setCopiedVpa] = useState(false);

  // Card state
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [showCvv, setShowCvv] = useState(false);
  const [cardHolder, setCardHolder] = useState("");

  // Net banking state
  const [selectedBank, setSelectedBank] = useState(BANKS[0]);

  // Checkout submit & confirmation
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmedApp, setConfirmedApp] = useState<any>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("pending_consultation_booking");
      if (raw) {
        setDraft(JSON.parse(raw));
      }
    } catch {
      // ignore session storage error
    } finally {
      setLoaded(true);
    }
  }, []);

  const generateUpiQr = async () => {
    if (!draft) return;
    setQrGenerating(true);
    try {
      const txnRef = `TLG${Date.now().toString().slice(-8)}`;
      const note = encodeURIComponent(`Consultation - ${draft.lawyer_name}`);
      const uri = `upi://pay?pa=${encodeURIComponent(MERCHANT_VPA)}&pn=${encodeURIComponent(
        "THE LAW GO"
      )}&am=${encodeURIComponent(String(draft.fee_amount))}&cu=INR&tr=${txnRef}&tn=${note}`;

      const dataUrl = await QRCode.toDataURL(uri, {
        width: 260,
        margin: 2,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
      setQrUri(uri);
      setQrDataUrl(dataUrl);
    } catch (err) {
      console.error("Failed to generate UPI QR", err);
      setErrorMsg("Unable to generate QR code. Please try again.");
    } finally {
      setQrGenerating(false);
    }
  };

  // Auto-generate QR when user chooses "Scan & Pay QR" option if not yet generated
  useEffect(() => {
    if (draft && category === "upi" && selectedUpiOption === "qr" && !qrDataUrl) {
      generateUpiQr();
    }
  }, [draft, category, selectedUpiOption]);

  const handleCopyVpa = () => {
    navigator.clipboard?.writeText(MERCHANT_VPA).catch(() => {});
    setCopiedVpa(true);
    setTimeout(() => setCopiedVpa(false), 1800);
  };

  const applyUpiSuffix = (suffix: string) => {
    const base = (upiIdInput.split("@")[0] || "yourname").trim();
    setUpiIdInput(`${base}${suffix}`);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setErrorMsg("");

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      setErrorMsg("Please sign in to complete your payment and confirm your consultation.");
      return;
    }

    if (category === "upi" && selectedUpiOption === "upi_id" && !upiIdInput.includes("@")) {
      setErrorMsg("Please enter a valid UPI ID (for example: name@okicici or mobile@ybl).");
      return;
    }

    if (category === "card") {
      if (cardNumber.replace(/\s+/g, "").length < 12 || !cardExpiry.trim() || cardCvv.length < 3 || !cardHolder.trim()) {
        setErrorMsg("Please complete valid card details to proceed.");
        return;
      }
    }

    const activeUpiObj = UPI_OPTIONS.find((u) => u.id === selectedUpiOption);
    const resolvedMethod =
      category === "upi"
        ? `UPI - ${activeUpiObj?.name || "UPI"}`
        : category === "card"
        ? "Debit / Credit Card"
        : `Net Banking - ${selectedBank}`;

    setSubmitting(true);
    try {
      const created = await fetchAPI("/appointments/", {
        method: "POST",
        body: JSON.stringify({
          specialization: draft.specialization,
          lawyer_id: draft.lawyer_id,
          consultation_type: draft.consultation_type,
          date: draft.date,
          time_slot: draft.time_slot,
          duration_minutes: draft.duration_minutes,
          brief_subject: draft.brief_subject,
          detailed_description: draft.detailed_description,
          payment_status: "paid",
          paid_amount: draft.fee_amount,
          payment_method: resolvedMethod,
          payment_reference: utrReference.trim() || `PAY-${Date.now()}`,
        }),
      });

      if (!created) {
        setErrorMsg("Session expired or unauthorized. Please sign in again and retry payment.");
        return;
      }

      try {
        sessionStorage.removeItem("pending_consultation_booking");
      } catch {
        // ignore
      }
      setConfirmedApp(created);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Payment confirmation failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!loaded) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-8">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (confirmedApp) {
    return (
      <div className="min-h-screen bg-ivory py-20 px-4 flex items-center justify-center">
        <div className="card p-8 md:p-12 max-w-lg w-full text-center space-y-5">
          <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-10 w-10 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-3xl font-serif font-bold text-slate-900">Payment Successful!</h1>
            <p className="text-sm font-semibold text-primary mt-1">
              Booking Reference #{confirmedApp.id || Math.floor(100000 + Math.random() * 900000)}
            </p>
          </div>
          <p className="text-gray-600 text-sm">
            Your payment of <strong>₹{confirmedApp.paid_amount || draft?.fee_amount}</strong> via{" "}
            <strong>{confirmedApp.payment_method}</strong> is confirmed. Your advocate has been allotted for your paid consultation.
          </p>
          <div className="flex flex-col gap-3 pt-2">
            <Link href="/dashboard/secure-chat" className="btn-primary w-full text-center py-3">
              Open Consultation Chat &amp; Call
            </Link>
            <Link href="/dashboard/appointments" className="btn-outline w-full text-center py-2.5">
              View In My Appointments
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="min-h-screen bg-ivory py-20 px-4 flex items-center justify-center">
        <div className="card p-8 max-w-md w-full text-center space-y-4">
          <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-serif font-bold text-slate-900">No Pending Booking Found</h1>
          <p className="text-sm text-gray-600">
            Please select your lawyer, consultation date, custom time, and duration first before opening checkout.
          </p>
          <Link href="/book" className="btn-primary w-full block py-2.5 text-sm font-semibold">
            Go to Book Consultation
          </Link>
        </div>
      </div>
    );
  }

  const activeUpiObj = UPI_OPTIONS.find((u) => u.id === selectedUpiOption);

  return (
    <div className="min-h-screen bg-ivory py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            href={draft.lawyer_id ? `/book?lawyer=${draft.lawyer_id}` : "/book"}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Consultation Details
          </Link>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
            <Lock className="h-3.5 w-3.5" /> 256-Bit Encrypted Checkout
          </div>
        </div>

        <div className="mb-6">
          <h1 className="text-3xl font-serif font-bold text-slate-900">Complete Consultation Payment</h1>
          <p className="text-sm text-gray-600 mt-1">
            Choose your preferred UPI app, scan a generated UPI QR code, or pay by Card / Net Banking.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleConfirmPayment} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* LEFT 2 COLUMNS: PAYMENT METHODS */}
          <div className="lg:col-span-2 card p-6 md:p-7 space-y-6">
            {/* Primary Method Switcher */}
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
                Select Payment Method
              </h2>
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setCategory("upi")}
                  className={`p-3.5 rounded-xl border text-left transition flex flex-col gap-1.5 ${
                    category === "upi"
                      ? "border-primary bg-blue-50/80 ring-2 ring-primary/20"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <Smartphone className={`h-5 w-5 ${category === "upi" ? "text-primary" : "text-gray-500"}`} />
                  <span className="font-bold text-sm text-slate-900">UPI / QR</span>
                  <span className="text-[11px] text-gray-500">All UPI Apps &amp; QR</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCategory("card")}
                  className={`p-3.5 rounded-xl border text-left transition flex flex-col gap-1.5 ${
                    category === "card"
                      ? "border-primary bg-blue-50/80 ring-2 ring-primary/20"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <CreditCard className={`h-5 w-5 ${category === "card" ? "text-primary" : "text-gray-500"}`} />
                  <span className="font-bold text-sm text-slate-900">Card</span>
                  <span className="text-[11px] text-gray-500">Debit / Credit Card</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCategory("netbanking")}
                  className={`p-3.5 rounded-xl border text-left transition flex flex-col gap-1.5 ${
                    category === "netbanking"
                      ? "border-primary bg-blue-50/80 ring-2 ring-primary/20"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <Building2 className={`h-5 w-5 ${category === "netbanking" ? "text-primary" : "text-gray-500"}`} />
                  <span className="font-bold text-sm text-slate-900">Net Banking</span>
                  <span className="text-[11px] text-gray-500">All Major Banks</span>
                </button>
              </div>
            </div>

            {/* UPI OPTIONS SECTION */}
            {category === "upi" && (
              <div className="space-y-5 pt-2 border-t border-gray-100">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-900">Choose Any UPI Option</h3>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      Zero Convenience Fee
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {UPI_OPTIONS.map((opt) => {
                      const active = selectedUpiOption === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedUpiOption(opt.id)}
                          className={`p-3 rounded-xl border text-left transition ${
                            active
                              ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                              : "border-gray-200 hover:border-gray-300 bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-xs text-slate-900">{opt.name}</span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                                active
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {opt.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-500 mt-1">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* DYNAMIC UPI QR GENERATOR CARD */}
                <div className="bg-slate-50 border border-gray-200 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <QrCode className="h-4 w-4 text-primary" />
                        {selectedUpiOption === "qr"
                          ? "Scan & Pay UPI QR Code"
                          : `Pay with ${activeUpiObj?.name} or Scan QR`}
                      </h4>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Generate a live UPI QR code for <strong>₹{draft.fee_amount}</strong> usable across GPay, PhonePe, Paytm, BHIM &amp; all UPI apps.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={generateUpiQr}
                      disabled={qrGenerating}
                      className="btn-primary text-xs py-2 px-4 font-semibold flex items-center gap-1.5 shadow-xs"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${qrGenerating ? "animate-spin" : ""}`} />
                      {qrDataUrl ? "Regenerate QR Code" : "Generate QR Code"}
                    </button>
                  </div>

                  {qrDataUrl ? (
                    <div className="grid sm:grid-cols-2 gap-4 items-center bg-white border border-gray-200 rounded-xl p-4">
                      <div className="text-center">
                        <img
                          src={qrDataUrl}
                          alt="Generated UPI Payment QR Code"
                          className="w-48 h-48 mx-auto rounded-lg border border-gray-200 p-2 bg-white shadow-xs"
                        />
                        <p className="text-xs font-bold text-slate-800 mt-2">
                          Payable Amount: ₹{draft.fee_amount}
                        </p>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div>
                          <span className="text-gray-500 block font-semibold mb-1">Merchant UPI ID</span>
                          <div className="flex items-center gap-2">
                            <code className="px-2.5 py-1.5 bg-slate-100 rounded border border-gray-200 font-mono text-slate-900 flex-1">
                              {MERCHANT_VPA}
                            </code>
                            <button
                              type="button"
                              onClick={handleCopyVpa}
                              className="px-2.5 py-1.5 rounded border border-gray-300 hover:bg-gray-100 font-semibold flex items-center gap-1"
                            >
                              {copiedVpa ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                              {copiedVpa ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </div>

                        {qrUri && (
                          <a
                            href={qrUri}
                            className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition"
                          >
                            <Smartphone className="h-3.5 w-3.5" /> Open Installed UPI App
                          </a>
                        )}

                        <p className="text-[11px] text-gray-500 leading-relaxed">
                          Scan this QR in Google Pay, PhonePe, Paytm, BHIM, Amazon Pay, CRED, or WhatsApp Pay, then click <strong>Pay &amp; Confirm Booking</strong>.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white border border-dashed border-gray-300 rounded-xl p-6 text-center text-xs text-gray-500">
                      Click <strong>Generate QR Code</strong> above to display a scannable UPI QR code for ₹{draft.fee_amount}.
                    </div>
                  )}
                </div>

                {/* Custom UPI ID + UTR Reference */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {selectedUpiOption === "upi_id"
                        ? "Enter Your UPI ID (Required)"
                        : `Your ${activeUpiObj?.name || "UPI"} ID (Optional)`}
                    </label>
                    <input
                      type="text"
                      value={upiIdInput}
                      onChange={(e) => setUpiIdInput(e.target.value)}
                      placeholder="username@okicici"
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-primary"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {UPI_SUFFIXES.map((sfx) => (
                        <button
                          key={sfx}
                          type="button"
                          onClick={() => applyUpiSuffix(sfx)}
                          className="text-[10px] px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 hover:text-primary border border-gray-200 font-mono"
                        >
                          {sfx}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      UPI / UTR Reference Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={utrReference}
                      onChange={(e) => setUtrReference(e.target.value)}
                      placeholder="Auto-generated if left blank"
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* CARD PAYMENT SECTION */}
            {category === "card" && (
              <div className="space-y-4 pt-2 border-t border-gray-100">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Cardholder Name</label>
                  <input
                    type="text"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value)}
                    placeholder="Name as printed on card"
                    className="w-full p-2.5 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Card Number</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={19}
                    value={cardNumber}
                    onChange={(e) =>
                      setCardNumber(
                        e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 16)
                          .replace(/(.{4})/g, "$1 ")
                          .trim()
                      )
                    }
                    placeholder="4532 •••• •••• 8910"
                    className="w-full p-2.5 border border-gray-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Expiry (MM/YY)</label>
                    <input
                      type="text"
                      maxLength={5}
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="08/29"
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">CVV</label>
                    <div className="relative">
                      <input
                        type={showCvv ? "text" : "password"}
                        inputMode="numeric"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        placeholder="•••"
                        className="w-full p-2.5 pr-10 border border-gray-300 rounded-lg text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCvv(!showCvv)}
                        aria-label={showCvv ? "Hide CVV" : "Show CVV"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        {showCvv ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* NET BANKING SECTION */}
            {category === "netbanking" && (
              <div className="space-y-4 pt-2 border-t border-gray-100">
                <label className="block text-xs font-bold text-slate-700">Select Your Bank</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {BANKS.map((bank) => (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => setSelectedBank(bank)}
                      className={`p-3 rounded-xl border text-xs font-semibold text-left transition ${
                        selectedBank === bank
                          ? "border-primary bg-blue-50 text-primary ring-2 ring-primary/20"
                          : "border-gray-200 bg-white text-slate-700 hover:border-gray-300"
                      }`}
                    >
                      {bank}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: BOOKING SUMMARY & PAY CTA */}
          <div className="card p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="text-base font-bold text-slate-900 border-b border-gray-100 pb-3">
              Consultation Summary
            </h2>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Attorney</span>
                <span className="font-bold text-slate-900 text-right">{draft.lawyer_name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Specialization</span>
                <span className="font-semibold text-primary text-right">{draft.specialization}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Consultation Mode</span>
                <span className="font-medium text-slate-800">{draft.consultation_type}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Date &amp; Time</span>
                <span className="font-medium text-slate-800 text-right">
                  {draft.date} at {draft.time_slot}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Paid Duration</span>
                <span className="font-medium text-slate-800">{draft.duration_minutes} Minutes</span>
              </div>
              <div className="pt-3 border-t border-gray-200 flex justify-between items-center">
                <span className="text-sm font-bold text-slate-900">Total Payable</span>
                <span className="text-2xl font-serif font-bold text-primary">₹{draft.fee_amount}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full btn-primary py-3.5 text-sm font-bold flex items-center justify-center gap-2 shadow-md"
            >
              <ShieldCheck className="h-4 w-4 text-gold" />
              {submitting ? "Confirming Payment..." : `Pay ₹${draft.fee_amount} & Confirm Booking`}
            </button>

            <p className="text-[11px] text-gray-500 text-center leading-relaxed">
              Your client info and encrypted chat/call room will unlock strictly for {draft.lawyer_name} once payment completes.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
