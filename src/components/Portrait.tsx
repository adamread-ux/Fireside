import { useId } from "react";
import type { Motif, Profile } from "../types";

function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function MotifMark({ kind }: { kind: Motif }) {
  const stroke = "#2a211c";
  const common = {
    fill: "none",
    stroke,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    opacity: 0.55,
  };
  switch (kind) {
    case "arch":
      return <path {...common} d="M28 430 V400 a22 22 0 0 1 44 0 V430" />;
    case "cup":
      return (
        <path {...common} d="M30 404 h28 v14 a14 14 0 0 1-28 0 v-14z M58 408 h8 a10 10 0 0 1 0 16 h-8" />
      );
    case "river":
      return <path {...common} d="M24 418 c16-14 24-14 40 0 s24 14 40 0" />;
    case "leaf":
      return <path {...common} d="M36 436 c20-28 40-28 48-8 c-20 8-36 16-48 8z M40 432 c12-8 24-18 32-28" />;
    case "wave":
      return <path {...common} d="M24 416 c10 10 18 10 28 0 s18-10 28 0 18 10 28 0" />;
    case "book":
      return <path {...common} d="M28 404 h22 v28 H28z M50 404 h22 v28 H50z" />;
    case "trees":
      return <path {...common} d="M34 436 v-16 l10-14 10 14 v16 M58 436 v-20 l12-16 12 16 v20" />;
    case "shell":
      return <path {...common} d="M32 428 q20-28 40 0 q-20 10-40 0 M40 420 q12-8 24 0 M48 414 v14" />;
    case "pencil":
      return <path {...common} d="M30 432 l28-28 8 8-28 28z M58 404 l8 8" />;
    case "wheel":
      return (
        <g {...common}>
          <circle cx="52" cy="418" r="16" />
          <circle cx="52" cy="418" r="3" fill="#2a211c" stroke="none" />
          <path d="M52 402 v32 M36 418 h32" />
        </g>
      );
    default:
      return null;
  }
}

export function Portrait({ profile }: { profile: Profile }) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg className="portrait" viewBox="0 0 360 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={profile.visual.from} />
          <stop offset="100%" stopColor={profile.visual.to} />
        </linearGradient>
      </defs>
      <rect width="360" height="480" fill={`url(#${gid})`} />
      <circle cx="300" cy="70" r="90" fill="#fffaf4" opacity="0.18" />
      <circle cx="40" cy="300" r="70" fill="#2a211c" opacity="0.05" />
      <text
        x="180"
        y="250"
        textAnchor="middle"
        fontFamily="Fraunces, Palatino, Georgia, serif"
        fontSize="108"
        fontWeight="560"
        fill="#2a211c"
        opacity="0.82"
      >
        {initials(profile.name)}
      </text>
      <g transform="translate(6 -312)">
        <MotifMark kind={profile.motif} />
      </g>
    </svg>
  );
}
