"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Settings,
  X,
  Globe,
  Sun,
  Moon,
  Volume2,
  Type,
  Bell,
  Lock,
  RotateCcw,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";
import { UI_LANGUAGES, UILanguageCode, useUILanguage } from "@/lib/uiLanguage";

export default function SidebarPreferences() {
  const {
    lang,
    setLang,
    theme,
    setTheme,
    textSize,
    setTextSize,
    voiceSpeed,
    setVoiceSpeed,
    emailAlerts,
    setEmailAlerts,
    resetPreferences,
    t,
  } = useUILanguage();

  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <>
      {/* Single Compact Settings Trigger Button in Sidebar */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-gray-50 hover:bg-blue-50 text-slate-800 border border-gray-200 hover:border-primary/40 transition text-sm font-semibold group"
      >
        <span className="flex items-center gap-2.5">
          <Settings className="h-4 w-4 text-primary group-hover:rotate-45 transition-transform duration-300" />
          <span>{t.dashboard.settings}</span>
        </span>
        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white text-gray-600 border border-gray-200">
          {lang.toUpperCase()} • {theme === "dark" ? t.dashboard.darkMode : t.dashboard.lightMode}
        </span>
      </button>

      {/* Full Settings Modal (rendered in body portal above sticky navbar) */}
      {isOpen && mounted && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden border border-gray-200"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t.dashboard.settings}
          >
            {/* Modal Header */}
            <div className="bg-primary text-white px-5 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gold/20 text-gold flex items-center justify-center">
                  <Settings className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-base text-white">
                    {t.dashboard.settings}
                  </h3>
                  <p className="text-[11px] text-blue-200">
                    Language, Appearance, AI Voice &amp; Account Preferences
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-blue-200 hover:text-white hover:bg-white/10 rounded-lg transition"
                aria-label="Close settings"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5 text-sm">
              {/* 1. Language Selection */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <Globe className="h-4 w-4 text-primary" />
                  {t.dashboard.languageLabel}
                </label>
                <select
                  aria-label="Select display language"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as UILanguageCode)}
                  className="w-full text-xs sm:text-sm font-semibold rounded-lg px-3 py-2 border border-gray-300 bg-white text-slate-900 focus:border-primary focus:outline-none cursor-pointer"
                >
                  {UI_LANGUAGES.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.nativeLabel} ({opt.label})
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Appearance (Light / Dark) */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  {theme === "dark" ? (
                    <Moon className="h-4 w-4 text-amber-500" />
                  ) : (
                    <Sun className="h-4 w-4 text-amber-500" />
                  )}
                  {t.dashboard.themeLabel}
                </span>
                <div
                  className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white border border-gray-200"
                  role="group"
                  aria-label="Theme mode"
                >
                  <button
                    type="button"
                    onClick={() => setTheme("light")}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition ${
                      theme === "light"
                        ? "bg-primary text-white shadow-xs"
                        : "text-slate-700 hover:bg-gray-100"
                    }`}
                  >
                    <Sun className="h-4 w-4 text-amber-400" />
                    <span>{t.dashboard.lightMode}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme("dark")}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition ${
                      theme === "dark"
                        ? "bg-slate-900 text-white shadow-xs border border-slate-700"
                        : "text-slate-700 hover:bg-gray-100"
                    }`}
                  >
                    <Moon className="h-4 w-4 text-amber-400" />
                    <span>{t.dashboard.darkMode}</span>
                  </button>
                </div>
              </div>

              {/* 3. Text Size / Readability */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <Type className="h-4 w-4 text-primary" />
                  Text Size
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTextSize("standard")}
                    className={`py-2 px-3 rounded-lg text-xs font-bold border transition ${
                      textSize === "standard"
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-slate-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Standard (Default)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextSize("large")}
                    className={`py-2 px-3 rounded-lg text-xs font-bold border transition ${
                      textSize === "large"
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-slate-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Large (Easier Reading)
                  </button>
                </div>
              </div>

              {/* 4. AI Voice Speed */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-emerald-600" />
                    AI Voice Speed
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Always On
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Slow (0.85x)", val: 0.85 },
                    { label: "Normal (1.0x)", val: 1.0 },
                    { label: "Fast (1.2x)", val: 1.2 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setVoiceSpeed(opt.val)}
                      className={`py-2 px-2 rounded-lg text-xs font-bold border transition ${
                        voiceSpeed === opt.val
                          ? "bg-primary text-white border-primary"
                          : "bg-white text-slate-700 border-gray-200 hover:bg-gray-100"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 5. Notifications & Security Shortcuts */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <Bell className="h-4 w-4 text-primary" />
                    Consultation &amp; Session Alerts
                  </span>
                  <input
                    type="checkbox"
                    checked={emailAlerts}
                    onChange={(e) => setEmailAlerts(e.target.checked)}
                    className="h-4 w-4 accent-primary rounded cursor-pointer"
                  />
                </label>

                <div className="pt-2 border-t border-gray-200 flex flex-wrap gap-2">
                  <Link
                    href="/auth/forgot-password"
                    onClick={() => setIsOpen(false)}
                    className="flex-1 min-w-[140px] flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-gray-200 hover:border-primary text-xs font-semibold text-slate-800 transition"
                  >
                    <span className="flex items-center gap-1.5">
                      <Lock className="h-3.5 w-3.5 text-primary" />
                      Reset Password
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
                  </Link>
                  <Link
                    href="/dashboard/appointments"
                    onClick={() => setIsOpen(false)}
                    className="flex-1 min-w-[140px] flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-gray-200 hover:border-primary text-xs font-semibold text-slate-800 transition"
                  >
                    <span>My Appointments</span>
                    <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-200 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={resetPreferences}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-slate-900 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="btn-primary py-2 px-5 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Done
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
