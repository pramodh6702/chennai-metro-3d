"use client";

import { Icon } from "@/components/hud/ui";

export type MobileTab = "camera" | "network" | "train" | "ticket" | "env";

const TABS: { id: MobileTab; label: string; icon: "aerial" | "layers" | "driver" | "ticket" | "clock" }[] = [
  { id: "camera", label: "Camera", icon: "aerial" },
  { id: "network", label: "Network", icon: "layers" },
  { id: "train", label: "Train", icon: "driver" },
  { id: "ticket", label: "Ticket", icon: "ticket" },
  { id: "env", label: "Time", icon: "clock" },
];

export function MobileDock({
  tab,
  onTab,
}: {
  tab: MobileTab | null;
  onTab: (tab: MobileTab | null) => void;
}) {
  return (
    <nav
      className="pointer-events-auto absolute inset-x-0 bottom-0 z-30 border-t border-slate-800/80 bg-slate-950/85 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md lg:hidden"
      aria-label="Simulator panels"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
        {TABS.map((entry) => {
          const active = tab === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onTab(active ? null : entry.id)}
              aria-expanded={active}
              aria-controls="mobile-sheet"
              className={`flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                active ? "bg-sky-500/15 text-sky-100" : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              <Icon name={entry.icon} className="h-4 w-4" />
              {entry.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
