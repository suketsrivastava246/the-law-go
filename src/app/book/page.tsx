"use client";
import API_BASE from "@/lib/api";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, ChevronRight, Calendar, Clock, Video, Phone, MessageSquare, AlertCircle, UserCheck, CreditCard } from "lucide-react";
import { fetchAPI } from "@/lib/api";

function BookingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedLawyerId = searchParams.get("lawyer") || "";

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [lawyers, setLawyers] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const getTodayLocalStr = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  const todayLocalStr = getTodayLocalStr();

  // Form State
  const [specialization, setSpecialization] = useState("Family & Marriage Law");
  const [lawyerId, setLawyerId] = useState(preselectedLawyerId);
  const [consultationType, setConsultationType] = useState("Video Call");
  const [date, setDate] = useState(() => getTodayLocalStr());
  const [timeSlot, setTimeSlot] = useState("");
  const [briefSubject, setBriefSubject] = useState("");

  const isValidClockTime = (val: string) => {
    const cleaned = val.trim().replace(/\s+/g, " ");
    const m12 = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
    if (m12) {
      const h = parseInt(m12[1], 10);
      const min = m12[2] ? parseInt(m12[2], 10) : 0;
      return h >= 1 && h <= 12 && min >= 0 && min <= 59;
    }
    const m24 = cleaned.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) {
      const h = parseInt(m24[1], 10);
      const min = parseInt(m24[2], 10);
      return h >= 0 && h <= 23 && min >= 0 && min <= 59;
    }
    return false;
  };

  const formatTime12h = (val: string) => {
    const trimmed = val.trim().replace(/\s+/g, " ");
    const m12 = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
    if (m12) {
      const h = parseInt(m12[1], 10);
      const min = m12[2] ? parseInt(m12[2], 10) : 0;
      return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")} ${m12[3].toUpperCase()}`;
    }
    const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return trimmed;
    const h24 = parseInt(match[1], 10);
    const mins = match[2];
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${mins} ${period}`;
  };
  const [detailedDescription, setDetailedDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState<number>(60);

  useEffect(() => {
    // 1. Fetch live lawyers
    fetchAPI("/lawyers")
      .then((data) => {
        if (data) {
          setLawyers(data);
          if (preselectedLawyerId) {
            const found = data.find((l: any) => l.id.toString() === preselectedLawyerId);
            if (found) {
              setSpecialization(found.specialization);
              setLawyerId(found.id.toString());
            }
          }
        }
      })
      .catch((err) => console.error(err));

    // 2. Check if logged in
    const token = localStorage.getItem("token");
    if (token) {
      fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((userData) => setUser(userData))
        .catch(() => setUser(null));
    }
  }, [preselectedLawyerId]);

  const selectedLawyerObj = lawyers.find((l) => l.id.toString() === lawyerId);

  const nextStep = () => {
    setErrorMsg("");
    if (step === 2) {
      if (!date || date < todayLocalStr) {
        setErrorMsg(
          "Cannot book a consultation for a previous date. Please select today or a future date."
        );
        return;
      }
      if (!isValidClockTime(timeSlot)) {
        setErrorMsg(
          "Please write a valid consultation time (for example: 05:30 PM, 10:15 AM, or 17:30)."
        );
        return;
      }
    }
    setStep((prev) => Math.min(prev + 1, 4));
  };
  const prevStep = () => {
    setErrorMsg("");
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const proceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const token = localStorage.getItem("token");
    if (!token) {
      setErrorMsg("Please sign in to proceed to payment and confirm your consultation.");
      return;
    }

    setLoading(true);
    const hourlyFee = selectedLawyerObj?.fee_per_hour || 150;
    const feeAmount = Math.round((hourlyFee * durationMinutes) / 60);

    const draftBooking = {
      specialization,
      lawyer_id: selectedLawyerObj ? selectedLawyerObj.id : null,
      lawyer_name: selectedLawyerObj?.user?.full_name || "Assigned Certified Specialist",
      lawyer_bar_number: selectedLawyerObj?.bar_number || "",
      consultation_type: consultationType,
      date,
      time_slot: formatTime12h(timeSlot),
      duration_minutes: durationMinutes,
      brief_subject: briefSubject || "General Legal Consultation",
      detailed_description: detailedDescription || "Consultation requested via THE LAW GO platform.",
      fee_amount: feeAmount,
    };

    try {
      sessionStorage.setItem("pending_consultation_booking", JSON.stringify(draftBooking));
      router.push("/payment");
    } catch {
      setErrorMsg("Unable to open payment page. Please allow browser storage and try again.");
      setLoading(false);
    }
  };

  if (user?.role === "lawyer") {
    return (
      <div className="min-h-screen bg-ivory py-20 px-4 flex items-center justify-center">
        <div className="card p-8 md:p-10 max-w-md w-full text-center space-y-4">
          <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-serif font-bold text-slate-900">Practitioner Directory Restricted</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Advocate accounts cannot view or book other lawyers. Use your Practice Dashboard to schedule consultations with clients who have paid to you.
          </p>
          <Link href="/dashboard" className="btn-primary w-full block py-2.5 text-sm font-semibold">
            Return to Practice Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-ivory min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-serif font-bold text-slate-900">Book a Consultation</h1>
          <p className="text-gray-600 mt-2 text-sm">Follow the 4-step process to schedule your appointment.</p>
        </div>

        {/* Progress Bar */}
        <div className="flex items-center justify-between mb-8 relative">
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-gray-200 -z-10"></div>
          <div 
            className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-primary -z-10 transition-all duration-300" 
            style={{ width: `${((step - 1) / 3) * 100}%` }}
          ></div>
          
          {[1, 2, 3, 4].map((i) => (
            <div 
              key={i} 
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-4 border-ivory transition-colors ${
                step >= i ? 'bg-primary text-white' : 'bg-gray-200 text-gray-500'
              }`}
            >
              {step > i ? <CheckCircle2 className="h-5 w-5" /> : i}
            </div>
          ))}
        </div>

        {/* Auth status alert if not logged in */}
        {!user && (
          <div className="mb-6 bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2 text-blue-900">
              <AlertCircle className="h-5 w-5 text-primary shrink-0" />
              <span>You are booking as a guest. Log in to save to your dashboard account:</span>
            </div>
            <Link
              href="/auth/login"
              className="bg-primary hover:bg-primary-dark text-white text-xs font-semibold px-3 py-1.5 rounded-lg shrink-0 flex items-center gap-1.5 shadow-sm"
            >
              <UserCheck className="h-3.5 w-3.5 text-gold" /> Sign In
            </Link>
          </div>
        )}

        <div className="card p-6 md:p-8">
          {errorMsg && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
              {errorMsg}
            </div>
          )}

          <form onSubmit={step === 4 ? proceedToPayment : (e) => { e.preventDefault(); nextStep(); }}>
            
            {/* Step 1: Select Professional */}
            {step === 1 && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold text-slate-900 border-b pb-2">Step 1: Select Legal Professional</h2>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Legal Specialization</label>
                  <select 
                    value={specialization} 
                    onChange={(e) => setSpecialization(e.target.value)} 
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-sm" 
                    required
                  >
                    <option>Family & Marriage Law</option>
                    <option>Corporate & Business Law</option>
                    <option>Criminal Law</option>
                    <option>Civil & Property Law</option>
                    <option>Cyber Crime</option>
                    <option>Taxation & Finance</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Select Verified Attorney</label>
                  <select 
                    value={lawyerId} 
                    onChange={(e) => setLawyerId(e.target.value)} 
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-sm"
                  >
                    <option value="">Any available certified attorney</option>
                    {lawyers.map((l) => (
                      <option key={l.id} value={l.id.toString()}>
                        {l.user?.full_name} — {l.specialization} (₹{l.fee_per_hour}/hr)
                      </option>
                    ))}
                  </select>
                  {selectedLawyerObj && (
                    <div className="mt-3 p-3 bg-blue-50/60 border border-blue-100 rounded-lg flex items-center gap-3 text-xs text-slate-700">
                      <div className="font-bold text-primary">{selectedLawyerObj.user?.full_name}</div>
                      <div>• {selectedLawyerObj.experience_years} yrs exp</div>
                      <div>• Bar #{selectedLawyerObj.bar_number}</div>
                      <div>• ₹{selectedLawyerObj.fee_per_hour}/hr</div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 2: Date & Time */}
            {step === 2 && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold text-slate-900 border-b pb-2">Step 2: Consultation Format & Time</h2>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Consultation Mode</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { name: "Video Call", icon: Video, desc: "Face-to-face HD Video" },
                      { name: "Voice Call", icon: Phone, desc: "Confidential phone audio" },
                      { name: "Secure Chat", icon: MessageSquare, desc: "Encrypted messaging" }
                    ].map((mode) => {
                      const Icon = mode.icon;
                      const active = consultationType === mode.name;
                      return (
                        <button
                          key={mode.name}
                          type="button"
                          onClick={() => setConsultationType(mode.name)}
                          className={`p-4 rounded-xl border text-left transition ${
                            active 
                              ? "border-primary bg-blue-50/80 ring-2 ring-primary/20" 
                              : "border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          <Icon className={`h-6 w-6 mb-2 ${active ? "text-primary" : "text-gray-500"}`} />
                          <p className="font-bold text-sm text-slate-900">{mode.name}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{mode.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Preferred Consultation Date</label>
                    <input 
                      type="date" 
                      min={todayLocalStr}
                      value={date} 
                      onChange={(e) => {
                        const val = e.target.value;
                        setDate(val);
                        if (val && val < todayLocalStr) {
                          setErrorMsg(
                            "Cannot book a consultation for a previous date. Please select today or a future date."
                          );
                        } else {
                          setErrorMsg("");
                        }
                      }} 
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-sm" 
                      required 
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Preferred Consultation Time (Write Manually)
                    </label>
                    <input
                      type="text"
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      placeholder="e.g., 05:30 PM or 11:15 AM"
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-sm"
                      required
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      Type any time you prefer (for example: 06:30 PM, 10:45 AM, or 18:30).
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Paid Consultation Duration
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { mins: 30, label: "30 Mins" },
                      { mins: 60, label: "60 Mins (1 Hr)" },
                      { mins: 120, label: "120 Mins (2 Hrs)" }
                    ].map((opt) => {
                      const hourlyFee = selectedLawyerObj?.fee_per_hour || 150;
                      const optFee = Math.round((hourlyFee * opt.mins) / 60);
                      const isActive = durationMinutes === opt.mins;
                      return (
                        <button
                          key={opt.mins}
                          type="button"
                          onClick={() => setDurationMinutes(opt.mins)}
                          className={`p-3 rounded-xl border text-left transition ${
                            isActive
                              ? "border-primary bg-blue-50/80 ring-2 ring-primary/20"
                              : "border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          <p className="font-bold text-sm text-slate-900">{opt.label}</p>
                          <p className="text-xs text-primary font-semibold mt-0.5">₹{optFee}</p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1.5">
                    Your call and encrypted chat are active for this paid duration and automatically disconnect once time expires.
                  </p>
                </div>
              </div>
            )}

            {/* Step 3: Details */}
            {step === 3 && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold text-slate-900 border-b pb-2">Step 3: Consultation Summary & Notes</h2>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Brief Matter Subject</label>
                  <input 
                    type="text" 
                    value={briefSubject} 
                    onChange={(e) => setBriefSubject(e.target.value)} 
                    placeholder="e.g., Commercial lease breach notice consultation" 
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-sm" 
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Background Context for Attorney</label>
                  <textarea 
                    rows={4} 
                    value={detailedDescription} 
                    onChange={(e) => setDetailedDescription(e.target.value)} 
                    placeholder="Describe key dates, contract references, or questions so the lawyer can prepare..." 
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-sm" 
                    required
                  ></textarea>
                  <p className="text-xs text-gray-400 mt-1">
                    Your notes are stored with confidential access safeguards.
                  </p>
                </div>
              </div>
            )}

            {/* Step 4: Confirm */}
            {step === 4 && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold text-slate-900 border-b pb-2">Step 4: Review & Finalize Booking</h2>
                
                <div className="bg-gray-50 border border-gray-200 p-6 rounded-xl space-y-3.5 text-sm">
                  <div className="flex justify-between border-b border-gray-200 pb-2">
                    <span className="text-gray-500">Selected Attorney</span>
                    <span className="font-bold text-slate-900">
                      {selectedLawyerObj ? selectedLawyerObj.user?.full_name : "Assigned Certified Specialist"}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200 pb-2">
                    <span className="text-gray-500">Specialization</span>
                    <span className="font-semibold text-primary">{specialization}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200 pb-2">
                    <span className="text-gray-500">Format</span>
                    <span className="font-medium text-slate-800">{consultationType}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200 pb-2">
                    <span className="text-gray-500">Date & Time</span>
                    <span className="font-medium text-slate-800">{date} at {formatTime12h(timeSlot)}</span>
                  </div>
                  <div className="flex justify-between border-b border-gray-200 pb-2">
                    <span className="text-gray-500">Paid Duration</span>
                    <span className="font-medium text-slate-800">{durationMinutes} Minutes</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-gray-700 font-bold">Consultation Fee Payable</span>
                    <span className="font-bold text-primary text-lg">
                      ₹{Math.round(((selectedLawyerObj ? selectedLawyerObj.fee_per_hour : 150) * durationMinutes) / 60)}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-xs text-gray-600 bg-blue-50/70 p-3 rounded-lg border border-blue-100">
                  <input type="checkbox" id="terms" className="mt-0.5" required defaultChecked />
                  <label htmlFor="terms">
                    I agree to the consultation booking terms and acknowledge that consultations provide legal opinion and analysis under professional conduct rules.
                  </label>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="mt-8 flex justify-between pt-6 border-t border-gray-200">
              {step > 1 ? (
                <button type="button" onClick={prevStep} className="btn-outline px-5 py-2.5 text-sm font-semibold">
                  Back
                </button>
              ) : <div></div>}
              
              <button 
                type="submit" 
                disabled={loading} 
                className="btn-primary flex items-center gap-2 px-6 py-2.5 text-sm font-semibold shadow-md"
              >
                {step === 4 ? (
                  <>
                    <CreditCard className="h-4 w-4" />
                    {loading
                      ? "Opening Payment Page..."
                      : `Proceed to Payment (₹${Math.round(((selectedLawyerObj ? selectedLawyerObj.fee_per_hour : 150) * durationMinutes) / 60)})`}
                  </>
                ) : (
                  <>
                    Next Step <ChevronRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-ivory flex items-center justify-center p-8">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    }>
      <BookingContent />
    </Suspense>
  );
}


