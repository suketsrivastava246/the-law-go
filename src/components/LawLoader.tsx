"use client";

export default function LawLoader({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dim =
    size === "sm" ? "w-10 h-10" : size === "lg" ? "w-16 h-16" : "w-12 h-12";

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`inline-flex items-center justify-center ${dim} ${className}`}
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full text-primary"
      >
        {/* Impact lines */}
        <g className="animate-pulse">
          <line
            x1="22"
            y1="56"
            x2="32"
            y2="60"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line
            x1="18"
            y1="68"
            x2="30"
            y2="68"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line
            x1="24"
            y1="79"
            x2="33"
            y2="75"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>

        {/* Gavel Sound Block (Base) */}
        <path
          d="M36 82C36 78.6863 38.6863 76 42 76H70C73.3137 76 76 78.6863 76 82V84H36V82Z"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M28 90C28 86.6863 30.6863 84 34 84H78C81.3137 84 84 86.6863 84 90V93C84 94.6569 82.6569 96 81 96H31C29.3431 96 28 94.6569 28 93V90Z"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Gavel Head & Handle (Gentle Strike Animation) */}
        <g
          className="origin-[85px_65px] animate-[bounce_1.2s_ease-in-out_infinite]"
          style={{ transformBox: "fill-box" }}
        >
          {/* Gavel Head */}
          <rect
            x="44"
            y="24"
            width="24"
            height="40"
            rx="4"
            transform="rotate(28 56 44)"
            stroke="currentColor"
            strokeWidth="3.5"
            fill="none"
          />
          {/* Top Cap */}
          <rect
            x="43"
            y="20"
            width="26"
            height="7"
            rx="3.5"
            transform="rotate(28 56 44)"
            stroke="currentColor"
            strokeWidth="3.5"
            fill="currentColor"
            fillOpacity="0.1"
          />
          {/* Bottom Cap */}
          <rect
            x="43"
            y="61"
            width="26"
            height="7"
            rx="3.5"
            transform="rotate(28 56 44)"
            stroke="currentColor"
            strokeWidth="3.5"
            fill="currentColor"
            fillOpacity="0.1"
          />
          {/* Handle */}
          <path
            d="M68 47L98 63C101 64.6 102 68.5 100.2 71.5C98.4 74.5 94.5 75.5 91.5 73.7L62 56"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}
