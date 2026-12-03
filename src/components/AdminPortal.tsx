"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import API_BASE from "@/lib/api";
import {
  Shield, Trash2, Edit3, Plus, Scale, BookOpen,
  CheckCircle2, AlertCircle, Search, RefreshCw, X, ArrowLeft,
  Check, Lock, ExternalLink, Image as ImageIcon, EyeOff, Eye, User, Phone, Mail, Globe, Share2, FileText, ShieldCheck, Download, LogOut, KeyRound, Key,
  ChevronDown, ChevronUp, UserPlus, Users, ShieldAlert, Sparkles,
  QrCode, MessageCircle, Wifi, WifiOff, Send, Calendar, Clock, Disc, Video
} from "lucide-react";
import { fetchAPI } from "@/lib/api";
import { BAR_ENROLLMENT_HTML_PATTERN, validateEnrollmentNumber } from "@/lib/barValidation";

// ─── Types ────────────────────────────────────────────────────────────────────
type Lawyer = {
  id: number;
  user_id: number;
  full_name?: string;
  email?: string;
  phone?: string;
  specialization: string;
  experience_years: number;
  bar_number: string;
  qualifications: string;
  location: string;
  fee_per_hour: number;
  about: string;
  is_verified: boolean;
  documents?: {
    name: string;
    type: string;
    size?: string;
    url?: string;
    uploaded_at?: string;
  }[];
  avatar_url?: string;
  languages?: string;
  linkedin_url?: string;
  support_email?: string;
  contact_email?: string;
  is_publicly_visible?: boolean;
  user?: {
    full_name: string;
    email: string;
    phone?: string;
  };
};

type Client = {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  is_active: boolean;
  appointments_count?: number;
};

type Resource = {
  id: number;
  title: string;
  category: string;
  summary: string;
  content: string;
  author: string;
  read_time: string;
  jurisdiction: string;
  pdf_url?: string;
  file_name?: string;
  page_count?: number;
  created_at?: string;
};

type HeroSlide = {
  id: number;
  title: string;
  subtitle?: string;
  image_url: string;
  button_text?: string;
  button_url?: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
};

type AdminUser = {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  is_active: boolean;
  created_at?: string;
};

