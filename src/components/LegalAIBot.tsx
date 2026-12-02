"use client";

import React from "react";

export type BotMood =
  | "happy"
  | "listening"
  | "thinking"
  | "speaking"
  | "empathetic"
  | "curious";

interface LegalAIBotProps {
  mood?: BotMood;
  size?: number;
  className?: string;
}

export default function LegalAIBot({
  mood = "happy",
  size = 64,
  className = "",
}: LegalAIBotProps) {
  const isListening = mood === "listening";
  const isThinking = mood === "thinking";
  const isSpeaking = mood === "speaking";
  const isEmpathetic = mood === "empathetic";
  const isCurious = mood === "curious";

  const accentGlow = isListening
    ? "#fbbf24"
    : isEmpathetic
    ? "#f472b6"
    : isThinking
    ? "#38bdf8"
    : "#67e8f9";

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <style jsx>{`
        @keyframes botFloat {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-4px) rotate(1.5deg);
          }
        }
        @keyframes botWave {
          0%, 100% {
            transform: rotate(0deg);
          }
          25% {
            transform: rotate(-16deg);
          }
          50% {
            transform: rotate(8deg);
          }
          75% {
            transform: rotate(-14deg);
          }
        }
        @keyframes botBlink {
          0%, 44%, 48%, 100% {
            transform: scaleY(1);
          }
          46% {
            transform: scaleY(0.12);
          }
        }
        @keyframes botCorePulse {
          0%, 100% {
            opacity: 0.78;
            transform: scale(1);
          }
          50% {
            opacity: 1;
            transform: scale(1.14);
          }
        }
        @keyframes botAntenna {
          0%, 100% {
            transform: rotate(0deg);
          }
          50% {
            transform: rotate(6deg);
          }
        }
        .bot-float {
          animation: botFloat 2.8s ease-in-out infinite;
          transform-origin: center;
        }
        .bot-wave {
          animation: botWave 2.1s ease-in-out infinite;
          transform-origin: 36px 64px;
        }
        .bot-blink {
          animation: botBlink 4.2s ease-in-out infinite;
          transform-origin: 60px 41px;
        }
        .bot-core {
          animation: botCorePulse 1.6s ease-in-out infinite;
          transform-origin: 60px 77px;
        }
        .bot-antenna-l {
          animation: botAntenna 2.4s ease-in-out infinite;
          transform-origin: 28px 34px;
        }
        .bot-antenna-r {
          animation: botAntenna 2.4s ease-in-out infinite reverse;
          transform-origin: 92px 34px;
        }
      `}</style>

      <svg
        viewBox="0 0 120 120"
        className="w-full h-full overflow-visible drop-shadow-[0_6px_12px_rgba(15,23,42,0.35)]"
      >
        <defs>
          <linearGradient id="botWhite3D" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
          <linearGradient id="botBlue3D" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#93c5fd" />
            <stop offset="55%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
          <linearGradient id="botScreen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
          <radialGradient id="botShadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0f172a" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse cx="60" cy="112" rx="22" ry="4.5" fill="url(#botShadow)" />

        <g className="bot-float">
          {/* Waving Right Arm */}
          <g className="bot-wave">
            <path
              d="M36 65 C27 60, 17 51, 14 42 C12 37, 17 34, 22 38 C28 43, 35 51, 39 58 Z"
              fill="url(#botWhite3D)"
              stroke="#cbd5e1"
              strokeWidth="0.8"
            />
            <path
              d="M27 59 C30 53, 35 52, 39 56 C41 61, 37 67, 31 66 Z"
              fill="url(#botBlue3D)"
            />
          </g>

          {/* Relaxed Left Arm */}
          <g>
            <path
              d="M84 65 C93 64, 99 74, 102 85 C103 90, 98 92, 94 87 C89 81, 86 73, 82 69 Z"
              fill="url(#botWhite3D)"
              stroke="#cbd5e1"
              strokeWidth="0.8"
            />
            <path
              d="M82 64 C88 61, 95 65, 97 72 C93 74, 86 72, 82 68 Z"
              fill="url(#botBlue3D)"
            />
          </g>

          {/* Torso */}
          <path
            d="M38 69 C38 62, 82 62, 82 69 C82 90, 72 103, 60 103 C48 103, 38 90, 38 69 Z"
            fill="url(#botWhite3D)"
            stroke="#cbd5e1"
            strokeWidth="0.8"
          />
          {/* Blue Chest Harness */}
          <path
            d="M39 70 C39 62, 81 62, 81 70 C81 76, 72 78, 66 78 C64 78, 64 85, 64 91 C64 94, 56 94, 56 91 C56 85, 56 78, 54 78 C48 78, 39 76, 39 70 Z"
            fill="url(#botBlue3D)"
          />
          {/* Glowing Chest Core */}
          <g className="bot-core">
            <circle cx="60" cy="77" r="6.5" fill="#1d4ed8" opacity="0.35" />
            <circle
              cx="60"
              cy="77"
              r="5"
              fill={accentGlow}
              stroke="#ffffff"
              strokeWidth="1.2"
            />
          </g>

          {/* Left & Right Ear Pods + Antennae */}
          <g className="bot-antenna-l">
            <ellipse
              cx="23"
              cy="20"
              rx="3.2"
              ry="9"
              transform="rotate(-12 23 20)"
              fill="url(#botBlue3D)"
            />
            <ellipse cx="28" cy="39" rx="4.5" ry="8" fill="url(#botBlue3D)" />
          </g>
          <g className="bot-antenna-r">
            <ellipse
              cx="97"
              cy="20"
              rx="3.2"
              ry="9"
              transform="rotate(12 97 20)"
              fill="url(#botBlue3D)"
            />
            <ellipse cx="92" cy="39" rx="4.5" ry="8" fill="url(#botBlue3D)" />
          </g>

          {/* Head Shell */}
          <rect
            x="29"
            y="18"
            width="62"
            height="43"
            rx="16"
            fill="url(#botWhite3D)"
            stroke="#cbd5e1"
            strokeWidth="0.9"
          />

          {/* Dark Screen Visor */}
          <rect
            x="35"
            y="24"
            width="50"
            height="31"
            rx="10"
            fill="url(#botScreen)"
          />

          {/* Screen Corner Brackets */}
          <g stroke={accentGlow} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M39 30 V27 H42" />
            <path d="M81 30 V27 H78" />
            <path d="M39 49 V52 H42" />
            <path d="M81 49 V52 H78" />
          </g>

          {/* Expressive Eyes / Feelings */}
          <g className="bot-blink">
            {isThinking ? (
              <>
                <circle cx="49" cy="40" r="3" fill={accentGlow}>
                  <animate attributeName="cx" values="47;51;47" dur="1.1s" repeatCount="indefinite" />
                </circle>
                <circle cx="71" cy="40" r="3" fill={accentGlow}>
                  <animate attributeName="cx" values="69;73;69" dur="1.1s" repeatCount="indefinite" />
                </circle>
              </>
            ) : isListening ? (
              <>
                <ellipse cx="49" cy="39" rx="4" ry="5" fill={accentGlow} />
                <ellipse cx="71" cy="39" rx="4" ry="5" fill={accentGlow} />
                <circle cx="50" cy="37.5" r="1.4" fill="#0f172a" />
                <circle cx="72" cy="37.5" r="1.4" fill="#0f172a" />
              </>
            ) : isEmpathetic ? (
              <>
                <path
                  d="M44 41 Q49 37 54 41"
                  stroke={accentGlow}
                  strokeWidth="2.8"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M66 41 Q71 37 76 41"
                  stroke={accentGlow}
                  strokeWidth="2.8"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M57 46 Q60 44.5 63 46"
                  stroke={accentGlow}
                  strokeWidth="1.8"
                  fill="none"
                  strokeLinecap="round"
                />
              </>
            ) : isSpeaking ? (
              <>
                <path
                  d="M44 40 Q49 33 54 40"
                  stroke={accentGlow}
                  strokeWidth="3.2"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M66 40 Q71 33 76 40"
                  stroke={accentGlow}
                  strokeWidth="3.2"
                  fill="none"
                  strokeLinecap="round"
                />
                <ellipse cx="60" cy="46.5" rx="3.2" ry="2" fill={accentGlow}>
                  <animate attributeName="ry" values="1.2;3;1.4;2.8;1.2" dur="0.55s" repeatCount="indefinite" />
                </ellipse>
              </>
            ) : isCurious ? (
              <>
                <path
                  d="M44 40 Q49 34 54 40"
                  stroke={accentGlow}
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                />
                <circle cx="71" cy="39" r="3.6" fill={accentGlow} />
              </>
            ) : (
              /* Happy Default (^ ^ like uploaded bot) */
              <>
                <path
                  d="M44 42 Q49 34 54 42"
                  stroke={accentGlow}
                  strokeWidth="3.4"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M66 42 Q71 34 76 42"
                  stroke={accentGlow}
                  strokeWidth="3.4"
                  fill="none"
                  strokeLinecap="round"
                />
              </>
            )}
          </g>
        </g>
      </svg>
    </div>
  );
}
