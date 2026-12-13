"use client";

import { LINES, LINE_BY_ID, STATION_BY_ID, type LineId, type MetroStation } from "@/data/lines";
import { useMetroStore } from "@/store/useMetroStore";
import {
  Chip,
  LINE_STATUS_META,
  LineDot,
  Panel,
  PanelHeading,
  layoutLabel,
} from "@/components/hud/ui";

function stationBadges(station: MetroStation) {
  return {
    interchange: station.lines.length > 1,
    approximate: station.coordinateSource !== "wikipedia",
  };
}

export function NetworkPanel({ className = "" }: { className?: string }) {
  const focusedLineId = useMetroStore((state) => state.focusedLineId);
  const selectedStationId = useMetroStore((state) => state.selectedStationId);
  const focusLine = useMetroStore((state) => state.focusLine);
  const selectStation = useMetroStore((state) => state.selectStation);
  const line = LINE_BY_ID[focusedLineId];
  const status = LINE_STATUS_META[line.status];

  return (
    <Panel className={`flex min-h-0 flex-col gap-3 p-3.5 ${className}`}>
      <PanelHeading
        title="Network"
        hint="Five corridors, published station order. Pick a line, then a station."
      />

      <div className="grid gap-1.5" role="group" aria-label="Metro lines">
        {LINES.map((entry) => {
          const meta = LINE_STATUS_META[entry.status];
          const selected = entry.id === focusedLineId;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => focusLine(entry.id as LineId)}
              aria-pressed={selected}
              className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                selected
                  ? "border-sky-400/50 bg-sky-500/10"
                  : "border-slate-700/50 bg-slate-900/40 hover:border-slate-500/60 hover:bg-slate-800/50"
              }`}
            >
              <LineDot color={entry.color} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[13px] font-semibold text-slate-100">{entry.name}</span>
                  <span className="shrink-0 font-mono text-[10px] text-slate-400">
                    {entry.lengthKm.toFixed(1)} km
                  </span>
                </span>
                <span className="tamil mt-0.5 block truncate text-[10px] text-slate-400">
                  {entry.nameTa}
                </span>
              </span>
              <Chip tone={meta.tone} className="shrink-0 !text-[9px]">
                {meta.short}
              </Chip>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border border-slate-700/50 bg-slate-900/40 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-200">
            {line.name} · {line.stations.length} stations
          </p>
          <Chip tone={status.tone}>{status.label}</Chip>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{line.corridor}</p>
        <p className="mt-1 text-[10px] uppercase tracking-wider text-slate-500">
          {line.opened} · {line.maxSpeedKph} km/h design speed
        </p>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{status.description}</p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-1.5 flex items-center justify-between">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            Stations
          </h3>
          <span className="text-[10px] text-slate-500">Tap to inspect</span>
        </div>
        <ol className="glass-scroll -mr-1 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {line.stations.map((station) => {
            const meta = STATION_BY_ID[station.stationId];
            const badges = meta ? stationBadges(meta) : { interchange: false, approximate: false };
            const selected = station.stationId === selectedStationId;
            const open = station.status === "operational";
            return (
              <li key={`${station.stationId}:${station.index}`}>
                <button
                  type="button"
                  onClick={() => selectStation(station.stationId)}
                  aria-current={selected ? "true" : undefined}
                  className={`flex w-full items-start gap-2 rounded-lg border px-2 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    selected
                      ? "border-sky-400/60 bg-sky-500/10"
                      : "border-transparent hover:border-slate-600/60 hover:bg-slate-800/40"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md text-[10px] font-mono ${
                      open ? "bg-slate-800 text-slate-300" : "bg-slate-900/80 text-slate-500"
                    }`}
                  >
                    {station.index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span
                        className={`truncate text-[12.5px] font-medium ${
                          open ? "text-slate-100" : "text-slate-400"
                        }`}
                      >
                        {station.shortName}
                      </span>
                      {badges.interchange ? (
                        <span
                          className="shrink-0 rounded bg-amber-400/15 px-1 text-[9px] font-bold text-amber-300"
                          title="Interchange station"
                        >
                          ⇄
                        </span>
                      ) : null}
                      {!open ? (
                        <span className="shrink-0 rounded bg-slate-700/50 px-1 text-[8px] font-semibold uppercase tracking-wide text-slate-400">
                          soon
                        </span>
                      ) : null}
                    </span>
                    {station.nameTa ? (
                      <span className="tamil mt-0.5 block truncate text-[10px] leading-tight text-slate-500">
                        {station.nameTa}
                      </span>
                    ) : null}
                    <span className="mt-0.5 flex items-center gap-1.5 text-[9.5px] uppercase tracking-wide text-slate-500">
                      <span>{layoutLabel(station.layout)}</span>
                      <span aria-hidden>·</span>
                      <span
                        className={open ? "text-emerald-400/90" : "text-slate-500"}
                        title={open ? "Open for passenger service" : "Not yet open"}
                      >
                        {open ? "Open" : "U/C"}
                      </span>
                      {badges.approximate ? (
                        <>
                          <span aria-hidden>·</span>
                          <span title="Approximate coordinate — see DATA_SOURCES.md">≈ approx</span>
                        </>
                      ) : null}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="border-t border-slate-800/80 pt-2 text-[10px] leading-snug text-slate-500">
        Vertical deck separation is a visual aid. Layout and opening status come from CMRL and
        Wikipedia; approximate coordinates are flagged with ≈.
      </p>
    </Panel>
  );
}
