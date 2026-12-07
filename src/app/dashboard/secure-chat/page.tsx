"use client";
import API_BASE from "@/lib/api";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { createClient, type RealtimeChannel } from "@supabase/supabase-js";
import { 
  ArrowLeft, Video, VideoOff, Phone, Paperclip, Send, Shield, Lock, FileText, 
  Download, Search, Check, CheckCheck, User, Calendar, 
  Clock, Mail, MapPin, X, Scale, Briefcase, Award, ShieldCheck, 
  RefreshCw, Mic, MicOff, PhoneOff, PhoneIncoming, AlertCircle,
  PanelLeftClose, PanelLeftOpen, Eye, Maximize2, Minimize2, Disc, Square
} from "lucide-react";
import { fetchAPI } from "@/lib/api";
import LawLoader from "@/components/LawLoader";

const TURN_URL = process.env.NEXT_PUBLIC_TURN_URL || "";
const TURN_USERNAME = process.env.NEXT_PUBLIC_TURN_USERNAME || "";
const TURN_CREDENTIAL = process.env.NEXT_PUBLIC_TURN_CREDENTIAL || "";

function buildTurnUrls(primaryUrl: string): string[] {
  if (!primaryUrl) return [];
  if (primaryUrl.includes("metered.ca")) {
    return Array.from(
      new Set([
        primaryUrl,
        "turn:global.relay.metered.ca:80",
        "turn:global.relay.metered.ca:80?transport=tcp",
        "turn:global.relay.metered.ca:443",
        "turns:global.relay.metered.ca:443?transport=tcp",
      ])
    );
  }
  if (primaryUrl.includes("expressturn.com")) {
    return Array.from(
      new Set([
        primaryUrl,
        "turn:free.expressturn.com:3478",
        "turn:free.expressturn.com:3478?transport=tcp",
      ])
    );
  }
  return [primaryUrl];
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
    ...(TURN_URL
      ? [
          {
            urls: buildTurnUrls(TURN_URL),
            username: TURN_USERNAME,
            credential: TURN_CREDENTIAL,
          },
        ]
      : []),
  ],
  iceTransportPolicy: "all",
  iceCandidatePoolSize: 10,
};

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabaseBrowser =
  SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