const BLANK_SLIDE: Omit<HeroSlide, "id" | "created_at"> = {
  title: "",
  subtitle: "",
  image_url: "",
  button_text: "Find a Lawyer",
  button_url: "/lawyers",
  sort_order: 0,
  is_active: true,
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function AdminPortal() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"lawyers" | "verification" | "clients" | "documents" | "slides" | "profiles" | "admins" | "recordings">("lawyers");
  const [recordings, setRecordings] = useState<any[]>([]);
  const [recordingsLoading, setRecordingsLoading] = useState(false);
  const [recordingSearch, setRecordingSearch] = useState("");
  const [selectedRecording, setSelectedRecording] = useState<any | null>(null);
  const [selectedVerificationLawyer, setSelectedVerificationLawyer] = useState<Lawyer | null>(null);
  const [verificationFilter, setVerificationFilter] = useState<"all" | "pending" | "verified">("pending");
  const [selectedDocPreview, setSelectedDocPreview] = useState<{
    name: string;
    type: string;
    url?: string;
    lawyerName?: string;
    barNumber?: string;
  } | null>(null);

  // Admins state
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminSearch, setAdminSearch] = useState("");
  const [isDragDownOpen, setIsDragDownOpen] = useState(true);
  const [selectedAdminId, setSelectedAdminId] = useState<string>("all");
  const [isCreatingAdmin, setIsCreatingAdmin] = useState(false);
  const [adminToDelete, setAdminToDelete] = useState<AdminUser | null>(null);
  const [isHeaderAdminsOpen, setIsHeaderAdminsOpen] = useState(false);
  const [newAdminForm, setNewAdminForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    confirm_password: "",
    role: "admin",
  });
  const [newAdminLoading, setNewAdminLoading] = useState(false);
  const [newAdminError, setNewAdminError] = useState("");

  // Website Profiles & Support Settings State
  const [siteSettings, setSiteSettings] = useState({
    support_email: "support@thelawgo.com",
    contact_email: "contact@thelawgo.com",
    phone: "+91 9905953663",
    emergency_hotline: "+1 800-555-0199",
    linkedin_url: "https://www.linkedin.com/company/the-law-go",
    office_address: "NRI Rd, V I T Campus, Sector-36, Karolan Ka Barh, Seesyawas, Jaipur, Rajasthan 302017",
  });
  const [siteSettingsLoading, setSiteSettingsLoading] = useState(false);
  const [siteSettingsSaving, setSiteSettingsSaving] = useState(false);
  const [editingProfileSocials, setEditingProfileSocials] = useState<Lawyer | null>(null);
  const [profileSearch, setProfileSearch] = useState("");

  // Per-Lawyer & Per-Client Consultations Manager State
  const [consultationScope, setConsultationScope] = useState<{
    mode: "lawyer" | "client";
    id: number;
    name: string;
    subtitle: string;
  } | null>(null);
  const [scopedConsultations, setScopedConsultations] = useState<any[]>([]);
  const [consultationsLoading, setConsultationsLoading] = useState(false);
  const [editingConsultationId, setEditingConsultationId] = useState<number | null>(null);
  const [consultationEditForm, setConsultationEditForm] = useState({
    status: "confirmed",
    date: "",
    time_slot: "",
    duration_minutes: 60,
  });
  const [savingConsultation, setSavingConsultation] = useState(false);

  const openConsultationsModal = async (
    mode: "lawyer" | "client",
    id: number,
    name: string,
    subtitle: string
  ) => {
    setConsultationScope({ mode, id, name, subtitle });
    setConsultationsLoading(true);
    setEditingConsultationId(null);
    try {
      const param = mode === "lawyer" ? `lawyerId=${id}` : `clientId=${id}`;
      const data = await fetchAPI(`/admin/appointments?${param}`);
      setScopedConsultations(Array.isArray(data) ? data : []);
    } catch (err: any) {
      showToast(err?.message || "Failed to load consultations", "error");
      setScopedConsultations([]);
    } finally {
      setConsultationsLoading(false);
    }
  };

  const handleSaveConsultation = async (id: number) => {
    setSavingConsultation(true);
    try {
      const updated = await fetchAPI("/admin/appointments", {
        method: "PATCH",
        body: JSON.stringify({
          id,
          status: consultationEditForm.status,
          date: consultationEditForm.date,
          time_slot: consultationEditForm.time_slot,
          duration_minutes: Number(consultationEditForm.duration_minutes),
        }),
      });
      if (updated) {
        setScopedConsultations((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...updated } : c))
        );
        setEditingConsultationId(null);
        showToast("Consultation updated successfully!");
      }
    } catch (err: any) {
      showToast(err?.message || "Failed to update consultation", "error");
    } finally {
      setSavingConsultation(false);
    }
  };

  const handleQuickStatusChange = async (id: number, status: string) => {
    try {
      const updated = await fetchAPI("/admin/appointments", {
        method: "PATCH",
        body: JSON.stringify({ id, status }),
      });
      if (updated) {
        setScopedConsultations((prev) =>
          prev.map((c) => (c.id === id ? { ...c, status: updated.status } : c))
        );
        showToast(`Consultation marked ${status}`);
      }
    } catch (err: any) {
      showToast(err?.message || "Failed to update status", "error");
    }
  };

  // Automated WhatsApp Gateway State
  const [waGateway, setWaGateway] = useState<{
    status: "disconnected" | "connecting" | "qr" | "connected";
    qrDataUrl: string | null;
    connectedNumber?: string | null;
    connectedName?: string | null;
    lastError?: string | null;
    hasCloudApi?: boolean;
    deliveryMode?: "paused" | "allowlist" | "live";
    allowedNumbers?: string[];
  } | null>(null);
  const [waLoading, setWaLoading] = useState(false);
  const [waTestPhone, setWaTestPhone] = useState("");
  const [waTestSending, setWaTestSending] = useState(false);
  const [waDeliveryMode, setWaDeliveryMode] = useState<"paused" | "allowlist" | "live">("paused");
  const [waAllowedInput, setWaAllowedInput] = useState("");
  const [waPolicySaving, setWaPolicySaving] = useState(false);

  // Lawyers state
  const [lawyers, setLawyers] = useState<Lawyer[]>([]);
  const [lawyersLoading, setLawyersLoading] = useState(false);
  const [lawyerSearch, setLawyerSearch] = useState("");
  const [lawyerToDelete, setLawyerToDelete] = useState<Lawyer | null>(null);
  const [editingLawyer, setEditingLawyer] = useState<Lawyer | null>(null);

  // Clients state
  const [clients, setClients] = useState<Client[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientSearch, setClientSearch] = useState("");
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [isCreatingClient, setIsCreatingClient] = useState(false);

  // Documents state
  const [resources, setResources] = useState<Resource[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [resourceSearch, setResourceSearch] = useState("");
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  const [isCreatingResource, setIsCreatingResource] = useState(false);
  const [previewDocPdf, setPreviewDocPdf] = useState<{ title: string; url: string; pages?: number } | null>(null);

  // Hero Slides state
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [slidesLoading, setSlidesLoading] = useState(false);
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [isCreatingSlide, setIsCreatingSlide] = useState(false);
  const [slideToDelete, setSlideToDelete] = useState<HeroSlide | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  // Toast
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Password change state
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [showNewAdminPass, setShowNewAdminPass] = useState(false);
  const [showNewAdminConfirmPass, setShowNewAdminConfirmPass] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }
    if (passwordForm.new_password.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
        body: JSON.stringify(passwordForm),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Failed to update password");
      }

      showToast("Administrator password updated successfully!");
      setIsChangingPassword(false);
      setPasswordForm({ current_password: "", new_password: "", confirm_password: "" });
    } catch (err: any) {
      setPasswordError(err.message || "Failed to update password.");
    } finally {
      setPasswordLoading(false);
    }
  };

  // ── Auth ──────────────────────────────────────────────────────────────────
  const checkAdminAuth = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) { setCurrentUser(null); setAuthLoading(false); return; }
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setCurrentUser(await res.json());
      else setCurrentUser(null);
    } catch { setCurrentUser(null); }
    finally { setAuthLoading(false); }
  };
  useEffect(() => { checkAdminAuth(); }, []);

  const loginAsAdmin = async () => {
    setAuthLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ username: "admin@thelawgo.com", password: "admin123" }),
      });
      if (res.ok) {
        const data = await res.json();
        localStorage.setItem("token", data.access_token);
        window.dispatchEvent(new Event("storage"));
        await checkAdminAuth();
      }
    } catch (err) { console.error(err); }
    finally { setAuthLoading(false); }
  };

  // ── Load Data ─────────────────────────────────────────────────────────────
  const loadLawyers = async () => {
    setLawyersLoading(true);
    try {
      const data = await fetchAPI("/lawyers/admin/all");
      if (data) setLawyers(data);
    } catch {
      try { const fb = await fetchAPI("/lawyers"); if (fb) setLawyers(fb); } catch { /* ignore */ }
    } finally { setLawyersLoading(false); }
  };

  const loadClients = async () => {
    setClientsLoading(true);
    try {
      const data = await fetchAPI("/clients");
      if (data) setClients(data);
    } catch (err) { console.error(err); }
    finally { setClientsLoading(false); }
  };

  const loadResources = async () => {
    setResourcesLoading(true);
    try { const data = await fetchAPI("/resources/"); if (data) setResources(data); }
    catch { /* ignore */ }
    finally { setResourcesLoading(false); }
  };

  const loadSiteSettings = async () => {
    setSiteSettingsLoading(true);
    try {
      const data = await fetchAPI("/site-settings");
      if (data) setSiteSettings(data);
    } catch (err) {
      console.error(err);
    } finally {
      setSiteSettingsLoading(false);
    }
  };

  const loadSlides = async () => {
    setSlidesLoading(true);
    try { const data = await fetchAPI("/hero-slides/admin/all"); if (data) setSlides(data); }
    catch { /* ignore */ }
    finally { setSlidesLoading(false); }
  };

  const loadAdmins = async () => {
    setAdminsLoading(true);
    try {
      const data = await fetchAPI("/admins");
      if (Array.isArray(data)) setAdmins(data);
    } catch (err) {
      console.error("Failed to load admins:", err);
    } finally {
      setAdminsLoading(false);
    }
  };

  const loadWhatsAppStatus = async () => {
    try {
      const data = await fetchAPI("/admin/whatsapp");
      if (data) {
        setWaGateway(data);
        if (data.deliveryMode) setWaDeliveryMode(data.deliveryMode);
        if (Array.isArray(data.allowedNumbers)) {
          setWaAllowedInput(data.allowedNumbers.map((n: string) => `+${n}`).join(", "));
        }
      }
    } catch {
      // ignore
    }
  };

  const handleSaveWhatsAppPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setWaPolicySaving(true);
    try {
      const data = await fetchAPI("/admin/whatsapp", {
        method: "POST",
        body: JSON.stringify({
          action: "set_policy",
          deliveryMode: waDeliveryMode,
          allowedNumbers: waAllowedInput,
        }),
      });
      if (data?.status) setWaGateway(data.status);
      showToast(
        waDeliveryMode === "paused"
          ? "WhatsApp sending paused — nobody will be texted."
          : waDeliveryMode === "allowlist"
          ? "WhatsApp sending restricted to assigned/allowed numbers only."
          : "WhatsApp sending set to Live mode."
      );
    } catch (err: any) {
      showToast(err.message || "Failed to update WhatsApp delivery mode", "error");
    } finally {
      setWaPolicySaving(false);
    }
  };

  const handleConnectWhatsApp = async (force = false) => {
    setWaLoading(true);
    try {
      const data = await fetchAPI("/admin/whatsapp", {
        method: "POST",
        body: JSON.stringify({ action: "connect", force }),
      });
      if (data) setWaGateway(data);
    } catch (err: any) {
      showToast(err.message || "Failed to initialize WhatsApp QR session", "error");
    } finally {
      setWaLoading(false);
    }
  };

  const handleDisconnectWhatsApp = async () => {
    setWaLoading(true);
    try {
      const data = await fetchAPI("/admin/whatsapp", {
        method: "POST",
        body: JSON.stringify({ action: "disconnect" }),
      });
      if (data) setWaGateway(data);
      showToast("WhatsApp account disconnected.");
    } catch (err: any) {
      showToast(err.message || "Failed to disconnect WhatsApp", "error");
    } finally {
      setWaLoading(false);
    }
  };

  const handleSendTestWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waTestPhone.trim()) return;
    setWaTestSending(true);
    try {
      const data = await fetchAPI("/admin/whatsapp", {
        method: "POST",
        body: JSON.stringify({ action: "test", phone: waTestPhone.trim() }),
      });
      if (data?.status) setWaGateway(data.status);
      showToast(data?.message || "Test WhatsApp message sent automatically!");
      setWaTestPhone("");
    } catch (err: any) {
      showToast(err.message || "Failed to send test WhatsApp message", "error");
    } finally {
      setWaTestSending(false);
    }
  };

  const loadRecordings = async () => {
    setRecordingsLoading(true);
    try {
      const res = await fetchAPI("/recordings");
      if (res?.recordings) {
        setRecordings(res.recordings);
        if (!selectedRecording && res.recordings.length > 0) {
          setSelectedRecording(res.recordings[0]);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setRecordingsLoading(false);
    }
  };

  const handleDeleteRecording = async (id: string) => {
    try {
      await fetchAPI(`/recordings?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setRecordings((prev) => prev.filter((r) => r.id !== id));
      if (selectedRecording?.id === id) setSelectedRecording(null);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (currentUser?.role === "admin") {
      loadLawyers();
      loadClients();
      loadResources();
      loadSlides();
      loadSiteSettings();
      loadAdmins();
      loadWhatsAppStatus();
      loadRecordings();
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser?.role !== "admin") return;
    if (waGateway?.status !== "connecting" && waGateway?.status !== "qr") return;
    const poll = setInterval(loadWhatsAppStatus, 2500);
    return () => clearInterval(poll);
  }, [currentUser, waGateway?.status]);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewAdminError("");

    if (!newAdminForm.full_name.trim()) {
      setNewAdminError("Administrator full name is required.");
      return;
    }

    if (!newAdminForm.email.trim()) {
      setNewAdminError("Administrator email is required.");
      return;
    }

    if (!newAdminForm.password || newAdminForm.password.length < 6) {
      setNewAdminError("Password must be at least 6 characters.");
      return;
    }

    if (newAdminForm.password !== newAdminForm.confirm_password) {
      setNewAdminError("Passwords do not match.");
      return;
    }

    setNewAdminLoading(true);
    try {
      const res = await fetchAPI("/admins", {
        method: "POST",
        body: JSON.stringify({
          full_name: newAdminForm.full_name,
          email: newAdminForm.email,
          phone: newAdminForm.phone,
          password: newAdminForm.password,
        }),
      });

      if (res && res.id) {
        showToast(`Administrator account created for ${res.full_name}!`);
        setIsCreatingAdmin(false);
        setNewAdminForm({
          full_name: "",
          email: "",
          phone: "",
          password: "",
          confirm_password: "",
          role: "admin",
        });
        await loadAdmins();
        setIsDragDownOpen(true);
      } else {
        setNewAdminError("Failed to create administrator account. Please verify details.");
      }
    } catch (err: any) {
      setNewAdminError(err.message || "Failed to create administrator.");
    } finally {
      setNewAdminLoading(false);
    }
  };

  const handleDeleteAdmin = async (admin: AdminUser) => {
    if (admin.email.toLowerCase() === "admin@thelawgo.com") {
      showToast("Primary root administrator cannot be deleted.", "error");
      return;
    }
    if (currentUser && admin.id === currentUser.id) {
      showToast("You cannot delete your own logged-in admin account.", "error");
      return;
    }

    try {
      const res = await fetchAPI(`/admins/${admin.id}`, { method: "DELETE" });
      if (res) {
        showToast(`Administrator ${admin.full_name} removed.`, "success");
        setAdminToDelete(null);
        await loadAdmins();
      }
    } catch (err: any) {
      showToast(err.message || "Failed to remove administrator.", "error");
    }
  };

  // ── Site Settings & Profile Actions ────────────────────────────────────────
  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSiteSettingsSaving(true);
    try {
      const res = await fetchAPI("/site-settings", {
        method: "PUT",
        body: JSON.stringify(siteSettings),
      });
      if (res) {
        showToast("Official contact emails and LinkedIn settings saved successfully.");
      }
    } catch (err: any) {
      showToast(err.message || "Failed to save settings", "error");
    } finally {
      setSiteSettingsSaving(false);
    }
  };

  const handleSaveProfileSocials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfileSocials) return;
    try {
      const updated = await fetchAPI(`/lawyers/${editingProfileSocials.id}`, {
        method: "PUT",
        body: JSON.stringify(editingProfileSocials),
      });
      setLawyers((prev) => prev.map((l) => (l.id === updated.id ? { ...l, ...updated } : l)));
      showToast(`Profile & socials for ${editingProfileSocials.full_name || editingProfileSocials.user?.full_name} updated.`);
      setEditingProfileSocials(null);
    } catch (err: any) {
      showToast(err.message || "Failed to update profile", "error");
    }
  };

  // ── Lawyer Actions ────────────────────────────────────────────────────────
  const confirmDeleteLawyer = async () => {
    if (!lawyerToDelete) return;
    try {
      await fetchAPI(`/lawyers/${lawyerToDelete.id}`, { method: "DELETE" });
      setLawyers((p) => p.filter((l) => l.id !== lawyerToDelete.id));
      showToast(`Adv. ${lawyerToDelete.user?.full_name || lawyerToDelete.full_name} removed.`);
      setLawyerToDelete(null);
    } catch (err: any) { showToast(err.message || "Failed", "error"); }
  };

  const handleVerifyLawyer = async (id: number) => {
    try { await fetchAPI(`/lawyers/${id}/verify`, { method: "POST" }); showToast("Lawyer verified!"); loadLawyers(); }
    catch (err: any) { showToast(err.message || "Failed", "error"); }
  };

  const handleSaveLawyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLawyer) return;
    const barCheck = validateEnrollmentNumber(editingLawyer.bar_number);
    if (!barCheck.valid) {
      showToast(barCheck.error || "Invalid Bar Registration Number format.", "error");
      return;
    }
    try {
      const updated = await fetchAPI(`/lawyers/${editingLawyer.id}`, {
        method: "PUT",
        body: JSON.stringify({ ...editingLawyer, bar_number: barCheck.normalized }),
      });
      setLawyers((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      showToast(`Lawyer "${editingLawyer.full_name || editingLawyer.user?.full_name}" profile updated.`);
      setEditingLawyer(null);
    } catch (err: any) {
      showToast(err.message || "Failed to update lawyer", "error");
    }
  };

  // ── Client Actions ────────────────────────────────────────────────────────
  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    try {
      if (isCreatingClient) {
        const created = await fetchAPI("/clients", {
          method: "POST",
          body: JSON.stringify(editingClient),
        });
        setClients((prev) => [...prev, created]);
        showToast(`Client "${created.full_name}" registered.`);
      } else {
        const updated = await fetchAPI(`/clients/${editingClient.id}`, {
          method: "PUT",
          body: JSON.stringify(editingClient),
        });
        setClients((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        showToast(`Client "${updated.full_name}" updated.`);
      }
      setEditingClient(null);
      setIsCreatingClient(false);
    } catch (err: any) {
      showToast(err.message || "Failed to save client", "error");
    }
  };

  const confirmDeleteClient = async () => {
    if (!clientToDelete) return;
    try {
      await fetchAPI(`/clients/${clientToDelete.id}`, { method: "DELETE" });
      setClients((prev) => prev.filter((c) => c.id !== clientToDelete.id));
      showToast(`Client "${clientToDelete.full_name}" removed.`);
      setClientToDelete(null);
    } catch (err: any) {
      showToast(err.message || "Failed to delete client", "error");
    }
  };

  // ── Resource Actions ──────────────────────────────────────────────────────
  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingResource) return;
    try {
      if (isCreatingResource) {
        const created = await fetchAPI("/resources/", { method: "POST", body: JSON.stringify(editingResource) });
        setResources((p) => [...p, created]);
        showToast("Document created.");
      } else {
        const updated = await fetchAPI(`/resources/${editingResource.id}`, { method: "PUT", body: JSON.stringify(editingResource) });
        setResources((p) => p.map((r) => (r.id === updated.id ? updated : r)));
        showToast(`"${editingResource.title}" updated.`);
      }
      setEditingResource(null); setIsCreatingResource(false);
    } catch (err: any) { showToast(err.message || "Failed", "error"); }
  };

  const handleDeleteResource = async (id: number, title: string) => {
    if (!confirm(`Delete "${title}"?`)) return;
    try { await fetchAPI(`/resources/${id}`, { method: "DELETE" }); setResources((p) => p.filter((r) => r.id !== id)); showToast(`"${title}" deleted.`); }
    catch (err: any) { showToast(err.message || "Failed", "error"); }
  };

  // ── Hero Slide Actions ────────────────────────────────────────────────────
  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlide) return;
    try {
      const payload = {
        title: editingSlide.title,
        subtitle: editingSlide.subtitle,
        image_url: editingSlide.image_url,
        button_text: editingSlide.button_text,
        button_url: editingSlide.button_url,
        sort_order: editingSlide.sort_order,
        is_active: editingSlide.is_active,
      };
      if (isCreatingSlide) {
        const created = await fetchAPI("/hero-slides/", { method: "POST", body: JSON.stringify(payload) });
        setSlides((p) => [...p, created]);
        showToast("Hero slide created and published!");
      } else {
        const updated = await fetchAPI(`/hero-slides/${editingSlide.id}`, { method: "PUT", body: JSON.stringify(payload) });
        setSlides((p) => p.map((s) => (s.id === updated.id ? updated : s)));
        showToast("Hero slide updated!");
      }
      setEditingSlide(null); setIsCreatingSlide(false); setPreviewUrl("");
    } catch (err: any) { showToast(err.message || "Failed to save slide", "error"); }
  };

  const handleToggleSlide = async (slide: HeroSlide) => {
    try {
      const updated = await fetchAPI(`/hero-slides/${slide.id}`, {
        method: "PUT",
        body: JSON.stringify({ ...slide, is_active: !slide.is_active }),
      });
      setSlides((p) => p.map((s) => (s.id === updated.id ? updated : s)));
      showToast(`Slide "${slide.title}" ${updated.is_active ? "activated" : "hidden"}.`);
    } catch (err: any) { showToast(err.message || "Failed", "error"); }
  };

  const confirmDeleteSlide = async () => {
    if (!slideToDelete) return;
    try {
      await fetchAPI(`/hero-slides/${slideToDelete.id}`, { method: "DELETE" });
      setSlides((p) => p.filter((s) => s.id !== slideToDelete.id));
      showToast(`Slide "${slideToDelete.title}" removed.`);
      setSlideToDelete(null);
    } catch (err: any) { showToast(err.message || "Failed", "error"); }
  };

  // ── Guards ────────────────────────────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-8">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600 font-medium text-sm">Verifying administrative credentials...</p>
        </div>
      </div>
    );
  }

  if (!currentUser || currentUser.role !== "admin") {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center p-4 py-16">
        <div className="card max-w-md w-full p-8 md:p-10 text-center shadow-lg border border-gray-200">
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-slate-900 mb-2">Admin Portal Restricted</h1>
          <p className="text-gray-600 text-sm mb-6 leading-relaxed">
            This section is protected and requires System Administrator privileges.
          </p>
          <div className="space-y-3">
            <Link href="/auth/login" className="btn-primary w-full block py-2.5 text-sm font-semibold text-center">
              Enter Administrator Credentials
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const filteredLawyers = lawyers.filter((l) => {
    const q = lawyerSearch.toLowerCase();
    const name = l.user?.full_name || l.full_name || "";
    return (
      name.toLowerCase().includes(q) ||
      l.specialization?.toLowerCase().includes(q) ||
      l.bar_number?.toLowerCase().includes(q) ||
      (l.location && l.location.toLowerCase().includes(q))
    );
  });

  const filteredClients = clients.filter((c) => {
    const q = clientSearch.toLowerCase();
    return (
      c.full_name?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.phone?.toLowerCase().includes(q)
    );
  });

  const filteredResources = resources.filter((r) => {
    const q = resourceSearch.toLowerCase();
    return r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q) || r.summary.toLowerCase().includes(q);
  });

  const filteredAdmins = admins.filter((a) => {
    if (selectedAdminId !== "all" && a.id.toString() !== selectedAdminId) {
      return false;
    }
    const q = adminSearch.toLowerCase();
    return (
      a.full_name?.toLowerCase().includes(q) ||
      a.email?.toLowerCase().includes(q) ||
      (a.phone && a.phone.toLowerCase().includes(q))
    );
  });

  return (
    <div className="bg-ivory min-h-screen pb-20">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-24 right-6 z-50 p-4 rounded-xl shadow-xl flex items-center gap-3 text-sm font-medium border transition-all ${toast.type === "success" ? "bg-emerald-900 text-white border-emerald-700" : "bg-red-900 text-white border-red-700"}`}>
          {toast.type === "success" ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <AlertCircle className="h-5 w-5 text-red-400" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Admin Header */}
      <div className="bg-primary text-white py-10 px-4 sm:px-6 lg:px-8 border-b border-blue-900 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gold text-primary flex items-center justify-center font-bold text-xl shadow-md">
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-serif font-bold tracking-tight">Admin Control Portal</h1>
                <span className="bg-gold text-primary text-[10px] font-bold uppercase px-2 py-0.5 rounded-full">Superuser</span>
              </div>
              <p className="text-gray-300 text-xs md:text-sm mt-0.5">
                Logged in as <span className="text-gold font-semibold">{currentUser.email}</span> ({currentUser.full_name})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {/* Drag-Down Admins Quick Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsHeaderAdminsOpen(!isHeaderAdminsOpen)}
                className="bg-gold/15 hover:bg-gold/25 text-gold border border-gold/40 text-xs py-2 px-3 font-semibold rounded-lg flex items-center gap-1.5 transition shadow-xs"
                title="View platform administrators"
              >
                <Users className="h-3.5 w-3.5" /> Admins ({admins.length})
                <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${isHeaderAdminsOpen ? "rotate-180" : ""}`} />
              </button>

              {isHeaderAdminsOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white text-slate-900 rounded-xl shadow-2xl border border-gray-200 z-50 p-3 space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 text-primary" /> Administrator Team ({admins.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsHeaderAdminsOpen(false)}
                      className="text-gray-400 hover:text-gray-600 p-1"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1 divide-y divide-gray-50 text-xs">
                    {admins.map((adm) => (
                      <div key={adm.id} className="pt-1.5 first:pt-0 flex items-center justify-between">
                        <div className="min-w-0 pr-2">
                          <div className="font-bold text-slate-900 truncate flex items-center gap-1">
                            {adm.full_name}
                            {adm.email.toLowerCase() === currentUser?.email?.toLowerCase() && (
                              <span className="text-[9px] bg-blue-100 text-primary font-bold px-1 rounded">You</span>
                            )}
                          </div>
                          <div className="text-[10px] text-gray-500 truncate">{adm.email}</div>
                        </div>
                        <span className="shrink-0 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                          Active
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderAdminsOpen(false);
                        setActiveTab("admins");
                      }}
                      className="text-[11px] font-bold text-primary hover:underline"
                    >
                      Manage All
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderAdminsOpen(false);
                        setNewAdminError("");
                        setIsCreatingAdmin(true);
                      }}
                      className="btn-primary text-[11px] py-1 px-2.5 flex items-center gap-1"
                    >
                      <UserPlus className="h-3 w-3 text-gold" /> + Add Admin
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setIsChangingPassword(true)}
              className="bg-gold/15 hover:bg-gold/25 text-gold border border-gold/40 text-xs py-2 px-3 font-semibold rounded-lg flex items-center gap-1.5 transition shadow-xs"
              title="Update administrator account password"
            >
              <KeyRound className="h-3.5 w-3.5" /> Change Password
            </button>
            <Link href="/" className="bg-blue-900/60 hover:bg-blue-800 text-gray-200 text-xs py-2 px-3 font-semibold rounded-lg flex items-center gap-1.5 border border-blue-700">
              <ExternalLink className="h-3.5 w-3.5" /> View Public Site
            </Link>
            <button
              onClick={() => {
                localStorage.removeItem("token");
                window.location.href = "/auth/login";
              }}
              className="btn-outline border-red-400 text-red-200 hover:bg-red-600 hover:text-white text-xs py-2 px-3 font-semibold rounded-lg flex items-center gap-1.5 transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="flex flex-col lg:flex-row gap-8 items-start">

          {/* ── LEFT SIDEBAR: ADMIN CHOOSER NAVIGATION ── */}
          <aside className="w-full lg:w-72 shrink-0 bg-white rounded-2xl border border-gray-200 p-3 shadow-xs lg:sticky lg:top-20 space-y-1">
            <div className="px-3 py-2 border-b border-gray-100 mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                Management Modules
              </span>
              <span className="text-[10px] bg-blue-50 text-primary font-bold px-2 py-0.5 rounded-full border border-blue-200">
                Admin Panel
              </span>
            </div>

            {[
              {
                key: "lawyers",
                label: "Advocates & Lawyers",
                count: lawyers.length,
                icon: <Scale className="h-4 w-4" />
              },
              {
                key: "verification",
                label: "Document Verification",
                badge: lawyers.filter((l) => !l.is_verified).length,
                icon: <ShieldCheck className="h-4 w-4" />
              },
              {
                key: "clients",
                label: "Client Accounts",
                count: clients.length,
                icon: <User className="h-4 w-4" />
              },
              {
                key: "documents",
                label: "Legal Documents",
                count: resources.length,
                icon: <BookOpen className="h-4 w-4" />
              },
              {
                key: "slides",
                label: "Hero Slides",
                count: slides.length,
                icon: <ImageIcon className="h-4 w-4" />
              },
              {
                key: "profiles",
                label: "WhatsApp & Settings",
                icon: <Globe className="h-4 w-4" />
              },
              {
                key: "admins",
                label: "Admin Accounts",
                count: admins.length,
                icon: <ShieldAlert className="h-4 w-4" />
              },
              {
                key: "recordings",
                label: "Call Recordings",
                count: recordings.length,
                icon: <Disc className="h-4 w-4" />
              },
            ].map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as any)}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-bold transition-all text-left ${
                    isActive
                      ? "bg-primary text-white shadow-sm shadow-primary/25"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={isActive ? "text-gold" : "text-slate-500"}>
                      {tab.icon}
                    </span>
                    <span>{tab.label}</span>
                  </div>

                  {tab.badge !== undefined && tab.badge > 0 ? (
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      isActive 
                        ? "bg-amber-400 text-slate-950 animate-pulse" 
                        : "bg-amber-100 text-amber-800 border border-amber-300"
                    }`}>
                      {tab.badge} Pending
                    </span>
                  ) : tab.count !== undefined ? (
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      isActive ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                    }`}>
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}


            <div className="pt-2 border-t border-gray-100 mt-2 space-y-1">
              <button
                onClick={() => setIsChangingPassword(true)}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 hover:text-primary transition text-left"
              >
                <KeyRound className="h-4 w-4 text-gold" /> Change Password
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem("token");
                  window.location.href = "/auth/login";
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 hover:text-red-700 transition"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          </aside>

          {/* ── RIGHT MAIN WORKSPACE: ACTIVE MODULE CONTENT ── */}
          <main className="flex-1 min-w-0 w-full space-y-6">

        {/* ══ TAB 1: LAWYER MANAGEMENT ══════════════════════════════════════ */}
        {activeTab === "lawyers" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <div className="relative w-full sm:w-96">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input type="text" placeholder="Search by name, specialization, bar number..." value={lawyerSearch} onChange={(e) => setLawyerSearch(e.target.value)} className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary" />
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button onClick={loadLawyers} className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
                <Link href="/auth/lawyer-registration" className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"><Plus className="h-3.5 w-3.5" /> Register New Attorney</Link>
              </div>
            </div>

            {lawyersLoading ? (
              <div className="py-20 text-center"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" /><p className="text-sm text-gray-500">Loading attorneys...</p></div>
            ) : filteredLawyers.length === 0 ? (
              <div className="card p-12 text-center"><Scale className="h-12 w-12 text-gray-300 mx-auto mb-3" /><h3 className="text-base font-bold text-slate-800">No lawyers found</h3></div>
            ) : (
              <div className="card overflow-hidden border border-gray-200 shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase font-bold text-gray-600">
                        <th className="py-3.5 px-4">Attorney</th>
                        <th className="py-3.5 px-4">Specialization</th>
                        <th className="py-3.5 px-4">Bar Reg. #</th>
                        <th className="py-3.5 px-4">Experience / Rate</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredLawyers.map((lawyer) => {
                        const name = lawyer.full_name || lawyer.user?.full_name || "Legal Counsel";
                        const email = lawyer.email || lawyer.user?.email || "";
                        return (
                          <tr key={lawyer.id} className="hover:bg-blue-50/40 transition">
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-3">
                                {lawyer.avatar_url ? (
                                  <img src={lawyer.avatar_url} alt={name} className="w-10 h-10 rounded-full object-cover border border-gray-200" />
                                ) : (
                                  <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-sm">{name.charAt(0) || "L"}</div>
                                )}
                                <div>
                                  <p className="font-bold text-slate-900">{name}</p>
                                  <p className="text-xs text-gray-500">{email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-4"><span className="font-medium text-slate-800">{lawyer.specialization}</span><p className="text-xs text-gray-400">{lawyer.location || "Remote"}</p></td>
                            <td className="py-4 px-4 font-mono text-xs font-semibold text-slate-700">{lawyer.bar_number}</td>
                            <td className="py-4 px-4"><p className="font-semibold text-slate-800">{lawyer.experience_years} years</p><p className="text-xs text-primary font-bold">₹{lawyer.fee_per_hour}/hr</p></td>
                            <td className="py-4 px-4">
                              {lawyer.is_verified ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase bg-green-100 text-green-800 px-2 py-0.5 rounded-full"><Check className="h-3 w-3" /> Verified</span>
                              ) : (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">Pending Review</span>
                                  {lawyer.documents && lawyer.documents.length > 0 && (
                                    <p className="text-[10px] text-blue-600 font-bold flex items-center gap-1">
                                      <FileText className="h-3 w-3" /> {lawyer.documents.length} doc{lawyer.documents.length > 1 ? "s" : ""} attached
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-4 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {!lawyer.is_verified && (
                                  <button onClick={() => handleVerifyLawyer(lawyer.id)} className="bg-green-600 hover:bg-green-700 text-white text-xs font-semibold py-1.5 px-2.5 rounded-md transition">Approve</button>
                                )}
                                <button
                                  onClick={() => openConsultationsModal("lawyer", lawyer.id, name, `${lawyer.specialization} • Bar #${lawyer.bar_number}`)}
                                  className="bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 hover:border-emerald-600 py-1.5 px-2.5 text-xs font-bold rounded-md transition flex items-center gap-1"
                                  title="View & handle this lawyer's consultations"
                                >
                                  <Calendar className="h-3.5 w-3.5" /><span>Consultations</span>
                                </button>
                                <button
                                  onClick={() => setEditingLawyer({
                                    ...lawyer,
                                    full_name: name,
                                    email: email,
                                    phone: lawyer.phone || lawyer.user?.phone || "",
                                  })}
                                  className="bg-blue-50 hover:bg-primary text-primary hover:text-white border border-blue-200 hover:border-primary py-1.5 px-2.5 text-xs font-bold rounded-md transition flex items-center gap-1"
                                >
                                  <Edit3 className="h-3.5 w-3.5" /><span>Edit</span>
                                </button>
                                <Link href={`/lawyers/${lawyer.id}`} className="btn-outline py-1.5 px-2.5 text-xs font-semibold rounded-md">View</Link>
                                <button onClick={() => setLawyerToDelete(lawyer)} className="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 py-1.5 px-2.5 text-xs font-bold rounded-md transition flex items-center gap-1">
                                  <Trash2 className="h-3.5 w-3.5" /><span>Remove</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        

        {/* ══ TAB: DOCUMENTATION VERIFICATION ════════════════════════════════ */}
        {activeTab === "verification" && (
          <div className="space-y-6">
            {/* Header & Filter Controls */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-primary" /> Attorney Credentials & License Verification
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  Review uploaded Bar IDs, Practice Certificates, and legal degrees before granting public directory status.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-500">Filter status:</span>
                <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1 text-xs">
                  <button
                    onClick={() => setVerificationFilter("pending")}
                    className={`px-3 py-1.5 rounded-md font-bold transition ${
                      verificationFilter === "pending"
                        ? "bg-amber-500 text-white shadow-xs"
                        : "text-gray-600 hover:text-slate-900"
                    }`}
                  >
                    Pending ({lawyers.filter((l) => !l.is_verified).length})
                  </button>
                  <button
                    onClick={() => setVerificationFilter("verified")}
                    className={`px-3 py-1.5 rounded-md font-bold transition ${
                      verificationFilter === "verified"
                        ? "bg-green-600 text-white shadow-xs"
                        : "text-gray-600 hover:text-slate-900"
                    }`}
                  >
                    Verified ({lawyers.filter((l) => l.is_verified).length})
                  </button>
                  <button
                    onClick={() => setVerificationFilter("all")}
                    className={`px-3 py-1.5 rounded-md font-bold transition ${
                      verificationFilter === "all"
                        ? "bg-primary text-white shadow-xs"
                        : "text-gray-600 hover:text-slate-900"
                    }`}
                  >
                    All ({lawyers.length})
                  </button>
                </div>
              </div>
            </div>

            {/* Verification Cards Feed */}
            {(() => {
              const list = lawyers.filter((l) => {
                if (verificationFilter === "pending") return !l.is_verified;
                if (verificationFilter === "verified") return l.is_verified;
                return true;
              });

              if (list.length === 0) {
                return (
                  <div className="card p-12 text-center bg-white border border-gray-200">
                    <ShieldCheck className="h-12 w-12 text-green-500 mx-auto mb-3" />
                    <h3 className="text-base font-bold text-slate-800">
                      {verificationFilter === "pending" ? "No pending documents to review!" : "No attorneys in this filter"}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      {verificationFilter === "pending"
                        ? "All registered attorneys have been verified or no applications are pending."
                        : "Try toggling between Pending and Verified filters above."}
                    </p>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 gap-5">
                  {list.map((lawyer) => {
                    const name = lawyer.user?.full_name || lawyer.full_name || "Unnamed Attorney";
                    const email = lawyer.user?.email || lawyer.email || "No email";
                    const docs = lawyer.documents || [];

                    return (
                      <div
                        key={lawyer.id}
                        className={`card p-6 bg-white border transition shadow-sm ${
                          lawyer.is_verified ? "border-green-200" : "border-amber-300 ring-1 ring-amber-200"
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                          {/* Lawyer Info Summary */}
                          <div className="flex items-start gap-4">
                            <div className="w-14 h-14 rounded-xl bg-slate-900 text-gold flex items-center justify-center font-bold text-lg shrink-0 border border-gold/30">
                              {name.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2.5 flex-wrap">
                                <h3 className="font-bold text-base text-slate-900">{name}</h3>
                                {lawyer.is_verified ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase bg-green-100 text-green-800 px-2.5 py-0.5 rounded-full">
                                    <Check className="h-3.5 w-3.5" /> Verified Practitioner
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full animate-pulse">
                                    <AlertCircle className="h-3.5 w-3.5 text-amber-700" /> Pending License Review
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-gray-500 mt-0.5">{email} • {lawyer.phone || lawyer.user?.phone || "No phone"}</p>

                              <div className="flex items-center gap-3 text-xs mt-2.5 flex-wrap">
                                <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-700 font-semibold">{lawyer.specialization}</span>
                                <span className="text-gray-400">•</span>
                                <span className="font-mono text-slate-800 font-medium">Bar Reg: {lawyer.bar_number}</span>
                                <span className="text-gray-400">•</span>
                                <span>{lawyer.experience_years} Years Experience</span>
                                <span className="text-gray-400">•</span>
                                <span>{lawyer.location || "Remote"}</span>
                              </div>

                              {lawyer.qualifications && (
                                <p className="text-xs text-slate-600 mt-2 bg-gray-50 p-2 rounded border border-gray-100">
                                  <span className="font-bold text-slate-700">Declared Qualifications:</span> {lawyer.qualifications}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Quick Decision Actions */}
                          <div className="flex items-center gap-2 shrink-0 self-start">
                            {!lawyer.is_verified ? (
                              <button
                                onClick={() => handleVerifyLawyer(lawyer.id)}
                                className="bg-green-600 hover:bg-green-700 text-white text-xs font-bold py-2 px-4 rounded-lg shadow-sm flex items-center gap-1.5 transition"
                              >
                                <Check className="h-4 w-4" /> Approve & Verify License
                              </button>
                            ) : (
                              <button
                                onClick={async () => {
                                  try {
                                    await fetchAPI(`/lawyers/${lawyer.id}`, {
                                      method: "PUT",
                                      body: JSON.stringify({ is_verified: false }),
                                    });
                                    showToast(`Verification revoked for ${name}.`);
                                    loadLawyers();
                                  } catch (err: any) {
                                    showToast(err.message || "Failed", "error");
                                  }
                                }}
                                className="bg-amber-50 hover:bg-amber-600 text-amber-800 hover:text-white border border-amber-300 text-xs font-semibold py-2 px-3 rounded-lg transition"
                              >
                                Revoke Verification
                              </button>
                            )}
                            <button
                              onClick={() => setEditingLawyer({ ...lawyer, full_name: name, email: email, phone: lawyer.phone || lawyer.user?.phone || "" })}
                              className="btn-outline text-xs py-2 px-3 flex items-center gap-1"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Details
                            </button>
                          </div>
                        </div>

                        {/* Documents Section */}
                        <div className="mt-5 pt-4 border-t border-gray-100">
                          <div className="flex items-center justify-between mb-2.5">
                            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                              <FileText className="h-4 w-4 text-primary" /> Submitted Verification Documents ({docs.length})
                            </h4>
                            <span className="text-[11px] text-gray-500">
                              {docs.length === 0 ? "No files uploaded during registration" : "Click to view document contents"}
                            </span>
                          </div>

                          {docs.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                              {docs.map((doc, docIdx) => (
                                <div
                                  key={docIdx}
                                  onClick={() =>
                                    setSelectedDocPreview({
                                      name: doc.name,
                                      type: doc.type,
                                      url: doc.url,
                                      lawyerName: lawyer.full_name,
                                      barNumber: lawyer.bar_number,
                                    })
                                  }
                                  className="bg-gray-50 border border-gray-200 hover:border-primary p-3 rounded-xl flex items-center justify-between gap-2.5 transition group cursor-pointer hover:bg-blue-50/50 shadow-xs"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-primary flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-white transition">
                                      <FileText className="h-4 w-4" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-slate-900 truncate group-hover:text-primary transition" title={doc.name}>
                                        {doc.name}
                                      </p>
                                      <p className="text-[10px] text-gray-500 truncate">
                                        <span className="font-semibold text-primary">{doc.type}</span> • {doc.size || "1.5 MB"}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="shrink-0 flex items-center gap-1">
                                    <span
                                      className="text-[11px] font-bold text-primary bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md flex items-center gap-1.5 group-hover:bg-primary group-hover:text-white transition shadow-xs"
                                      title="Click to Open and Inspect Document"
                                    >
                                      <Eye className="h-3.5 w-3.5" /> Open
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="bg-amber-50/60 border border-amber-200/80 rounded-lg p-3 text-xs text-amber-800 flex items-center gap-2">
                              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                              <span>Applicant did not upload digital files. You may request official documents via <strong>{email}</strong> before approving.</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        
        {activeTab === "clients" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <div className="relative w-full sm:w-96">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search clients by name, email, phone..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button onClick={loadClients} className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5">
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </button>
                <button
                  onClick={() => {
                    setIsCreatingClient(true);
                    setEditingClient({
                      id: 0,
                      full_name: "",
                      email: "",
                      phone: "+1 555-010-0000",
                      role: "client",
                      is_active: true,
                    });
                  }}
                  className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" /> Add New Client
                </button>
              </div>
            </div>

            {clientsLoading ? (
              <div className="py-20 text-center">
                <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-gray-500">Loading registered clients...</p>
              </div>
            ) : filteredClients.length === 0 ? (
              <div className="card p-12 text-center">
                <User className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-800">No clients found</h3>
                <p className="text-gray-500 text-xs mt-1">Register new clients or adjust search filters.</p>
              </div>
            ) : (
              <div className="card overflow-hidden border border-gray-200 shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase font-bold text-gray-600">
                        <th className="py-3.5 px-4">Client Name</th>
                        <th className="py-3.5 px-4">Email</th>
                        <th className="py-3.5 px-4">Phone</th>
                        <th className="py-3.5 px-4">Bookings</th>
                        <th className="py-3.5 px-4">Account Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredClients.map((client) => (
                        <tr key={client.id} className="hover:bg-blue-50/40 transition">
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-blue-100 text-primary flex items-center justify-center font-bold text-sm">
                                {client.full_name?.charAt(0) || "C"}
                              </div>
                              <p className="font-bold text-slate-900">{client.full_name}</p>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-gray-600">{client.email}</td>
                          <td className="py-4 px-4 font-mono text-xs text-slate-700">{client.phone || "—"}</td>
                          <td className="py-4 px-4">
                            <button
                              type="button"
                              onClick={() => openConsultationsModal("client", client.id, client.full_name, client.email)}
                              className="bg-blue-50 hover:bg-blue-100 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-blue-200 transition inline-flex items-center gap-1"
                              title="Click to view & handle client's consultations"
                            >
                              <Calendar className="h-3 w-3" />
                              {client.appointments_count ?? 0} consultations
                            </button>
                          </td>
                          <td className="py-4 px-4">
                            {client.is_active ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase bg-green-100 text-green-800 px-2 py-0.5 rounded-full">
                                <Check className="h-3 w-3" /> Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase bg-red-100 text-red-800 px-2 py-0.5 rounded-full">
                                Suspended
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => openConsultationsModal("client", client.id, client.full_name, client.email)}
                                className="bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 hover:border-emerald-600 py-1.5 px-2.5 text-xs font-bold rounded-md transition flex items-center gap-1"
                                title="View & handle this client's consultations"
                              >
                                <Calendar className="h-3.5 w-3.5" /><span>Consultations</span>
                              </button>
                              <button
                                onClick={() => {
                                  setIsCreatingClient(false);
                                  setEditingClient({ ...client });
                                }}
                                className="bg-blue-50 hover:bg-primary text-primary hover:text-white border border-blue-200 hover:border-primary py-1.5 px-2.5 text-xs font-bold rounded-md transition flex items-center gap-1"
                              >
                                <Edit3 className="h-3.5 w-3.5" /><span>Edit</span>
                              </button>
                              <button
                                onClick={() => setClientToDelete(client)}
                                className="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 py-1.5 px-2.5 text-xs font-bold rounded-md transition flex items-center gap-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" /><span>Remove</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        

        {/* ══ TAB 3: DOCUMENTS ═══════════════════════════════════════════════ */}
        {activeTab === "documents" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <div className="relative w-full sm:w-96">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input type="text" placeholder="Search articles by title, category..." value={resourceSearch} onChange={(e) => setResourceSearch(e.target.value)} className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary" />
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button onClick={loadResources} className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
                <button
                  onClick={() => { setIsCreatingResource(true); setEditingResource({ id: 0, title: "", category: "Constitution", summary: "", content: "", author: "THE LAW GO Editorial Bureau", read_time: "5 min read", jurisdiction: "Federal / National" }); }}
                  className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
                ><Plus className="h-3.5 w-3.5" /> Add New Legal Document</button>
              </div>
            </div>

            {resourcesLoading ? (
              <div className="py-20 text-center"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" /><p className="text-sm text-gray-500">Loading documents...</p></div>
            ) : filteredResources.length === 0 ? (
              <div className="card p-12 text-center"><BookOpen className="h-12 w-12 text-gray-300 mx-auto mb-3" /><h3 className="text-base font-bold text-slate-800">No resources found</h3></div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredResources.map((res) => (
                  <div key={res.id} className="card p-5 flex flex-col justify-between border border-gray-200 hover:shadow-md transition bg-white rounded-xl">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider bg-blue-50 text-primary px-2.5 py-0.5 rounded-full border border-blue-100">{res.category}</span>
                        {res.pdf_url ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                            <FileText className="h-3 w-3" /> PDF {res.page_count ? `(${res.page_count} pgs)` : ""}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">{res.read_time}</span>
                        )}
                      </div>
                      <h3 className="font-bold text-slate-900 text-base mb-2 line-clamp-2">{res.title}</h3>
                      <p className="text-xs text-gray-500 line-clamp-3 mb-4 leading-relaxed">{res.summary}</p>
                    </div>

                    <div className="pt-3 border-t border-gray-100 space-y-2.5">
                      {res.pdf_url && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPreviewDocPdf({ title: res.title, url: res.pdf_url!, pages: res.page_count })}
                            className="flex-1 py-1 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold rounded flex items-center justify-center gap-1 transition"
                          >
                            <Eye className="h-3 w-3" /> View PDF
                          </button>
                          <a
                            href={res.pdf_url}
                            download={res.file_name || `${res.title.replace(/\s+/g, '_')}.pdf`}
                            className="py-1 px-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded flex items-center justify-center gap-1 transition"
                            title="Download PDF"
                          >
                            <Download className="h-3 w-3" /> Download
                          </a>
                        </div>
                      )}

                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-gray-400">{res.jurisdiction}</span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { setIsCreatingResource(false); setEditingResource(res); }} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition" title="Edit Article"><Edit3 className="h-4 w-4" /></button>
                          <button onClick={() => handleDeleteResource(res.id, res.title)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition" title="Delete Article"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        

        {/* ══ TAB 4: HERO SLIDES ═════════════════════════════════════════════ */}
        {activeTab === "slides" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <div>
                <h2 className="font-bold text-slate-900 text-base">Homepage Hero Carousel Slides</h2>
                <p className="text-xs text-gray-500 mt-0.5">Add, reorder, show/hide, or delete banners on the homepage slider.</p>
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button onClick={loadSlides} className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
                <button
                  onClick={() => { setIsCreatingSlide(true); setEditingSlide({ ...BLANK_SLIDE, id: 0, sort_order: slides.length + 1 }); setPreviewUrl(""); }}
                  className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
                ><Plus className="h-3.5 w-3.5" /> Add New Slide</button>
              </div>
            </div>

            {slidesLoading ? (
              <div className="py-20 text-center"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" /><p className="text-sm text-gray-500">Loading slides...</p></div>
            ) : slides.length === 0 ? (
              <div className="card p-12 text-center"><ImageIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" /><h3 className="text-base font-bold text-slate-800">No slides configured</h3></div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {slides.map((slide) => (
                  <div key={slide.id} className={`card overflow-hidden border transition flex flex-col justify-between ${slide.is_active ? "border-gray-200 shadow-sm" : "border-dashed border-gray-300 opacity-60 bg-gray-50"}`}>
                    <div>
                      <div className="relative h-44 bg-slate-900 overflow-hidden">
                        <img src={slide.image_url} alt={slide.title} className="w-full h-full object-cover" />
                        <div className="absolute top-2 left-2 flex gap-1.5">
                          <span className="bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">Order #{slide.sort_order}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${slide.is_active ? "bg-green-500 text-white" : "bg-gray-600 text-gray-200"}`}>{slide.is_active ? "Active" : "Hidden"}</span>
                        </div>
                      </div>
                      <div className="p-4">
                        <h3 className="font-bold text-slate-900 text-sm mb-1 line-clamp-1">{slide.title}</h3>
                        {slide.subtitle && <p className="text-xs text-gray-500 line-clamp-2 mb-2">{slide.subtitle}</p>}
                      </div>
                    </div>
                    <div className="p-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                      <button onClick={() => handleToggleSlide(slide)} className="text-xs font-semibold flex items-center gap-1 text-gray-600 hover:text-primary">{slide.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {slide.is_active ? "Hide" : "Show"}</button>
                      <div className="flex gap-1.5">
                        <button onClick={() => { setIsCreatingSlide(false); setEditingSlide(slide); setPreviewUrl(slide.image_url); }} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md"><Edit3 className="h-4 w-4" /></button>
                        <button onClick={() => setSlideToDelete(slide)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        

        {/* ══ TAB 5: WEBSITE PROFILES & CONTACT SETTINGS ═════════════════════ */}
        {activeTab === "profiles" && (
          <div className="space-y-8">
            
            {/* Top Info Banner */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Globe className="h-5 w-5 text-primary" /> Website Public Presence & Support Management
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Configure official support email IDs, organization LinkedIn URL, emergency contact phone, and headquarters office address.
                </p>
              </div>
              <button 
                onClick={loadSiteSettings} 
                className="btn-outline text-xs py-2 px-3 self-start md:self-auto flex items-center gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh Settings
              </button>
            </div>

            {/* Section 1: Official Website & Support Contact Settings */}
            <div className="card p-6 border border-gray-200 shadow-sm">
              <h3 className="font-bold text-slate-900 text-sm mb-4 pb-2 border-b border-gray-100 uppercase tracking-wider text-primary flex items-center gap-2">
                <Mail className="h-4 w-4 text-gold" /> Official Platform Support & Social Profiles
              </h3>

              <form onSubmit={handleSaveSiteSettings} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Customer Support Email ID
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="support@thelawgo.com"
                      value={siteSettings.support_email}
                      onChange={(e) => setSiteSettings({ ...siteSettings, support_email: e.target.value })}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary font-medium"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      Rendered in footer, help center, and client inquiry confirmations.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      General Contact & Editorial Email ID
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="contact@thelawgo.com"
                      value={siteSettings.contact_email}
                      onChange={(e) => setSiteSettings({ ...siteSettings, contact_email: e.target.value })}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary font-medium"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      General inquiries and media correspondence email.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Official LinkedIn Profile / Company Page URL
                    </label>
                    <input
                      type="url"
                      required
                      placeholder="https://www.linkedin.com/company/the-law-go"
                      value={siteSettings.linkedin_url}
                      onChange={(e) => setSiteSettings({ ...siteSettings, linkedin_url: e.target.value })}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      Linked directly in footer and public profile badges.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Official Phone / Support Hotline
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="+91 9905953663"
                      value={siteSettings.phone}
                      onChange={(e) => setSiteSettings({ ...siteSettings, phone: e.target.value })}
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      Emergency helpline displayed across site footer.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Headquarters / Office Address
                  </label>
                  <input
                    type="text"
                    placeholder="NRI Rd, V I T Campus, Sector-36, Karolan Ka Barh, Seesyawas, Jaipur, Rajasthan 302017"
                    value={siteSettings.office_address}
                    onChange={(e) => setSiteSettings({ ...siteSettings, office_address: e.target.value })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={siteSettingsSaving}
                    className="btn-primary text-xs py-2.5 px-6 font-semibold flex items-center gap-2 shadow-sm"
                  >
                    {siteSettingsSaving ? "Saving Settings..." : "Save Website Contact & LinkedIn Settings"}
                  </button>
                </div>
              </form>
            </div>

            {/* Section 2: Automated Background WhatsApp Gateway (No manual click-links) */}
            <div className="card p-6 border border-gray-200 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider text-primary flex items-center gap-2">
                    <MessageCircle className="h-4 w-4 text-emerald-600" /> Automated WhatsApp Notification Sender
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    Connect one WhatsApp account via QR code (100% free) so registration, approval, and booking WhatsApp alerts send automatically in the background without any manual links.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                      waGateway?.status === "connected" || waGateway?.hasCloudApi
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : waGateway?.status === "qr" || waGateway?.status === "connecting"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}
                  >
                    {waGateway?.status === "connected" || waGateway?.hasCloudApi ? (
                      <>
                        <Wifi className="h-3.5 w-3.5" />
                        {waGateway?.hasCloudApi ? "Cloud API Active" : "Connected"}
                      </>
                    ) : waGateway?.status === "qr" ? (
                      <>
                        <QrCode className="h-3.5 w-3.5" /> Scan QR Code
                      </>
                    ) : waGateway?.status === "connecting" ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Connecting...
                      </>
                    ) : (
                      <>
                        <WifiOff className="h-3.5 w-3.5" /> Disconnected
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={loadWhatsAppStatus}
                    className="btn-outline text-xs py-1.5 px-2.5"
                    title="Refresh WhatsApp status"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {waGateway?.lastError && waGateway.status !== "connected" && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg p-3">
                  {waGateway.lastError}
                </div>
              )}

              {waGateway?.status === "connected" ? (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      WhatsApp Linked &amp; Ready for Automatic Delivery
                    </p>
                    <p className="text-xs text-emerald-800">
                      Sender Account:{" "}
                      <span className="font-mono font-bold">
                        {waGateway.connectedNumber || "Linked Device"}
                      </span>
                      {waGateway.connectedName ? ` (${waGateway.connectedName})` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={waLoading}
                    onClick={handleDisconnectWhatsApp}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition shrink-0"
                  >
                    {waLoading ? "Disconnecting..." : "Disconnect WhatsApp"}
                  </button>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-6 items-center">
                  <div className="space-y-3 text-xs text-gray-600">
                    <p className="font-bold text-slate-900 text-sm">How to link your WhatsApp (Takes 15 seconds):</p>
                    <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                      <li>Click <strong>Generate QR Code</strong> below.</li>
                      <li>Open <strong>WhatsApp</strong> on your phone &rarr; <strong>Menu / Settings</strong> &rarr; <strong>Linked Devices</strong>.</li>
                      <li>Tap <strong>Link a Device</strong> and scan the QR code shown here.</li>
                    </ol>
                    <div className="pt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={waLoading}
                        onClick={() => handleConnectWhatsApp(waGateway?.status === "qr")}
                        className="btn-primary text-xs py-2.5 px-5 font-semibold flex items-center gap-2"
                      >
                        <QrCode className="h-4 w-4" />
                        {waLoading
                          ? "Generating QR..."
                          : waGateway?.status === "qr"
                          ? "Refresh QR Code"
                          : "Generate QR Code"}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-center p-4 bg-slate-50 border border-dashed border-gray-300 rounded-xl min-h-[240px]">
                    {waGateway?.qrDataUrl ? (
                      <div className="text-center space-y-2">
                        <img
                          src={waGateway.qrDataUrl}
                          alt="WhatsApp Link QR Code"
                          className="w-52 h-52 mx-auto rounded-lg border border-gray-200 bg-white p-2 shadow-xs"
                        />
                        <p className="text-[11px] font-semibold text-emerald-700">
                          Scan with WhatsApp &rarr; Linked Devices
                        </p>
                      </div>
                    ) : (
                      <div className="text-center text-xs text-gray-500 space-y-2 max-w-xs">
                        <QrCode className="h-10 w-10 text-gray-400 mx-auto" />
                        <p>
                          Click <strong>Generate QR Code</strong> to link your WhatsApp number for automatic notifications.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Live Test Sender */}
              <form
                onSubmit={handleSendTestWhatsApp}
                className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
              >
                <div className="flex-1">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Send Test WhatsApp Notification
                  </label>
                  <input
                    type="tel"
                    value={waTestPhone}
                    onChange={(e) => setWaTestPhone(e.target.value)}
                    placeholder="Enter phone number (e.g. +919876543210)"
                    className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  />
                </div>
                <button
                  type="submit"
                  disabled={waTestSending || !waTestPhone.trim()}
                  className="btn-outline text-xs py-2.5 px-5 font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {waTestSending ? "Sending..." : "Send Test Message"}
                </button>
              </form>

              {/* Delivery Safety Mode (Prevent texting random/unassigned numbers while site is not live) */}
              <form
                onSubmit={handleSaveWhatsAppPolicy}
                className="pt-4 border-t border-gray-100 space-y-3 bg-slate-50/70 p-4 rounded-xl border border-slate-200"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      WhatsApp Delivery Mode (Pre-Launch Protection)
                    </h4>
                    <p className="text-[11px] text-gray-600 mt-0.5">
                      Control who can receive automated WhatsApp messages while the website is not live yet.
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase border ${
                      waDeliveryMode === "paused"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : waDeliveryMode === "allowlist"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {waDeliveryMode === "paused"
                      ? "Paused (No Texts Sent)"
                      : waDeliveryMode === "allowlist"
                      ? "Assigned Numbers Only"
                      : "Live (All Users)"}
                  </span>
                </div>

                <div className="grid sm:grid-cols-3 gap-2 text-xs">
                  {[
                    { id: "paused", title: "Paused (Safe)", desc: "Stop all outgoing WhatsApp texts" },
                    { id: "allowlist", title: "Assigned Only", desc: "Send only to listed test/assigned numbers" },
                    { id: "live", title: "Live Mode", desc: "Send to all clients & lawyers" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setWaDeliveryMode(m.id as any)}
                      className={`p-2.5 rounded-lg border text-left transition ${
                        waDeliveryMode === m.id
                          ? "border-primary bg-blue-50/80 ring-1 ring-primary"
                          : "border-gray-200 bg-white hover:border-gray-300"
                      }`}
                    >
                      <p className="font-bold text-slate-900">{m.title}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">{m.desc}</p>
                    </button>
                  ))}
                </div>

                {waDeliveryMode === "allowlist" && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Assigned / Allowed Phone Numbers (comma separated)
                    </label>
                    <input
                      type="text"
                      value={waAllowedInput}
                      onChange={(e) => setWaAllowedInput(e.target.value)}
                      placeholder="+919905953663, +919876543210"
                      className="w-full p-2.5 border border-gray-300 rounded-lg text-xs font-mono bg-white"
                    />
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={waPolicySaving}
                    className="btn-primary text-xs py-2 px-4 font-semibold"
                  >
                    {waPolicySaving ? "Saving..." : "Save Delivery Mode"}
                  </button>
                </div>
              </form>
            </div>

          </div>
        )}

        {/* ══ TAB 7: ADMINISTRATOR MANAGEMENT & DRAG-DOWN DIRECTORY ══════════ */}
        {activeTab === "admins" && (
          <div className="space-y-6">
            
            {/* Top Action Banner */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" /> Administrator Accounts & Superuser Access
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Authorize new platform administrators, manage superuser permissions, and inspect current administrative accounts.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={loadAdmins}
                  className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5"
                  title="Reload admin accounts"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${adminsLoading ? "animate-spin" : ""}`} /> Refresh
                </button>
                <button
                  onClick={() => {
                    setNewAdminError("");
                    setIsCreatingAdmin(true);
                  }}
                  className="btn-primary text-xs py-2 px-4 flex items-center gap-2 shadow-sm"
                >
                  <UserPlus className="h-4 w-4 text-gold" /> Add New Administrator
                </button>
              </div>
            </div>

            {/* Drag-Down Feature: View Other Administrators */}
            <div className="card p-6 border border-gray-200 shadow-sm bg-white space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" /> Registered Administrator Directory
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-blue-100 text-primary border border-blue-200">
                      {admins.length} Total Superusers
                    </span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Use the drag-down selector or the pull-down list below to inspect other platform administrators.
                  </p>
                </div>

                {/* Drag-down Quick Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-600 shrink-0">Filter:</span>
                  <select
                    value={selectedAdminId}
                    onChange={(e) => {
                      setSelectedAdminId(e.target.value);
                      setIsDragDownOpen(true);
                    }}
                    className="text-xs bg-gray-50 border border-gray-300 rounded-lg py-1.5 px-2.5 font-medium text-slate-800 focus:ring-2 focus:ring-primary shadow-xs w-44 sm:w-48 truncate"
                  >
                    <option value="all">All Admins ({admins.length})</option>
                    {admins.map((adm) => (
                      <option key={adm.id} value={adm.id.toString()}>
                        {adm.full_name} {adm.email.toLowerCase() === currentUser?.email?.toLowerCase() ? "(You)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* The Drag-Down Pull Button */}
              <button
                type="button"
                onClick={() => setIsDragDownOpen(!isDragDownOpen)}
                className="w-full flex items-center justify-between p-3.5 bg-gradient-to-r from-blue-50/80 via-white to-blue-50/40 hover:from-blue-100/70 hover:to-indigo-50 border border-blue-200 rounded-xl transition cursor-pointer group shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary text-gold flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                    <Users className="h-4 w-4" />
                  </div>
                  <div className="text-left">
                    <span className="text-xs font-bold text-slate-900 group-hover:text-primary transition flex items-center gap-2">
                      {isDragDownOpen ? "Drag Down Panel: Showing Other Administrators" : "Drag Down to View Other Platform Administrators"}
                      <span className="text-[10px] bg-gold/20 text-slate-900 font-bold px-2 py-0.5 rounded-full border border-gold/40">
                        {admins.filter(a => a.email.toLowerCase() !== currentUser?.email?.toLowerCase()).length} other admin(s)
                      </span>
                    </span>
                    <span className="block text-[11px] text-gray-500">
                      {isDragDownOpen ? "Click to fold / collapse list" : "Click to drag down and inspect full administrator details, emails, and permissions"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-bold text-primary bg-white px-3 py-1.5 rounded-lg border border-blue-200 group-hover:border-primary transition shadow-xs shrink-0">
                  <span>{isDragDownOpen ? "Collapse List" : "Drag Down List"}</span>
                  <ChevronDown className={`h-4 w-4 text-primary transition-transform duration-200 ${isDragDownOpen ? "rotate-180" : ""}`} />
                </div>
              </button>

              {/* Dragged Down Content (Accordion Body) */}
              {isDragDownOpen && (
                <div className="space-y-4 pt-2">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="relative w-full sm:w-80">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search admins by name, email, or phone..."
                        value={adminSearch}
                        onChange={(e) => setAdminSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-primary focus:border-primary"
                      />
                    </div>
                    {selectedAdminId !== "all" && (
                      <button
                        onClick={() => setSelectedAdminId("all")}
                        className="text-xs text-primary font-semibold hover:underline flex items-center gap-1"
                      >
                        <X className="h-3.5 w-3.5" /> Clear Quick Filter
                      </button>
                    )}
                  </div>

                  {adminsLoading ? (
                    <div className="py-12 text-center">
                      <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                      <p className="text-xs text-gray-500">Loading administrators...</p>
                    </div>
                  ) : filteredAdmins.length === 0 ? (
                    <div className="p-8 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200">
                      <Shield className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                      <p className="text-xs font-bold text-gray-600">No administrators match your search filter</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-xs">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-gray-50 border-b border-gray-200 uppercase font-bold text-gray-600 text-[11px]">
                            <th className="py-3 px-4">Administrator</th>
                            <th className="py-3 px-4">Contact Phone</th>
                            <th className="py-3 px-4">Role & Access</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Registered Date</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                          {filteredAdmins.map((adm) => {
                            const isCurrent = adm.email.toLowerCase() === currentUser?.email?.toLowerCase();
                            const isRoot = adm.email.toLowerCase() === "admin@thelawgo.com";

                            return (
                              <tr key={adm.id} className={`hover:bg-slate-50/80 transition ${isCurrent ? "bg-blue-50/30" : ""}`}>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-primary text-gold font-bold flex items-center justify-center text-xs shrink-0 shadow-xs">
                                      {adm.full_name?.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "A"}
                                    </div>
                                    <div>
                                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                        <span>{adm.full_name}</span>
                                        {isCurrent && (
                                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-primary border border-blue-200">
                                            You
                                          </span>
                                        )}
                                        {isRoot && (
                                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
                                            Root
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-gray-500">{adm.email}</div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-gray-600">
                                  {adm.phone || "—"}
                                </td>
                                <td className="py-3 px-4">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-primary border border-blue-200">
                                    <Shield className="h-3 w-3 text-gold" /> {isRoot ? "Root Superuser" : "Platform Administrator"}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Active
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-gray-500 text-[11px]">
                                  {adm.created_at || "2026-01-01"}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  {isRoot || isCurrent ? (
                                    <span className="text-[10px] text-gray-400 italic">Protected</span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setAdminToDelete(adm)}
                                      className="text-red-500 hover:text-red-700 hover:bg-red-50 font-semibold text-xs py-1 px-2.5 rounded-lg border border-transparent hover:border-red-200 inline-flex items-center gap-1 transition"
                                      title="Revoke administrator privileges"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" /> Remove
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>


          </div>
        )}

        {/* ══ TAB 8: CONSULTATION CALL RECORDINGS ════════════════════════════ */}
        {activeTab === "recordings" && (
          <div className="space-y-6">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Disc className="h-5 w-5 text-rose-500" /> Client &amp; Advocate Call Recordings
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Admin access to all recorded client–lawyer video and audio consultation sessions.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={recordingSearch}
                    onChange={(e) => setRecordingSearch(e.target.value)}
                    placeholder="Search client or lawyer..."
                    className="pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-xs"
                  />
                </div>
                <button
                  onClick={loadRecordings}
                  className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${recordingsLoading ? "animate-spin" : ""}`} /> Refresh
                </button>
              </div>
            </div>

            {selectedRecording && (
              <div className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden shadow-md">
                <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-white">
                  <div>
                    <p className="text-sm font-bold">
                      {selectedRecording.client_name} &amp; {selectedRecording.lawyer_name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(selectedRecording.created_at).toLocaleString()} • {selectedRecording.duration_seconds}s • {selectedRecording.size_label}
                    </p>
                  </div>
                  <a
                    href={selectedRecording.data_url}
                    download={`recording-${selectedRecording.id}.webm`}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                </div>
                <div className="p-4 flex justify-center bg-black">
                  {selectedRecording.mode === "video" ? (
                    <video
                      key={selectedRecording.id}
                      src={selectedRecording.data_url}
                      controls
                      className="w-full max-h-[380px] rounded-lg"
                    />
                  ) : (
                    <audio
                      key={selectedRecording.id}
                      src={selectedRecording.data_url}
                      controls
                      className="w-full max-w-xl my-4"
                    />
                  )}
                </div>
              </div>
            )}

            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              {recordings.filter((r) => {
                const q = recordingSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  String(r.client_name || "").toLowerCase().includes(q) ||
                  String(r.lawyer_name || "").toLowerCase().includes(q)
                );
              }).length === 0 ? (
                <div className="p-10 text-center text-gray-500 text-sm">
                  No call recordings found yet.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {recordings
                    .filter((r) => {
                      const q = recordingSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        String(r.client_name || "").toLowerCase().includes(q) ||
                        String(r.lawyer_name || "").toLowerCase().includes(q)
                      );
                    })
                    .map((rec) => (
                      <div key={rec.id} className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-gray-50">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                            {rec.mode === "video" ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {rec.client_name} <span className="text-gray-400 font-normal">with</span> {rec.lawyer_name}
                            </p>
                            <p className="text-[11px] text-gray-500">
                              {new Date(rec.created_at).toLocaleString()} • {rec.duration_seconds}s • {rec.size_label}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedRecording(rec)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white hover:bg-primary/90"
                          >
                            {selectedRecording?.id === rec.id ? "Playing" : "Play"}
                          </button>
                          <a
                            href={rec.data_url}
                            download={`recording-${rec.id}.webm`}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-100 text-slate-700 inline-flex items-center gap-1"
                          >
                            <Download className="h-3.5 w-3.5" /> Save
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDeleteRecording(rec.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete recording"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

          </main>
        </div>
      </div>

      {/* ── MODAL: EDIT LAWYER (NEW) ────────────────────────────────────────── */}
      {editingLawyer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="card max-w-2xl w-full p-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200 mb-6">
              <h2 className="text-xl font-serif font-bold text-slate-900 flex items-center gap-2">
                <Edit3 className="h-5 w-5 text-gold" /> Edit Attorney Profile
              </h2>
              <button onClick={() => setEditingLawyer(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={handleSaveLawyer} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Full Name & Title</label>
                  <input
                    type="text"
                    required
                    value={editingLawyer.full_name || ""}
                    onChange={(e) => setEditingLawyer({ ...editingLawyer, full_name: e.target.value })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={editingLawyer.email || ""}
                    onChange={(e) => setEditingLawyer({ ...editingLawyer, email: e.target.value })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={editingLawyer.phone || ""}
                    onChange={(e) => setEditingLawyer({ ...editingLawyer, phone: e.target.value })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Consultation Fee (₹/hr)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editingLawyer.fee_per_hour}
                    onChange={(e) => setEditingLawyer({ ...editingLawyer, fee_per_hour: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary font-bold text-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editingLawyer.experience_years}
                    onChange={(e) => setEditingLawyer({ ...editingLawyer, experience_years: parseInt(e.target.value) || 0 })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Legal Specialization</label>
                  <select
                    value={editingLawyer.specialization}
                    onChange={(e) => setEditingLawyer({ ...editingLawyer, specialization: e.target.value })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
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
                  <label className="block text-xs font-bold text-gray-700 mb-1">Jurisdiction / Location</label>
                  <input
                    type="text"
                    value={editingLawyer.location}
                    onChange={(e) => setEditingLawyer({ ...editingLawyer, location: e.target.value })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Bar Council Registration Number</label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={40}
                    pattern={BAR_ENROLLMENT_HTML_PATTERN}
                    value={editingLawyer.bar_number}
                    onChange={(e) => setEditingLawyer({ ...editingLawyer, bar_number: e.target.value })}
                    placeholder="e.g., D/1234/2022"
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Avatar Image URL</label>
                  <input
                    type="url"
                    value={editingLawyer.avatar_url || ""}
                    onChange={(e) => setEditingLawyer({ ...editingLawyer, avatar_url: e.target.value })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Qualifications & Degrees</label>
                <input
                  type="text"
                  value={editingLawyer.qualifications}
                  onChange={(e) => setEditingLawyer({ ...editingLawyer, qualifications: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Professional Bio / About</label>
                <textarea
                  rows={3}
                  value={editingLawyer.about}
                  onChange={(e) => setEditingLawyer({ ...editingLawyer, about: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Uploaded Documents Review */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><FileText className="h-4 w-4 text-primary" /> Submitted Verification Documents</span>
                  <span className="text-[11px] font-normal text-gray-500">{editingLawyer.documents?.length || 0} attached</span>
                </label>
                {editingLawyer.documents && editingLawyer.documents.length > 0 ? (
                  <div className="space-y-2">
                    {editingLawyer.documents.map((doc, dIdx) => (
                      <div
                        key={dIdx}
                        onClick={() =>
                          setSelectedDocPreview({
                            name: doc.name,
                            type: doc.type,
                            url: doc.url,
                            lawyerName: editingLawyer.full_name,
                            barNumber: editingLawyer.bar_number,
                          })
                        }
                        className="bg-white border border-gray-200 hover:border-primary rounded-lg p-2.5 flex items-center justify-between text-xs cursor-pointer hover:bg-blue-50/40 transition"
                      >
                        <div>
                          <p className="font-bold text-slate-800">{doc.name}</p>
                          <p className="text-[10px] text-gray-500"><span className="text-primary font-semibold">{doc.type}</span> • {doc.size || "1.2 MB"}</p>
                        </div>
                        <span className="text-primary font-bold text-[11px] flex items-center gap-1 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          <Eye className="h-3 w-3" /> Open
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-500 italic">No verification documents attached by applicant yet.</p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="lawyer_verified"
                  checked={editingLawyer.is_verified}
                  onChange={(e) => setEditingLawyer({ ...editingLawyer, is_verified: e.target.checked })}
                  className="h-4 w-4 text-primary rounded focus:ring-primary"
                />
                <label htmlFor="lawyer_verified" className="text-xs font-semibold text-gray-800 cursor-pointer">
                  Mark as Verified Attorney (visible on public directory)
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setEditingLawyer(null)} className="btn-outline text-xs py-2 px-4">Cancel</button>
                <button type="submit" className="btn-primary text-xs py-2 px-5">Save Attorney Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      

      {/* ── MODAL: EDIT / CREATE CLIENT (NEW) ───────────────────────────────── */}
      {editingClient && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-5">
              <h2 className="text-lg font-serif font-bold text-slate-900 flex items-center gap-2">
                <User className="h-5 w-5 text-primary" /> {isCreatingClient ? "Add New Client" : "Edit Client Details"}
              </h2>
              <button onClick={() => setEditingClient(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={handleSaveClient} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editingClient.full_name}
                  onChange={(e) => setEditingClient({ ...editingClient, full_name: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={editingClient.email}
                  onChange={(e) => setEditingClient({ ...editingClient, email: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={editingClient.phone}
                  onChange={(e) => setEditingClient({ ...editingClient, phone: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="client_active"
                  checked={editingClient.is_active}
                  onChange={(e) => setEditingClient({ ...editingClient, is_active: e.target.checked })}
                  className="h-4 w-4 text-primary rounded focus:ring-primary"
                />
                <label htmlFor="client_active" className="text-xs font-semibold text-gray-800 cursor-pointer">
                  Active Account (allowed to book consultations and log in)
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setEditingClient(null)} className="btn-outline text-xs py-2 px-4">Cancel</button>
                <button type="submit" className="btn-primary text-xs py-2 px-5">Save Client</button>
              </div>
            </form>
          </div>
        </div>
      )}

      

      {/* ── MODAL: CONFIRM DELETE CLIENT (NEW) ──────────────────────────────── */}
      {clientToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-sm w-full p-6 text-center">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-lg mb-2">Remove Client?</h3>
            <p className="text-gray-500 text-xs mb-6">
              Are you sure you want to delete <span className="font-bold text-slate-800">{clientToDelete.full_name}</span>? Their consultation bookings will also be cancelled.
            </p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setClientToDelete(null)} className="btn-outline text-xs py-2 px-4">Cancel</button>
              <button onClick={confirmDeleteClient} className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs py-2 px-4 rounded-lg">Confirm Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: CONFIRM DELETE LAWYER ────────────────────────────────────── */}
      {lawyerToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-sm w-full p-6 text-center">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4"><Trash2 className="h-6 w-6" /></div>
            <h3 className="font-bold text-slate-900 text-lg mb-2">Remove Attorney?</h3>
            <p className="text-gray-500 text-xs mb-6">Are you sure you want to remove <span className="font-bold text-slate-800">{lawyerToDelete.full_name || lawyerToDelete.user?.full_name}</span> from the directory?</p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setLawyerToDelete(null)} className="btn-outline text-xs py-2 px-4">Cancel</button>
              <button onClick={confirmDeleteLawyer} className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs py-2 px-4 rounded-lg">Confirm Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: EDIT / CREATE DOCUMENT ───────────────────────────────────── */}
      {editingResource && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="card max-w-2xl w-full p-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-5">
              <h2 className="text-lg font-serif font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-gold" /> {isCreatingResource ? "Add New Legal Document" : "Edit Document"}
              </h2>
              <button onClick={() => setEditingResource(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={handleSaveResource} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Document Title</label>
                <input type="text" required value={editingResource.title} onChange={(e) => setEditingResource({ ...editingResource, title: e.target.value })} className="w-full p-2.5 border border-gray-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Category</label>
                  <select value={editingResource.category} onChange={(e) => setEditingResource({ ...editingResource, category: e.target.value })} className="w-full p-2.5 border border-gray-300 rounded-lg">
                    <option>Constitution</option><option>Corporate Law</option><option>Criminal Law</option><option>Family Law</option><option>Cyber Crime</option><option>Taxation</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Jurisdiction</label>
                  <input type="text" value={editingResource.jurisdiction} onChange={(e) => setEditingResource({ ...editingResource, jurisdiction: e.target.value })} className="w-full p-2.5 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Summary Overview</label>
                <textarea rows={2} required value={editingResource.summary} onChange={(e) => setEditingResource({ ...editingResource, summary: e.target.value })} className="w-full p-2.5 border border-gray-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-3 gap-3 bg-gray-50 p-3 rounded-lg border border-gray-200">
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Attached PDF File URL (e.g. /legal-docs/file.pdf)</label>
                  <input type="text" placeholder="/legal-docs/document.pdf" value={editingResource.pdf_url || ""} onChange={(e) => setEditingResource({ ...editingResource, pdf_url: e.target.value })} className="w-full p-2 border border-gray-300 rounded text-xs bg-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Page Count</label>
                  <input type="number" placeholder="e.g. 137" value={editingResource.page_count || ""} onChange={(e) => setEditingResource({ ...editingResource, page_count: e.target.value ? Number(e.target.value) : undefined })} className="w-full p-2 border border-gray-300 rounded text-xs bg-white" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Full Content (Markdown Supported)</label>
                <textarea rows={6} required value={editingResource.content} onChange={(e) => setEditingResource({ ...editingResource, content: e.target.value })} className="w-full p-2.5 border border-gray-300 rounded-lg font-mono text-xs" />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setEditingResource(null)} className="btn-outline text-xs py-2 px-4">Cancel</button>
                <button type="submit" className="btn-primary text-xs py-2 px-5">Save Document</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: ADMIN PREVIEW LEGAL DOCUMENT PDF ──────────────────────────── */}
      {previewDocPdf && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden border border-gray-200">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-lg bg-gold/20 flex items-center justify-center text-gold shrink-0">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm truncate">{previewDocPdf.title}</h3>
                  <p className="text-[11px] text-gray-300">
                    Official Statutory Bare Act {previewDocPdf.pages ? `• ${previewDocPdf.pages} Pages` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewDocPdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-gray-200 hover:text-white text-xs font-medium flex items-center gap-1.5 transition"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open Tab
                </a>
                <a
                  href={previewDocPdf.url}
                  download
                  className="px-3 py-1.5 rounded-lg bg-gold text-primary hover:bg-amber-400 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
                <button
                  onClick={() => setPreviewDocPdf(null)}
                  className="p-1.5 text-gray-400 hover:text-white hover:bg-slate-800 rounded-lg transition ml-2"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 relative">
              <iframe
                src={`${previewDocPdf.url}#toolbar=1`}
                className="w-full h-full border-0"
                title={previewDocPdf.title}
              />
            </div>
          </div>
        </div>
      )}

      

      {/* ── MODAL: EDIT / CREATE HERO SLIDE ─────────────────────────────────── */}
      {editingSlide && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="card max-w-xl w-full p-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-5">
              <h2 className="text-lg font-serif font-bold text-slate-900 flex items-center gap-2">
                <ImageIcon className="h-5 w-5 text-gold" /> {isCreatingSlide ? "Add New Hero Banner" : "Edit Hero Banner"}
              </h2>
              <button onClick={() => setEditingSlide(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={handleSaveSlide} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Headline Title</label>
                <input type="text" required value={editingSlide.title} onChange={(e) => setEditingSlide({ ...editingSlide, title: e.target.value })} className="w-full p-2.5 border border-gray-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Subtitle</label>
                <textarea rows={2} value={editingSlide.subtitle || ""} onChange={(e) => setEditingSlide({ ...editingSlide, subtitle: e.target.value })} className="w-full p-2.5 border border-gray-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Image URL</label>
                <input type="url" required value={editingSlide.image_url} onChange={(e) => { setEditingSlide({ ...editingSlide, image_url: e.target.value }); setPreviewUrl(e.target.value); }} className="w-full p-2.5 border border-gray-300 rounded-lg text-xs" />
              </div>
              {previewUrl && (
                <div className="rounded-lg overflow-hidden border border-gray-200 h-32">
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" onError={() => setPreviewUrl("")} />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Button Text</label>
                  <input type="text" value={editingSlide.button_text || ""} onChange={(e) => setEditingSlide({ ...editingSlide, button_text: e.target.value })} className="w-full p-2.5 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Button Link</label>
                  <input type="text" value={editingSlide.button_url || ""} onChange={(e) => setEditingSlide({ ...editingSlide, button_url: e.target.value })} className="w-full p-2.5 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editingSlide.is_active} onChange={(e) => setEditingSlide({ ...editingSlide, is_active: e.target.checked })} className="h-4 w-4 text-primary rounded" />
                  <span className="text-xs font-bold text-gray-700">Slide is Active</span>
                </label>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => setEditingSlide(null)} className="btn-outline text-xs py-2 px-4">Cancel</button>
                <button type="submit" className="btn-primary text-xs py-2 px-5">Save Slide</button>
              </div>
            </form>
          </div>
        </div>
      )}

      

      {/* ── MODAL: CONFIRM DELETE HERO SLIDE ─────────────────────────────────── */}
      {slideToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-sm w-full p-6 text-center">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4"><Trash2 className="h-6 w-6" /></div>
            <h3 className="font-bold text-slate-900 text-lg mb-2">Delete Slide?</h3>
            <p className="text-gray-500 text-xs mb-6">Are you sure you want to remove <span className="font-bold text-slate-800">"{slideToDelete.title}"</span>?</p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setSlideToDelete(null)} className="btn-outline text-xs py-2 px-4">Cancel</button>
              <button onClick={confirmDeleteSlide} className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs py-2 px-4 rounded-lg">Confirm Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: EDIT DIRECTORY PROFILE & SOCIALS ──────────────────────────── */}
      {editingProfileSocials && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="card max-w-lg w-full p-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-5">
              <h2 className="text-lg font-serif font-bold text-slate-900 flex items-center gap-2">
                <Globe className="h-5 w-5 text-primary" /> Edit Directory Profile & Socials
              </h2>
              <button onClick={() => setEditingProfileSocials(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfileSocials} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Practitioner Full Name</label>
                <input
                  type="text"
                  required
                  value={editingProfileSocials.full_name || editingProfileSocials.user?.full_name || ""}
                  onChange={(e) => setEditingProfileSocials({ ...editingProfileSocials, full_name: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Direct Contact Email</label>
                <input
                  type="email"
                  required
                  value={editingProfileSocials.contact_email || editingProfileSocials.email || editingProfileSocials.user?.email || ""}
                  onChange={(e) => setEditingProfileSocials({ ...editingProfileSocials, contact_email: e.target.value, email: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary text-xs sm:text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Dedicated Client Support Email ID
                </label>
                <input
                  type="email"
                  placeholder="e.g. support.counsel@thelawgo.com"
                  value={editingProfileSocials.support_email || ""}
                  onChange={(e) => setEditingProfileSocials({ ...editingProfileSocials, support_email: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary text-xs sm:text-sm font-mono"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Clients contacting this attorney directly will receive assistance from this email ID.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  LinkedIn Profile URL
                </label>
                <input
                  type="url"
                  placeholder="https://www.linkedin.com/in/attorney-profile"
                  value={editingProfileSocials.linkedin_url || ""}
                  onChange={(e) => setEditingProfileSocials({ ...editingProfileSocials, linkedin_url: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary text-xs sm:text-sm"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Displayed as a clickable LinkedIn badge on their public profile page.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Specialization</label>
                  <input
                    type="text"
                    value={editingProfileSocials.specialization || ""}
                    onChange={(e) => setEditingProfileSocials({ ...editingProfileSocials, specialization: e.target.value })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Fee (₹ / hr)</label>
                  <input
                    type="number"
                    value={editingProfileSocials.fee_per_hour || 0}
                    onChange={(e) => setEditingProfileSocials({ ...editingProfileSocials, fee_per_hour: Number(e.target.value) })}
                    className="w-full p-2.5 border border-gray-300 rounded-lg text-xs font-bold text-primary"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProfileSocials.is_publicly_visible !== false}
                    onChange={(e) => setEditingProfileSocials({ ...editingProfileSocials, is_publicly_visible: e.target.checked })}
                    className="h-4 w-4 text-primary rounded"
                  />
                  <span className="text-xs font-bold text-gray-800">
                    Visible on Public Website Directory
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingProfileSocials(null)}
                  className="btn-outline text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary text-xs py-2 px-5"
                >
                  Save Profile Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      

      {/* ── Document Inspection & Viewer Modal ───────────────────────────── */}
      {selectedDocPreview && (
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
                      {selectedDocPreview.name}
                    </h3>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-100 text-primary border border-blue-200 shrink-0">
                      {selectedDocPreview.type}
                    </span>
                  </div>
                  {selectedDocPreview.lawyerName && (
                    <p className="text-[11px] text-gray-500 truncate mt-0.5">
                      Applicant: <strong className="text-slate-700">{selectedDocPreview.lawyerName}</strong>
                      {selectedDocPreview.barNumber ? ` • Bar No: ${selectedDocPreview.barNumber}` : ""}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {selectedDocPreview.url && (
                  <>
                    <a
                      href={selectedDocPreview.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-outline text-xs py-1.5 px-3 flex items-center gap-1.5 bg-white shadow-xs"
                      title="Open in new window / full screen"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Full Window
                    </a>
                    <a
                      href={selectedDocPreview.url}
                      download={selectedDocPreview.name}
                      className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 shadow-xs"
                      title="Download document"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                  </>
                )}
                <button
                  onClick={() => setSelectedDocPreview(null)}
                  className="p-1.5 text-gray-400 hover:text-slate-800 hover:bg-gray-200 rounded-lg transition"
                  title="Close Viewer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Document Viewer Body */}
            <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-100 flex items-center justify-center min-h-[420px]">
              {selectedDocPreview.url ? (
                // PDF Document Embed
                selectedDocPreview.url.startsWith("data:application/pdf") || selectedDocPreview.name.toLowerCase().endsWith(".pdf") ? (
                  <div className="w-full h-full min-h-[520px] flex flex-col bg-white rounded-xl shadow-xs overflow-hidden border border-gray-300">
                    <iframe
                      src={selectedDocPreview.url}
                      title={selectedDocPreview.name}
                      className="w-full h-full min-h-[520px] flex-1 border-0"
                    />
                  </div>
                ) : // Image Embed
                selectedDocPreview.url.startsWith("data:image/") ||
                  /\.(png|jpg|jpeg|webp|gif|svg)$/i.test(selectedDocPreview.name) ? (
                  <div className="max-w-full max-h-full flex items-center justify-center p-2">
                    <img
                      src={selectedDocPreview.url}
                      alt={selectedDocPreview.name}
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
                      <h4 className="font-bold text-slate-900 text-base">{selectedDocPreview.name}</h4>
                      <p className="text-xs text-gray-500 mt-1">{selectedDocPreview.type}</p>
                    </div>
                    <div className="pt-2">
                      <a
                        href={selectedDocPreview.url}
                        download={selectedDocPreview.name}
                        className="btn-primary w-full py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2"
                      >
                        <Download className="h-4 w-4" /> Download and Open Document
                      </a>
                    </div>
                  </div>
                )
              ) : (
                // Fallback for legacy records registered without binary attachment
                <div className="card max-w-lg w-full p-8 text-center bg-white shadow-lg space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 mx-auto flex items-center justify-center shadow-xs">
                    <ShieldCheck className="h-8 w-8" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-base">{selectedDocPreview.name}</h4>
                    <span className="inline-block mt-1 text-[11px] font-bold uppercase px-2.5 py-0.5 rounded bg-blue-50 text-primary border border-blue-200">
                      {selectedDocPreview.type}
                    </span>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl text-left text-xs space-y-2 border border-slate-200">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Applicant Name:</span>
                      <span className="font-semibold text-slate-800">{selectedDocPreview.lawyerName || "Registered Advocate"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Bar Enrollment:</span>
                      <span className="font-semibold text-slate-800">{selectedDocPreview.barNumber || "Enrolled Advocate"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Digital Archive:</span>
                      <span className="font-mono text-emerald-700 font-semibold text-[11px]">Indexed & Verified Hash</span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">
                    This credential was submitted before full digital binary attachments were active. New registrations automatically embed interactive full-screen PDF and high-res image viewers.
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-gray-200 bg-white flex items-center justify-between shrink-0">
              <span className="text-[11px] text-gray-400">
                THE LAW GO • Official Regulatory Verification
              </span>
              <button
                onClick={() => setSelectedDocPreview(null)}
                className="btn-outline text-xs py-1.5 px-4"
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: CHANGE ADMIN PASSWORD ─────────────────────────────────── */}
      {isChangingPassword && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="card max-w-md w-full p-6 my-8 shadow-2xl bg-white border border-gray-200 rounded-2xl animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gold/20 text-primary border border-gold/40 flex items-center justify-center">
                  <KeyRound className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-base font-serif font-bold text-slate-900">Change Admin Password</h3>
                  <p className="text-[11px] text-gray-500">Update credentials for {currentUser?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsChangingPassword(false);
                  setPasswordForm({ current_password: "", new_password: "", confirm_password: "" });
                  setPasswordError("");
                }}
                className="p-1.5 text-gray-400 hover:text-slate-700 hover:bg-gray-100 rounded-lg transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              {passwordError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2 font-medium">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPass ? "text" : "password"}
                    required
                    value={passwordForm.current_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                    placeholder="Enter current password"
                    className="w-full p-2.5 pr-10 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showCurrentPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPass ? "text" : "password"}
                    required
                    minLength={6}
                    value={passwordForm.new_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                    placeholder="At least 6 characters"
                    className="w-full p-2.5 pr-10 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPass ? "text" : "password"}
                    required
                    minLength={6}
                    value={passwordForm.confirm_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                    placeholder="Re-enter new password"
                    className="w-full p-2.5 pr-10 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    aria-label={showConfirmPass ? "Hide password" : "Show password"}
                    title={showConfirmPass ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showConfirmPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsChangingPassword(false);
                    setPasswordForm({ current_password: "", new_password: "", confirm_password: "" });
                    setPasswordError("");
                  }}
                  className="btn-outline text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="btn-primary text-xs py-2 px-5 flex items-center gap-2"
                >
                  {passwordLoading ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Update Password</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: ADD NEW ADMINISTRATOR ────────────────────────────────────── */}
      {isCreatingAdmin && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="card max-w-lg w-full p-6 my-8 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary text-gold flex items-center justify-center font-bold shadow-xs">
                  <UserPlus className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-serif font-bold text-slate-900">
                    Add New Administrator
                  </h2>
                  <p className="text-xs text-gray-500">
                    Create superuser credentials with full administrative access.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreatingAdmin(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {newAdminError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2 mb-4">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                <span>{newAdminError}</span>
              </div>
            )}

            <form onSubmit={handleCreateAdmin} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rachel Zane"
                  value={newAdminForm.full_name}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, full_name: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Administrator Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. rachel@thelawgo.com"
                  value={newAdminForm.email}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, email: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Contact Phone Number
                </label>
                <input
                  type="tel"
                  placeholder="e.g. +1 800-555-0199"
                  value={newAdminForm.phone}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, phone: e.target.value })}
                  className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Initial Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showNewAdminPass ? "text" : "password"}
                      required
                      placeholder="Min. 6 characters"
                      value={newAdminForm.password}
                      onChange={(e) => setNewAdminForm({ ...newAdminForm, password: e.target.value })}
                      className="w-full p-2.5 pr-9 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewAdminPass(!showNewAdminPass)}
                      aria-label={showNewAdminPass ? "Hide password" : "Show password"}
                      title={showNewAdminPass ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showNewAdminPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Confirm Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showNewAdminConfirmPass ? "text" : "password"}
                      required
                      placeholder="Repeat password"
                      value={newAdminForm.confirm_password}
                      onChange={(e) => setNewAdminForm({ ...newAdminForm, confirm_password: e.target.value })}
                      className="w-full p-2.5 pr-9 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewAdminConfirmPass(!showNewAdminConfirmPass)}
                      aria-label={showNewAdminConfirmPass ? "Hide password" : "Show password"}
                      title={showNewAdminConfirmPass ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showNewAdminConfirmPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-blue-900 space-y-1">
                <div className="font-bold text-[11px] flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-primary" /> Administrator Privileges Included:
                </div>
                <p className="text-[10px] text-blue-700 leading-relaxed">
                  Full read/write rights over Advocates, Document Verification, Clients, Public Legal Resources, Hero Carousel, and Platform Support profiles.
                </p>
              </div>

              <div className="pt-3 border-t border-gray-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreatingAdmin(false)}
                  className="btn-outline text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newAdminLoading}
                  className="btn-primary text-xs py-2 px-5 flex items-center gap-2"
                >
                  {newAdminLoading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Creating Administrator...
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4 text-gold" /> Create Administrator
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: CONFIRM DELETE ADMINISTRATOR ──────────────────────────────── */}
      {adminToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Remove Administrator Privileges?</h3>
              <p className="text-xs text-gray-500 mt-1">
                Are you sure you want to remove <strong>{adminToDelete.full_name}</strong> ({adminToDelete.email}) from platform administrators? They will no longer have access to this portal.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAdminToDelete(null)}
                className="btn-outline text-xs py-2 px-4"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteAdmin(adminToDelete)}
                className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs py-2 px-4 rounded-lg transition"
              >
                Yes, Remove Admin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: HANDLE & VIEW CLIENT / LAWYER CONSULTATIONS ───────────────── */}
      {consultationScope && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden border border-gray-200">
            <div className="bg-primary text-white px-5 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gold/20 text-gold flex items-center justify-center shrink-0">
                  <Calendar className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif font-bold text-base truncate">
                    {consultationScope.mode === "lawyer" ? "Lawyer Consultations" : "Client Consultations"} — {consultationScope.name}
                  </h3>
                  <p className="text-[11px] text-blue-200 truncate">{consultationScope.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConsultationScope(null)}
                className="p-1.5 text-blue-200 hover:text-white hover:bg-white/10 rounded-lg transition"
                aria-label="Close consultations modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1 bg-slate-50/70">
              {consultationsLoading ? (
                <div className="py-16 text-center">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  <p className="text-xs text-gray-500">Loading consultations...</p>
                </div>
              ) : scopedConsultations.length === 0 ? (
                <div className="bg-white border border-dashed border-gray-300 rounded-xl p-10 text-center">
                  <Calendar className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-800">No consultations found</p>
                  <p className="text-xs text-gray-500 mt-1">
                    No bookings have been scheduled for this {consultationScope.mode} yet.
                  </p>
                </div>
              ) : (
                scopedConsultations.map((app) => {
                  const isEditing = editingConsultationId === app.id;
                  const statusBadge =
                    app.status === "confirmed"
                      ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                      : app.status === "completed"
                      ? "bg-blue-100 text-blue-800 border-blue-200"
                      : app.status === "cancelled"
                      ? "bg-red-100 text-red-700 border-red-200"
                      : "bg-amber-100 text-amber-800 border-amber-200";

                  return (
                    <div
                      key={app.id}
                      className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-slate-900">
                              {consultationScope.mode === "lawyer"
                                ? `Client: ${app.client_name}`
                                : `Adv. ${app.lawyer_name}`}
                            </span>
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${statusBadge}`}>
                              {app.status}
                            </span>
                            {app.timing_state === "ended" && app.status !== "cancelled" && (
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                Time Ended
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-600">
                            {app.brief_subject || app.specialization} • {app.consultation_type}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 font-medium pt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-primary" /> {app.date}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-primary" /> {app.time_slot} ({app.duration_minutes || 60} mins)
                            </span>
                            <span className="font-bold text-emerald-700">
                              ₹{app.paid_amount ?? 0} ({app.payment_status || "paid"})
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingConsultationId(null);
                              } else {
                                setEditingConsultationId(app.id);
                                setConsultationEditForm({
                                  status: app.status || "confirmed",
                                  date: app.date || "",
                                  time_slot: app.time_slot || "",
                                  duration_minutes: app.duration_minutes || 60,
                                });
                              }
                            }}
                            className="bg-blue-50 hover:bg-primary text-primary hover:text-white border border-blue-200 text-xs font-bold px-2.5 py-1.5 rounded-lg transition"
                          >
                            {isEditing ? "Close Edit" : "Handle / Reschedule"}
                          </button>
                          {app.status !== "completed" && app.status !== "cancelled" && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatusChange(app.id, "completed")}
                              className="bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-xs font-bold px-2.5 py-1.5 rounded-lg transition"
                            >
                              Mark Completed
                            </button>
                          )}
                          {app.status !== "cancelled" && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatusChange(app.id, "cancelled")}
                              className="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 text-xs font-bold px-2.5 py-1.5 rounded-lg transition"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="pt-3 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end bg-slate-50 p-3 rounded-lg">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Status</label>
                            <select
                              value={consultationEditForm.status}
                              onChange={(e) =>
                                setConsultationEditForm({ ...consultationEditForm, status: e.target.value })
                              }
                              className="w-full text-xs border border-gray-300 rounded-lg px-2 py-1.5 bg-white"
                            >
                              <option value="confirmed">Confirmed</option>
                              <option value="pending">Pending</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Date</label>
                            <input
                              type="date"
                              value={consultationEditForm.date}
                              onChange={(e) =>
                                setConsultationEditForm({ ...consultationEditForm, date: e.target.value })
                              }
                              className="w-full text-xs border border-gray-300 rounded-lg px-2 py-1.5 bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Time Slot</label>
                            <input
                              type="text"
                              value={consultationEditForm.time_slot}
                              onChange={(e) =>
                                setConsultationEditForm({ ...consultationEditForm, time_slot: e.target.value })
                              }
                              placeholder="05:30 PM"
                              className="w-full text-xs border border-gray-300 rounded-lg px-2 py-1.5 bg-white"
                            />
                          </div>
                          <div className="flex gap-1.5 items-end">
                            <div className="flex-1">
                              <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Mins</label>
                              <select
                                value={consultationEditForm.duration_minutes}
                                onChange={(e) =>
                                  setConsultationEditForm({
                                    ...consultationEditForm,
                                    duration_minutes: Number(e.target.value),
                                  })
                                }
                                className="w-full text-xs border border-gray-300 rounded-lg px-2 py-1.5 bg-white"
                              >
                                <option value={30}>30</option>
                                <option value={60}>60</option>
                                <option value={120}>120</option>
                              </select>
                            </div>
                            <button
                              type="button"
                              disabled={savingConsultation}
                              onClick={() => handleSaveConsultation(app.id)}
                              className="btn-primary text-xs py-1.5 px-3 shrink-0"
                            >
                              {savingConsultation ? "..." : "Save"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-5 py-3 bg-white border-t border-gray-200 flex items-center justify-between text-xs text-gray-500 shrink-0">
              <span>Total: {scopedConsultations.length} consultation(s)</span>
              <button
                type="button"
                onClick={() => setConsultationScope(null)}
                className="btn-outline text-xs py-1.5 px-4"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
