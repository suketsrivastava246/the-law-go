"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Disc,
  Download,
  Lock,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  Video,
} from "lucide-react";
import { fetchAPI } from "@/lib/api";

interface CallRecordingItem {
  id: string;
  call_id: string;
  conversation_key: string;
  appointment_id: number;
  mode: "video" | "voice";
  client_user_id: number;
  client_name: string;
  lawyer_id: number;
  lawyer_user_id: number;
  lawyer_name: string;
  recorded_by_user_id: number;
  recorded_by_role: "client" | "lawyer" | "admin";
  duration_seconds: number;
  mime_type: string;
  size_label: string;
  data_url: string;
  created_at: string;
}

function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function RecordingsPage() {
  const [user, setUser] = useState<any>(null);
  const [recordings, setRecordings] = useState<CallRecordingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRec, setSelectedRec] = useState<CallRecordingItem | null>(null);

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const [me, recRes] = await Promise.all([
        fetchAPI("/auth/me"),
        fetchAPI("/recordings"),
      ]);
      if (me) setUser(me);
      if (recRes?.recordings) {
        setRecordings(recRes.recordings);
        if (!selectedRec && recRes.recordings.length > 0) {
          setSelectedRec(recRes.recordings[0]);
        }
      }
    } catch {
      // ignore load errors
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, []);

  const handleDelete = async (id: string) => {
    try {
      await fetchAPI(`/recordings?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setRecordings((prev) => prev.filter((r) => r.id !== id));
      if (selectedRec?.id === id) setSelectedRec(null);
    } catch {
      // ignore delete error
    }
  };

  const filtered = recordings.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.client_name.toLowerCase().includes(q) ||
      r.lawyer_name.toLowerCase().includes(q) ||
      r.mode.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-gray-500">Loading Consultation Recordings...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-slate-50">
        <Lock className="h-10 w-10 text-primary mb-3" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">Sign In Required</h2>
        <p className="text-sm text-gray-500 mb-4 max-w-md">
          Sign in as a client, advocate, or administrator to access your consultation recordings.
        </p>
        <Link href="/auth/login" className="btn-primary py-2.5 px-6 text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Left Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-white border-r border-gray-200 shrink-0">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
              {user.full_name?.[0]?.toUpperCase() || "U"}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{user.full_name}</p>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {user.role}
              </span>
            </div>
          </div>
        </div>

        <nav className="p-4 space-y-1">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 px-3 py-2.5 text-gray-700 hover:bg-gray-50 rounded-lg font-medium text-sm transition-colors"
          >
            <User className="h-4 w-4 text-gray-500" /> Overview
          </Link>
          <Link
            href="/dashboard/appointments"
            className="flex items-center gap-3 px-3 py-2.5 text-gray-700 hover:bg-gray-50 rounded-lg font-medium text-sm transition-colors"
          >
            <Calendar className="h-4 w-4 text-gray-500" /> Appointments
          </Link>
          <Link
            href="/dashboard/secure-chat"
            className="flex items-center gap-3 px-3 py-2.5 text-gray-700 hover:bg-gray-50 rounded-lg font-medium text-sm transition-colors"
          >
            <MessageSquare className="h-4 w-4 text-gray-500" /> Chat
          </Link>
          <Link
            href="/dashboard/recordings"
            className="flex items-center justify-between px-3 py-2.5 bg-blue-50 text-primary rounded-lg font-semibold text-sm"
          >
            <span className="flex items-center gap-3">
              <Disc className="h-4 w-4 text-rose-500" /> Recordings
            </span>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2 py-0.5 rounded-full">
              {recordings.length}
            </span>
          </Link>
          {user.role === "admin" && (
            <Link
              href="/admin"
              className="flex items-center gap-3 px-3 py-2.5 bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 rounded-lg font-bold text-sm transition-colors mt-2"
            >
              <ShieldCheck className="h-4 w-4 text-amber-600" /> Admin Control Portal
            </Link>
          )}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-8 max-w-6xl mx-auto w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-primary mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
            </Link>
            <h1 className="text-2xl font-serif font-bold text-slate-900 flex items-center gap-2.5">
              <Disc className="h-6 w-6 text-rose-500" />
              Consultation Call Recordings
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              {user.role === "admin"
                ? "Admin access: all recorded client–advocate video and audio consultations."
                : user.role === "lawyer"
                ? "Advocate access: recordings from consultations with your clients."
                : "Client access: recordings from your paid consultations."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="px-4 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-slate-800 flex items-center gap-1.5 shadow-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* Active Player */}
        {selectedRec && (
          <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-lg">
            <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-white">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-lg bg-rose-500/20 text-rose-400">
                  {selectedRec.mode === "video" ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
                </span>
                <div>
                  <p className="text-sm font-bold">
                    {selectedRec.client_name} &amp; {selectedRec.lawyer_name}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(selectedRec.created_at).toLocaleString()} • Duration{" "}
                    {formatDuration(selectedRec.duration_seconds)} • {selectedRec.size_label}
                  </p>
                </div>
              </div>
              <a
                href={selectedRec.data_url}
                download={`recording-${selectedRec.id}.webm`}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5" /> Download Recording
              </a>
            </div>
            <div className="p-4 flex items-center justify-center bg-black">
              {selectedRec.mode === "video" ? (
                <video
                  key={selectedRec.id}
                  src={selectedRec.data_url}
                  controls
                  className="w-full max-h-[420px] rounded-lg"
                />
              ) : (
                <audio
                  key={selectedRec.id}
                  src={selectedRec.data_url}
                  controls
                  className="w-full max-w-xl my-6"
                />
              )}
            </div>
          </div>
        )}

        {/* Search + List */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900">
              Saved Recordings ({filtered.length})
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search client or lawyer..."
                className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-10 text-center text-gray-500 text-sm">
              <Disc className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <p className="font-semibold text-slate-700">No Call Recordings Yet</p>
              <p className="text-xs text-gray-500 mt-1">
                Video and voice consultation recordings are automatically saved here when a call completes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filtered.map((rec) => {
                const isSelected = selectedRec?.id === rec.id;
                return (
                  <div
                    key={rec.id}
                    className={`p-4 flex flex-wrap items-center justify-between gap-4 transition ${
                      isSelected ? "bg-blue-50/70" : "hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          rec.mode === "video"
                            ? "bg-blue-100 text-primary"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {rec.mode === "video" ? <Video className="h-5 w-5" /> : <Phone className="h-5 w-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {rec.client_name} <span className="text-gray-400 font-normal">with</span> {rec.lawyer_name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {formatDuration(rec.duration_seconds)}
                          </span>
                          <span>•</span>
                          <span>{rec.size_label}</span>
                          <span>•</span>
                          <span>{new Date(rec.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedRec(rec)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white hover:bg-primary/90 transition"
                      >
                        {isSelected ? "Playing" : "Play"}
                      </button>
                      <a
                        href={rec.data_url}
                        download={`recording-${rec.id}.webm`}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-100 text-slate-700 inline-flex items-center gap-1"
                      >
                        <Download className="h-3.5 w-3.5" /> Save
                      </a>
                      {user.role === "admin" && (
                        <button
                          type="button"
                          onClick={() => handleDelete(rec.id)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          title="Delete recording"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
