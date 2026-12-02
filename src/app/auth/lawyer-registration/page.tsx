"use client";
import API_BASE from "@/lib/api";

import Link from "next/link";
import { Scale, Upload, Briefcase, FileText, CheckCircle2, Trash2, Eye, EyeOff, Plus, ShieldCheck, X, ExternalLink, Download, Phone, Mail, AlertCircle, RefreshCw, KeyRound, Check } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import {
  BAR_ENROLLMENT_HTML_PATTERN,
  INDIAN_STATE_BAR_COUNCILS,
  validateEnrollmentNumber,
} from "@/lib/barValidation";

interface UploadedDoc {
  name: string;
  type: string;
  size: string;
  url?: string;
  uploaded_at: string;
}

export default function LawyerRegistrationPage() {
  const [isSuccess, setIsSuccess] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [experience, setExperience] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [stateBarCouncil, setStateBarCouncil] = useState("");
  const [barNumber, setBarNumber] = useState("");
  const [barTouched, setBarTouched] = useState(false);
  const [qualifications, setQualifications] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [notifInfo, setNotifInfo] = useState<any>(null);

  // Email OTP Verification State
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [otpSuccessMessage, setOtpSuccessMessage] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleSendOTP = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setOtpError("Please enter a valid email address first.");
      return;
    }
    setOtpError("");
    setOtpLoading(true);
    setOtpSuccessMessage("");
    try {
      const response = await fetch(`${API_BASE}/api/auth/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Failed to send OTP email");
      }
      setOtpSent(true);
      setResendCooldown(30);
      setOtpSuccessMessage(data.message || `Verification OTP sent to ${email}`);
    } catch (err: any) {
      setOtpError(err.message);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otpCode || otpCode.trim().length < 4) {
      setOtpError("Please enter the 6-digit verification code from your email.");
      return;
    }
    setOtpError("");
    setOtpLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), otp: otpCode }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Invalid or expired OTP");
      }
      setIsEmailVerified(true);
      setOtpError("");
      setOtpSuccessMessage("Email address verified successfully!");
    } catch (err: any) {
      setOtpError(err.message);
    } finally {
      setOtpLoading(false);
    }
  };

  // Document Uploads State
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [docCategory, setDocCategory] = useState("Bar Council ID / License");
  const [previewDoc, setPreviewDoc] = useState<UploadedDoc | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileList = Array.from(files);
    const newDocs: UploadedDoc[] = [];

    for (const f of fileList) {
      if (f.size > 10 * 1024 * 1024) {
        alert(`File "${f.name}" exceeds the 10MB limit. Please upload a smaller file.`);
        continue;
      }

      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => resolve("");
        reader.readAsDataURL(f);
      });

      newDocs.push({
        name: f.name,
        type: docCategory,
        size: `${(f.size / (1024 * 1024)).toFixed(2)} MB`,
        url: dataUrl,
        uploaded_at: new Date().toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      });
    }

    setDocuments((prev) => [...prev, ...newDocs]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeDoc = (index: number) => {
    setDocuments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isEmailVerified) {
      setError("Please verify your email address with OTP first before submitting your application.");
      const elem = document.getElementById("lawyer-email-section");
      elem?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    const barCheck = validateEnrollmentNumber(barNumber);
    if (!barCheck.valid) {
      setBarTouched(true);
      setError(barCheck.error || "Invalid Bar Council Enrollment / Registration Number format.");
      const elem = document.getElementById("lawyer-bar-section");
      elem?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/auth/register-lawyer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user: {
            full_name: fullName,
            email: email,
            phone: phone,
            password: password || "tempPassword123!",
            role: "lawyer"
          },
          lawyer_data: {
            specialization: specialization,
            experience_years: parseInt(experience) || 0,
            bar_number: barCheck.normalized,
            state_bar_council: stateBarCouncil,
            qualifications: qualifications,
            location: stateBarCouncil || "India",
            fee_per_hour: 150.0,
            about: "Verified legal professional",
            documents: documents.map((d) => ({
              name: d.name,
              type: d.type,
              size: d.size,
              url: d.url,
              uploaded_at: d.uploaded_at
            }))
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Registration failed");
      }

      const data = await response.json();
      setNotifInfo(data.notifications || null);
      setIsSuccess(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-4">
        <div className="card p-8 md:p-12 max-w-lg w-full text-center">
          <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-blue-600" />
          </div>
          <h1 className="text-3xl font-serif font-bold text-slate-900 mb-4">Application Submitted</h1>
          <p className="text-gray-600 mb-6">
            Thank you for applying to join THE LAW GO network. Our team will review your credentials and verify your license.
          </p>
          <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 p-4 rounded-lg text-sm mb-8 text-left">
            <strong>Important:</strong> Your profile will not be visible in the directory until the verification process is fully completed.
          </div>
          <Link href="/" className="btn-primary w-full inline-block text-center">
            Return to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ivory py-16 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <Link href="/" className="inline-flex items-center justify-center mb-6">
            <Scale className="h-12 w-12 text-gold" />
          </Link>
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-slate-900">Join Our Professional Network</h1>
          <p className="text-gray-600 mt-4 max-w-2xl mx-auto">
            Apply to become a verified legal professional on THE LAW GO. Expand your practice and connect with clients securely.
          </p>
        </div>

        <div className="card p-6 md:p-10">
          {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4">{error}</div>}
          <form className="space-y-8" onSubmit={handleSubmit}>
            
            {/* Personal Details */}
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2 border-b pb-2">
                <Briefcase className="h-5 w-5 text-primary" /> Personal Details
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Full Legal Name</label>
                  <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Mobile Phone Number</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" placeholder="+91 98765 43210" required />
                  </div>
                </div>
                <div id="lawyer-email-section" className="md:col-span-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-medium text-gray-700">Email Address</label>
                    {isEmailVerified ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        <Check className="h-3.5 w-3.5" /> Email Verified
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                        Email OTP Required
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                      <input 
                        type="email" 
                        value={email} 
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (isEmailVerified || otpSent) {
                            setIsEmailVerified(false);
                            setOtpSent(false);
                            setOtpCode("");
                            setOtpSuccessMessage("");
                            setOtpError("");
                          }
                        }} 
                        className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary ${
                          isEmailVerified
                            ? "border-emerald-500 bg-emerald-50/20 text-emerald-950 font-semibold"
                            : "border-gray-300"
                        }`}
                        placeholder="name@example.com"
                        required 
                      />
                    </div>

                    {!isEmailVerified ? (
                      <button
                        type="button"
                        onClick={handleSendOTP}
                        disabled={otpLoading || resendCooldown > 0}
                        className="btn-outline text-xs px-4 py-3 font-semibold shrink-0 bg-white hover:bg-blue-50 border-blue-300 text-primary flex items-center gap-1.5"
                      >
                        {otpLoading ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : resendCooldown > 0 ? (
                          `Resend (${resendCooldown}s)`
                        ) : otpSent ? (
                          "Resend OTP"
                        ) : (
                          "Send OTP"
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsEmailVerified(false);
                          setOtpSent(false);
                          setOtpCode("");
                          setOtpSuccessMessage("");
                        }}
                        className="text-xs text-gray-500 hover:text-red-600 px-3 py-2 underline"
                      >
                        Change
                      </button>
                    )}
                  </div>

                  {/* Email OTP Verification Box */}
                  {otpSent && !isEmailVerified && (
                    <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-3 mt-2 animate-fadeIn">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <KeyRound className="h-3.5 w-3.5 text-primary" /> Enter 6-Digit Code Sent to Email
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                          placeholder="Enter 6-digit OTP"
                          className="flex-1 p-2.5 bg-white border border-gray-300 rounded-lg text-sm font-mono tracking-widest text-center font-bold focus:ring-2 focus:ring-primary"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyOTP}
                          disabled={otpLoading || otpCode.length < 4}
                          className="btn-primary text-xs px-4 py-2.5 font-bold shadow-sm"
                        >
                          {otpLoading ? "Verifying..." : "Verify OTP"}
                        </button>
                      </div>

                      {otpError && (
                        <div className="text-xs text-red-600 flex items-center gap-1 font-medium">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{otpError}</span>
                        </div>
                      )}

                      {otpSuccessMessage && !otpError && (
                        <div className="text-xs text-emerald-700 flex items-center gap-1 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>{otpSuccessMessage}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {otpError && !otpSent && (
                    <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" /> {otpError}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full p-3 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                      placeholder="••••••••"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      title={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Professional Details */}
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2 border-b pb-2">
                <Scale className="h-5 w-5 text-primary" /> Professional Details
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Primary Specialization</label>
                  <select value={specialization} onChange={(e) => setSpecialization(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required>
                    <option value="">Select a specialization...</option>
                    <option>Family & Marriage Law</option>
                    <option>Corporate & Business Law</option>
                    <option>Criminal Law</option>
                    <option>Civil & Property Law</option>
                    <option>Cyber Crime</option>
                    <option>Taxation & Finance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Years of Experience</label>
                  <input type="number" min="0" value={experience} onChange={(e) => setExperience(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">State Bar Council</label>
                  <select
                    value={stateBarCouncil}
                    onChange={(e) => setStateBarCouncil(e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                    required
                  >
                    <option value="">Select State Bar Council...</option>
                    {INDIAN_STATE_BAR_COUNCILS.map((council) => (
                      <option key={council} value={council}>
                        {council}
                      </option>
                    ))}
                  </select>
                </div>
                <div id="lawyer-bar-section">
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Bar Council Enrollment / Registration Number
                    </label>
                    {barNumber.trim().length > 0 && (
                      validateEnrollmentNumber(barNumber).valid ? (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                          <Check className="h-3 w-3" /> Valid Format
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                          Invalid Format
                        </span>
                      )
                    )}
                  </div>
                  <input
                    type="text"
                    value={barNumber}
                    onChange={(e) => {
                      setBarNumber(e.target.value);
                      if (!barTouched) setBarTouched(true);
                    }}
                    onBlur={() => setBarTouched(true)}
                    minLength={4}
                    maxLength={40}
                    pattern={BAR_ENROLLMENT_HTML_PATTERN}
                    title="4–40 characters: letters and numbers with optional '/', '-', or space separators, and at least one digit (e.g., D/1234/2022)"
                    placeholder="e.g., D/1234/2022 or MAH-1234-2020"
                    className={`w-full p-3 border rounded-lg font-mono focus:ring-2 focus:ring-primary focus:border-primary ${
                      barTouched && barNumber.trim()
                        ? validateEnrollmentNumber(barNumber).valid
                          ? "border-emerald-500 bg-emerald-50/20"
                          : "border-red-400 bg-red-50/20"
                        : "border-gray-300"
                    }`}
                    required
                  />
                  {barTouched && barNumber.trim() && !validateEnrollmentNumber(barNumber).valid ? (
                    <p className="text-xs text-red-600 mt-1.5 flex items-start gap-1">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{validateEnrollmentNumber(barNumber).error}</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-gray-500 mt-1.5">
                      4–40 chars, letters & numbers with optional <code className="bg-gray-100 px-1 rounded">/</code>, <code className="bg-gray-100 px-1 rounded">-</code>, or space (min 1 digit). Ex: <span className="font-mono">D/1234/2022</span>, <span className="font-mono">UP/4589/2021</span>, <span className="font-mono">KAR-1024-2019</span>
                    </p>
                  )}
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Qualifications (Comma separated)</label>
                  <input type="text" value={qualifications} onChange={(e) => setQualifications(e.target.value)} placeholder="e.g., LL.B., LL.M., B.A. LL.B." className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" required />
                </div>
              </div>
            </div>

            {/* Document Upload Section */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2 mb-4">
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" /> Credentials & Verification Documents
                </h2>
                <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full font-semibold flex items-center gap-1 self-start sm:self-auto">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Secure 256-Bit Verification
                </span>
              </div>

              <p className="text-xs text-gray-500 mb-4">
                Please attach official credentials to expedite your bar verification and onboarding. Accepted formats: PDF, PNG, JPG (max 15MB each).
              </p>

              {/* Category Selector & Upload Trigger */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Select Document Type to Attach
                    </label>
                    <select
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value)}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-primary focus:border-primary font-medium text-slate-800"
                    >
                      <option>Bar Council ID / State Bar License</option>
                      <option>Certificate of Practice (COP)</option>
                      <option>Degree Certificate (LL.B. / LL.M. / J.D.)</option>
                      <option>Government Issued Identity Proof (Aadhaar / Passport)</option>
                      <option>Firm Association / Empanelment Letter</option>
                      <option>Other Supporting Credential</option>
                    </select>
                  </div>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="lawyer-doc-upload"
                    />
                    <label
                      htmlFor="lawyer-doc-upload"
                      className="btn-primary w-full py-2.5 px-4 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:opacity-95 transition"
                    >
                      <Plus className="h-4 w-4 text-gold" /> Choose & Attach File
                    </label>
                  </div>
                </div>
              </div>

              {/* Drag/Drop Box Fallback */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 hover:border-primary rounded-xl p-6 text-center bg-white hover:bg-blue-50/30 transition-all cursor-pointer mb-5 group"
              >
                <Upload className="h-8 w-8 text-gray-400 group-hover:text-primary mx-auto mb-2 transition-colors" />
                <p className="text-sm text-slate-800 font-semibold mb-0.5">Click to browse or drop documents here</p>
                <p className="text-xs text-gray-500">Currently tagged under: <span className="font-bold text-primary">{docCategory}</span></p>
              </div>

              {/* Uploaded Documents List */}
              {documents.length > 0 && (
                <div className="space-y-2 mb-6">
                  <div className="flex items-center justify-between text-xs font-bold text-gray-700 px-1">
                    <span>Attached Documents ({documents.length})</span>
                    <span className="text-gray-400">Ready for review submission</span>
                  </div>
                  <div className="card divide-y divide-gray-100 border border-gray-200 overflow-hidden">
                    {documents.map((doc, idx) => (
                      <div key={idx} className="p-3.5 flex items-center justify-between gap-3 bg-white hover:bg-blue-50/40 transition-colors">
                        <div 
                          className="flex items-center gap-3 min-w-0 cursor-pointer flex-1"
                          onClick={() => doc.url && setPreviewDoc(doc)}
                        >
                          <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-primary flex items-center justify-center shrink-0">
                            <FileText className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs sm:text-sm text-slate-900 truncate hover:text-primary transition">{doc.name}</p>
                            <div className="flex items-center gap-2 text-[11px] text-gray-500">
                              <span className="font-semibold text-primary">{doc.type}</span>
                              <span>•</span>
                              <span>{doc.size}</span>
                              <span>•</span>
                              <span>{doc.uploaded_at}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {doc.url && (
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="p-1.5 text-primary hover:bg-blue-100 rounded-md transition flex items-center gap-1 text-xs font-semibold"
                              title="Click to Open and Inspect Document"
                            >
                              <Eye className="h-4 w-4" /> Open
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeDoc(idx)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition"
                            title="Remove Document"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg text-sm text-blue-800">
              By submitting this form, you agree to our verification process. You will not be listed as a verified professional on the platform until manual verification is complete.
            </div>

            <button type="submit" disabled={loading} className="w-full btn-primary py-4 text-lg shadow-md flex items-center justify-center gap-2">
              {loading ? (
                <span>Submitting Credentials...</span>
              ) : (
                <span>Submit Application & Verification Documents</span>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Document Inspection & Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6 backdrop-blur-sm">
          <div className="card max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl bg-white border border-gray-200 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 bg-slate-50 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-primary flex items-center justify-center shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">{previewDoc.name}</h3>
                  <p className="text-[11px] text-primary font-semibold">{previewDoc.type} • {previewDoc.size}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {previewDoc.url && (
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline text-xs py-1 px-3 flex items-center gap-1.5 bg-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Full Window
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 text-gray-400 hover:text-slate-800 rounded-lg"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 bg-slate-100 flex items-center justify-center min-h-[350px]">
              {previewDoc.url ? (
                previewDoc.url.startsWith("data:application/pdf") || previewDoc.name.toLowerCase().endsWith(".pdf") ? (
                  <iframe
                    src={previewDoc.url}
                    title={previewDoc.name}
                    className="w-full h-[550px] rounded-lg border border-gray-300 bg-white"
                  />
                ) : (
                  <img
                    src={previewDoc.url}
                    alt={previewDoc.name}
                    className="max-h-[65vh] max-w-full object-contain rounded-lg border shadow-sm bg-white"
                  />
                )
              ) : (
                <div className="p-8 text-center text-gray-500">
                  <FileText className="h-12 w-12 mx-auto text-gray-400 mb-2" />
                  <p className="text-sm font-bold">Document Attached</p>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-gray-200 bg-white flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="btn-outline text-xs py-1.5 px-4"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


