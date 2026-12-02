"use client";
import API_BASE from "@/lib/api";

import Link from "next/link";
import { Scale, Mail, Lock, User, Phone, CheckCircle2, ShieldCheck, AlertCircle, RefreshCw, KeyRound, Check, Eye, EyeOff } from "lucide-react";
import { useState, useEffect } from "react";

export default function RegisterPage() {
  const [isSuccess, setIsSuccess] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isEmailVerified) {
      setError("Please verify your email address with OTP first before submitting.");
      const elem = document.getElementById("email-verification-section");
      elem?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email: email,
          phone: phone,
          password: password,
          role: "client"
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Registration failed");
      }

      const data = await response.json();
      setNotifInfo(data.notifications?.client || null);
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
        <div className="card p-8 md:p-12 max-w-md w-full text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-green-600" />
          </div>
          <h1 className="text-3xl font-serif font-bold text-slate-900 mb-4">Registration Complete</h1>
          <p className="text-gray-600 mb-8">
            Your account has been successfully created. You can now log in to access the dashboard.
          </p>
          <Link href="/auth/login" className="btn-primary w-full inline-block text-center">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center p-4 py-16">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center justify-center mb-6">
            <Scale className="h-10 w-10 text-gold" />
          </Link>
          <h1 className="text-3xl font-serif font-bold text-slate-900">Create an Account</h1>
          <p className="text-gray-600 mt-2">Join THE LAW GO to access legal resources</p>
        </div>

        <div className="card p-8">
          {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4">{error}</div>}
          
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input 
                  type="text" 
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" 
                  placeholder="Enter your full name"
                  required
                />
              </div>
            </div>

            <div id="email-verification-section" className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-gray-700">Email Address</label>
                {isEmailVerified ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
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

              {/* Email OTP Input & Verification Box */}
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
              <label className="block text-sm font-medium text-gray-700 mb-2">Mobile Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input 
                  type="tel" 
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" 
                  placeholder="+91 98765 43210" 
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input 
                    type={showPassword ? "text" : "password"} 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" 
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
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input 
                    type={showConfirmPassword ? "text" : "password"} 
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary" 
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    title={showConfirmPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 pb-4">
              <label className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" required />
                <span className="text-sm text-gray-600">
                  I agree to the <a href="#" className="text-primary hover:underline">Terms of Service</a> and <a href="#" className="text-primary hover:underline">Privacy Policy</a>
                </span>
              </label>
            </div>

            <button type="submit" disabled={loading} className="w-full btn-primary">
              {loading ? "Registering..." : "Register Account"}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link href="/auth/login" className="font-bold text-primary hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}