interface ChatAllotment {
  id: string; // conversation key e.g. "lawyer-1_client-2"
  appointmentId: number;
  partnerId: number;
  partnerName: string;
  partnerRole: "lawyer" | "client";
  partnerEmail: string;
  partnerPhone: string;
  partnerAvatar: string;
  partnerLocation?: string;
  matterSubject: string;
  specialization: string;
  consultationType: string;
  date: string;
  timeSlot: string;
  status: string;
  barNumber?: string;
  rate?: number;
  durationMinutes: number;
  hasStarted: boolean;
  isBeforeStart: boolean;
  isTimeOver: boolean;
  sessionExpiresAt?: string | null;
  scheduledStartAt?: string | null;
  scheduledEndAt?: string | null;
  remainingSeconds: number;
  startsInSeconds: number;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function isAllotmentBeforeStart(a: ChatAllotment, nowMs: number): boolean {
  if (a.status === "completed") return false;
  if (a.scheduledStartAt) {
    return nowMs < new Date(a.scheduledStartAt).getTime();
  }
  return Boolean(a.isBeforeStart);
}

function computeStartsInSeconds(a: ChatAllotment, nowMs: number): number {
  if (!isAllotmentBeforeStart(a, nowMs)) return 0;
  if (a.scheduledStartAt) {
    return Math.max(1, Math.ceil((new Date(a.scheduledStartAt).getTime() - nowMs) / 1000));
  }
  return Math.max(0, a.startsInSeconds || 0);
}

function isAllotmentExpired(a: ChatAllotment, nowMs: number): boolean {
  if (a.isTimeOver || a.status === "completed") return true;
  if (isAllotmentBeforeStart(a, nowMs)) return false;
  if (a.scheduledEndAt) {
    return nowMs >= new Date(a.scheduledEndAt).getTime();
  }
  if (a.hasStarted && a.sessionExpiresAt) {
    return new Date(a.sessionExpiresAt).getTime() <= nowMs;
  }
  return false;
}

function computeRemainingSeconds(a: ChatAllotment, nowMs: number): number {
  if (isAllotmentExpired(a, nowMs)) return 0;
  if (isAllotmentBeforeStart(a, nowMs)) {
    return Math.max(1, a.durationMinutes || 60) * 60;
  }
  const endRef = a.scheduledEndAt || a.sessionExpiresAt;
  if (endRef) {
    return Math.max(0, Math.ceil((new Date(endRef).getTime() - nowMs) / 1000));
  }
  return Math.max(1, a.durationMinutes || 60) * 60;
}

interface MessageItem {
  id: string;
  conversation_key: string;
  sender_role: "lawyer" | "client";
  sender_name: string;
  text: string;
  time: string;
  status: "sent" | "delivered" | "read";
  created_at?: string;
  attachment?: { name: string; size: string; type: string; data_url?: string };
}

function getInitials(name: string): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function BookedAllotmentSecureChat() {
  const [activePersona, setActivePersona] = useState<"lawyer" | "client">("client");
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Allotments loaded strictly from live user consultations/chats
  const [allotments, setAllotments] = useState<ChatAllotment[]>([]);
  const [allotmentsLoading, setAllotmentsLoading] = useState(true);
  const [selectedAllotmentId, setSelectedAllotmentId] = useState<string>("");

  // Messages loaded from shared backend (/api/messages)
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [lastMsgByKey, setLastMsgByKey] = useState<Record<string, string>>({});
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [pendingAttachment, setPendingAttachment] = useState<{
    name: string;
    size: string;
    type: string;
    data_url: string;
  } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    name: string;
    size: string;
    type: string;
    data_url: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Live paid timer & WebRTC active/incoming call state
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeCall, setActiveCall] = useState<{
    callId: string;
    key: string;
    appointmentId: number;
    mode: "voice" | "video";
    role: "caller" | "callee";
    status: "ringing" | "connecting" | "connected";
    muted: boolean;
    cameraOff: boolean;
    mediaWarning?: string;
    partnerName: string;
  } | null>(null);
  const [incomingCall, setIncomingCall] = useState<{
    id: string;
    conversation_key: string;
    appointment_id: number;
    mode: "voice" | "video";
    caller_name: string;
    caller_role: "lawyer" | "client";
    offer: RTCSessionDescriptionInit;
  } | null>(null);
  const [disconnectNotice, setDisconnectNotice] = useState<string>("");
  const [warningModal, setWarningModal] = useState<{
    type: "not_started" | "ending_soon" | "ended";
    title: string;
    message: string;
    convId: string;
  } | null>(null);
  const shownWarningKeysRef = useRef<Set<string>>(new Set());

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const appliedIceCountRef = useRef<number>(0);
  const appliedRemoteAnswerRef = useRef<boolean>(false);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const remoteIceQueueRef = useRef<RTCIceCandidateInit[]>([]);
  const callChannelRef = useRef<RealtimeChannel | null>(null);
  const iceFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [callMinimized, setCallMinimized] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingSaving, setRecordingSaving] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingCanvasTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingAudioCtxRef = useRef<AudioContext | null>(null);
  const recordingStartedAtRef = useRef<number>(0);
  const autoStartedRecCallIdRef = useRef<string | null>(null);
  const recordingContextRef = useRef<{
    callId: string;
    key: string;
    appointmentId: number;
    mode: "voice" | "video";
  } | null>(null);
  const messageInputRef = useRef<HTMLInputElement | null>(null);
  const activeCallRef = useRef(activeCall);
  activeCallRef.current = activeCall;

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Check logged-in user and determine role automatically
  useEffect(() => {
    fetchAPI("/auth/me")
      .then((me) => {
        if (me) {
          if (me.role === "lawyer" && me.lawyer_profile && !me.lawyer_profile.is_verified) {
            window.location.href = "/dashboard";
            return;
          }
          setCurrentUser(me);
          setActivePersona(me.role === "lawyer" ? "lawyer" : "client");
        }
      })
      .catch((e) => console.error(e))
      .finally(() => setAuthLoading(false));
  }, []);

  const loadAllotments = async (silent = false) => {
    if (!currentUser) {
      setAllotments([]);
      setSelectedAllotmentId("");
      setAllotmentsLoading(false);
      return;
    }
    if (!silent) setAllotmentsLoading(true);
    try {
      const apps = await fetchAPI("/appointments/me");
      if (apps && apps.length > 0) {
        // Group paid appointments by conversation pair; prefer an active unexpired session
        const bestByConvKey = new Map<string, any>();

        for (const a of apps) {
          if (a.status === "cancelled" || a.payment_status === "unpaid") continue;
          const lawyerId = a.lawyer_id || a.lawyer?.id;
          const clientId = a.client_id || a.client?.id;
          if (!lawyerId || !clientId) continue;

          const convKey = `lawyer-${lawyerId}_client-${clientId}`;
          const existing = bestByConvKey.get(convKey);
          if (!existing) {
            bestByConvKey.set(convKey, a);
          } else {
            const rank = (item: any) =>
              item.is_open ? 3 : item.is_before_start ? 2 : 1;
            const rExist = rank(existing);
            const rCand = rank(a);
            if (rCand > rExist || (rCand === rExist && a.id > existing.id)) {
              bestByConvKey.set(convKey, a);
            }
          }
        }

        const mapped: ChatAllotment[] = [];
        for (const [convKey, a] of bestByConvKey.entries()) {
          const lawyerId = a.lawyer_id || a.lawyer?.id;
          const clientId = a.client_id || a.client?.id;
          const durationMinutes = Math.max(1, Number(a.duration_minutes) || 60);
          const hasStarted = Boolean(a.has_started);
          const isBeforeStart = Boolean(a.is_before_start);
          const isTimeOver = Boolean(a.is_time_over || a.status === "completed");
          const remainingSeconds =
            typeof a.remaining_seconds === "number"
              ? a.remaining_seconds
              : isTimeOver
              ? 0
              : durationMinutes * 60;
          const startsInSeconds = typeof a.starts_in_seconds === "number" ? a.starts_in_seconds : 0;

          if (activePersona === "lawyer") {
            if (!a.client?.full_name) continue;
            mapped.push({
              id: convKey,
              appointmentId: a.id,
              partnerId: clientId,
              partnerName: a.client.full_name,
              partnerRole: "client",
              partnerEmail: a.client.email || "",
              partnerPhone: a.client.phone || "",
              partnerAvatar: a.client.avatar_url || "",
              matterSubject: a.brief_subject || "Legal Consultation",
              specialization: a.specialization || "Legal Advisory",
              consultationType: a.consultation_type || "Video Call",
              date: a.date || "",
              timeSlot: a.time_slot || "",
              status: a.status || "confirmed",
              durationMinutes,
              hasStarted,
              isBeforeStart,
              isTimeOver,
              sessionExpiresAt: a.session_expires_at || null,
              scheduledStartAt: a.scheduled_start_at || null,
              scheduledEndAt: a.scheduled_end_at || null,
              remainingSeconds,
              startsInSeconds,
            });
          } else {
            if (!a.lawyer?.full_name) continue;
            mapped.push({
              id: convKey,
              appointmentId: a.id,
              partnerId: lawyerId,
              partnerName: a.lawyer.full_name,
              partnerRole: "lawyer",
              partnerEmail: a.lawyer.email || "",
              partnerPhone: a.lawyer.phone || "",
              partnerAvatar: a.lawyer.avatar_url || "",
              partnerLocation: a.lawyer.location || "",
              matterSubject: a.brief_subject || "Legal Consultation",
              specialization: a.specialization || a.lawyer.specialization || "Legal Advisory",
              consultationType: a.consultation_type || "Video Call",
              date: a.date || "",
              timeSlot: a.time_slot || "",
              status: a.status || "confirmed",
              barNumber: a.lawyer.bar_number || "",
              rate: a.lawyer.fee_per_hour || 0,
              durationMinutes,
              hasStarted,
              isBeforeStart,
              isTimeOver,
              sessionExpiresAt: a.session_expires_at || null,
              scheduledStartAt: a.scheduled_start_at || null,
              scheduledEndAt: a.scheduled_end_at || null,
              remainingSeconds,
              startsInSeconds,
            });
          }
        }

        setAllotments(mapped);
        if (mapped.length > 0) {
          setSelectedAllotmentId((prev) =>
            prev && mapped.some((m) => m.id === prev) ? prev : mapped[0].id
          );
        } else {
          setSelectedAllotmentId("");
        }
      } else {
        setAllotments([]);
        setSelectedAllotmentId("");
      }
    } catch (err) {
      if (!silent) {
        console.error("Failed to load booked allotments", err);
        setAllotments([]);
        setSelectedAllotmentId("");
      }
    } finally {
      if (!silent) setAllotmentsLoading(false);
    }
  };

  // 2. Fetch live booked consultations for ONLY the logged-in user (and poll every 5s)
  useEffect(() => {
    if (authLoading) return;
    loadAllotments(false);
    if (!currentUser) return;
    const syncTimer = setInterval(() => loadAllotments(true), 20000);
    return () => clearInterval(syncTimer);
  }, [authLoading, currentUser, activePersona]);

  // 1-second timer tick for live paid countdown & auto-disconnect
  useEffect(() => {
    const ticker = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(ticker);
  }, []);

  // 3. Fetch messages strictly for the selected conversation (and sidebar previews)
  const fetchMessages = async () => {
    if (!currentUser || !selectedAllotmentId) {
      setMessages([]);
      return;
    }
    try {
      const data = await fetchAPI(`/messages?conversation_key=${encodeURIComponent(selectedAllotmentId)}`);
      if (Array.isArray(data)) {
        setMessages(data);
        if (data.length > 0) {
          setLastMsgByKey((prev) => ({
            ...prev,
            [selectedAllotmentId]: data[data.length - 1].text,
          }));
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (!selectedAllotmentId) {
      setMessages([]);
      return;
    }
    fetchMessages();
    const timer = setInterval(fetchMessages, 2500);
    return () => clearInterval(timer);
  }, [selectedAllotmentId, currentUser]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const currentAllotment = allotments.find((a) => a.id === selectedAllotmentId) || null;
  const currentBeforeStart = currentAllotment
    ? isAllotmentBeforeStart(currentAllotment, nowMs)
    : false;
  const currentStartsInSeconds = currentAllotment
    ? computeStartsInSeconds(currentAllotment, nowMs)
    : 0;
  const currentExpired = currentAllotment ? isAllotmentExpired(currentAllotment, nowMs) : false;
  const currentLocked = currentBeforeStart || currentExpired;
  const rawConsultType = (currentAllotment?.consultationType || "").toLowerCase();
  const isVideoOnly = rawConsultType.includes("video");
  const isVoiceOnly = rawConsultType.includes("voice") || rawConsultType.includes("audio");
  const isChatOnly = rawConsultType.includes("chat") && !isVideoOnly && !isVoiceOnly;
  const allowVideoCall = !currentLocked && !isVoiceOnly && !isChatOnly;
  const allowVoiceCall = !currentLocked && !isVideoOnly && !isChatOnly;
  const allowChatMessaging = !currentLocked && !isVideoOnly && !isVoiceOnly;
  const currentRemainingSeconds = currentAllotment
    ? computeRemainingSeconds(currentAllotment, nowMs)
    : 0;

  const tuneVideoSenderQuality = (pc: RTCPeerConnection) => {
    pc.getSenders().forEach((sender) => {
      if (sender.track?.kind === "video") {
        try {
          const params = sender.getParameters();
          if (!params.encodings || params.encodings.length === 0) {
            params.encodings = [{}];
          }
          params.encodings[0].maxBitrate = 2_000_000;
          params.degradationPreference = "maintain-resolution";
          sender.setParameters(params).catch(() => {});
        } catch {
          // ignore unsupported parameter tuning
        }
      }
    });
  };

  const attachStreamsToElements = (_forceRemoteRebind = false) => {
    if (localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      if (localVideoRef.current.paused) {
        localVideoRef.current.play().catch(() => {});
      }
    }
    const isVideoMode = activeCallRef.current?.mode === "video" && !callMinimized;
    if (remoteVideoRef.current && remoteStreamRef.current && isVideoMode) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      remoteVideoRef.current.muted = true;
      if (remoteVideoRef.current.paused) {
        remoteVideoRef.current.play().catch(() => {});
      }
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      if (remoteAudioRef.current.srcObject !== remoteStreamRef.current) {
        remoteAudioRef.current.srcObject = remoteStreamRef.current;
      }
      remoteAudioRef.current.muted = false;
      remoteAudioRef.current.volume = 1;
      if (remoteAudioRef.current.paused) {
        remoteAudioRef.current
          .play()
          .then(() => setAudioBlocked(false))
          .catch(() => setAudioBlocked(true));
      }
    }
  };

  useEffect(() => {
    if (activeCall) {
      attachStreamsToElements(true);
    }
  }, [activeCall, callMinimized]);

  const flushRemoteIceQueue = async (pc: RTCPeerConnection) => {
    if (!pc.remoteDescription || remoteIceQueueRef.current.length === 0) return;
    const queued = remoteIceQueueRef.current.splice(0, remoteIceQueueRef.current.length);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore duplicate/late ICE
      }
    }
  };

  const cleanupRecordingResources = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (recordingCanvasTimerRef.current) {
      clearInterval(recordingCanvasTimerRef.current);
      recordingCanvasTimerRef.current = null;
    }
    if (recordingAudioCtxRef.current) {
      recordingAudioCtxRef.current.close().catch(() => {});
      recordingAudioCtxRef.current = null;
    }
  };

  const stopCallRecordingAndSave = async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      cleanupRecordingResources();
      setIsRecording(false);
      return;
    }

    const ctx = recordingContextRef.current;
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - recordingStartedAtRef.current) / 1000)
    );

    await new Promise<void>((resolve) => {
      recorder.onstop = async () => {
        cleanupRecordingResources();
        setIsRecording(false);
        mediaRecorderRef.current = null;

        const chunks = recordingChunksRef.current.splice(0, recordingChunksRef.current.length);
        if (chunks.length === 0 || !ctx) {
          resolve();
          return;
        }

        const mimeType = recorder.mimeType || (ctx.mode === "video" ? "video/webm" : "audio/webm");
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 1000) {
          resolve();
          return;
        }

        const sizeLabel =
          blob.size >= 1024 * 1024
            ? `${(blob.size / (1024 * 1024)).toFixed(2)} MB`
            : `${Math.max(1, Math.round(blob.size / 1024))} KB`;

        setRecordingSaving(true);
        try {
          const dataUrl = await new Promise<string>((resReader) => {
            const reader = new FileReader();
            reader.onload = () => resReader(String(reader.result || ""));
            reader.onerror = () => resReader("");
            reader.readAsDataURL(blob);
          });

          if (dataUrl && dataUrl.length <= 14_000_000) {
            await fetchAPI("/recordings", {
              method: "POST",
              body: JSON.stringify({
                call_id: ctx.callId,
                conversation_key: ctx.key,
                appointment_id: ctx.appointmentId,
                mode: ctx.mode,
                duration_seconds: durationSec,
                mime_type: mimeType,
                size_label: sizeLabel,
                data_url: dataUrl,
              }),
            });
            setDisconnectNotice("Call recording saved to your Recordings library.");
          }
        } catch {
          // ignore save error during call close
        } finally {
          setRecordingSaving(false);
          resolve();
        }
      };

      try {
        recorder.stop();
      } catch {
        cleanupRecordingResources();
        setIsRecording(false);
        mediaRecorderRef.current = null;
        resolve();
      }
    });
  };

  const startCallRecording = () => {
    const current = activeCallRef.current;
    if (!current || mediaRecorderRef.current || typeof MediaRecorder === "undefined") return;

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      recordingAudioCtxRef.current = audioCtx;
      const dest = audioCtx.createMediaStreamDestination();

      let hasAnyAudio = false;
      if (localStreamRef.current && localStreamRef.current.getAudioTracks().length > 0) {
        const localAudio = new MediaStream(localStreamRef.current.getAudioTracks());
        audioCtx.createMediaStreamSource(localAudio).connect(dest);
        hasAnyAudio = true;
      }
      if (remoteStreamRef.current && remoteStreamRef.current.getAudioTracks().length > 0) {
        const remoteAudio = new MediaStream(remoteStreamRef.current.getAudioTracks());
        audioCtx.createMediaStreamSource(remoteAudio).connect(dest);
        hasAnyAudio = true;
      }

      const mixedTracks: MediaStreamTrack[] = [];
      if (hasAnyAudio) {
        mixedTracks.push(...dest.stream.getAudioTracks());
      }

      if (current.mode === "video") {
        const canvas = document.createElement("canvas");
        canvas.width = 854;
        canvas.height = 480;
        const ctx2d = canvas.getContext("2d");

        recordingCanvasTimerRef.current = setInterval(() => {
          if (!ctx2d) return;
          ctx2d.fillStyle = "#07110e";
          ctx2d.fillRect(0, 0, canvas.width, canvas.height);

          const rv = remoteVideoRef.current;
          const lv = localVideoRef.current;
          if (rv && rv.readyState >= 2 && rv.videoWidth > 0) {
            const scale = Math.min(canvas.width / rv.videoWidth, canvas.height / rv.videoHeight);
            const dw = rv.videoWidth * scale;
            const dh = rv.videoHeight * scale;
            ctx2d.drawImage(rv, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
            if (lv && lv.readyState >= 2 && lv.videoWidth > 0 && !activeCallRef.current?.cameraOff) {
              const pipW = 192;
              const pipH = 108;
              const px = canvas.width - pipW - 16;
              const py = canvas.height - pipH - 16;
              ctx2d.save();
              ctx2d.strokeStyle = "#10b981";
              ctx2d.lineWidth = 2;
              ctx2d.strokeRect(px - 1, py - 1, pipW + 2, pipH + 2);
              ctx2d.drawImage(lv, px, py, pipW, pipH);
              ctx2d.restore();
            }
          } else if (lv && lv.readyState >= 2 && lv.videoWidth > 0 && !activeCallRef.current?.cameraOff) {
            const scale = Math.min(canvas.width / lv.videoWidth, canvas.height / lv.videoHeight);
            const dw = lv.videoWidth * scale;
            const dh = lv.videoHeight * scale;
            ctx2d.drawImage(lv, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
          }
        }, 1000 / 15);

        const canvasStream = canvas.captureStream(15);
        mixedTracks.push(...canvasStream.getVideoTracks());
      }

      if (mixedTracks.length === 0) {
        cleanupRecordingResources();
        return;
      }

      const combinedStream = new MediaStream(mixedTracks);
      const preferredTypes =
        current.mode === "video"
          ? ["video/webm;codecs=vp8,opus", "video/webm"]
          : ["audio/webm;codecs=opus", "audio/webm"];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || "";

      const recorder = new MediaRecorder(combinedStream, {
        ...(mimeType ? { mimeType } : {}),
        ...(current.mode === "video" ? { videoBitsPerSecond: 350_000 } : {}),
        audioBitsPerSecond: 48_000,
      });

      recordingChunksRef.current = [];
      recordingContextRef.current = {
        callId: current.callId,
        key: current.key,
        appointmentId: current.appointmentId,
        mode: current.mode,
      };
      recordingStartedAtRef.current = Date.now();
      setRecordingSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordingChunksRef.current.push(ev.data);
        }
      };

      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);

      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds(Math.floor((Date.now() - recordingStartedAtRef.current) / 1000));
      }, 1000);
    } catch {
      cleanupRecordingResources();
      setIsRecording(false);
    }
  };

  useEffect(() => {
    if (
      activeCall?.status === "connected" &&
      activeCall.role === "caller" &&
      autoStartedRecCallIdRef.current !== activeCall.callId &&
      !isRecording
    ) {
      autoStartedRecCallIdRef.current = activeCall.callId;
      startCallRecording();
    }
  }, [activeCall?.callId, activeCall?.status, activeCall?.role]);

  const teardownCall = async (notifyServer = true, expired = false) => {
    await stopCallRecordingAndSave();
    const closingCall = activeCallRef.current;
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore close error
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((t) => t.stop());
      remoteStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    if (iceFlushTimerRef.current) {
      clearTimeout(iceFlushTimerRef.current);
      iceFlushTimerRef.current = null;
    }
    if (callChannelRef.current && supabaseBrowser) {
      if (notifyServer) {
        callChannelRef.current
          .send({ type: "broadcast", event: "call-signal", payload: { type: "end", expired } })
          .catch(() => {});
      }
      supabaseBrowser.removeChannel(callChannelRef.current);
      callChannelRef.current = null;
    }
    appliedIceCountRef.current = 0;
    appliedRemoteAnswerRef.current = false;
    pendingIceRef.current = [];
    remoteIceQueueRef.current = [];
    setHasRemoteVideo(false);
    setCallMinimized(false);
    setAudioBlocked(false);
    setActiveCall(null);

    if (notifyServer && closingCall?.callId) {
      try {
        await fetchAPI("/calls", {
          method: "POST",
          body: JSON.stringify({
            action: "end",
            call_id: closingCall.callId,
            expired,
          }),
        });
      } catch {
        // ignore network errors during teardown
      }
    }
  };

  useEffect(() => {
    return () => {
      teardownCall(true, false);
    };
  }, []);

  const acquireMediaStream = async (
    mode: "voice" | "video"
  ): Promise<{ stream: MediaStream | null; warning?: string }> => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return {
        stream: null,
        warning: "Camera/microphone access requires a secure browser context (localhost or HTTPS).",
      };
    }

    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };

    if (mode === "video") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: {
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
            frameRate: { ideal: 30, max: 30 },
            facingMode: "user",
          },
        });
        stream.getAudioTracks().forEach((t) => {
          t.enabled = true;
        });
        return { stream };
      } catch {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: false,
          });
          audioOnly.getAudioTracks().forEach((t) => {
            t.enabled = true;
          });
          return {
            stream: audioOnly,
            warning: "Camera unavailable — connected with microphone audio.",
          };
        } catch {
          return {
            stream: null,
            warning: "Microphone/camera permission denied or no device detected (receive-only mode).",
          };
        }
      }
    }

    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
        video: false,
      });
      audioStream.getAudioTracks().forEach((t) => {
        t.enabled = true;
      });
      return { stream: audioStream };
    } catch {
      return {
        stream: null,
        warning: "Microphone permission denied or no audio device detected (receive-only mode).",
      };
    }
  };

  const flushIceCandidates = (callId: string | undefined) => {
    if (!callId || pendingIceRef.current.length === 0) return;
    const batch = pendingIceRef.current.splice(0, pendingIceRef.current.length);
    if (callChannelRef.current) {
      callChannelRef.current
        .send({
          type: "broadcast",
          event: "call-signal",
          payload: { type: "ice", candidates: batch, role: activeCallRef.current?.role },
        })
        .catch(() => {});
    }
    fetchAPI("/calls", {
      method: "POST",
      body: JSON.stringify({
        action: "ice",
        call_id: callId,
        candidates: batch,
      }),
    }).catch(() => {});
  };

  const createConfiguredPeerConnection = (
    mode: "voice" | "video",
    localStream: MediaStream | null,
    getCallId: () => string | undefined,
    deferLocalTracks = false
  ): RTCPeerConnection => {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;

    if (!deferLocalTracks) {
      if (localStream) {
        localStream.getTracks().forEach((track) => {
          pc.addTrack(track, localStream);
        });
      }

      // Ensure audio/video transceivers exist even if one peer joins receive-only without hardware
      const hasAudioSender = pc.getSenders().some((s) => s.track?.kind === "audio");
      if (!hasAudioSender) {
        pc.addTransceiver("audio", { direction: "recvonly" });
      }
      if (mode === "video") {
        const hasVideoSender = pc.getSenders().some((s) => s.track?.kind === "video");
        if (!hasVideoSender) {
          pc.addTransceiver("video", { direction: "recvonly" });
        }
      }
    }

    pc.ontrack = (event) => {
      const incomingTracks =
        event.streams && event.streams[0]
          ? event.streams[0].getTracks()
          : event.track
          ? [event.track]
          : [];

      incomingTracks.forEach((track) => {
        if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
          remoteStream.addTrack(track);
        }
        if (track.kind === "video") {
          if (!track.muted) {
            setHasRemoteVideo(true);
          }
          track.onunmute = () => {
            setHasRemoteVideo(true);
            attachStreamsToElements(true);
          };
        }
      });
      attachStreamsToElements(true);
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate) {
        flushIceCandidates(getCallId());
        return;
      }
      pendingIceRef.current.push(event.candidate.toJSON());
      const callId = getCallId();
      if (callId) {
        if (iceFlushTimerRef.current) clearTimeout(iceFlushTimerRef.current);
        iceFlushTimerRef.current = setTimeout(() => {
          flushIceCandidates(getCallId());
        }, 120);
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        tuneVideoSenderQuality(pc);
        setActiveCall((prev) => (prev ? { ...prev, status: "connected" } : prev));
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
        tuneVideoSenderQuality(pc);
        setActiveCall((prev) => (prev ? { ...prev, status: "connected" } : prev));
      } else if (pc.iceConnectionState === "failed") {
        try {
          pc.restartIce();
        } catch {
          // ignore restartIce error
        }
      }
    };

    return pc;
  };

  // Poll WebRTC call signaling (incoming calls when idle; SDP answer + ICE candidates during active call)
  useEffect(() => {
    if (!currentUser) return;

    const pollCalls = async () => {
      const current = activeCallRef.current;
      try {
        if (!current) {
          const data = await fetchAPI("/calls");
          const incoming = data?.incoming;
          if (incoming && incoming.offer) {
            const matchingAllotment = allotments.find((a) => a.id === incoming.conversation_key);
            if (!matchingAllotment || !isAllotmentExpired(matchingAllotment, Date.now())) {
              setIncomingCall({
                id: incoming.id,
                conversation_key: incoming.conversation_key,
                appointment_id: incoming.appointment_id,
                mode: incoming.mode === "voice" ? "voice" : "video",
                caller_name: incoming.caller_name || matchingAllotment?.partnerName || "Consultation Partner",
                caller_role: incoming.caller_role === "lawyer" ? "lawyer" : "client",
                offer: incoming.offer,
              });
            }
          } else {
            setIncomingCall(null);
          }
          return;
        }

        const data = await fetchAPI(`/calls?call_id=${encodeURIComponent(current.callId)}`);
        const call = data?.call;
        if (!call) return;

        if (call.status === "expired") {
          await teardownCall(false, true);
          setDisconnectNotice(
            `Call disconnected automatically: paid consultation time with ${current.partnerName} is over.`
          );
          loadAllotments(true);
          return;
        }

        if (call.status === "rejected") {
          await teardownCall(false, false);
          setDisconnectNotice(`${current.partnerName} declined the ${current.mode} call.`);
          return;
        }

        if (call.status === "ended") {
          await teardownCall(false, false);
          setDisconnectNotice(`${current.partnerName} ended the call.`);
          return;
        }

        const pc = pcRef.current;
        if (!pc) return;

        if (
          current.role === "caller" &&
          call.status === "accepted" &&
          call.answer &&
          !appliedRemoteAnswerRef.current
        ) {
          appliedRemoteAnswerRef.current = true;
          await pc.setRemoteDescription(new RTCSessionDescription(call.answer));
          await flushRemoteIceQueue(pc);
          setActiveCall((prev) =>
            prev && prev.callId === current.callId ? { ...prev, status: "connecting" } : prev
          );
        }

        const remoteCandidates =
          current.role === "caller" ? call.callee_candidates || [] : call.caller_candidates || [];
        if (remoteCandidates.length > appliedIceCountRef.current && pc.remoteDescription) {
          for (let i = appliedIceCountRef.current; i < remoteCandidates.length; i++) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(remoteCandidates[i]));
            } catch {
              // ignore late/duplicate ICE candidates
            }
          }
          appliedIceCountRef.current = remoteCandidates.length;
        }
      } catch {
        // ignore transient polling failures
      }
    };

    pollCalls();
    const intervalMs = activeCall ? 1500 : 2500;
    const id = setInterval(pollCalls, intervalMs);
    return () => clearInterval(id);
  }, [currentUser, allotments, Boolean(activeCall)]);

  // Instant Supabase Realtime Broadcast channel for sub-second WebRTC Answer & ICE delivery
  useEffect(() => {
    if (!supabaseBrowser || !activeCall?.callId) return;
    const callId = activeCall.callId;
    const ch = supabaseBrowser
      .channel(`tlg-call-${callId}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "call-signal" }, async ({ payload }) => {
        const current = activeCallRef.current;
        const pc = pcRef.current;
        if (!current || current.callId !== callId || !payload) return;

        if (payload.type === "end") {
          await teardownCall(false, Boolean(payload.expired));
          setDisconnectNotice(
            payload.expired
              ? `Call disconnected automatically: paid consultation time with ${current.partnerName} is over.`
              : `${current.partnerName} ended the call.`
          );
          return;
        }

        if (!pc) return;

        if (payload.type === "answer" && current.role === "caller" && payload.answer && !appliedRemoteAnswerRef.current) {
          appliedRemoteAnswerRef.current = true;
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
            await flushRemoteIceQueue(pc);
            setActiveCall((prev) =>
              prev && prev.callId === callId ? { ...prev, status: "connecting" } : prev
            );
          } catch {
            // fallback handled by pollCalls
          }
        }

        if (payload.type === "ice" && Array.isArray(payload.candidates)) {
          for (const cand of payload.candidates) {
            if (!cand?.candidate) continue;
            if (pc.remoteDescription) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch {
                // ignore duplicate ICE
              }
            } else {
              remoteIceQueueRef.current.push(cand);
            }
          }
        }
      })
      .subscribe();

    callChannelRef.current = ch;
    return () => {
      if (callChannelRef.current === ch) {
        callChannelRef.current = null;
      }
      supabaseBrowser.removeChannel(ch);
    };
  }, [activeCall?.callId]);

  // Auto-disconnect call, lock chat, and pop up warning modals for early access, low time, or session ended
  useEffect(() => {
    if (!currentAllotment) return;

    if (currentBeforeStart) {
      if (activeCall && activeCall.key === currentAllotment.id) {
        teardownCall(true, false);
      }
      const warnKey = `${currentAllotment.appointmentId}-not_started`;
      if (!shownWarningKeysRef.current.has(warnKey)) {
        shownWarningKeysRef.current.add(warnKey);
        setWarningModal({
          type: "not_started",
          convId: currentAllotment.id,
          title: "Consultation Has Not Opened Yet",
          message: `Your session with ${currentAllotment.partnerName} is scheduled for ${currentAllotment.date} at ${currentAllotment.timeSlot}. Chat, voice calls, and video calls open only at your valid scheduled time.`,
        });
      }
      return;
    }

    if (currentExpired) {
      if (activeCall && activeCall.key === currentAllotment.id) {
        teardownCall(true, true);
        setDisconnectNotice(
          `Call disconnected automatically: consultation time with ${currentAllotment.partnerName} has ended.`
        );
      }
      const endedKey = `${currentAllotment.appointmentId}-ended`;
      if (!shownWarningKeysRef.current.has(endedKey)) {
        shownWarningKeysRef.current.add(endedKey);
        setWarningModal({
          type: "ended",
          convId: currentAllotment.id,
          title: "Consultation Time Ended",
          message: `Your paid consultation time with ${currentAllotment.partnerName} is over. Calls have been disconnected and chat messaging is now stopped.`,
        });
      }
      if (!currentAllotment.isTimeOver) {
        loadAllotments(true);
      }
      return;
    }

    // Active window: warn once when <= 60 seconds remain
    if (currentRemainingSeconds > 0 && currentRemainingSeconds <= 60) {
      const lowKey = `${currentAllotment.appointmentId}-ending_soon`;
      if (!shownWarningKeysRef.current.has(lowKey)) {
        shownWarningKeysRef.current.add(lowKey);
        setWarningModal({
          type: "ending_soon",
          convId: currentAllotment.id,
          title: "Consultation Ending Soon",
          message: `Less than 1 minute (${formatCountdown(currentRemainingSeconds)}) remains with ${currentAllotment.partnerName}. Everything will stop automatically when the timer reaches 00:00.`,
        });
      }
    }
  }, [currentAllotment, currentBeforeStart, currentExpired, currentRemainingSeconds, activeCall]);

  // Clear disconnect banner and dismiss unrelated warning modals when switching to an active open chat
  useEffect(() => {
    if (currentAllotment && !currentExpired && !currentBeforeStart) {
      setDisconnectNotice("");
      setWarningModal((prev) =>
        prev && (prev.convId !== selectedAllotmentId || prev.type !== "ending_soon") ? null : prev
      );
    }
  }, [selectedAllotmentId, currentExpired, currentBeforeStart]);

  const startPaidSession = async (allotment: ChatAllotment): Promise<boolean> => {
    try {
      const sessionData = await fetchAPI(`/appointments/${allotment.appointmentId}/session`, {
        method: "POST",
        body: JSON.stringify({ action: "start" }),
      });
      if (sessionData) {
        setAllotments((prev) =>
          prev.map((item) =>
            item.id === allotment.id
              ? {
                  ...item,
                  hasStarted: Boolean(sessionData.has_started),
                  isTimeOver: Boolean(sessionData.is_time_over),
                  sessionExpiresAt: sessionData.session_expires_at || item.sessionExpiresAt,
                  remainingSeconds:
                    typeof sessionData.remaining_seconds === "number"
                      ? sessionData.remaining_seconds
                      : item.remainingSeconds,
                  status: sessionData.status || item.status,
                }
              : item
          )
        );
        return !sessionData.is_time_over;
      }
      return true;
    } catch (err: any) {
      const msg = err?.message || "Your paid consultation time is over.";
      setDisconnectNotice(msg);
      setAllotments((prev) =>
        prev.map((item) =>
          item.id === allotment.id ? { ...item, isTimeOver: true, remainingSeconds: 0 } : item
        )
      );
      return false;
    }
  };

  const handleStartCall = async (mode: "voice" | "video") => {
    if (!currentAllotment) return;
    if (currentBeforeStart) {
      setWarningModal({
        type: "not_started",
        convId: currentAllotment.id,
        title: "Consultation Has Not Opened Yet",
        message: `Your ${mode} call with ${currentAllotment.partnerName} can only start on ${currentAllotment.date} at ${currentAllotment.timeSlot}.`,
      });
      return;
    }
    if (currentExpired) {
      setDisconnectNotice(
        `Cannot start ${mode} call: your paid consultation time with ${currentAllotment.partnerName} is over.`
      );
      setWarningModal({
        type: "ended",
        convId: currentAllotment.id,
        title: "Consultation Time Ended",
        message: `Paid consultation time with ${currentAllotment.partnerName} has ended. Please pay & book a new session to place another call.`,
      });
      return;
    }

    await teardownCall(true, false);
    const allowed = await startPaidSession(currentAllotment);
    if (!allowed) return;

    setDisconnectNotice("");
    const { stream, warning } = await acquireMediaStream(mode);
    localStreamRef.current = stream;

    let activeCallId: string | undefined;
    const pc = createConfiguredPeerConnection(mode, stream, () => activeCallId);
    pcRef.current = pc;

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const res = await fetchAPI("/calls", {
        method: "POST",
        body: JSON.stringify({
          action: "initiate",
          conversation_key: currentAllotment.id,
          appointment_id: currentAllotment.appointmentId,
          mode,
          offer: pc.localDescription?.toJSON() || offer,
        }),
      });

      if (!res?.call?.id) {
        await teardownCall(false, false);
        setDisconnectNotice("Could not initiate call. Please try again.");
        return;
      }

      activeCallId = res.call.id;
      flushIceCandidates(activeCallId);
      if (res.session) {
        setAllotments((prev) =>
          prev.map((item) =>
            item.id === currentAllotment.id
              ? {
                  ...item,
                  hasStarted: Boolean(res.session.has_started),
                  isTimeOver: Boolean(res.session.is_time_over),
                  sessionExpiresAt: res.session.session_expires_at || item.sessionExpiresAt,
                  remainingSeconds:
                    typeof res.session.remaining_seconds === "number"
                      ? res.session.remaining_seconds
                      : item.remainingSeconds,
                }
              : item
          )
        );
      }

      setActiveCall({
        callId: res.call.id,
        key: currentAllotment.id,
        appointmentId: currentAllotment.appointmentId,
        mode,
        role: "caller",
        status: "ringing",
        muted: false,
        cameraOff: mode !== "video" || !(stream && stream.getVideoTracks().length > 0),
        mediaWarning: warning,
        partnerName: currentAllotment.partnerName,
      });
    } catch (err: any) {
      await teardownCall(false, false);
      const msg = err?.message || "Failed to place call.";
      setDisconnectNotice(msg);
      if (msg.toLowerCase().includes("time") || msg.toLowerCase().includes("expired")) {
        loadAllotments(true);
      }
    }
  };

  const handleAcceptIncomingCall = async () => {
    if (!incomingCall) return;
    const callToAccept = incomingCall;
    setIncomingCall(null);
    setSelectedAllotmentId(callToAccept.conversation_key);

    await teardownCall(true, false);
    const { stream, warning } = await acquireMediaStream(callToAccept.mode);
    localStreamRef.current = stream;

    let activeCallId: string | undefined = callToAccept.id;
    const pc = createConfiguredPeerConnection(callToAccept.mode, stream, () => activeCallId, true);
    pcRef.current = pc;

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(callToAccept.offer));

      // Bind local tracks onto the negotiated transceivers created by setRemoteDescription
      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      }
      pc.getTransceivers().forEach((transceiver) => {
        const kind = transceiver.receiver?.track?.kind;
        const hasLocal = stream ? stream.getTracks().some((t) => t.kind === kind) : false;
        if (!hasLocal && transceiver.direction === "sendrecv") {
          transceiver.direction = "recvonly";
        }
      });

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const answerPayload = pc.localDescription?.toJSON() || answer;
      const res = await fetchAPI("/calls", {
        method: "POST",
        body: JSON.stringify({
          action: "answer",
          call_id: callToAccept.id,
          answer: answerPayload,
        }),
      });

      if (supabaseBrowser) {
        const tempCh = supabaseBrowser.channel(`tlg-call-${callToAccept.id}`, {
          config: { broadcast: { self: false } },
        });
        tempCh.subscribe((status) => {
          if (status === "SUBSCRIBED") {
            tempCh
              .send({
                type: "broadcast",
                event: "call-signal",
                payload: { type: "answer", answer: answerPayload },
              })
              .catch(() => {})
              .finally(() => {
                setTimeout(() => supabaseBrowser.removeChannel(tempCh), 1000);
              });
          }
        });
      }

      const updatedCall = res?.call;
      if (updatedCall?.caller_candidates?.length) {
        for (const cand of updatedCall.caller_candidates) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {
            // ignore candidate error
          }
        }
        appliedIceCountRef.current = updatedCall.caller_candidates.length;
      }
      flushIceCandidates(callToAccept.id);

      setDisconnectNotice("");
      setActiveCall({
        callId: callToAccept.id,
        key: callToAccept.conversation_key,
        appointmentId: callToAccept.appointment_id,
        mode: callToAccept.mode,
        role: "callee",
        status: "connecting",
        muted: false,
        cameraOff: callToAccept.mode !== "video" || !(stream && stream.getVideoTracks().length > 0),
        mediaWarning: warning,
        partnerName: callToAccept.caller_name,
      });
    } catch (err: any) {
      await teardownCall(false, false);
      setDisconnectNotice(err?.message || "Failed to accept incoming call.");
    }
  };

  const handleRejectIncomingCall = async () => {
    if (!incomingCall) return;
    const id = incomingCall.id;
    setIncomingCall(null);
    try {
      await fetchAPI("/calls", {
        method: "POST",
        body: JSON.stringify({ action: "reject", call_id: id }),
      });
    } catch {
      // ignore reject errors
    }
  };

  const handleToggleMute = () => {
    setActiveCall((prev) => {
      if (!prev) return prev;
      const nextMuted = !prev.muted;
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = !nextMuted;
        });
      }
      return { ...prev, muted: nextMuted };
    });
  };

  const handleToggleCamera = () => {
    setActiveCall((prev) => {
      if (!prev || prev.mode !== "video") return prev;
      const nextOff = !prev.cameraOff;
      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((track) => {
          track.enabled = !nextOff;
        });
      }
      return { ...prev, cameraOff: nextOff };
    });
  };

  const handleEndCallOnly = async () => {
    await teardownCall(true, false);
  };

  const handleEndPaidSession = async () => {
    if (!currentAllotment) return;
    await teardownCall(true, true);
    try {
      await fetchAPI(`/appointments/${currentAllotment.appointmentId}/session`, {
        method: "POST",
        body: JSON.stringify({ action: "end" }),
      });
    } catch (err) {
      console.error("Failed to end session cleanly", err);
    }
    setAllotments((prev) =>
      prev.map((item) =>
        item.id === currentAllotment.id
          ? {
              ...item,
              hasStarted: true,
              isTimeOver: true,
              status: "completed",
              sessionExpiresAt: new Date().toISOString(),
              remainingSeconds: 0,
            }
          : item
      )
    );
    setDisconnectNotice(
      `Consultation time ended. Call disconnected and chat with ${currentAllotment.partnerName} is now disabled.`
    );
    shownWarningKeysRef.current.add(`${currentAllotment.appointmentId}-ended`);
    setWarningModal({
      type: "ended",
      convId: currentAllotment.id,
      title: "Consultation Time Ended",
      message: `Consultation time with ${currentAllotment.partnerName} has ended. Calls have been disconnected and chat messaging is now stopped.`,
    });
  };

  // 4. Send Message to the shared server store
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert("File exceeds 5MB limit. Please select a smaller document or image.");
      return;
    }
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    const reader = new FileReader();
    reader.onload = () => {
      setPendingAttachment({
        name: file.name,
        size: sizeLabel,
        type: file.type || "application/octet-stream",
        data_url: String(reader.result || ""),
      });
      setTimeout(() => messageInputRef.current?.focus(), 60);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!pendingAttachment || !allowChatMessaging || (activeCall && !callMinimized)) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey) {
        const activeTag = document.activeElement?.tagName?.toLowerCase();
        if (activeTag !== "textarea" && activeTag !== "input") {
          ev.preventDefault();
          handleSendMessage();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingAttachment, currentLocked, activeCall, callMinimized, sending]);

  const handleSendMessage = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const textToSend = customText ?? inputText;
    const attachmentToSend = customText ? undefined : pendingAttachment;
    if ((!textToSend.trim() && !attachmentToSend) || sending || !selectedAllotmentId || !currentAllotment) return;
    if (currentBeforeStart) {
      setWarningModal({
        type: "not_started",
        convId: currentAllotment.id,
        title: "Consultation Has Not Opened Yet",
        message: `Chat with ${currentAllotment.partnerName} opens on ${currentAllotment.date} at ${currentAllotment.timeSlot}.`,
      });
      return;
    }
    if (currentExpired) {
      setDisconnectNotice("Chat disabled because paid consultation time is over.");
      setWarningModal({
        type: "ended",
        convId: currentAllotment.id,
        title: "Consultation Time Ended",
        message: `Paid consultation time with ${currentAllotment.partnerName} is over. Messaging and calling are disabled.`,
      });
      return;
    }

    setSending(true);
    setInputText("");
    if (attachmentToSend) setPendingAttachment(null);

    const senderName = currentUser?.full_name || "User";
    const appointmentId = currentAllotment.appointmentId;

    try {
      const newMsg = await fetchAPI("/messages", {
        method: "POST",
        body: JSON.stringify({
          conversation_key: selectedAllotmentId,
          appointment_id: appointmentId,
          sender_role: activePersona,
          sender_name: senderName,
          text: textToSend.trim() || (attachmentToSend ? `Shared document: ${attachmentToSend.name}` : ""),
          attachment: attachmentToSend || undefined,
        }),
      });

      if (newMsg) {
        setMessages((prev) => [...prev, newMsg]);
        setLastMsgByKey((prev) => ({
          ...prev,
          [selectedAllotmentId]: newMsg.text,
        }));
        if (!currentAllotment.hasStarted) {
          loadAllotments(true);
        }
      }
    } catch (err: any) {
      const msg = err?.message || "Failed to send message";
      if (msg.toLowerCase().includes("time") || msg.toLowerCase().includes("expired")) {
        setActiveCall(null);
        setDisconnectNotice(msg);
        setAllotments((prev) =>
          prev.map((item) =>
            item.id === currentAllotment.id
              ? { ...item, isTimeOver: true, remainingSeconds: 0 }
              : item
          )
        );
      } else {
        setInputText(textToSend);
        setDisconnectNotice(msg);
      }
    } finally {
      setSending(false);
    }
  };

  const myAvatarUrl = currentUser?.lawyer_profile?.avatar_url || currentUser?.avatar_url || "";

  if (authLoading) {
    return (
      <div className="h-full w-full bg-[#111b21] text-slate-100 flex items-center justify-center">
        <div className="text-center">
          <LawLoader size="md" className="mx-auto mb-3 text-emerald-400" />
          <p className="text-xs text-gray-400">Loading encrypted communications...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="h-full w-full bg-[#111b21] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#202c33] border border-[#2a3942] rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/30">
            <Lock className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-white">Sign In Required</h2>
          <p className="text-xs text-gray-300 leading-relaxed">
            Please log in with your registered client or practitioner account to view your active WhatsApp consultations.
          </p>
          <Link
            href="/auth/login"
            className="inline-block w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs rounded-xl transition"
          >
            Sign In to Continue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-[#111b21] text-slate-100 flex flex-col md:flex-row overflow-hidden font-sans select-none">
      
      {/* ================= LEFT SIDEBAR (SLIDING BOOKED ALLOTMENT LIST) ================= */}
      <aside
        className={`bg-[#111b21] flex flex-col shrink-0 h-full transition-all duration-300 ease-in-out overflow-hidden ${
          sidebarOpen
            ? "w-full md:w-96 lg:w-[400px] border-r border-[#222e35] opacity-100"
            : "w-0 border-r-0 opacity-0 pointer-events-none"
        } ${showProfileDrawer ? "hidden lg:flex" : "flex"}`}
      >
        
        {/* Sidebar Header */}
        <div className="bg-[#202c33] px-4 py-3 flex items-center justify-between border-b border-[#2a3942] min-w-[280px]">
          <div className="flex items-center gap-3 min-w-0">
            <Link 
              href="/dashboard" 
              className="p-2 text-gray-300 hover:text-white hover:bg-[#2a3942] rounded-full transition shrink-0" 
              title="Return to Dashboard"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-primary text-gold border border-gold/40 flex items-center justify-center font-bold text-sm shadow-sm overflow-hidden shrink-0">
                {myAvatarUrl ? (
                  <img src={myAvatarUrl} alt={currentUser.full_name} className="w-full h-full object-cover" />
                ) : (
                  getInitials(currentUser?.full_name || (activePersona === "lawyer" ? "Advocate" : "Client"))
                )}
              </div>
              <div className="min-w-0">
                <h2 className="font-semibold text-sm text-slate-100 leading-tight truncate">
                  {currentUser?.full_name || (activePersona === "lawyer" ? "Advocate Portal" : "Client Portal")}
                </h2>
                <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse"></span>
                  {activePersona === "lawyer" ? "Verified Practitioner" : "Verified Client"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-2 text-gray-300 hover:text-white hover:bg-[#2a3942] rounded-lg transition shrink-0"
            title="Slide sidebar closed"
            aria-label="Slide sidebar closed"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        {/* Section Notice: Strictly Booked Consultations Only */}
        <div className="p-3 bg-[#182229] border-b border-[#222e35] flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-amber-300 font-bold text-[11px]">
            <ShieldCheck className="h-4 w-4 text-gold shrink-0" />
            <span>
              {activePersona === "lawyer"
                ? `Active Client Chats (${allotments.length})`
                : `Active Attorney Chats (${allotments.length})`}
            </span>
          </div>
          <button 
            onClick={fetchMessages}
            className="text-gray-400 hover:text-white p-1 rounded" 
            title="Refresh Live Messages"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>

        {/* Allotted Contacts List (Strictly the user's real conversations only) */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#202c33]/50">
          {allotmentsLoading ? (
            <div className="p-8 text-center text-xs text-gray-400">Loading your conversations...</div>
          ) : allotments.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#202c33] text-gray-400 flex items-center justify-center mx-auto border border-[#2a3942]">
                <Lock className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-slate-200">No active chats yet</p>
              <p className="text-xs text-gray-400 leading-relaxed">
                {activePersona === "lawyer"
                  ? "Client conversations will appear here once a client books a consultation with you or you schedule one from your dashboard."
                  : "Only attorneys you have booked a consultation with appear here."}
              </p>
              {activePersona !== "lawyer" && (
                <Link
                  href="/lawyers"
                  className="inline-block mt-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs rounded-lg transition"
                >
                  Find & Book a Lawyer
                </Link>
              )}
            </div>
          ) : (
            allotments.map((allotment) => {
              const isSelected = allotment.id === selectedAllotmentId;
              const lastMsg =
                lastMsgByKey[allotment.id] ||
                (isSelected && messages.length > 0
                  ? messages[messages.length - 1].text
                  : "Consultation allotment confirmed.");

              return (
                <div 
                  key={allotment.id}
                  onClick={() => setSelectedAllotmentId(allotment.id)}
                  className={`flex items-center gap-3 px-4 py-3.5 cursor-pointer transition-colors select-none ${
                    isSelected ? "bg-[#2a3942]" : "hover:bg-[#202c33]"
                  }`}
                >
                  {/* Avatar with Status (only show photo if user uploaded one) */}
                  <div className="relative shrink-0">
                    {allotment.partnerAvatar ? (
                      <img 
                        src={allotment.partnerAvatar} 
                        alt={allotment.partnerName} 
                        className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500/80"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#2a3942] text-emerald-300 border-2 border-emerald-500/60 flex items-center justify-center font-bold text-sm">
                        {getInitials(allotment.partnerName)}
                      </div>
                    )}
                    <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-[#111b21] rounded-full"></div>
                  </div>

                  {/* Details snippet */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 truncate">
                        <h3 className="font-semibold text-sm text-slate-100 truncate">
                          {allotment.partnerName}
                        </h3>
                        {/* Explicit Role Tag */}
                        <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded shrink-0 border ${
                          allotment.partnerRole === "lawyer"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : "bg-blue-500/20 text-blue-300 border-blue-500/40"
                        }`}>
                          {allotment.partnerRole === "lawyer" ? "Attorney" : "Booked Client"}
                        </span>
                      </div>
                      <span className={`text-[10px] font-semibold shrink-0 ${
                        isAllotmentExpired(allotment, nowMs)
                          ? "text-rose-400"
                          : isAllotmentBeforeStart(allotment, nowMs)
                          ? "text-amber-300"
                          : "text-emerald-400"
                      }`}>
                        {isAllotmentExpired(allotment, nowMs)
                          ? "Time Over"
                          : isAllotmentBeforeStart(allotment, nowMs)
                          ? `Opens ${allotment.timeSlot}`
                          : formatCountdown(computeRemainingSeconds(allotment, nowMs))}
                      </span>
                    </div>

                    <p className="text-xs text-gray-400 truncate mt-1">
                      {lastMsg}
                    </p>

                    <div className="flex items-center gap-2 mt-1.5 text-[10px] text-gray-400">
                      <span className="px-2 py-0.5 rounded-full bg-[#111b21] border border-[#2a3942] truncate max-w-[210px]">
                        {allotment.matterSubject}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Banner */}
        <div className="p-3 bg-[#111b21] border-t border-[#222e35] text-[11px] text-gray-400 flex items-center justify-between">
          <span className="flex items-center gap-1 text-emerald-400">
            <Lock className="h-3 w-3" /> Privileged Case Channel
          </span>
          <span className="text-gray-500 font-medium">Allotment Verified</span>
        </div>
      </aside>

      {/* ================= RIGHT MAIN (WHATSAPP CHAT CONVERSATION) ================= */}
      <main className="flex-1 flex flex-col h-full bg-[#0b141a] relative overflow-hidden">
        {!currentAllotment ? (
          <div className="flex-1 flex items-center justify-center p-6 text-center">
            <div className="max-w-md space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#202c33] border border-[#2a3942] text-emerald-400 flex items-center justify-center mx-auto">
                <Lock className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-100">
                Direct Encrypted Legal Messaging
              </h2>
              <p className="text-xs text-gray-400 leading-relaxed">
                {activePersona === "lawyer"
                  ? "No client consultation chats are active yet. Once a client books a session with you, your direct chat channel will appear automatically."
                  : "You don't have any active attorney chats yet. Book a consultation with a verified attorney to open a private chat."}
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Link
                  href="/dashboard"
                  className="px-4 py-2 rounded-xl bg-[#202c33] hover:bg-[#2a3942] text-gray-200 text-xs font-semibold border border-[#2a3942] transition"
                >
                  Back to Dashboard
                </Link>
                {activePersona !== "lawyer" && (
                  <Link
                    href="/lawyers"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-bold transition"
                  >
                    Browse Verified Lawyers
                  </Link>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* WhatsApp Top Header Bar */}
            <header className="bg-[#202c33] px-4 py-3 flex items-center justify-between border-b border-[#2a3942] shrink-0 z-10 shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                {!sidebarOpen && (
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    className="p-2 text-gray-300 hover:text-white hover:bg-[#2a3942] rounded-lg transition shrink-0"
                    title="Slide sidebar open"
                    aria-label="Slide sidebar open"
                  >
                    <PanelLeftOpen className="h-4 w-4" />
                  </button>
                )}
                <div 
                  onClick={() => setShowProfileDrawer(!showProfileDrawer)}
                  className="flex items-center gap-3 cursor-pointer group min-w-0"
                  title="Click to view full allotment details"
                >
                <div className="relative shrink-0">
                  {currentAllotment.partnerAvatar ? (
                    <img 
                      src={currentAllotment.partnerAvatar} 
                      alt={currentAllotment.partnerName} 
                      className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500 group-hover:ring-2 group-hover:ring-emerald-400 transition"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#2a3942] text-emerald-300 border-2 border-emerald-500 flex items-center justify-center font-bold text-xs">
                      {getInitials(currentAllotment.partnerName)}
                    </div>
                  )}
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-[#202c33] rounded-full"></div>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-slate-100 text-base leading-tight group-hover:text-emerald-400 transition">
                      {currentAllotment.partnerName}
                    </h2>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${
                      currentAllotment.partnerRole === "lawyer"
                        ? "bg-amber-950/80 text-amber-300 border-amber-800"
                        : "bg-blue-950/80 text-blue-300 border-blue-800"
                    }`}>
                      {currentAllotment.partnerRole === "lawyer" ? "Verified Attorney" : "Booked Client"}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 group-hover:text-gray-200 transition flex items-center gap-1 mt-0.5">
                    <span className="truncate max-w-[320px]">{currentAllotment.matterSubject}</span>
                    <span className="text-emerald-400 text-[10px] underline ml-1 font-medium">
                      • Details
                    </span>
                  </p>
                </div>
              </div>
              </div>

              {/* Action buttons + Paid Time Pill */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${
                    currentExpired
                      ? "bg-rose-950/70 text-rose-300 border-rose-700/70"
                      : currentBeforeStart
                      ? "bg-amber-950/70 text-amber-300 border-amber-700/70"
                      : currentRemainingSeconds <= 60
                      ? "bg-amber-950/80 text-amber-200 border-amber-500 animate-pulse"
                      : "bg-emerald-950/70 text-emerald-300 border-emerald-700/70"
                  }`}
                  title={
                    currentExpired
                      ? "Paid consultation time has ended"
                      : currentBeforeStart
                      ? `Opens on ${currentAllotment.date} at ${currentAllotment.timeSlot}`
                      : "Remaining paid consultation time"
                  }
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {currentExpired
                      ? "Time Over • Locked"
                      : currentBeforeStart
                      ? `Opens in ${formatCountdown(currentStartsInSeconds)}`
                      : `Paid Time: ${formatCountdown(currentRemainingSeconds)}`}
                  </span>
                </div>

                {!currentLocked && (
                  <button
                    type="button"
                    onClick={handleEndPaidSession}
                    className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-800/70 text-[11px] font-semibold transition"
                    title="End paid consultation session now"
                  >
                    End Session
                  </button>
                )}

                <button 
                  type="button"
                  disabled={!allowVoiceCall}
                  onClick={() => handleStartCall("voice")}
                  className={`p-2.5 rounded-full transition ${
                    !allowVoiceCall
                      ? "text-gray-600 cursor-not-allowed opacity-40"
                      : activeCall?.mode === "voice" && activeCall.key === currentAllotment.id
                      ? "bg-emerald-600 text-slate-950"
                      : "text-gray-300 hover:text-white hover:bg-[#2a3942]"
                  }`}
                  title={
                    !allowVoiceCall
                      ? isVideoOnly || isChatOnly
                        ? `Voice Call disabled (booked: ${currentAllotment.consultationType})`
                        : currentExpired
                        ? "Paid consultation time is over"
                        : `Opens at ${currentAllotment.date} ${currentAllotment.timeSlot}`
                      : "Encrypted Voice Call"
                  }
                >
                  <Phone className="h-4 w-4" />
                </button>

                <button 
                  type="button"
                  disabled={!allowVideoCall}
                  onClick={() => handleStartCall("video")}
                  className={`p-2.5 rounded-full transition ${
                    !allowVideoCall
                      ? "text-gray-600 cursor-not-allowed opacity-40"
                      : activeCall?.mode === "video" && activeCall.key === currentAllotment.id
                      ? "bg-emerald-600 text-slate-950"
                      : "text-gray-300 hover:text-white hover:bg-[#2a3942]"
                  }`}
                  title={
                    !allowVideoCall
                      ? isVoiceOnly || isChatOnly
                        ? `Video Call disabled (booked: ${currentAllotment.consultationType})`
                        : currentExpired
                        ? "Paid consultation time is over"
                        : `Opens at ${currentAllotment.date} ${currentAllotment.timeSlot}`
                      : "Encrypted Video Call"
                  }
                >
                  <Video className="h-4 w-4" />
                </button>

                <button 
                  type="button"
                  onClick={() => setShowProfileDrawer(!showProfileDrawer)}
                  className={`p-2.5 rounded-full transition ${showProfileDrawer ? 'bg-emerald-600 text-slate-950' : 'text-gray-300 hover:text-white hover:bg-[#2a3942]'}`}
                  title="Toggle Allotment Profile Drawer"
                >
                  <User className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Incoming Call Ringing Modal */}
            {incomingCall && !activeCall && (
              <div
                data-testid="incoming-call-modal"
                className="bg-[#0e2a23] border-b-2 border-emerald-500 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-lg"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 flex items-center justify-center animate-pulse shrink-0">
                    <PhoneIncoming className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">
                      Incoming {incomingCall.mode === "video" ? "Video" : "Voice"} Call from {incomingCall.caller_name}
                    </p>
                    <p className="text-[11px] text-emerald-300">
                      Encrypted Attorney-Client WebRTC Call • Click Accept to connect audio/video
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRejectIncomingCall}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 transition"
                  >
                    <PhoneOff className="h-3.5 w-3.5" /> Decline
                  </button>
                  <button
                    type="button"
                    onClick={handleAcceptIncomingCall}
                    className="px-4 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1.5 transition shadow"
                  >
                    {incomingCall.mode === "video" ? <Video className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                    Accept Call
                  </button>
                </div>
              </div>
            )}

            {/* Active Live WebRTC Call (Full-Screen WhatsApp-Style View + Minimizable Bar) */}
            {activeCall && activeCall.key === currentAllotment.id && !currentExpired && (
              <>
                {/* Background audio player for voice mode / minimized call (not display:none so browsers don't suspend audio) */}
                <audio ref={remoteAudioRef} autoPlay playsInline className="sr-only" />

                {callMinimized ? (
                  <div
                    data-testid="active-call-panel"
                    className="bg-emerald-950/90 border-b border-emerald-700/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          activeCall.status === "connected"
                            ? "bg-emerald-400"
                            : "bg-amber-400 animate-ping"
                        }`}
                      />
                      <span className="text-xs font-bold text-emerald-200">
                        {activeCall.mode === "video" ? "Video" : "Voice"} Call with {currentAllotment.partnerName}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-300">
                        {formatCountdown(currentRemainingSeconds)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCallMinimized(false)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-slate-950 flex items-center gap-1.5 transition"
                      >
                        <Maximize2 className="h-3.5 w-3.5" /> Open Call Screen
                      </button>
                      <button
                        type="button"
                        onClick={isRecording ? stopCallRecordingAndSave : startCallRecording}
                        disabled={recordingSaving}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition ${
                          isRecording
                            ? "bg-rose-950 text-rose-300 border-rose-600 animate-pulse"
                            : "bg-[#202c33] text-gray-200 border-[#2a3942]"
                        }`}
                      >
                        {isRecording ? <Square className="h-3 w-3 fill-current" /> : <Disc className="h-3.5 w-3.5 text-rose-400" />}
                        {isRecording ? `REC ${formatCountdown(recordingSeconds)}` : "Record"}
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#202c33] text-gray-200 border border-[#2a3942]"
                      >
                        {activeCall.muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleEndCallOnly}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 transition"
                      >
                        <PhoneOff className="h-3.5 w-3.5" /> End
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    data-testid="active-call-panel"
                    className="fixed inset-0 z-50 bg-[#0b141a] text-white flex flex-col"
                  >
                    {/* Top WhatsApp-style Call Header */}
                    <div className="bg-[#111b21]/90 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 font-bold flex items-center justify-center shrink-0">
                          {currentAllotment.partnerAvatar}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm sm:text-base font-bold text-white truncate">
                              {currentAllotment.partnerName}
                            </h3>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold uppercase">
                              {activeCall.status === "ringing"
                                ? "Ringing..."
                                : activeCall.status === "connecting"
                                ? "Connecting..."
                                : "Connected"}
                            </span>
                          </div>
                          <p className="text-[11px] text-emerald-300/80 flex items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                              <Lock className="h-3 w-3" /> End-to-End Encrypted
                            </span>
                            <span>•</span>
                            <span className="font-mono font-bold">
                              {formatCountdown(currentRemainingSeconds)} left
                            </span>
                            {isRecording && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600/20 text-rose-300 border border-rose-500/40 font-mono font-bold animate-pulse">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                REC {formatCountdown(recordingSeconds)}
                              </span>
                            )}
                            {recordingSaving && (
                              <span className="text-amber-300 font-semibold">Saving recording...</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {audioBlocked && (
                          <button
                            type="button"
                            onClick={() => attachStreamsToElements(true)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 animate-pulse transition"
                          >
                            Tap to Enable Sound
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setCallMinimized(true)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#202c33] hover:bg-[#2a3942] text-gray-200 border border-white/10 flex items-center gap-1.5 transition shrink-0"
                          title="Minimize to chat"
                        >
                          <Minimize2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Back to Chat</span>
                        </button>
                      </div>
                    </div>

                    {activeCall.mediaWarning && (
                      <div className="bg-amber-950/80 border-b border-amber-700/50 px-4 py-1.5 text-center text-xs text-amber-200">
                        {activeCall.mediaWarning}
                      </div>
                    )}

                    {/* Main Full-Screen Stage */}
                    <div className="relative flex-1 bg-[#07110e] overflow-hidden flex items-center justify-center">
                      {activeCall.mode === "video" ? (
                        <>
                          <video
                            ref={remoteVideoRef}
                            autoPlay
                            playsInline
                            muted
                            onPlaying={() => setHasRemoteVideo(true)}
                            onLoadedData={() => setHasRemoteVideo(true)}
                            className="w-full h-full object-contain bg-black"
                          />
                          {audioBlocked && (
                            <button
                              type="button"
                              onClick={() => attachStreamsToElements(true)}
                              className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-xl animate-bounce"
                            >
                              🔊 Tap Here to Enable Call Audio
                            </button>
                          )}
                          {activeCall.status !== "connected" && !hasRemoteVideo && (
                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6 bg-[#07110e]/75">
                              <div className="w-24 h-24 rounded-full bg-emerald-600/20 border-2 border-emerald-500/50 text-emerald-300 text-3xl font-bold flex items-center justify-center mb-4 animate-pulse">
                                {currentAllotment.partnerAvatar}
                              </div>
                              <p className="text-lg font-bold text-white">{currentAllotment.partnerName}</p>
                              <p className="text-xs sm:text-sm text-emerald-300 mt-1">
                                {activeCall.status === "ringing"
                                  ? `Calling ${currentAllotment.partnerName}...`
                                  : `Connecting video & audio stream...`}
                              </p>
                            </div>
                          )}

                          {/* Local Self-View PiP */}
                          <div className="absolute bottom-24 right-4 sm:right-6 w-32 sm:w-48 h-24 sm:h-36 rounded-2xl bg-[#111b21] border-2 border-emerald-500/70 overflow-hidden shadow-2xl flex items-center justify-center">
                            <video
                              ref={localVideoRef}
                              autoPlay
                              playsInline
                              muted
                              className={`w-full h-full object-cover scale-x-[-1] ${
                                activeCall.cameraOff ? "opacity-0" : "opacity-100"
                              }`}
                            />
                            <span className="absolute bottom-1.5 left-2 text-[10px] bg-black/60 px-1.5 py-0.5 rounded text-white font-semibold">
                              You
                            </span>
                            {activeCall.cameraOff && (
                              <span className="absolute text-xs text-gray-300 font-semibold">
                                Camera Off
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center px-6">
                          <div className="w-28 h-28 rounded-full bg-emerald-600/20 border-2 border-emerald-500/60 text-emerald-300 text-4xl font-bold flex items-center justify-center mb-5 shadow-2xl">
                            {currentAllotment.partnerAvatar}
                          </div>
                          <h2 className="text-xl font-bold text-white">{currentAllotment.partnerName}</h2>
                          <p className="text-sm text-emerald-300 mt-1.5">
                            {activeCall.status === "ringing"
                              ? "Ringing..."
                              : activeCall.status === "connecting"
                              ? "Connecting voice call..."
                              : "Voice Call Connected"}
                          </p>
                        </div>
                      )}

                      {/* Floating WhatsApp-Style Bottom Call Controls */}
                      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-3 sm:gap-4 bg-[#111b21]/90 backdrop-blur-md border border-white/10 px-5 py-3 rounded-full shadow-2xl">
                        <button
                          type="button"
                          onClick={handleToggleMute}
                          className={`p-3.5 rounded-full transition border ${
                            activeCall.muted
                              ? "bg-amber-600 text-white border-amber-500"
                              : "bg-[#202c33] text-white border-white/10 hover:bg-[#2a3942]"
                          }`}
                          title={activeCall.muted ? "Unmute Mic" : "Mute Mic"}
                        >
                          {activeCall.muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                        </button>

                        {activeCall.mode === "video" && (
                          <button
                            type="button"
                            onClick={handleToggleCamera}
                            className={`p-3.5 rounded-full transition border ${
                              activeCall.cameraOff
                                ? "bg-amber-600 text-white border-amber-500"
                                : "bg-[#202c33] text-white border-white/10 hover:bg-[#2a3942]"
                            }`}
                            title={activeCall.cameraOff ? "Turn Camera On" : "Turn Camera Off"}
                          >
                            {activeCall.cameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={isRecording ? stopCallRecordingAndSave : startCallRecording}
                          disabled={recordingSaving}
                          className={`p-3.5 rounded-full transition border ${
                            isRecording
                              ? "bg-rose-600 text-white border-rose-400 animate-pulse"
                              : "bg-[#202c33] hover:bg-[#2a3942] text-white border-white/10"
                          }`}
                          title={isRecording ? "Stop & Save Recording" : "Record Video & Audio"}
                        >
                          {isRecording ? <Square className="h-5 w-5 fill-current" /> : <Disc className="h-5 w-5 text-rose-400" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => setCallMinimized(true)}
                          className="p-3.5 rounded-full bg-[#202c33] hover:bg-[#2a3942] text-white border border-white/10 transition"
                          title="Open Chat While On Call"
                        >
                          <Minimize2 className="h-5 w-5" />
                        </button>

                        <button
                          type="button"
                          onClick={handleEndCallOnly}
                          className="px-5 py-3.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center gap-2 transition shadow-lg"
                          title="End Call"
                        >
                          <PhoneOff className="h-5 w-5" />
                          <span className="text-xs sm:text-sm">End Call</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Schedule Bar (Partner contact info hidden for privacy) */}
            <div className="bg-[#182229] px-4 py-2 border-b border-[#222e35] flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-300 shrink-0">
              <div className="inline-flex items-center gap-1.5 text-emerald-300/90 font-medium">
                <Lock className="h-3 w-3" />
                <span>Private In-App Consultation Channel</span>
              </div>
              <div className="inline-flex items-center gap-2 text-gray-300 font-medium">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-gold" /> {currentAllotment.date} • {currentAllotment.timeSlot}
                </span>
              </div>
            </div>

            {/* Scheduled Opening / Live Active / Disconnect / Session Expired Notice */}
            {currentBeforeStart || disconnectNotice || currentExpired ? (
              <div
                data-testid={currentBeforeStart ? "session-not-started-banner" : "session-expired-banner"}
                className={`border-b px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs ${
                  currentBeforeStart
                    ? "bg-amber-950/60 border-amber-700/70 text-amber-200"
                    : "bg-rose-950/60 border-rose-800/70 text-rose-200"
                }`}
              >
                <div className="flex items-center gap-2">
                  <AlertCircle
                    className={`h-4 w-4 shrink-0 ${
                      currentBeforeStart ? "text-amber-400" : "text-rose-400"
                    }`}
                  />
                  <span>
                    {currentBeforeStart
                      ? `Your consultation with ${currentAllotment.partnerName} will start on ${currentAllotment.date} at ${currentAllotment.timeSlot} (starts in ${formatCountdown(currentStartsInSeconds)}).`
                      : disconnectNotice ||
                        `Paid consultation time with ${currentAllotment.partnerName} is over. Calls are disconnected and chat is disabled.`}
                  </span>
                </div>
                {currentExpired && activePersona === "client" && (
                  <Link
                    href={`/book?lawyer=${currentAllotment.partnerId}`}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-[11px] shrink-0 transition"
                  >
                    Pay &amp; Book More Time
                  </Link>
                )}
              </div>
            ) : (
              <div className="bg-emerald-950/50 border-b border-emerald-800/60 px-4 py-2 flex items-center justify-between gap-2 text-xs text-emerald-200 shrink-0">
                <span className="flex items-center gap-2 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span>
                    Session LIVE with <strong>{currentAllotment.partnerName}</strong> — Chat, Audio Call &amp; Video Call are active.
                  </span>
                </span>
                <span className="font-mono font-bold text-emerald-300 shrink-0">
                  {formatCountdown(currentRemainingSeconds)} left
                </span>
              </div>
            )}

            {/* Live Messages Area with WhatsApp Patterned Background */}
            <div 
              className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4"
              style={{
                backgroundImage: `radial-gradient(#1f2c34 1px, transparent 1px)`,
                backgroundSize: "24px 24px"
              }}
            >
              {/* Privilege & Allotment Safeguard Banner */}
              <div className="max-w-md mx-auto text-center my-1">
                <span className="bg-[#182229] border border-[#222e35] text-amber-300 text-[11px] font-medium px-4 py-1.5 rounded-lg inline-flex items-center gap-1.5 shadow-sm">
                  <Lock className="h-3 w-3 text-gold" />
                  Direct Attorney-Client Communication • Privileged & Encrypted
                </span>
              </div>

              <div className="text-center my-2">
                <span className="bg-[#182229] text-gray-400 text-[10px] font-semibold uppercase tracking-wider px-3 py-1 rounded-md shadow-xs">
                  Live Session
                </span>
              </div>

              {messages.length === 0 && (
                <div className="text-center py-8 text-xs text-gray-400">
                  No messages yet. Say hello to {currentAllotment.partnerName} below.
                </div>
              )}

              {/* Render Real Synchronized Messages */}
              {messages.map((msg) => {
                const isOutgoing = msg.sender_role === activePersona;

                return (
                  <div 
                    key={msg.id} 
                    className={`flex ${isOutgoing ? "justify-end" : "justify-start"} items-end gap-1.5`}
                  >
                    <div 
                      className={`max-w-[85%] sm:max-w-[70%] md:max-w-[62%] rounded-2xl px-3.5 py-2.5 shadow-md relative text-sm ${
                        isOutgoing 
                          ? "bg-[#005c4b] text-[#e9edef] rounded-tr-xs" 
                          : "bg-[#202c33] text-[#e9edef] rounded-tl-xs border border-[#2a3942]"
                      }`}
                    >
                      {/* Attachment if present */}
                      {msg.attachment && (
                        <div className="mb-2 bg-[#111b21]/70 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-emerald-600/20 text-emerald-400 flex items-center justify-center shrink-0">
                              <FileText className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-xs text-white truncate">{msg.attachment.name}</p>
                              <p className="text-[10px] text-gray-400">{msg.attachment.size} • Privileged File</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {msg.attachment.data_url && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewDoc({
                                      name: msg.attachment!.name,
                                      size: msg.attachment!.size,
                                      type: msg.attachment!.type,
                                      data_url: msg.attachment!.data_url!,
                                    })
                                  }
                                  className="p-1.5 hover:bg-white/10 rounded-lg text-sky-300 transition"
                                  title="Preview Document"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <a
                                  href={msg.attachment.data_url}
                                  download={msg.attachment.name}
                                  className="p-1.5 hover:bg-white/10 rounded-lg text-emerald-400 transition"
                                  title="Download Document"
                                >
                                  <Download className="h-4 w-4" />
                                </a>
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Message Content */}
                      <p className="leading-relaxed whitespace-pre-wrap select-text">{msg.text}</p>
                    </div>
                  </div>
                );
              })}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Suggestion Chips Inside Chat */}
            {!currentLocked && (
              <div className="bg-[#202c33]/70 px-4 py-2 border-t border-[#2a3942] flex items-center gap-2 overflow-x-auto text-xs shrink-0">
                <span className="text-[11px] text-gray-400 font-semibold shrink-0">Quick Responses:</span>
                {activePersona === "lawyer" ? (
                  <>
                    <button 
                      onClick={() => handleSendMessage(undefined, "Hi, I have reviewed your case details and we are on track.")}
                      className="bg-[#111b21] hover:bg-[#2a3942] text-gray-300 px-3 py-1 rounded-full whitespace-nowrap text-xs transition border border-[#2a3942]"
                    >
                      "Hi, I have reviewed your case..."
                    </button>
                    <button 
                      onClick={() => handleSendMessage(undefined, "I have confirmed your consultation schedule. Please have your documents ready.")}
                      className="bg-[#111b21] hover:bg-[#2a3942] text-gray-300 px-3 py-1 rounded-full whitespace-nowrap text-xs transition border border-[#2a3942]"
                    >
                      "Confirmed your consultation schedule..."
                    </button>
                    <button 
                      onClick={() => handleSendMessage(undefined, "Hi, let me know if you have any questions before our call.")}
                      className="bg-[#111b21] hover:bg-[#2a3942] text-gray-300 px-3 py-1 rounded-full whitespace-nowrap text-xs transition border border-[#2a3942]"
                    >
                      "Hi, let me know if you have questions..."
                    </button>
                  </>
                ) : (
                  <>
                    <button 
                      onClick={() => handleSendMessage(undefined, "Hi Counselor, thank you for following up. When can we discuss next steps?")}
                      className="bg-[#111b21] hover:bg-[#2a3942] text-gray-300 px-3 py-1 rounded-full whitespace-nowrap text-xs transition border border-[#2a3942]"
                    >
                      "Hi Counselor, when can we discuss next steps?"
                    </button>
                    <button 
                      onClick={() => handleSendMessage(undefined, "Hi, I have uploaded the documents you requested.")}
                      className="bg-[#111b21] hover:bg-[#2a3942] text-gray-300 px-3 py-1 rounded-full whitespace-nowrap text-xs transition border border-[#2a3942]"
                    >
                      "Hi, I uploaded the requested documents."
                    </button>
                    <button 
                      onClick={() => handleSendMessage(undefined, "Looking forward to our scheduled consultation session.")}
                      className="bg-[#111b21] hover:bg-[#2a3942] text-gray-300 px-3 py-1 rounded-full whitespace-nowrap text-xs transition border border-[#2a3942]"
                    >
                      "Looking forward to our consultation."
                    </button>
                  </>
                )}
              </div>
            )}

            {/* WhatsApp Message Input Bar */}
            <div className="bg-[#202c33] p-3 border-t border-[#2a3942] shrink-0 space-y-2">
              {pendingAttachment && (
                <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 bg-[#182229] border border-emerald-700/50 rounded-xl px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span className="font-semibold text-white truncate">{pendingAttachment.name}</span>
                    <span className="text-gray-400 shrink-0">({pendingAttachment.size})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    className="p-1 text-gray-400 hover:text-rose-400 rounded-md transition"
                    title="Remove attachment"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.txt"
                className="hidden"
                onChange={handleFileSelect}
              />

              <form onSubmit={handleSendMessage} className="flex items-center gap-2 max-w-5xl mx-auto">
                <button 
                  type="button" 
                  disabled={!allowChatMessaging}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2.5 text-gray-400 hover:text-emerald-400 hover:bg-[#2a3942] rounded-full transition disabled:opacity-40 disabled:cursor-not-allowed"
                  title={
                    !allowChatMessaging
                      ? isVideoOnly || isVoiceOnly
                        ? `Chat disabled (booked: ${currentAllotment.consultationType})`
                        : currentBeforeStart
                        ? `Opens at ${currentAllotment.date} ${currentAllotment.timeSlot}`
                        : "Chat disabled — paid time expired"
                      : "Share Case Document (PDF, Image, DOCX)"
                  }
                >
                  <Paperclip className="h-5 w-5" />
                </button>

                <input 
                  ref={messageInputRef}
                  type="text" 
                  value={inputText}
                  disabled={!allowChatMessaging}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    isVideoOnly || isVoiceOnly
                      ? `Chat disabled — booked mode is ${currentAllotment.consultationType}`
                      : currentBeforeStart
                      ? `Consultation opens on ${currentAllotment.date} at ${currentAllotment.timeSlot}`
                      : currentExpired
                      ? "Chat disabled — paid consultation time is over"
                      : pendingAttachment
                      ? `Add a note about ${pendingAttachment.name} (optional)...`
                      : `Message ${currentAllotment.partnerName}...`
                  }
                  className="flex-1 bg-[#2a3942] text-[#e9edef] placeholder-gray-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
                />

                <button 
                  type="submit" 
                  disabled={!allowChatMessaging || (!inputText.trim() && !pendingAttachment) || sending}
                  className="p-2.5 bg-emerald-600 text-slate-950 font-bold rounded-full hover:bg-emerald-500 transition-colors disabled:opacity-40 disabled:hover:bg-emerald-600 disabled:cursor-not-allowed shadow-sm"
                  title={
                    currentBeforeStart
                      ? "Chat opens at scheduled consultation time"
                      : currentExpired
                      ? "Chat disabled — paid time expired"
                      : "Send Message"
                  }
                >
                  <Send className="h-5 w-5" />
                </button>
              </form>
            </div>
          </>
        )}
      </main>

      {/* ================= SLIDE-OVER ALLOTMENT PROFILE DRAWER ================= */}
      {showProfileDrawer && currentAllotment && (
        <aside className="w-full md:w-80 lg:w-96 bg-[#111b21] border-l border-[#222e35] flex flex-col shrink-0 h-full overflow-y-auto animate-fadeIn z-20">
          <div className="bg-[#202c33] p-4 flex items-center justify-between border-b border-[#2a3942]">
            <h3 className="font-bold text-sm text-slate-100 flex items-center gap-2">
              <User className="h-4 w-4 text-emerald-400" /> Allotment Profile Details
            </h3>
            <button 
              onClick={() => setShowProfileDrawer(false)}
              className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-[#2a3942]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 text-center border-b border-[#222e35] bg-[#111b21]">
            {currentAllotment.partnerAvatar ? (
              <img 
                src={currentAllotment.partnerAvatar} 
                alt={currentAllotment.partnerName} 
                className="w-24 h-24 rounded-full object-cover mx-auto border-4 border-emerald-500 shadow-md"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-[#2a3942] text-emerald-300 border-4 border-emerald-500/70 flex items-center justify-center font-bold text-2xl mx-auto shadow-md">
                {getInitials(currentAllotment.partnerName)}
              </div>
            )}
            <h2 className="text-lg font-bold text-slate-100 mt-3">{currentAllotment.partnerName}</h2>
            <p className="text-xs text-emerald-400 font-semibold">{currentAllotment.specialization}</p>
            <span className="inline-block uppercase text-[10px] font-extrabold px-3 py-1 mt-2 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
              {currentAllotment.partnerRole === "lawyer" ? "Verified Attorney" : "Allotted Client"}
            </span>
          </div>

          <div className="p-4 space-y-4">
            {/* Consultation Allotment Summary */}
            <div className="bg-[#202c33] rounded-xl p-4 space-y-2 border border-[#2a3942]">
              <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider">Booked Legal Matter</h4>
              <p className="text-xs text-slate-200 font-medium leading-relaxed">
                {currentAllotment.matterSubject}
              </p>
              <div className="pt-2 border-t border-[#2a3942] flex items-center justify-between text-[11px] text-gray-400">
                <span className="flex items-center gap-1"><Calendar className="h-3 w-3 text-gold" /> {currentAllotment.date}</span>
                <span className="flex items-center gap-1"><Clock className="h-3 w-3 text-gold" /> {currentAllotment.timeSlot}</span>
              </div>
            </div>

            {/* Quick Actions */}
            {!currentLocked && !isChatOnly ? (
              <div className="space-y-2">
                <button 
                  type="button"
                  onClick={() => handleStartCall(isVoiceOnly ? "voice" : "video")}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold p-3 rounded-xl text-xs flex items-center justify-center gap-2 transition shadow-sm"
                >
                  {isVoiceOnly ? <Phone className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                  Start {isVoiceOnly ? "Voice" : "Video"} Call ({formatCountdown(currentRemainingSeconds)})
                </button>
                <button
                  type="button"
                  onClick={handleEndPaidSession}
                  className="w-full bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-800/70 font-bold p-2.5 rounded-xl text-xs flex items-center justify-center gap-2 transition"
                >
                  <PhoneOff className="h-3.5 w-3.5" /> End Paid Session
                </button>
              </div>
            ) : currentBeforeStart ? (
              <div className="bg-amber-950/50 border border-amber-700/60 rounded-xl p-3 text-center text-xs text-amber-200 space-y-1.5">
                <p className="font-semibold">Not Open Yet</p>
                <p className="text-[11px] text-amber-300/90">
                  Opens on {currentAllotment.date} at {currentAllotment.timeSlot} ({formatCountdown(currentStartsInSeconds)} remaining)
                </p>
              </div>
            ) : (
              <div className="bg-rose-950/50 border border-rose-800/60 rounded-xl p-3 text-center text-xs text-rose-200 space-y-2">
                <p className="font-semibold">Paid consultation time is over.</p>
                {activePersona === "client" && (
                  <Link
                    href={`/book?lawyer=${currentAllotment.partnerId}`}
                    className="block w-full bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold py-2 rounded-lg transition"
                  >
                    Pay &amp; Book More Time
                  </Link>
                )}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* ================= WARNING POPUP MODAL (NOT STARTED / ENDING SOON / ENDED) ================= */}
      {warningModal && (
        <div
          data-testid="warning-popup-modal"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#202c33] border border-[#2a3942] rounded-2xl p-6 shadow-2xl space-y-4 text-slate-100">
            <div className="flex items-start gap-3">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                  warningModal.type === "ended"
                    ? "bg-rose-500/15 text-rose-400 border-rose-500/40"
                    : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                }`}
              >
                <AlertCircle className="h-6 w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-white">{warningModal.title}</h3>
                <p className="text-xs text-gray-300 leading-relaxed mt-1">
                  {warningModal.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWarningModal(null)}
                aria-label="Close warning"
                className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-[#2a3942]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#2a3942]">
              {warningModal.type === "ended" && activePersona === "client" && currentAllotment && (
                <Link
                  href={`/book?lawyer=${currentAllotment.partnerId}`}
                  onClick={() => setWarningModal(null)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs transition"
                >
                  Pay &amp; Book More Time
                </Link>
              )}
              <button
                type="button"
                onClick={() => setWarningModal(null)}
                className="px-4 py-2 rounded-xl bg-[#2a3942] hover:bg-[#364752] text-white font-semibold text-xs transition"
              >
                OK, Understood
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DOCUMENT PREVIEW MODAL ================= */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="bg-[#182229] border border-[#2a3942] rounded-2xl shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#202c33] border-b border-[#2a3942] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="h-5 w-5 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-white truncate">{previewDoc.name}</h4>
                  <p className="text-[11px] text-gray-400">{previewDoc.size} • Shared in Consultation</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewDoc.data_url}
                  download={previewDoc.name}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-[#2a3942]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-[#0b141a] flex items-center justify-center min-h-[360px]">
              {previewDoc.type.startsWith("image/") ? (
                <img
                  src={previewDoc.data_url}
                  alt={previewDoc.name}
                  className="max-h-[68vh] object-contain rounded-lg"
                />
              ) : previewDoc.type === "application/pdf" || previewDoc.name.toLowerCase().endsWith(".pdf") ? (
                <iframe
                  src={previewDoc.data_url}
                  title={previewDoc.name}
                  className="w-full h-[68vh] rounded-lg bg-white border-0"
                />
              ) : (
                <div className="text-center space-y-3 py-8">
                  <FileText className="h-12 w-12 text-emerald-400 mx-auto" />
                  <p className="text-sm font-semibold text-white">{previewDoc.name}</p>
                  <p className="text-xs text-gray-400">Preview is available for PDF &amp; images. Click Download to open this file.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
