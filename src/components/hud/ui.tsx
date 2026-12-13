"use client";

import type { ReactNode } from "react";
import type { LineStatus, StationLayout } from "@/data/lines";
import { hashString } from "@/sim/fares";

export type Tone = "live" | "partial" | "planned" | "info" | "warn" | "neutral";

const TONE_CLASSES: Record<Tone, string> = {
  live: "bg-emerald-500/12 text-emerald-300 ring-1 ring-inset ring-emerald-400/35",
  partial: "bg-amber-500/12 text-amber-200 ring-1 ring-inset ring-amber-400/35",
  planned: "bg-slate-500/12 text-slate-300 ring-1 ring-inset ring-slate-400/30",
  info: "bg-sky-500/12 text-sky-200 ring-1 ring-inset ring-sky-400/35",
  warn: "bg-rose-500/12 text-rose-200 ring-1 ring-inset ring-rose-400/35",
  neutral: "bg-slate-800/60 text-slate-300 ring-1 ring-inset ring-slate-600/40",
};

export function Chip({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return <span className={`chip ${TONE_CLASSES[tone]} ${className}`}>{children}</span>;
}

export const LINE_STATUS_META: Record<
  LineStatus,
  { label: string; short: string; tone: Tone; description: string }
> = {
  operational: {
    label: "In passenger service",
    short: "In service",
    tone: "live",
    description: "Every listed station is open today.",
  },
  "partially-operational": {
    label: "Partial service",
    short: "Partial",
    tone: "partial",
    description:
      "A section of the corridor is open; trains only call at operational platforms.",
  },
  "under-construction": {
    label: "Under construction",
    short: "Planned",
    tone: "planned",
    description: "Phase II corridor — shown for network context, no passenger service yet.",
  },
};

export function layoutLabel(layout: StationLayout): string {
  switch (layout) {
    case "underground":
      return "Underground";
    case "elevated":
      return "Elevated";
    default:
      return "At grade";
  }
}

export function formatKm(meters: number): string {
  if (!Number.isFinite(meters)) return "—";
  if (meters < 950) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function Panel({
  children,
  className = "",
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "aside";
}) {
  return <Tag className={`panel ${className}`}>{children}</Tag>;
}

export function PanelHeading({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-slate-300">
          {title}
        </h2>
        {hint ? <p className="mt-1 text-xs leading-relaxed text-slate-400">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function LineDot({ color, className = "" }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${className}`}
      style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}66` }}
    />
  );
}

export function ProgressBar({
  value,
  label,
  tone = "info",
}: {
  value: number;
  label: string;
  tone?: "info" | "live" | "warn";
}) {
  const pct = Math.max(0, Math.min(100, value));
  const fill =
    tone === "live" ? "bg-emerald-400" : tone === "warn" ? "bg-amber-400" : "bg-sky-400";
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-slate-700/60"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div className={`h-full rounded-full ${fill} transition-[width] duration-300`} style={{ width: `${pct}%` }} />
    </div>
  );
}

type IconName =
  | "aerial"
  | "driver"
  | "passenger"
  | "walk"
  | "play"
  | "pause"
  | "ticket"
  | "sun"
  | "moon"
  | "rain"
  | "fog"
  | "storm"
  | "close"
  | "info"
  | "chevron"
  | "clock"
  | "gate"
  | "layers"
  | "map"
  | "swap";

const ICON_PATHS: Record<IconName, ReactNode> = {
  aerial: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.8 2.6 4.2 5.6 4.2 9s-1.4 6.4-4.2 9c-2.8-2.6-4.2-5.6-4.2-9S9.2 5.6 12 3Z" />
    </>
  ),
  driver: (
    <>
      <rect x="4" y="4" width="16" height="12" rx="2.5" />
      <path d="M7 8h4M15 8h2M8 16v4M16 16v4M7 20h10" />
    </>
  ),
  passenger: (
    <>
      <circle cx="12" cy="7" r="2.6" />
      <path d="M5.5 21v-4.2A3.8 3.8 0 0 1 9.3 13h5.4a3.8 3.8 0 0 1 3.8 3.8V21" />
      <path d="M9 13v4M15 13v4" />
    </>
  ),
  walk: (
    <>
      <circle cx="13.5" cy="4.8" r="2.1" />
      <path d="m9.8 21 2.2-5.4 2.7 2 .8 3.4M12 15.6l-2-3.1 1.2-3.8 3-1.2 2.4 3.1 2 1.1M7 21l2.6-6.2" />
    </>
  ),
  play: <path d="M8 5.5v13l11-6.5-11-6.5Z" />,
  pause: (
    <>
      <rect x="7" y="5" width="3.6" height="14" rx="1" />
      <rect x="13.4" y="5" width="3.6" height="14" rx="1" />
    </>
  ),
  ticket: (
    <>
      <path d="M3 9.2V6.8A1.8 1.8 0 0 1 4.8 5h14.4A1.8 1.8 0 0 1 21 6.8v2.4a2.8 2.8 0 0 0 0 5.6v2.4a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 17.2v-2.4a2.8 2.8 0 0 0 0-5.6Z" />
      <path d="M9 9h6M9 12h6M9 15h3" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7" />
    </>
  ),
  moon: <path d="M20 14.6A8.5 8.5 0 0 1 9.4 4a8.6 8.6 0 1 0 10.6 10.6Z" />,
  rain: (
    <>
      <path d="M6 15a4 4 0 1 1 .7-7.9A5.2 5.2 0 0 1 17 8.4 3.8 3.8 0 0 1 17.5 15H6Z" />
      <path d="m8 18-1 2M12 18l-1 2M16 18l-1 2" />
    </>
  ),
  fog: (
    <>
      <path d="M4 10h16M3 14h18M5 18h14" />
    </>
  ),
  storm: (
    <>
      <path d="M6 14a4 4 0 1 1 .7-7.9A5.2 5.2 0 0 1 17 7.4 3.8 3.8 0 0 1 17.5 14H6Z" />
      <path d="m12 15-2.5 4h3l-1 3 4.5-5h-3l1.5-2Z" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10.5V17M12 7.6v.6" />
    </>
  ),
  chevron: <path d="m9 5 7 7-7 7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.4 2" />
    </>
  ),
  gate: (
    <>
      <path d="M4 21V8.5L12 4l8 4.5V21" />
      <path d="M4 21h16M9 21v-5h6v5M8 11h8" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12.5 9 5 9-5M3 17l9 5 9-5" />
    </>
  ),
  map: (
    <>
      <path d="M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5L9 4Z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </>
  ),
  swap: <path d="M4 8h13l-3-3M20 16H7l3 3" />,
};

export function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

/** Deterministic decorative QR-like matrix for the simulated ticket. */
export function ticketMatrix(code: string, size = 13): boolean[][] {
  const cells: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const row = cells[y];
      if (!row) continue;
      row[x] = hashString(`${code}:${x}:${y}`) % 100 < 47;
    }
  }
  const finder = (originX: number, originY: number) => {
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        const ring = x === 0 || y === 0 || x === 4 || y === 4;
        const core = x >= 2 && x <= 2 && y >= 2 && y <= 2;
        const row = cells[originY + y];
        if (row) row[originX + x] = ring || core;
      }
    }
  };
  finder(0, 0);
  finder(size - 5, 0);
  finder(0, size - 5);
  return cells;
}
