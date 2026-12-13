"use client";

import { useEffect, useMemo, useRef } from "react";
import { LINES, STATIONS } from "@/data/lines";
import { buildNetworkMap, type NetworkMapLine } from "@/sim/networkMap";
import { useMetroStore } from "@/store/useMetroStore";
import { Icon, LINE_STATUS_META, LineDot } from "@/components/hud/ui";

const VIEW = 1000;
const PAD = 48;
const INNER = VIEW - PAD * 2;

function toSvg(point: { x: number; y: number }): string {
  return `${(PAD + point.x * INNER).toFixed(1)},${(PAD + point.y * INNER).toFixed(1)}`;
}

function lineStatusLabel(line: NetworkMapLine): string {
  const source = LINES.find((entry) => entry.id === line.id);
  return source ? LINE_STATUS_META[source.status].short : "";
}

export function NetworkMapOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const selectedStationId = useMetroStore((state) => state.selectedStationId);
  const selectStation = useMetroStore((state) => state.selectStation);
  const focusLine = useMetroStore((state) => state.focusLine);
  const model = useMemo(() => buildNetworkMap(LINES), []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
  }, [open]);

  if (!open) return null;

  const selected = model.stations.find((station) => station.stationId === selectedStationId);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-title"
        className="panel glass-scroll max-h-[90dvh] w-full max-w-4xl overflow-y-auto p-4 sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="map-title" className="text-lg font-semibold text-slate-50">
              Network map
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              All five corridors in geographic position, north up. Select a station to inspect it in
              the 3D scene.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="icon-button"
            aria-label="Close network map"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_230px]">
          <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-slate-950/70">
            <svg
              viewBox={`0 0 ${VIEW} ${VIEW}`}
              role="img"
              aria-label="Schematic map of the Chennai Metro network"
              className="block h-auto w-full"
            >
              <defs>
                <radialGradient id="map-glow" cx="50%" cy="50%" r="60%">
                  <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.10" />
                  <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width={VIEW} height={VIEW} fill="url(#map-glow)" />
              {[0.25, 0.5, 0.75].map((fraction) => (
                <g key={fraction} stroke="#1e293b" strokeWidth={1} strokeDasharray="4 6">
                  <line
                    x1={PAD + fraction * INNER}
                    y1={PAD}
                    x2={PAD + fraction * INNER}
                    y2={PAD + INNER}
                  />
                  <line
                    x1={PAD}
                    y1={PAD + fraction * INNER}
                    x2={PAD + INNER}
                    y2={PAD + fraction * INNER}
                  />
                </g>
              ))}
              <text
                x={VIEW - 18}
                y={30}
                textAnchor="end"
                fontSize={13}
                fill="#64748b"
                fontFamily="ui-monospace, monospace"
              >
                N ↑
              </text>

              {model.lines.map((line) => {
                const solid =
                  line.serviceRange !== null
                    ? line.points.slice(line.serviceRange.start, line.serviceRange.end + 1)
                    : [];
                const all = line.points.map(toSvg).join(" ");
                const served = solid.map(toSvg).join(" ");
                return (
                  <g key={line.id}>
                    <polyline
                      points={all}
                      fill="none"
                      stroke={line.color}
                      strokeWidth={line.serviceRange ? 3 : 4}
                      strokeOpacity={line.serviceRange ? 0.35 : 0.55}
                      strokeDasharray={line.serviceRange ? undefined : "7 6"}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    {served ? (
                      <polyline
                        points={served}
                        fill="none"
                        stroke={line.color}
                        strokeWidth={5}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    ) : null}
                  </g>
                );
              })}

              {model.stations.map((station) => {
                const cx = PAD + station.x * INNER;
                const cy = PAD + station.y * INNER;
                const isSelected = station.stationId === selectedStationId;
                return (
                  <g
                    key={station.stationId}
                    role="button"
                    tabIndex={0}
                    aria-label={`${station.name}${station.interchange ? " (interchange)" : ""}`}
                    aria-pressed={isSelected}
                    className="cursor-pointer outline-none"
                    onClick={() => selectStation(station.stationId)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        selectStation(station.stationId);
                      }
                    }}
                  >
                    <title>{station.name}</title>
                    {isSelected ? (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={station.interchange ? 12 : 10}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={2}
                      />
                    ) : null}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={station.interchange ? 6 : 3.4}
                      fill={station.status === "operational" ? "#e2e8f0" : "#475569"}
                      stroke={station.interchange ? "#0f172a" : "none"}
                      strokeWidth={station.interchange ? 2.5 : 0}
                    />
                    {station.interchange || isSelected ? (
                      <text
                        x={cx + (station.interchange ? 10 : 12)}
                        y={cy + 4}
                        fontSize={station.interchange ? 12 : 11}
                        fill={isSelected ? "#7dd3fc" : "#94a3b8"}
                      >
                        {station.name}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <ul className="space-y-1.5">
              {model.lines.map((line) => (
                <li key={line.id}>
                  <button
                    type="button"
                    onClick={() => focusLine(line.id)}
                    className="flex w-full items-center gap-2 rounded-md border border-slate-800/70 bg-slate-900/40 px-2 py-1.5 text-left transition hover:border-slate-600 hover:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <LineDot color={line.color} />
                    <span className="min-w-0 flex-1 truncate text-slate-200">{line.name}</span>
                    <span className="shrink-0 text-[10px] text-slate-500">
                      {lineStatusLabel(line)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-1 rounded-lg border border-slate-800/70 bg-slate-900/40 p-2.5 leading-relaxed text-slate-400">
              <p className="font-semibold text-slate-300">Selected station</p>
              {selected ? (
                <>
                  <p className="mt-1 text-[13px] font-medium text-slate-100">{selected.name}</p>
                  <p className="mt-0.5 text-[11px]">
                    {selected.status === "operational" ? "Open for service" : "Under construction"}
                    {selected.interchange ? " · Interchange" : ""}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-[11px]">None</p>
              )}
            </div>

            <p className="mt-auto text-[10px] leading-relaxed text-slate-500">
              {STATIONS.length} stations · {model.stations.filter((station) => station.interchange).length}{" "}
              interchanges · schematic positions from the same WGS84 projection as the 3D scene.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
