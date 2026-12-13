"use client";

import { LINE_BY_ID } from "@/data/lines";
import { doorPhaseLabel } from "@/sim/physics";
import { formatDuration } from "@/sim/environment";
import {
  resolveActiveTrain,
  useMetroStore,
  useSimulationStore,
} from "@/store/useMetroStore";
import {
  Chip,
  Icon,
  Panel,
  PanelHeading,
  ProgressBar,
} from "@/components/hud/ui";

const PHASE_LABEL = {
  dwelling: "At platform",
  running: "In motion",
  terminus: "Turning back",
} as const;

export function TrainPanel({ className = "" }: { className?: string }) {
  const trains = useSimulationStore((state) => state.trains);
  const focusedLineId = useMetroStore((state) => state.focusedLineId);
  const activeTrainId = useMetroStore((state) => state.activeTrainId);
  const setActiveTrain = useMetroStore((state) => state.setActiveTrain);
  const setMode = useMetroStore((state) => state.setMode);
  const mode = useMetroStore((state) => state.mode);
  const lineTrains = trains.filter((train) => train.lineId === focusedLineId);
  const train = resolveActiveTrain(trains, activeTrainId, focusedLineId);
  const focusedLine = LINE_BY_ID[focusedLineId];
  const hasService = focusedLine ? focusedLine.stops.length >= 2 : false;

  if (!hasService) {
    return (
      <Panel className={`p-3.5 ${className}`}>
        <PanelHeading title="Train service" hint={`${focusedLine?.name ?? "This corridor"} has no passenger service yet.`} />
        <div className="mt-3 rounded-lg border border-slate-700/50 bg-slate-900/45 p-3 text-xs leading-relaxed text-slate-400">
          Purple and Red are Phase II corridors under construction. Their alignments and station
          order are shown for context, but no trains are simulated on them until they open.
        </div>
      </Panel>
    );
  }

  if (!train || lineTrains.length === 0) {
    return (
      <Panel className={`p-3.5 ${className}`}>
        <PanelHeading title="Train service" hint="Starting the simulated fleet…" />
        <div className="mt-3 space-y-2">
          <div className="h-9 animate-pulse rounded-lg bg-slate-800/70" />
          <div className="h-16 animate-pulse rounded-lg bg-slate-800/50" />
        </div>
      </Panel>
    );
  }

  const line = LINE_BY_ID[train.lineId];
  const terminal = train.direction === 1 ? line.stations.at(-1) : line.stations[0];
  const trainNumber = `${line.name.split(" ")[0]} · ${train.direction === 1 ? "Up" : "Down"}`;
  const atPlatform = train.phase === "dwelling" || train.phase === "terminus";
  const doorsOpen = train.doorProgress > 0.02;
  const selectedStationId = useMetroStore.getState().selectedStationId;

  return (
    <Panel className={`p-3.5 ${className}`}>
      <PanelHeading
        title="Train service"
        hint={`${lineTrains.length} three-car set${lineTrains.length === 1 ? "" : "s"} on the ${focusedLine.name}.`}
        action={
          <Chip tone={atPlatform ? "partial" : "live"}>
            {PHASE_LABEL[train.phase]}
          </Chip>
        }
      />

      <div className="mt-3 flex items-center gap-2">
        <label htmlFor="active-train" className="sr-only">
          Select a train service
        </label>
        <select
          id="active-train"
          className="field min-w-0 flex-1"
          value={train.id}
          onChange={(event) => setActiveTrain(event.target.value)}
        >
          {lineTrains.map((entry) => {
            const entryLine = LINE_BY_ID[entry.lineId];
            const entryTerminal = entry.direction === 1 ? entryLine.stations.at(-1) : entryLine.stations[0];
            return (
              <option key={entry.id} value={entry.id}>
                {entry.direction === 1 ? "Up" : "Down"} · towards {entryTerminal?.shortName ?? "terminus"}
              </option>
            );
          })}
        </select>
        <button
          type="button"
          className="icon-button"
          title="Cycle to the next service"
          aria-label="Cycle to the next service"
          onClick={() => {
            if (lineTrains.length === 0) return;
            const index = lineTrains.findIndex((entry) => entry.id === train.id);
            const next = lineTrains[(index + 1) % lineTrains.length];
            if (next) setActiveTrain(next.id);
          }}
        >
          <Icon name="swap" />
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Chip tone="neutral">{trainNumber}</Chip>
        <Chip tone="info">towards {terminal?.shortName ?? "terminus"}</Chip>
        <Chip tone={doorsOpen ? "partial" : "neutral"}>
          Doors {doorPhaseLabel(train.doors).toLowerCase()}
        </Chip>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-slate-700/50 bg-slate-900/45 px-2.5 py-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Speed</p>
          <p className="mt-0.5 font-mono text-xl tabular-nums text-slate-50">
            {train.speedKph.toFixed(0)}
            <span className="ml-1 text-[10px] text-slate-400">km/h</span>
          </p>
        </div>
        <div className="rounded-lg border border-slate-700/50 bg-slate-900/45 px-2.5 py-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">
            {atPlatform ? "Departure in" : "Next stop in"}
          </p>
          <p className="mt-0.5 font-mono text-xl tabular-nums text-slate-50">
            {formatDuration(train.etaSeconds)}
          </p>
        </div>
      </div>

      <div className="mt-2 rounded-lg border border-slate-700/50 bg-slate-900/45 px-2.5 py-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Next station</p>
          <p className="font-mono text-[10px] text-slate-500">{train.remainingMeters.toFixed(0)} m</p>
        </div>
        <p className="mt-0.5 truncate text-sm font-semibold text-slate-100" aria-live="polite">
          {train.nextStationShort || "—"}
        </p>
        <p className="mt-0.5 truncate text-[10px] text-slate-400">{train.nextStationName}</p>
      </div>

      <div className="mt-3 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500">
          <span>Door cycle</span>
          <span>{Math.round(train.doorProgress * 100)}%</span>
        </div>
        <ProgressBar
          value={train.doorProgress * 100}
          label="Door opening progress"
          tone={doorsOpen ? "warn" : "info"}
        />
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500">
          <span>Simulated occupancy</span>
          <span>{Math.round(train.occupancyPercent)}%</span>
        </div>
        <ProgressBar
          value={train.occupancyPercent}
          label="Simulated train occupancy"
          tone={train.occupancyPercent > 72 ? "warn" : "live"}
        />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => {
            setActiveTrain(train.id);
            setMode("driver");
          }}
          aria-pressed={mode === "driver"}
          className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[10px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            mode === "driver"
              ? "border-sky-400/60 bg-sky-500/15 text-sky-100"
              : "border-slate-700/60 bg-slate-900/50 text-slate-300 hover:border-slate-500"
          }`}
        >
          <Icon name="driver" className="h-4 w-4" />
          Cab view
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTrain(train.id);
            setMode("passenger");
          }}
          aria-pressed={mode === "passenger"}
          className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[10px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            mode === "passenger"
              ? "border-sky-400/60 bg-sky-500/15 text-sky-100"
              : "border-slate-700/60 bg-slate-900/50 text-slate-300 hover:border-slate-500"
          }`}
        >
          <Icon name="passenger" className="h-4 w-4" />
          Ride along
        </button>
        <button
          type="button"
          onClick={() => {
            if (train.atStationId) useMetroStore.getState().selectStation(train.atStationId);
            else useMetroStore.getState().selectStation(train.nextStationId || selectedStationId);
            setMode("walk");
          }}
          aria-pressed={mode === "walk"}
          className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[10px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            mode === "walk"
              ? "border-sky-400/60 bg-sky-500/15 text-sky-100"
              : "border-slate-700/60 bg-slate-900/50 text-slate-300 hover:border-slate-500"
          }`}
        >
          <Icon name="walk" className="h-4 w-4" />
          Walk here
        </button>
      </div>

      <p className="mt-2 text-[10px] leading-snug text-slate-500">
        Trains accelerate at 1.0 m/s², brake at 1.15 m/s² and stop within 0.35 m of the platform
        marker. Doors cycle automatically at every open platform.
      </p>
    </Panel>
  );
}
