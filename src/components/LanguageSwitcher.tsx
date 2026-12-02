"use client";

import { Globe } from "lucide-react";
import { UI_LANGUAGES, UILanguageCode, useUILanguage } from "@/lib/uiLanguage";

interface LanguageSwitcherProps {
  variant?: "dark" | "light";
  className?: string;
}

export default function LanguageSwitcher({
  variant = "light",
  className = "",
}: LanguageSwitcherProps) {
  const { lang, setLang } = useUILanguage();

  const isDark = variant === "dark";

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <Globe
        className={`h-4 w-4 shrink-0 ${isDark ? "text-gold" : "text-primary"}`}
        aria-hidden="true"
      />
      <select
        aria-label="Select display language"
        value={lang}
        onChange={(e) => setLang(e.target.value as UILanguageCode)}
        className={`text-xs font-semibold rounded-lg px-2 py-1.5 border cursor-pointer focus:outline-none transition ${
          isDark
            ? "bg-blue-950/80 text-white border-blue-800 hover:border-gold focus:border-gold"
            : "bg-white text-slate-800 border-gray-300 hover:border-primary focus:border-primary shadow-2xs"
        }`}
      >
        {UI_LANGUAGES.map((opt) => (
          <option key={opt.code} value={opt.code} className="text-slate-900 bg-white">
            {opt.nativeLabel} ({opt.label})
          </option>
        ))}
      </select>
    </div>
  );
}
