"use client";

import { LINE_BY_ID, STATION_BY_ID } from "@/data/lines";
import { CAMERA_MODES, cameraModeDescription } from "@/sim/camera";
import { useMetroStore } from "@/store/useMetroStore";
import { Chip, Icon, Panel } from "@/components/hud/ui";

const ICONS = {
  aerial: "aerial",
  driver: "driver",
  passenger: "passenger",
  walk: "walk",
} as const;

export function CameraBar({ className = "" }: { className?: string }) {
  const mode = useMetroStore((state) => state.mode);
  const setMode = useMetroStore((state) => state.setMode);
  const focusedLineId = useMetroStore((state) => state.focusedLineId);
  const selectedStationId = useMetroStore((state) => state.selectedStationId);
  const line = LINE_BY_ID[focusedLineId];
  const station = STATION_BY_ID[selectedStationId];
  const hasService = line ? line.stops.length >= 2 : false;

  return (
    <Panel className={`p-2.5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon name="layers" className="h-3.5 w-3.5 text-slate-400" />
          <p className="truncate text-[11px] text-slate-300">
            <span className="font-semibold text-slate-100">{station?.shortName ?? "Chennai"}</span>
            <span className="text-slate-500"> · {line?.name ?? "Network"}</span>
          </p>
        </div>
        <Chip tone="neutral" className="hidden sm:inline-flex">
          {cameraModeDescription(mode).split(".")[0]}
        </Chip>
      </div>

      <div className="mt-2 grid grid-cols-4 gap-1" role="group" aria-label="Camera mode">
        {CAMERA_MODES.map((entry) => {
          const disabled = (entry.id === "driver" || entry.id === "passenger") && !hasService;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => setMode(entry.id)}
              disabled={disabled}
              aria-pressed={mode === entry.id}
              title={
                disabled
                  ? "This corridor has no passenger service yet"
                  : `${entry.label} (${entry.key})`
              }
              className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-1.5 text-[10px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                mode === entry.id
                  ? "border-sky-400/60 bg-sky-500/15 text-sky-100"
                  : disabled
                    ? "cursor-not-allowed border-slate-800/60 bg-slate-900/30 text-slate-600"
                    : "border-slate-700/60 bg-slate-900/50 text-slate-300 hover:border-slate-500"
              }`}
            >
              <Icon name={ICONS[entry.id]} className="h-4 w-4" />
              {entry.short}
              <span className="sr-only">, keyboard shortcut {entry.key}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-1.5 text-[10px] leading-snug text-slate-500">
        {hasService
          ? cameraModeDescription(mode)
          : "Purple and Red are under construction — only the aerial and walking cameras are available here."}
      </p>
    </Panel>
  );
}
