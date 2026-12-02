"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { 
  Scale, Gavel, Sparkles, X, Send, Maximize2, RotateCcw, 
  ShieldAlert, BookOpen, Mic, MicOff, Volume2, VolumeX, Square
} from "lucide-react";
import { fetchAPI } from "@/lib/api";
import LegalAIBot, { type BotMood } from "@/components/LegalAIBot";
import {
  speakText,
  stopSpeaking,
  startVoiceRecognition,
  type VoiceRecognizerHandle,
} from "@/lib/voiceAI";

type ResourceItem = string | { id?: number; title: string; href?: string };
type ActionItem = { label: string; href: string };

type Message = {
  id: string;
  role: "user" | "ai";
  content: string;
  resources?: ResourceItem[];
  actions?: ActionItem[];
  timestamp?: string;
  speechLang?: string;
};

const QUICK_PROMPTS = [
  "Suggest a lawyer for me",
  "What does THE LAW GO offer?",
  "How to book & pay via UPI",
  "Available lawyers",
  "Contact support",
  "How bail works"
];

export default function FloatingAI() {
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "initial-ai",
      role: "ai",
      content:
        "Greetings! I am your 24/7 AI Assistant connected to THE LAW GO. Ask me about our lawyers, booking & UPI payments, Legal Library PDFs, or Indian law.",
      resources: [{ id: 1, title: "The Constitution of India", href: "/resources/1" }],
      actions: [
        { label: "Book Consultation", href: "/book" },
        { label: "Browse Lawyers", href: "/lawyers" },
      ],
      timestamp: "Just now",
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [unreadCount, setUnreadCount] = useState(1);
  const [isListening, setIsListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState("");
  const [isHovered, setIsHovered] = useState(false);

  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content.toLowerCase() || "";
  const isUrgentEmotion = /(arrest|bail|police|fraud|scam|divorce|evict|warrant|threat|urgent|help)/i.test(lastUserMsg);
  const botMood: BotMood = isListening
    ? "listening"
    : isTyping
    ? "thinking"
    : speakingMsgId
    ? "speaking"
    : isUrgentEmotion
    ? "empathetic"
    : isHovered
    ? "curious"
    : "happy";

  const moodLabel =
    botMood === "listening"
      ? "Listening to you..."
      : botMood === "thinking"
      ? "Thinking carefully..."
      : botMood === "speaking"
      ? "Speaking..."
      : botMood === "empathetic"
      ? "Here to support you"
      : "Happy to help";

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognizerRef = useRef<VoiceRecognizerHandle | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      recognizerRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 250);
    }
  }, [isOpen, messages, isTyping]);

  const handleSend = async (customText?: string) => {
    const textToSend = (customText || input).trim();
    if (!textToSend || isTyping) return;

    setInput("");
    const userMsgId = Date.now().toString();
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: textToSend, timestamp: timeStr },
    ]);

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "ai",
          content: "Please sign in to your THE LAW GO account to chat with the AI Legal Assistant.",
          actions: [{ label: "Sign In Required", href: "/auth/login" }],
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
      return;
    }

    setIsTyping(true);

    try {
      const data = await fetchAPI("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ message: textToSend }),
      });

      const aiMsgId = (Date.now() + 1).toString();
      const aiText = data.response || "I have analyzed your query based on live platform data.";
      const speechLang = data.speech_lang || "en-IN";
      setMessages((prev) => [
        ...prev,
        {
          id: aiMsgId,
          role: "ai",
          content: aiText,
          resources: data.relevant_resources || [],
          actions: data.actions || [],
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          speechLang,
        },
      ]);
      if (aiText) {
        setSpeakingMsgId(aiMsgId);
        speakText(aiText, () => setSpeakingMsgId(null), speechLang);
      }
    } catch {
      // Graceful offline fallback
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "ai",
          content:
            "Under Indian legal jurisprudence, your query involves statutory provisions. We advise booking a consultation with a verified advocate on THE LAW GO to review specific documents and facts.",
          resources: ["Understanding Your Fundamental Rights"],
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleToggleSpeak = (msgId: string, text: string, lang?: string) => {
    if (speakingMsgId === msgId) {
      stopSpeaking();
      setSpeakingMsgId(null);
    } else {
      setSpeakingMsgId(msgId);
      speakText(text, () => setSpeakingMsgId(null), lang || "en-IN");
    }
  };

  const handleToggleMic = () => {
    setVoiceError("");
    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
      return;
    }
    stopSpeaking();
    setSpeakingMsgId(null);
    setIsListening(true);
    recognizerRef.current = startVoiceRecognition({
      onInterim: (transcript) => setInput(transcript),
      onFinal: (transcript) => {
        setIsListening(false);
        handleSend(transcript);
      },
      onEnd: () => setIsListening(false),
      onError: (reason) => {
        setVoiceError(reason);
        setIsListening(false);
      },
    });
  };

  const handleReset = () => {
    stopSpeaking();
    setSpeakingMsgId(null);
    setMessages([
      {
        id: Date.now().toString(),
        role: "ai",
        content: "Chat reset. How may I assist you with your legal matter?",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
  };

  if (!mounted) return null;

  return (
    <aside aria-label="AI Legal Assistant" className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Compact Floating Chat Drawer */}
      {isOpen && (
        <div 
          className="w-[calc(100vw-2.5rem)] sm:w-[360px] h-[480px] max-h-[75vh] mb-2.5 bg-white rounded-2xl shadow-2xl border-2 border-amber-500/40 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200"
          style={{ boxShadow: "0 20px 45px -10px rgba(15, 23, 42, 0.35)" }}
        >
          {/* Compact Judicial Header */}
          <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950 text-white px-3.5 py-2.5 flex items-center justify-between border-b border-amber-500/30">
            <div className="flex items-center space-x-2.5">
              <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-slate-900/90 border border-sky-400/30 shrink-0">
                <LegalAIBot mood={botMood} size={38} />
                <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-500 border border-slate-950 rounded-full" />
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <h3 className="font-serif font-bold text-xs tracking-wide text-amber-200">
                    THE LAW GO AI
                  </h3>
                  <span className="text-[9px] bg-sky-500/20 text-sky-300 font-semibold px-1.5 py-0.2 rounded border border-sky-400/30">
                    {moodLabel}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">Legal Guidance &amp; Rights</p>
              </div>
            </div>

            <div className="flex items-center space-x-1">
              <button
                onClick={handleReset}
                title="Restart chat"
                className="p-1 text-slate-400 hover:text-amber-300 hover:bg-slate-800/80 rounded-md transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <Link
                href="/ai"
                onClick={() => setIsOpen(false)}
                title="Open full page view"
                className="p-1 text-slate-400 hover:text-amber-300 hover:bg-slate-800/80 rounded-md transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </Link>

              <button
                onClick={() => setIsOpen(false)}
                title="Close chat"
                className="p-1 text-slate-400 hover:text-white hover:bg-slate-800/80 rounded-md transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Legal Topics Bar */}
          <div className="bg-amber-50/70 border-b border-amber-200/60 px-2.5 py-1.5 overflow-x-auto flex items-center space-x-1.5 no-scrollbar">
            {QUICK_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(prompt)}
                disabled={isTyping}
                className="shrink-0 text-[10px] bg-white hover:bg-amber-100 hover:text-amber-900 text-slate-800 px-2 py-0.5 rounded-full border border-amber-200 transition-colors shadow-2xs"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Messages Area */}
          <div className="relative flex-1 overflow-y-auto p-3 space-y-2.5 bg-slate-50/70">
            {/* Scales Watermark */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.03]">
              <Scale className="w-44 h-44 text-slate-900" />
            </div>

            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`relative flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3 py-2 text-[12px] leading-relaxed shadow-2xs ${
                      isUser
                        ? "bg-slate-900 text-white rounded-br-xs"
                        : "bg-white text-slate-800 border border-amber-100 rounded-bl-xs"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-2 pt-1.5 border-t border-amber-100 flex flex-wrap gap-1.5">
                        {msg.actions.map((act, i) => (
                          <Link
                            key={i}
                            href={act.href}
                            onClick={() => setIsOpen(false)}
                            className="text-[10px] font-bold bg-slate-900 hover:bg-slate-800 text-amber-300 px-2 py-1 rounded-md transition"
                          >
                            {act.label} &rarr;
                          </Link>
                        ))}
                      </div>
                    )}

                    {msg.resources && msg.resources.length > 0 && (
                      <div className="mt-2 pt-1.5 border-t border-amber-100 flex flex-col gap-0.5">
                        <span className="text-[9px] font-bold text-amber-800 uppercase tracking-wider">
                          Related Guide:
                        </span>
                        {msg.resources.map((res, i) => {
                          const title = typeof res === "string" ? res : res.title;
                          const href = typeof res === "string" ? "/resources" : (res.href || "/resources");
                          return (
                            <Link
                              key={i}
                              href={href}
                              onClick={() => setIsOpen(false)}
                              className="text-[10px] text-amber-700 hover:underline"
                            >
                              ⚖️ {title}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 px-1">
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => handleToggleSpeak(msg.id, msg.content, msg.speechLang)}
                        className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-amber-700 hover:text-amber-900"
                        title={speakingMsgId === msg.id ? "Stop speaking" : "Listen"}
                      >
                        {speakingMsgId === msg.id ? (
                          <><Square className="w-2.5 h-2.5 fill-current" /> Stop</>
                        ) : (
                          <><Volume2 className="w-2.5 h-2.5" /> Listen</>
                        )}
                      </button>
                    )}
                    {msg.timestamp && (
                      <span className="text-[9px] text-slate-400">
                        {msg.timestamp}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Analyzing Indicator */}
            {isTyping && (
              <div className="flex items-center space-x-1.5 bg-white border border-amber-200 rounded-xl px-2.5 py-1.5 w-fit rounded-bl-xs shadow-2xs">
                <Scale className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
                <span className="text-[10px] text-amber-900 font-medium">Reviewing law...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Micro Disclaimer */}
          <div className="px-2 py-0.5 text-[9px] text-slate-400 text-center bg-white border-t border-slate-100 flex items-center justify-center gap-1">
            <ShieldAlert className="w-2.5 h-2.5 text-amber-600 shrink-0" />
            <span>Informational guidance. Consult an advocate for legal representation.</span>
          </div>

          {/* Voice status / error */}
          {(isListening || voiceError) && (
            <div className={`px-2.5 py-1 text-[10px] flex items-center justify-between border-t ${
              isListening
                ? "bg-red-50 text-red-700 border-red-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}>
              <span className="truncate">
                {isListening ? "Listening... speak now" : voiceError}
              </span>
              {voiceError && (
                <button type="button" onClick={() => setVoiceError("")} className="underline ml-2 shrink-0">
                  Close
                </button>
              )}
            </div>
          )}

          {/* Compact Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2 bg-white border-t border-slate-200 flex items-center space-x-1.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isListening ? "Listening..." : "Ask a legal question..."}
              className="flex-1 bg-slate-50 hover:bg-slate-100/80 focus:bg-white text-slate-900 text-[11px] rounded-lg px-2.5 py-1.5 border border-slate-200 focus:border-amber-500 focus:outline-none transition-all placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={isTyping}
              className={`p-1.5 rounded-lg transition-all shrink-0 flex items-center justify-center ${
                isListening
                  ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
              title={isListening ? "Stop voice input" : "Speak question (Voice Input)"}
              aria-label={isListening ? "Stop voice input" : "Speak question"}
            >
              {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white p-1.5 rounded-lg transition-all shadow-xs shrink-0 flex items-center justify-center"
              title="Send"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Animated Expressive AI Bot Launcher */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="group relative flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 focus:outline-none"
        aria-label="Toggle AI Legal Assistant"
        title={isOpen ? "Close Legal AI" : "Ask Legal AI"}
      >
        {isOpen ? (
          <span className="w-10 h-10 rounded-full bg-slate-950 text-gold border border-gold/60 shadow-xl flex items-center justify-center hover:bg-slate-900">
            <X className="w-4 h-4 text-gold" />
          </span>
        ) : (
          <div className="relative flex items-center">
            {/* Greeting / Mood Bubble on Hover */}
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0 transition-all duration-200 mr-1.5 px-2.5 py-1 rounded-xl bg-slate-950/95 text-sky-200 border border-sky-400/40 text-[11px] font-semibold whitespace-nowrap shadow-lg">
              Hi! Ask Legal AI
            </span>

            {/* Animated 3D-style Bot */}
            <div className="relative flex items-center justify-center">
              <LegalAIBot mood={botMood} size={64} />
              <span className="absolute top-1 right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400 border border-slate-950" />
              </span>
            </div>
          </div>
        )}
      </button>
    </aside>
  );
}
