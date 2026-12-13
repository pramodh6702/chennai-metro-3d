"use client";

import { LINES, OPERATIONAL_LINES, STATIONS } from "@/data/lines";
import { formatClock, WEATHER_PRESETS, type Weather } from "@/sim/environment";
import { useSimulationStore } from "@/store/useMetroStore";
import { Chip, Icon } from "@/components/hud/ui";

export function TopBar({
  onOpenHelp,
  onOpenMap,
}: {
  onOpenHelp: () => void;
  onOpenMap: () => void;
}) {
  const timeMinutes = useSimulationStore((state) => state.timeMinutes);
  const weather = useSimulationStore((state) => state.weather) as Weather;
  const paused = useSimulationStore((state) => state.paused);
  const togglePaused = useSimulationStore((state) => state.togglePaused);
  const preset =
    WEATHER_PRESETS.find((entry) => entry.id === weather) ??
    ({ id: "clear", label: "Clear", description: "", rainIntensity: 0, fogDensity: 0, cloudCover: 0 } as const);
  const weatherIcon =
    weather === "rain" ? "rain" : weather === "storm" ? "storm" : weather === "fog" ? "fog" : "sun";

  const interchangeCount = STATIONS.filter((station) => station.lines.length > 1).length;

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-800/70 bg-slate-950/55 px-3 backdrop-blur-md sm:px-4">
      <div className="pointer-events-auto flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-500 to-emerald-500 text-[15px] font-black text-slate-950 shadow-lg shadow-sky-900/40"
        >
          M
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold tracking-tight text-slate-50 sm:text-sm">
            Chennai Metro <span className="text-slate-400">/ 3D Corridor Simulator</span>
          </p>
          <p className="tamil truncate text-[10px] leading-tight text-slate-400">
            சென்னை மெட்ரோ · ஐந்து வழித்தடங்கள்
          </p>
        </div>
      </div>

      <div className="pointer-events-auto ml-auto hidden items-center gap-1.5 xl:flex">
        <Chip tone="neutral">{LINES.length} corridors</Chip>
        <Chip tone="info">{STATIONS.length} stations</Chip>
        <Chip tone="live">{OPERATIONAL_LINES.length} in service</Chip>
        <Chip tone="neutral">{interchangeCount} interchanges</Chip>
      </div>

      <div className="pointer-events-auto ml-auto flex items-center gap-1.5 sm:gap-2 xl:ml-4">
        <div className="hidden items-center gap-2 rounded-lg border border-slate-700/60 bg-slate-900/55 px-2.5 py-1.5 sm:flex">
          <Icon name="clock" className="h-4 w-4 text-sky-300" />
          <span className="font-mono text-sm tabular-nums text-slate-100">{formatClock(timeMinutes)}</span>
          <span className="hidden text-[10px] uppercase tracking-wider text-slate-500 md:inline">IST</span>
        </div>
        <span className="hidden items-center gap-1.5 rounded-lg border border-slate-700/60 bg-slate-900/55 px-2.5 py-1.5 text-xs text-slate-300 md:flex">
          <Icon name={weatherIcon} className="h-4 w-4 text-sky-300" />
          {preset.label}
        </span>
        <button
          type="button"
          className="icon-button"
          onClick={togglePaused}
          aria-pressed={paused}
          aria-label={paused ? "Resume simulation (Space)" : "Pause simulation (Space)"}
          title={paused ? "Resume (Space)" : "Pause (Space)"}
        >
          <Icon name={paused ? "play" : "pause"} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={onOpenMap}
          aria-label="Open network map"
          title="Network map (M)"
        >
          <Icon name="map" />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={onOpenHelp}
          aria-label="Open controls and data notes"
          title="Controls and data notes (?)"
        >
          <Icon name="info" />
        </button>
      </div>
    </header>
  );
}
