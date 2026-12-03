"use client";
import API_BASE from "@/lib/api";

import { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Calendar, Clock, Bookmark, MessageSquare, Settings, LogOut, 
  ChevronRight, User, ShieldCheck, Video, Phone, Plus, UserCheck, 
  AlertCircle, Briefcase, Edit3, Check, X, DollarSign, MapPin, Award,
  Camera, Upload, Trash2, FileText, Eye, ExternalLink, Download,
  CheckCircle2, Scale, RefreshCw, Lock, Mail
} from "lucide-react";
import { useRouter } from "next/navigation";
import { fetchAPI } from "@/lib/api";
import AdminPortal from "@/components/AdminPortal";
import SidebarPreferences from "@/components/SidebarPreferences";
import { useUILanguage } from "@/lib/uiLanguage";

export default function UserDashboard() {
  const { t } = useUILanguage();
  const [user, setUser] = useState<any>(null);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Lawyer Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [lawyerProfile, setLawyerProfile] = useState<any>(null);
  const [dashboardDocPreview, setDashboardDocPreview] = useState<any | null>(null);
  const [newDocCategory, setNewDocCategory] = useState("Bar Council ID / License");
  const [editFormData, setEditFormData] = useState<any>({
    fee_per_hour: 0,
    specialization: "",
    experience_years: 0,
    location: "",
    phone: "",
    qualifications: "",
    about: "",
    languages: "",
    avatar_url: "",
    documents: []
  });
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Client Profile State (no photo until user uploads one)
  const [isEditingClientPhoto, setIsEditingClientPhoto] = useState(false);
  const [clientPhotoUrl, setClientPhotoUrl] = useState("");
  const [clientFullName, setClientFullName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [savingClientPhoto, setSavingClientPhoto] = useState(false);

  // Real Legal Practice Resources preview & Notifications
  const [practiceResources, setPracticeResources] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);

  const getTodayLocalStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const todayLocalStr = getTodayLocalStr();

  // Lawyer Booking Client State
  const [isBookingClient, setIsBookingClient] = useState(false);
  const [clientsList, setClientsList] = useState<any[]>([]);
  const [bookingFormData, setBookingFormData] = useState({
    client_id: 0,
    date: getTodayLocalStr(),
    time_slot: "",
    consultation_type: "Video Call",
    brief_subject: ""
  });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookingError, setBookingError] = useState("");

  // Lawyer Application Verification State
  const [checkingApproval, setCheckingApproval] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState("");

  const handleCheckApprovalStatus = async () => {
    setCheckingApproval(true);
    setStatusFeedback("");
    try {
      const userData = await fetchAPI("/auth/me");
      if (userData?.role === "lawyer") {
        const lId = userData.lawyer_id || (userData.lawyer_profile ? userData.lawyer_profile.id : null);
        let lData = userData.lawyer_profile;
        if (lId) {
          try {
            const fetched = await fetchAPI(`/lawyers/${lId}`);
            if (fetched) lData = fetched;
          } catch (e) {
            console.error("Failed to fetch lawyer by id", e);
          }
        }
        if (lData) {
          setLawyerProfile(lData);
          if (lData.is_verified) {
            setStatusFeedback("Congratulations! Your account has been approved by the administrator. Loading practice portal...");
            setTimeout(() => {
              window.location.reload();
            }, 900);
            return;
          }
        }
      }
      setStatusFeedback("Status checked: Your application is currently under process. Our administrative panel is reviewing your Bar credentials.");
    } catch (e) {
      console.error(e);
      setStatusFeedback("Failed to refresh status. Please try again in a few moments.");
    } finally {
      setCheckingApproval(false);
    }
  };

  useEffect(() => {
    const loadDashboard = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const userData = await fetchAPI("/auth/me");
        setUser(userData);
        if (userData?.avatar_url) {
          setClientPhotoUrl(userData.avatar_url);
        }

        if (userData?.role === "lawyer") {
          const lId = userData.lawyer_id || (userData.lawyer_profile ? userData.lawyer_profile.id : null);
          let lData = userData.lawyer_profile;
          if (lId) {
            try {
              const fetched = await fetchAPI(`/lawyers/${lId}`);
              if (fetched) lData = fetched;
            } catch (e) {
              console.error("Failed to fetch lawyer by id", e);
            }
          }
          if (lData) {
            setLawyerProfile(lData);
            setEditFormData({
              fee_per_hour: lData.fee_per_hour ?? 0,
              specialization: lData.specialization || "",
              experience_years: lData.experience_years ?? 0,
              location: lData.location || "",
              phone: lData.phone || lData.user?.phone || userData.phone || "",
              qualifications: lData.qualifications || "",
              about: lData.about || "",
              languages: lData.languages || "",
              avatar_url: lData.avatar_url || "",
              documents: lData.documents || []
            });
          }

          // Fetch ONLY paid clients for this lawyer (cannot book unpaid clients)
          const clList = await fetchAPI("/clients?paid_for_lawyer=true");
          if (clList) {
            setClientsList(clList);
            if (clList.length > 0) {
              setBookingFormData((prev) => ({ ...prev, client_id: prev.client_id || clList[0].id }));
            }
          }
        }

        const [apps, resList, notifList] = await Promise.all([
          fetchAPI("/appointments/me"),
          fetchAPI("/resources/"),
          fetchAPI("/notifications"),
        ]);
        if (apps) setAppointments(apps);
        if (Array.isArray(resList)) setPracticeResources(resList.slice(0, 2));
        if (Array.isArray(notifList)) setNotifications(notifList);
      } catch (err) {
        console.error("Failed to load dashboard data", err);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.dispatchEvent(new Event("storage"));
    router.push("/");
  };

  const openClientProfileModal = () => {
    setClientPhotoUrl(user?.avatar_url || "");
    setClientFullName(user?.full_name || "");
    setClientPhone(user?.phone || "");
    setIsEditingClientPhoto(true);
  };

  const handleSaveClientPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingClientPhoto(true);
    try {
      const updated = await fetchAPI("/auth/me", {
        method: "PUT",
        body: JSON.stringify({
          avatar_url: clientPhotoUrl,
          full_name: clientFullName,
          phone: clientPhone,
        }),
      });
      if (updated) {
        setUser((prev: any) => ({
          ...prev,
          avatar_url: updated.avatar_url || "",
          full_name: updated.full_name || prev.full_name,
          phone: updated.phone ?? prev.phone,
        }));
        setIsEditingClientPhoto(false);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to update profile.");
    } finally {
      setSavingClientPhoto(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveLoading(true);
    try {
      const lId = user?.lawyer_id || lawyerProfile?.id || 1;
      const res = await fetchAPI(`/lawyers/${lId}`, {
        method: "PUT",
        body: JSON.stringify(editFormData)
      });
      if (res) {
        setLawyerProfile((prev: any) => ({ ...prev, ...editFormData }));
        setSaveSuccess(true);
        setTimeout(() => {
          setSaveSuccess(false);
          setIsEditingProfile(false);
        }, 1200);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to update profile. Please try again.");
    } finally {
      setSaveLoading(false);
    }
  };

  const formatCustomTime = (val: string) => {
    const trimmed = val.trim();
    const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return trimmed;
    const h24 = parseInt(match[1], 10);
    const mins = match[2];
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${mins} ${period}`;
  };

  const handleScheduleClientBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError("");

    if (!bookingFormData.date || bookingFormData.date < todayLocalStr) {
      setBookingError("Cannot schedule a consultation for a previous date. Choose today or a future date.");
      return;
    }

    setBookingLoading(true);
    try {
      const newApp = await fetchAPI("/appointments/", {
        method: "POST",
        body: JSON.stringify({
          client_id: bookingFormData.client_id,
          specialization: editFormData.specialization || "Legal Advisory",
          consultation_type: bookingFormData.consultation_type,
          date: bookingFormData.date,
          time_slot: formatCustomTime(bookingFormData.time_slot),
          brief_subject: bookingFormData.brief_subject,
          detailed_description: "Appointment confirmed and booked by attorney."
        })
      });

      if (newApp) {
        const apps = await fetchAPI("/appointments/me");
        if (apps) setAppointments(apps);
        setBookingSuccess(true);
        setTimeout(() => {
          setBookingSuccess(false);
          setIsBookingClient(false);
        }, 1200);
      }
    } catch (err: any) {
      console.error(err);
      setBookingError(err?.message || "Failed to schedule appointment.");
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-8">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Loading your secure legal dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-4">
        <div className="card p-8 md:p-10 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-blue-100 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-slate-900 mb-2">Access Your Dashboard</h2>
          <p className="text-gray-600 text-sm mb-6">
            Please log in with your client or attorney account to review scheduled consultations and confidential communications.
          </p>
          <div className="space-y-3">
            <Link href="/auth/login" className="btn-primary w-full block py-2.5 text-sm font-semibold text-center">
              Enter Email & Password
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // If user is Admin, render the complete Admin Control Portal directly inside this page!
  if (user?.role === "admin") {
    return <AdminPortal />;
  }

  // If user is Lawyer and account is NOT yet approved/verified by an administrator:
  if (user?.role === "lawyer" && (!lawyerProfile || !lawyerProfile.is_verified)) {
    const documents = lawyerProfile?.documents || [];
    const rawName = lawyerProfile?.full_name || user.full_name || "Practitioner";
    const displayName = rawName.replace(/^Adv\.?\s+/i, "");

    return (
      <div className="min-h-screen bg-ivory py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-6">
          
          {/* Top Header Card */}
          <div className="card p-8 md:p-10 border border-gray-200 shadow-sm text-center relative overflow-hidden bg-white">
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-400 via-gold to-amber-500" />
            
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 mx-auto flex items-center justify-center mb-5 shadow-xs">
              <Clock className="h-8 w-8 animate-pulse text-amber-600" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200 mb-3">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
              <span>Under Administrative Review</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
              Your Application is Under Process
            </h1>
            
            <p className="text-gray-600 text-sm max-w-xl mx-auto mt-2 leading-relaxed">
              Welcome, <strong className="text-slate-900">Adv. {displayName}</strong>. Your practitioner registration has been received. Our administrative compliance panel must verify your Bar Council registration and credentials before your practice portal is activated.
            </p>

            {statusFeedback && (
              <div className="mt-4 p-3 bg-blue-50 border border-blue-200 text-blue-900 text-xs rounded-xl font-medium flex items-center justify-center gap-2 max-w-lg mx-auto">
                <AlertCircle className="h-4 w-4 text-primary shrink-0" />
                <span>{statusFeedback}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={handleCheckApprovalStatus}
                disabled={checkingApproval}
                className="btn-primary text-xs py-2.5 px-5 font-semibold flex items-center gap-2 shadow-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checkingApproval ? "animate-spin" : ""}`} />
                {checkingApproval ? "Checking Status..." : "Refresh Approval Status"}
              </button>
              
              <button
                type="button"
                onClick={handleLogout}
                className="btn-outline text-xs py-2.5 px-4 font-semibold flex items-center gap-1.5"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          </div>

          {/* Verification Process Stepper */}
          <div className="card p-6 border border-gray-200 shadow-sm bg-white space-y-4">
            <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider text-primary flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-gold" /> Onboarding & Verification Progress
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {/* Step 1 */}
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 relative">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                    <Check className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-xs font-bold text-emerald-900">Step 1: Submitted</span>
                </div>
                <h4 className="font-bold text-slate-900 text-xs">Profile & Mobile Verified</h4>
                <p className="text-[11px] text-gray-600 mt-1 leading-relaxed">
                  Application submitted and mobile OTP authentication confirmed.
                </p>
                <span className="inline-block mt-2 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                  Completed
                </span>
              </div>

              {/* Step 2 */}
              <div className="p-4 rounded-xl border-2 border-amber-300 bg-amber-50/80 shadow-xs relative">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-xs shrink-0 animate-pulse">
                    <Clock className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-xs font-bold text-amber-950">Step 2: In Process</span>
                </div>
                <h4 className="font-bold text-slate-900 text-xs">Bar License & Admin Review</h4>
                <p className="text-[11px] text-gray-700 mt-1 leading-relaxed">
                  Administrator is currently reviewing your Bar Council ID and submitted credentials.
                </p>
                <span className="inline-block mt-2 text-[10px] font-bold text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded-full">
                  Under Admin Review
                </span>
              </div>

              {/* Step 3 */}
              <div className="p-4 rounded-xl border border-gray-200 bg-gray-50 opacity-80 relative">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-full bg-gray-300 text-gray-600 flex items-center justify-center font-bold text-xs shrink-0">
                    <Lock className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-xs font-bold text-gray-600">Step 3: Activation</span>
                </div>
                <h4 className="font-bold text-slate-900 text-xs">Practice Portal Access</h4>
                <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                  Client bookings, direct consultations, rates, and secure chat will unlock upon approval.
                </p>
                <span className="inline-block mt-2 text-[10px] font-bold text-gray-600 bg-gray-200 px-2 py-0.5 rounded-full">
                  Pending Approval
                </span>
              </div>
            </div>
          </div>

          {/* Submitted Information Card */}
          <div className="card p-6 border border-gray-200 shadow-sm bg-white space-y-4">
            <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider text-primary flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-gold" /> Submitted Application Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-500 block">Practitioner Name</span>
                <span className="font-bold text-slate-900 text-sm">Adv. {displayName}</span>
              </div>

              <div className="p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-500 block">Bar Council / Registration Number</span>
                <span className="font-bold text-slate-900 font-mono text-sm">{lawyerProfile?.bar_number || "Under Review"}</span>
              </div>

              <div className="p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-500 block">Primary Specialization</span>
                <span className="font-bold text-slate-900">{lawyerProfile?.specialization || "General Law Practice"}</span>
              </div>

              <div className="p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-500 block">Registered Email & Phone</span>
                <span className="font-bold text-slate-900">{user.email} • {lawyerProfile?.phone || user.phone || "—"}</span>
              </div>
            </div>

            {/* Submitted Documents List with Preview */}
            <div className="pt-3 border-t border-gray-100">
              <h4 className="text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-primary" /> Verification Documents Submitted ({documents.length})
              </h4>

              {documents.length === 0 ? (
                <p className="text-xs text-gray-500 italic bg-gray-50 p-3 rounded-lg">
                  No documents were uploaded during registration. The administrative panel may request Bar proof before activating your account.
                </p>
              ) : (
                <div className="space-y-2">
                  {documents.map((doc: any, index: number) => (
                    <div 
                      key={index}
                      className="flex items-center justify-between p-3 bg-slate-50 border border-gray-200 rounded-xl"
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 text-primary flex items-center justify-center shrink-0">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-xs truncate">{doc.name}</p>
                          <p className="text-[11px] text-gray-500">{doc.type || "Bar Credential"}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                          Under Review
                        </span>
                        {doc.url && (
                          <button
                            type="button"
                            onClick={() => setDashboardDocPreview(doc)}
                            className="bg-white hover:bg-gray-100 text-primary text-xs font-semibold py-1 px-2.5 rounded-lg border border-gray-300 flex items-center gap-1 transition shadow-xs"
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Help & Support note */}
            <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl text-blue-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-bold flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-primary" /> Questions about your verification?
                </p>
                <p className="text-[11px] text-blue-700 mt-0.5">
                  Our compliance support team is available at <span className="font-semibold">support@thelawgo.com</span>.
                </p>
              </div>
              <a
                href="mailto:support@thelawgo.com?subject=Lawyer Verification Inquiry"
                className="btn-outline text-xs py-1.5 px-3 self-start sm:self-auto bg-white border-blue-300 text-primary hover:bg-blue-50"
              >
                Email Support Desk
              </a>
            </div>
          </div>

        </div>

        {/* Re-use Document Viewer Modal if lawyer clicks View on their submitted document */}
        {dashboardDocPreview && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-hidden">
            <div className="bg-white w-full max-w-4xl max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-300">
              <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-3 min-w-0 pr-4">
                  <div className="w-9 h-9 rounded-lg bg-gold/20 border border-gold/40 text-gold flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5 text-gold" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm truncate">{dashboardDocPreview.name}</h3>
                    <p className="text-[11px] text-gray-400">{dashboardDocPreview.type || "Document Preview"}</p>
                  </div>
                </div>
                <button
                  onClick={() => setDashboardDocPreview(null)}
                  className="p-1.5 text-gray-400 hover:text-white rounded-lg transition"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-auto p-4 bg-slate-100 flex items-center justify-center min-h-[400px]">
                {dashboardDocPreview.url ? (
                  dashboardDocPreview.url.startsWith("data:application/pdf") || dashboardDocPreview.name?.toLowerCase().endsWith(".pdf") ? (
                    <iframe src={dashboardDocPreview.url} title={dashboardDocPreview.name} className="w-full h-full min-h-[500px] border-0 rounded-lg bg-white" />
                  ) : (
                    <img src={dashboardDocPreview.url} alt={dashboardDocPreview.name} className="max-h-[65vh] object-contain rounded-lg shadow-sm bg-white" />
                  )
                ) : (
                  <div className="text-center p-8 bg-white rounded-xl shadow-xs">
                    <FileText className="h-10 w-10 text-gray-400 mx-auto mb-2" />
                    <p className="text-xs text-gray-600 font-semibold">{dashboardDocPreview.name}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const upcomingAppointment = appointments.find((a) => a.status === "confirmed" || a.status === "pending");

  return (
    <div className="bg-ivory min-h-screen flex flex-col md:flex-row">
      
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-r border-gray-200 shrink-0 flex flex-col justify-between">
        <div>
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-primary text-gold rounded-xl flex items-center justify-center font-bold text-lg shadow-sm overflow-hidden shrink-0">
              {(lawyerProfile?.avatar_url || editFormData.avatar_url || user.avatar_url) ? (
                <img 
                  src={lawyerProfile?.avatar_url || editFormData.avatar_url || user.avatar_url} 
                  alt={user.full_name} 
                  className="w-full h-full object-cover"
                />
              ) : (
                user.full_name?.split(" ").map((n: string) => n[0]).join("") || "U"
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 leading-tight truncate">{user.full_name}</h2>
              <span className="inline-block uppercase text-[10px] font-bold px-2 py-0.5 mt-1 rounded bg-blue-50 text-primary border border-blue-200">
                {user.role} Account
              </span>
              {user.role !== "lawyer" && (
                <button
                  type="button"
                  onClick={openClientProfileModal}
                  className="block mt-1 text-[11px] font-semibold text-primary hover:underline"
                >
                  {user.avatar_url ? "Change Photo" : "+ Add Profile Photo"}
                </button>
              )}
            </div>
          </div>
        </div>
        
        <nav className="p-4 space-y-1">
          <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2.5 bg-blue-50 text-primary rounded-lg font-semibold text-sm">
            <User className="h-4 w-4" /> {t.dashboard.overview}
          </Link>
          <Link href="/dashboard/appointments" className="flex items-center justify-between px-3 py-2.5 text-gray-700 hover:bg-gray-50 hover:text-slate-900 rounded-lg font-medium text-sm transition-colors">
            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-gray-500" />
              <span>{t.dashboard.appointments}</span>
            </div>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2 py-0.5 rounded-full">
              {appointments.length}
            </span>
          </Link>
          <Link href="/dashboard/secure-chat" className="flex items-center justify-between px-3 py-2.5 text-gray-700 hover:bg-gray-50 hover:text-slate-900 rounded-lg font-medium text-sm transition-colors">
            <div className="flex items-center gap-3">
              <MessageSquare className="h-4 w-4 text-gray-500" />
              <span>{t.dashboard.secureChat}</span>
            </div>
            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              Live
            </span>
          </Link>
          <Link href="/dashboard/recordings" className="flex items-center justify-between px-3 py-2.5 text-gray-700 hover:bg-gray-50 hover:text-slate-900 rounded-lg font-medium text-sm transition-colors">
            <div className="flex items-center gap-3">
              <Video className="h-4 w-4 text-rose-500" />
              <span>Recordings</span>
            </div>
            <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              Call
            </span>
          </Link>
          {user.role === "admin" && (
            <Link href="/admin" className="flex items-center gap-3 px-3 py-2.5 bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 rounded-lg font-bold text-sm transition-colors mt-2">
              <ShieldCheck className="h-4 w-4 text-amber-600" /> Admin Control Portal
            </Link>
          )}
          {user.role === "lawyer" ? (
            <button
              type="button"
              onClick={() => setIsEditingProfile(true)}
              className="w-full flex items-center gap-3 px-3 py-2.5 bg-blue-50 text-primary border border-blue-200 hover:bg-blue-100 rounded-lg font-bold text-sm transition-colors mt-2"
            >
              <Edit3 className="h-4 w-4 text-gold" /> Profile
            </button>
          ) : (
            <button
              type="button"
              onClick={openClientProfileModal}
              className="w-full flex items-center gap-3 px-3 py-2.5 bg-blue-50 text-primary border border-blue-200 hover:bg-blue-100 rounded-lg font-bold text-sm transition-colors mt-2"
            >
              <Edit3 className="h-4 w-4 text-gold" /> Profile
            </button>
          )}
        </nav>
        </div>

        <div className="p-4 border-t border-gray-200 mt-auto space-y-4 bg-white">
          <SidebarPreferences />
          <button 
            onClick={handleLogout}
            className="flex items-center gap-2.5 px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg font-semibold text-sm transition-colors w-full border-t border-gray-100 pt-3"
          >
            <LogOut className="h-4 w-4" /> {t.dashboard.signOut}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-8">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-serif font-bold text-slate-900">
                {t.dashboard.welcomeBack}, {user.full_name?.split(" ")[0]}!
              </h1>
              <p className="text-gray-600 text-sm mt-1">
                {user.role === "lawyer"
                  ? t.dashboard.lawyerSubtitle
                  : t.dashboard.clientSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {user.role === "lawyer" ? (
                <>
                  <Link
                    href={`/lawyers/${user.lawyer_id || 1}`}
                    className="btn-primary inline-flex items-center gap-2 text-xs sm:text-sm font-semibold py-2.5 px-4 shadow-sm"
                  >
                    <Briefcase className="h-4 w-4 text-gold" /> {t.dashboard.myPublicProfile}
                  </Link>
                  <button 
                    onClick={() => setIsBookingClient(true)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-2 text-xs sm:text-sm font-semibold py-2.5 px-4 rounded-xl shadow-sm transition"
                  >
                    <Calendar className="h-4 w-4" /> {t.dashboard.bookClientSession}
                  </button>
                </>
              ) : (
                <Link 
                  href="/book" 
                  className="btn-primary inline-flex items-center gap-2 text-sm font-semibold py-2.5 px-4 shrink-0 shadow-sm"
                >
                  <Plus className="h-4 w-4" /> {t.dashboard.bookNewConsultation}
                </Link>
              )}
            </div>
          </div>


          {/* Lawyer Quick Action & Profile Status Banner */}
          {user.role === "lawyer" && (
            <div className="card p-6 bg-gradient-to-r from-blue-900 to-primary text-white shadow-md border-0">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  {(lawyerProfile?.avatar_url || editFormData.avatar_url) ? (
                    <img 
                      src={lawyerProfile?.avatar_url || editFormData.avatar_url} 
                      alt={user.full_name} 
                      className="w-16 h-16 rounded-full object-cover border-2 border-gold/70 shadow-md shrink-0 bg-white/10"
                    />
                  ) : null}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full">
                        Active Bar Standing
                      </span>
                      <span className="text-blue-200 text-xs font-medium">Bar #{lawyerProfile?.bar_number || "Pending"}</span>
                    </div>
                    <h2 className="text-xl font-bold font-serif text-white">
                      {user.full_name} • {editFormData.specialization}
                    </h2>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-blue-100 pt-1">
                      <span className="flex items-center gap-1.5 font-bold text-gold text-sm">
                        ₹{editFormData.fee_per_hour} / hour
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Briefcase className="h-3.5 w-3.5 text-blue-300" /> {editFormData.experience_years} Years Exp.
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-blue-300" /> {editFormData.location}
                      </span>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* Upcoming Appointment Widget */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {user.role === "lawyer" ? "Next Scheduled Client Consultation" : "Next Upcoming Consultation"}
              </h2>
              <Link href="/dashboard/appointments" className="text-primary text-sm font-semibold hover:underline">
                View All ({appointments.length})
              </Link>
            </div>
            
            {upcomingAppointment ? (
              <div className="card p-6 border-l-4 border-l-primary shadow-sm hover:shadow-md transition">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center font-bold text-xl shrink-0 shadow-sm">
                      {user.role === "lawyer" 
                        ? (upcomingAppointment.client?.full_name?.charAt(0) || "C")
                        : (upcomingAppointment.lawyer?.full_name?.charAt(0) || "L")}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-slate-900 text-base">
                          {user.role === "lawyer" 
                            ? `Client: ${upcomingAppointment.client?.full_name || "Client"}` 
                            : (upcomingAppointment.lawyer?.full_name || "Assigned Legal Counsel")}
                        </h3>
                        <ShieldCheck className="h-4 w-4 text-green-600" />
                        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                          upcomingAppointment.status === "confirmed" 
                            ? "bg-green-100 text-green-800" 
                            : "bg-yellow-100 text-yellow-800"
                        }`}>
                          {upcomingAppointment.status}
                        </span>
                        {upcomingAppointment.payment_status === "paid" && (
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                            Paid ₹{upcomingAppointment.paid_amount || 0}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-primary mt-0.5">{upcomingAppointment.specialization}</p>
                      <p className="text-xs text-gray-500 mt-1 line-clamp-1">{upcomingAppointment.brief_subject}</p>
                      <div className="flex items-center gap-4 mt-3 text-xs font-semibold text-slate-700">
                        <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-primary" /> {upcomingAppointment.date}</span>
                        <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-primary" /> {upcomingAppointment.time_slot}</span>
                        <span className="flex items-center gap-1.5"><Video className="h-3.5 w-3.5 text-primary" /> {upcomingAppointment.consultation_type}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0">
                    {upcomingAppointment.is_time_over || upcomingAppointment.status === "completed" ? (
                      <>
                        <span className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold">
                          <Clock className="h-3.5 w-3.5" /> Time Ended
                        </span>
                        {user.role !== "lawyer" && (
                          <Link
                            href={upcomingAppointment.lawyer_id ? `/book?lawyer=${upcomingAppointment.lawyer_id}` : "/book"}
                            className="btn-primary py-2 px-4 text-xs text-center font-semibold rounded-lg shadow-sm"
                          >
                            Rebook Consultation
                          </Link>
                        )}
                      </>
                    ) : (
                      <Link 
                        href="/dashboard/secure-chat" 
                        className="btn-primary py-2.5 px-5 text-xs text-center font-semibold rounded-lg shadow-sm"
                      >
                        Open WhatsApp Chat
                      </Link>
                    )}
                    <Link 
                      href="/dashboard/appointments" 
                      className="btn-outline py-2 px-4 text-xs text-center font-semibold rounded-lg"
                    >
                      Manage Session
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card p-8 text-center bg-white border border-dashed border-gray-300">
                <Calendar className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-800">No scheduled consultations</h3>
                <p className="text-gray-500 text-xs mt-1 mb-5">
                  {user.role === "lawyer" 
                    ? "Schedule upcoming consultations with your retained clients directly from the portal."
                    : "Connect with verified attorneys for case evaluation or contract advisory."}
                </p>
                {user.role === "lawyer" ? (
                  <button 
                    onClick={() => setIsBookingClient(true)}
                    className="btn-primary inline-flex items-center gap-2 text-xs py-2 px-4 font-semibold"
                  >
                    <Plus className="h-4 w-4" /> Schedule Client Appointment
                  </button>
                ) : (
                  <Link href="/lawyers" className="btn-primary inline-flex items-center gap-2 text-xs py-2 px-4 font-semibold">
                    Browse Verified Lawyers
                  </Link>
                )}
              </div>
            )}
          </section>

          {/* Quick Shortcuts & Resources */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900">Privileged Client Communications</h2>
                <Link href="/dashboard/secure-chat" className="text-primary text-xs font-semibold hover:underline">Launch Chat</Link>
              </div>
              <div className="card divide-y divide-gray-100 border border-gray-200">
                <Link href="/dashboard/secure-chat" className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-sm shrink-0 border border-emerald-200">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                        WhatsApp Live Chat <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                      </p>
                      <p className="text-xs text-gray-500 truncate max-w-[240px] mt-0.5">
                        Privileged end-to-end encrypted consultations
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-gray-400 shrink-0" />
                </Link>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900">Legal Practice Resources</h2>
                <Link href="/resources" className="text-primary text-xs font-semibold hover:underline">All Library</Link>
              </div>
              <div className="card divide-y divide-gray-100 border border-gray-200">
                {practiceResources.length > 0 ? (
                  practiceResources.map((res) => (
                    <Link key={res.id} href={`/resources/${res.id}`} className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
                      <div className="min-w-0 pr-3">
                        <p className="font-bold text-sm text-slate-900 truncate">{res.title}</p>
                        <p className="text-xs text-gold font-semibold mt-0.5">
                          {res.category} • {res.page_count ? `${res.page_count} pages PDF` : res.read_time}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-gray-400 shrink-0" />
                    </Link>
                  ))
                ) : (
                  <Link href="/resources" className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
                    <div>
                      <p className="font-bold text-sm text-slate-900">Official Statutory Bare Acts & Guides</p>
                      <p className="text-xs text-gold font-semibold mt-0.5">Browse full PDF library</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-gray-400 shrink-0" />
                  </Link>
                )}
              </div>
            </div>
          </section>

          {/* Notifications Panel */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Recent Notifications</h2>
              <span className="text-xs font-semibold text-gray-500">
                {notifications.length} update{notifications.length === 1 ? "" : "s"}
              </span>
            </div>
            {notifications.length === 0 ? (
              <div className="card p-6 bg-white border border-dashed border-gray-300 text-center text-xs text-gray-500">
                Registration confirmations and consultation booking updates will appear here.
              </div>
            ) : (
              <div className="card divide-y divide-gray-100 border border-gray-200 bg-white">
                {notifications.slice(0, 5).map((n) => (
                  <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="font-bold text-sm text-slate-900">{n.title}</p>
                      <p className="text-xs text-gray-600">{n.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>
      </main>

      {/* ================= MODAL: LAWYER EDIT OWN PROFILE & FEES ================= */}
      {isEditingProfile && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-xl w-full p-6 md:p-8 max-h-[90vh] overflow-y-auto animate-scaleUp">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200">
              <div>
                <h3 className="text-xl font-serif font-bold text-slate-900">Edit Practitioner Profile & Rates</h3>
                <p className="text-xs text-gray-500 mt-0.5">Your public rates and credentials will update across the platform immediately.</p>
              </div>
              <button 
                onClick={() => setIsEditingProfile(false)}
                className="p-1.5 text-gray-400 hover:text-slate-900 rounded-lg hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {saveSuccess ? (
              <div className="py-12 text-center space-y-2">
                <div className="w-14 h-14 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                  <Check className="h-8 w-8" />
                </div>
                <h4 className="text-lg font-bold text-slate-900">Profile Updated Successfully!</h4>
                <p className="text-xs text-gray-600">Your new consultation fee and profile information have been saved.</p>
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-4 mt-6">
                
                {/* Profile Photo Option */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                    Profile Photo
                  </label>
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    {/* Photo Preview */}
                    <div className="relative w-20 h-20 rounded-full border-2 border-primary/30 overflow-hidden bg-slate-200 shrink-0 flex items-center justify-center shadow-inner">
                      {editFormData.avatar_url ? (
                        <img 
                          src={editFormData.avatar_url} 
                          alt="Advocate Profile Photo" 
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Camera className="w-8 h-8 text-slate-400" />
                      )}
                    </div>

                    {/* Upload Controls & URL input */}
                    <div className="flex-1 space-y-2 w-full">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* File Upload Button */}
                        <label className="cursor-pointer inline-flex items-center gap-1.5 bg-primary hover:bg-primary-dark text-white text-xs font-semibold px-3 py-2 rounded-lg transition shadow-xs">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload New Photo</span>
                          <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                if (file.size > 5 * 1024 * 1024) {
                                  alert("Image size should be less than 5MB");
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  setEditFormData({ ...editFormData, avatar_url: reader.result as string });
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                        </label>

                        {/* Remove Photo */}
                        {editFormData.avatar_url && (
                          <button
                            type="button"
                            onClick={() => setEditFormData({ ...editFormData, avatar_url: "" })}
                            className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800 hover:bg-red-50 border border-red-200 px-2.5 py-2 rounded-lg transition"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove Photo</span>
                          </button>
                        )}
                      </div>

                      {/* Or direct URL */}
                      <div>
                        <input 
                          type="url"
                          value={editFormData.avatar_url?.startsWith("data:") ? "" : editFormData.avatar_url}
                          onChange={(e) => setEditFormData({ ...editFormData, avatar_url: e.target.value })}
                          placeholder="Or paste an image link (https://...)"
                          className="input-field text-xs py-1.5 px-3 w-full"
                        />
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Supports JPG, PNG, WEBP files up to 5MB, or paste a direct image URL.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Fee Per Hour */}
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <label className="block text-xs font-bold text-amber-900 uppercase tracking-wider mb-1">
                    Consultation Fee (₹ / Hour)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 font-bold text-gray-500">₹</span>
                    <input 
                      type="number" 
                      min="50"
                      max="2000"
                      required
                      value={editFormData.fee_per_hour}
                      onChange={(e) => setEditFormData({ ...editFormData, fee_per_hour: Number(e.target.value) })}
                      className="input-field pl-8 font-bold text-slate-900 text-lg"
                    />
                  </div>
                  <p className="text-[11px] text-amber-800 mt-1">
                    This rate is displayed directly to prospective clients booking on the platform.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Specialization</label>
                    <input 
                      type="text" 
                      required
                      value={editFormData.specialization}
                      onChange={(e) => setEditFormData({ ...editFormData, specialization: e.target.value })}
                      className="input-field text-sm"
                      placeholder="e.g. Corporate Law & Securities"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Years of Experience</label>
                    <input 
                      type="number" 
                      min="1"
                      max="60"
                      required
                      value={editFormData.experience_years}
                      onChange={(e) => setEditFormData({ ...editFormData, experience_years: Number(e.target.value) })}
                      className="input-field text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Office Location / City</label>
                    <input 
                      type="text" 
                      required
                      value={editFormData.location}
                      onChange={(e) => setEditFormData({ ...editFormData, location: e.target.value })}
                      className="input-field text-sm"
                      placeholder="e.g. New York, NY"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                    <input 
                      type="text" 
                      value={editFormData.phone}
                      onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                      className="input-field text-sm"
                      placeholder="+1 212-555-0143"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Academic Qualifications</label>
                  <input 
                    type="text" 
                    value={editFormData.qualifications}
                    onChange={(e) => setEditFormData({ ...editFormData, qualifications: e.target.value })}
                    className="input-field text-sm"
                    placeholder="e.g. Juris Doctor (J.D.), Harvard Law School"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Languages Spoken</label>
                  <input 
                    type="text" 
                    value={editFormData.languages}
                    onChange={(e) => setEditFormData({ ...editFormData, languages: e.target.value })}
                    className="input-field text-sm"
                    placeholder="e.g. English, Spanish, French"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Professional Biography / Bio</label>
                  <textarea 
                    rows={3}
                    value={editFormData.about}
                    onChange={(e) => setEditFormData({ ...editFormData, about: e.target.value })}
                    className="input-field text-sm"
                    placeholder="Provide a summary of your legal background and practice highlights..."
                  />
                </div>

                {/* Verification Documents Section */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                        <FileText className="h-4 w-4 text-primary" /> Verification Documents & License
                      </h4>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        Upload your Bar Council ID, LL.B./LL.M. degree, or certificate of practice for official review.
                      </p>
                    </div>
                    <span className="text-xs font-bold text-primary bg-blue-100 px-2.5 py-0.5 rounded-full border border-blue-200">
                      {(editFormData.documents || []).length} attached
                    </span>
                  </div>

                  {/* Document list */}
                  {(editFormData.documents || []).length > 0 && (
                    <div className="space-y-2">
                      {editFormData.documents.map((doc: any, dIdx: number) => (
                        <div key={dIdx} className="bg-white border border-gray-200 rounded-lg p-3 flex items-center justify-between text-xs hover:border-primary transition shadow-xs">
                          <div 
                            className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
                            onClick={() => doc.url && setDashboardDocPreview(doc)}
                          >
                            <div className="w-8 h-8 rounded-lg bg-blue-50 text-primary flex items-center justify-center shrink-0">
                              <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate hover:text-primary transition">{doc.name}</p>
                              <p className="text-[10px] text-gray-500">
                                <span className="font-semibold text-primary">{doc.type}</span> • {doc.size || "1.2 MB"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {doc.url && (
                              <button
                                type="button"
                                onClick={() => setDashboardDocPreview(doc)}
                                className="p-1.5 text-primary hover:bg-blue-50 rounded-md transition flex items-center gap-1 text-xs font-semibold"
                                title="Open and Inspect Document"
                              >
                                <Eye className="h-3.5 w-3.5" /> Open
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const updated = editFormData.documents.filter((_: any, idx: number) => idx !== dIdx);
                                setEditFormData({ ...editFormData, documents: updated });
                              }}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition"
                              title="Remove"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Upload new document */}
                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200">
                    <select
                      value={newDocCategory}
                      onChange={(e) => setNewDocCategory(e.target.value)}
                      className="input-field text-xs sm:w-1/2"
                    >
                      <option>Bar Council ID / License</option>
                      <option>Degree Certificate (LL.B. / LL.M.)</option>
                      <option>Certificate of Practice (COP)</option>
                      <option>Government Identity Proof</option>
                    </select>

                    <label className="btn-outline text-xs py-2 px-3 flex items-center justify-center gap-1.5 cursor-pointer bg-white hover:bg-blue-50 shrink-0">
                      <Plus className="h-3.5 w-3.5 text-primary" /> Attach Document (PDF/Image)
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 10 * 1024 * 1024) {
                            alert("File exceeds 10MB limit. Please choose a smaller file.");
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => {
                            const dataUrl = reader.result as string;
                            const newDoc = {
                              name: file.name,
                              type: newDocCategory,
                              size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
                              url: dataUrl,
                              uploaded_at: new Date().toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              }),
                            };
                            setEditFormData({
                              ...editFormData,
                              documents: [...(editFormData.documents || []), newDoc],
                            });
                          };
                          reader.readAsDataURL(file);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200 flex justify-end gap-3">
                  <button 
                    type="button" 
                    onClick={() => setIsEditingProfile(false)}
                    className="btn-outline text-xs px-4 py-2.5"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    disabled={saveLoading}
                    className="btn-primary text-xs px-6 py-2.5 flex items-center gap-2"
                  >
                    {saveLoading ? "Saving Changes..." : "Save Profile & Rates"}
                  </button>
                </div>

              </form>
            )}

          </div>
        </div>
      )}

      {/* ================= MODAL: LAWYER BOOKING CLIENT APPOINTMENT ================= */}
      {isBookingClient && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-lg w-full p-6 md:p-8 animate-scaleUp">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200">
              <div>
                <h3 className="text-xl font-serif font-bold text-slate-900">Schedule Client Session</h3>
                <p className="text-xs text-gray-500 mt-0.5">Book a consultation directly into your calendar and notify the client.</p>
              </div>
              <button 
                onClick={() => setIsBookingClient(false)}
                className="p-1.5 text-gray-400 hover:text-slate-900 rounded-lg hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {bookingSuccess ? (
              <div className="py-10 text-center space-y-2">
                <div className="w-14 h-14 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                  <Check className="h-8 w-8" />
                </div>
                <h4 className="text-lg font-bold text-slate-900">Session Booked!</h4>
                <p className="text-xs text-gray-600">The consultation has been added to your calendar and client records.</p>
              </div>
            ) : (
              <form onSubmit={handleScheduleClientBooking} className="space-y-4 mt-6">
                {bookingError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-medium">
                    {bookingError}
                  </div>
                )}
                
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Select Paid Client
                  </label>
                  <select 
                    value={bookingFormData.client_id}
                    onChange={(e) => setBookingFormData({ ...bookingFormData, client_id: Number(e.target.value) })}
                    className="input-field text-sm"
                    required
                  >
                    {clientsList.length > 0 ? (
                      clientsList.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.full_name} ({c.email}) — Paid ₹{c.paid_amount || c.total_paid || 0}
                        </option>
                      ))
                    ) : (
                      <option value={0}>No paid clients available yet</option>
                    )}
                  </select>
                  {clientsList.length === 0 && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 mt-2">
                      You can only book consultations with clients who have already paid your consultation fee.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Consultation Topic / Subject</label>
                  <input 
                    type="text" 
                    required
                    value={bookingFormData.brief_subject}
                    onChange={(e) => setBookingFormData({ ...bookingFormData, brief_subject: e.target.value })}
                    className="input-field text-sm"
                    placeholder="e.g. Commercial Lease Final Addendum Review"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                    <input 
                      type="date" 
                      min={todayLocalStr}
                      required
                      value={bookingFormData.date}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBookingFormData({ ...bookingFormData, date: val });
                        if (val && val < todayLocalStr) {
                          setBookingError("Cannot schedule a consultation for a previous date.");
                        } else {
                          setBookingError("");
                        }
                      }}
                      className="input-field text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Preferred Time (Write Manually)</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., 05:30 PM"
                      value={bookingFormData.time_slot}
                      onChange={(e) => setBookingFormData({ ...bookingFormData, time_slot: e.target.value })}
                      className="input-field text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Meeting Mode</label>
                  <select 
                    value={bookingFormData.consultation_type}
                    onChange={(e) => setBookingFormData({ ...bookingFormData, consultation_type: e.target.value })}
                    className="input-field text-sm"
                  >
                    <option value="Video Call">Encrypted Video Conference</option>
                    <option value="Phone Call">Direct Phone Call</option>
                    <option value="In-Person">In-Office Meeting</option>
                  </select>
                </div>

                <div className="pt-4 border-t border-gray-200 flex justify-end gap-3">
                  <button 
                    type="button" 
                    onClick={() => setIsBookingClient(false)}
                    className="btn-outline text-xs px-4 py-2.5"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    disabled={bookingLoading || clientsList.length === 0 || !bookingFormData.client_id}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-sm transition"
                  >
                    {bookingLoading ? "Scheduling..." : "Confirm & Schedule"}
                  </button>
                </div>

              </form>
            )}

          </div>
        </div>
      )}

      {/* ── Document Inspection & Viewer Modal ───────────────────────────── */}
      {dashboardDocPreview && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6 backdrop-blur-sm">
          <div className="card max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl bg-white border border-gray-200 rounded-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 bg-slate-50 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-primary flex items-center justify-center shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 truncate max-w-xs sm:max-w-md">
                      {dashboardDocPreview.name}
                    </h3>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-100 text-primary border border-blue-200 shrink-0">
                      {dashboardDocPreview.type}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 truncate mt-0.5">
                    Official Verification Credential • {dashboardDocPreview.size || "1.2 MB"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {dashboardDocPreview.url && (
                  <>
                    <a
                      href={dashboardDocPreview.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-outline text-xs py-1.5 px-3 flex items-center gap-1.5 bg-white shadow-xs"
                      title="Open in new window / full screen"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Full Window
                    </a>
                    <a
                      href={dashboardDocPreview.url}
                      download={dashboardDocPreview.name}
                      className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 shadow-xs"
                      title="Download document"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                  </>
                )}
                <button
                  onClick={() => setDashboardDocPreview(null)}
                  className="p-1.5 text-gray-400 hover:text-slate-800 hover:bg-gray-200 rounded-lg transition"
                  title="Close Viewer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Document Viewer Body */}
            <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-100 flex items-center justify-center min-h-[420px]">
              {dashboardDocPreview.url ? (
                // PDF Document Embed
                dashboardDocPreview.url.startsWith("data:application/pdf") || dashboardDocPreview.name?.toLowerCase().endsWith(".pdf") ? (
                  <div className="w-full h-full min-h-[520px] flex flex-col bg-white rounded-xl shadow-xs overflow-hidden border border-gray-300">
                    <iframe
                      src={dashboardDocPreview.url}
                      title={dashboardDocPreview.name}
                      className="w-full h-full min-h-[520px] flex-1 border-0"
                    />
                  </div>
                ) : // Image Embed
                dashboardDocPreview.url.startsWith("data:image/") ||
                  /\.(png|jpg|jpeg|webp|gif|svg)$/i.test(dashboardDocPreview.name || "") ? (
                  <div className="max-w-full max-h-full flex items-center justify-center p-2">
                    <img
                      src={dashboardDocPreview.url}
                      alt={dashboardDocPreview.name}
                      className="max-h-[68vh] max-w-full object-contain rounded-xl shadow-md border border-gray-200 bg-white"
                    />
                  </div>
                ) : (
                  // Generic Document Embed
                  <div className="card max-w-md w-full p-8 text-center bg-white shadow-lg space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 text-primary mx-auto flex items-center justify-center shadow-xs">
                      <FileText className="h-8 w-8" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">{dashboardDocPreview.name}</h4>
                      <p className="text-xs text-gray-500 mt-1">{dashboardDocPreview.type}</p>
                    </div>
                    <div className="pt-2">
                      <a
                        href={dashboardDocPreview.url}
                        download={dashboardDocPreview.name}
                        className="btn-primary w-full py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2"
                      >
                        <Download className="h-4 w-4" /> Download and Open Document
                      </a>
                    </div>
                  </div>
                )
              ) : (
                <div className="card max-w-md w-full p-8 text-center bg-white shadow-lg space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-600 mx-auto flex items-center justify-center">
                    <FileText className="h-8 w-8" />
                  </div>
                  <h4 className="font-bold text-slate-900">{dashboardDocPreview.name}</h4>
                  <p className="text-xs text-gray-500">Document registered without preview link.</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-gray-200 bg-white flex items-center justify-between shrink-0">
              <span className="text-[11px] text-gray-400">
                THE LAW GO • Verified Credentials
              </span>
              <button
                onClick={() => setDashboardDocPreview(null)}
                className="btn-outline text-xs py-1.5 px-4"
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: CLIENT PROFILE & PHOTO ================= */}
      {isEditingClientPhoto && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-4">
              <h3 className="text-lg font-serif font-bold text-slate-900">Your Profile</h3>
              <button
                onClick={() => setIsEditingClientPhoto(false)}
                className="p-1.5 text-gray-400 hover:text-slate-900 rounded-lg hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClientPhoto} className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full border-2 border-primary/30 overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center">
                  {clientPhotoUrl ? (
                    <img src={clientPhotoUrl} alt="Profile Preview" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-7 h-7 text-slate-400" />
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 bg-primary hover:bg-primary-dark text-white text-xs font-semibold px-3 py-2 rounded-lg transition">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 5 * 1024 * 1024) {
                            alert("Image size should be less than 5MB");
                            return;
                          }
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setClientPhotoUrl(reader.result as string);
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>

                    {clientPhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setClientPhotoUrl("")}
                        className="inline-flex items-center gap-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-semibold px-3 py-2 rounded-lg transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Leave empty to keep no photo on your account.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={clientFullName}
                  onChange={(e) => setClientFullName(e.target.value)}
                  className="input-field w-full text-sm"
                  placeholder="Your full name"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="input-field w-full text-sm"
                  placeholder="+91 98765 43210"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  disabled
                  value={user.email || ""}
                  className="input-field w-full text-sm bg-gray-100 text-gray-500 cursor-not-allowed"
                />
              </div>

              <div className="pt-3 border-t border-gray-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingClientPhoto(false)}
                  className="btn-outline text-xs px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingClientPhoto}
                  className="btn-primary text-xs px-5 py-2"
                >
                  {savingClientPhoto ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
