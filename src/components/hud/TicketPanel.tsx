"use client";

import { useEffect, useMemo, useState } from "react";
import { LINE_BY_ID, LINES, STATIONS, STATION_BY_ID } from "@/data/lines";
import { planJourney } from "@/sim/fares";
import { formatDuration } from "@/sim/environment";
import { useMetroStore } from "@/store/useMetroStore";
import {
  Chip,
  Icon,
  LineDot,
  Panel,
  PanelHeading,
  ticketMatrix,
  formatKm,
} from "@/components/hud/ui";

const OPERATIONAL_STATIONS = STATIONS.filter((station) => station.status === "operational").sort(
  (a, b) => a.shortName.localeCompare(b.shortName),
);

function defaultDestination(originId: string): string {
  const preferred = ["central", "chennai-airport", "cmbt", "alandur", "poonamallee-bypass"];
  for (const id of preferred) {
    const station = STATION_BY_ID[id];
    if (station && station.status === "operational" && id !== originId) return id;
  }
  return OPERATIONAL_STATIONS.find((station) => station.id !== originId)?.id ?? originId;
}

export function TicketPanel({ className = "" }: { className?: string }) {
  const selectedStationId = useMetroStore((state) => state.selectedStationId);
  const ticket = useMetroStore((state) => state.ticket);
  const ticketPlan = useMetroStore((state) => state.ticketPlan);
  const stationAccess = useMetroStore((state) => state.stationAccess);
  const gateMessage = useMetroStore((state) => state.gateMessage);
  const purchaseTicket = useMetroStore((state) => state.purchaseTicket);
  const enterStation = useMetroStore((state) => state.enterStation);
  const resetJourney = useMetroStore((state) => state.resetJourney);
  const setMode = useMetroStore((state) => state.setMode);

  const [destinationId, setDestinationId] = useState(() => defaultDestination(selectedStationId));
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (destinationId === selectedStationId) {
      setDestinationId(defaultDestination(selectedStationId));
      return;
    }
    const destination = STATION_BY_ID[destinationId];
    if (!destination || destination.status !== "operational") {
      setDestinationId(defaultDestination(selectedStationId));
    }
  }, [destinationId, selectedStationId]);

  const origin = STATION_BY_ID[selectedStationId];
  const destination = STATION_BY_ID[destinationId];
  const originOpen = origin?.status === "operational";

  const plan = useMemo(() => {
    if (!originOpen || !destination || destination.status !== "operational") return null;
    if (origin?.id === destination.id) return null;
    return planJourney(origin.id, destination.id, LINES);
  }, [origin, destination, originOpen]);

  const matrix = useMemo(() => (ticket ? ticketMatrix(ticket.code) : null), [ticket]);
  const ticketOrigin = ticket ? STATION_BY_ID[ticket.originId] : null;
  const ticketDestination = ticket ? STATION_BY_ID[ticket.destinationId] : null;
  const atTicketOrigin = ticket?.originId === selectedStationId;

  const onBuy = () => {
    const result = purchaseTicket(destinationId);
    setFeedback({ ok: result.ok, text: result.message });
  };

  const onEnter = () => {
    const result = enterStation();
    setFeedback({ ok: result.ok, text: result.message });
  };

  return (
    <Panel className={`p-3.5 ${className}`}>
      <PanelHeading
        title="Ticket & gate"
        hint="Simulated CMRL distance-slab fare and automatic fare gate."
        action={ticket ? <Chip tone="info">1 ticket</Chip> : <Chip tone="neutral">No ticket</Chip>}
      />

      <div className="mt-3 grid gap-2">
        <div className="rounded-lg border border-slate-700/50 bg-slate-900/45 px-2.5 py-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Origin (selected station)</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-100">
            {origin?.shortName ?? "Select a station"}
          </p>
          {origin?.nameTa ? (
            <p className="tamil truncate text-[10px] text-slate-400">{origin.nameTa}</p>
          ) : null}
          {!originOpen ? (
            <p className="mt-1 text-[10px] font-semibold text-amber-300">
              This station is not open yet — choose an operational station in the network list.
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="destination" className="mb-1 block text-[10px] uppercase tracking-wider text-slate-500">
            Destination
          </label>
          <select
            id="destination"
            className="field"
            value={destinationId}
            onChange={(event) => {
              setDestinationId(event.target.value);
              setFeedback(null);
            }}
          >
            {OPERATIONAL_STATIONS.filter((station) => station.id !== selectedStationId).map((station) => (
              <option key={station.id} value={station.id}>
                {station.shortName}
                {station.lines.length > 1 ? " (interchange)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-slate-700/50 bg-slate-900/45 px-2.5 py-2">
          {plan ? (
            <>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Simulated fare</p>
                  <p className="mt-0.5 text-2xl font-semibold text-slate-50">
                    ₹{plan.fare}
                    <span className="ml-2 align-middle text-[10px] font-normal uppercase tracking-wider text-slate-400">
                      {formatKm(plan.distanceMeters)}
                    </span>
                  </p>
                </div>
                <Chip tone={plan.interchanges.length > 0 ? "partial" : "live"}>
                  {plan.interchanges.length === 0
                    ? "Direct"
                    : `${plan.interchanges.length} interchange${plan.interchanges.length === 1 ? "" : "s"}`}
                </Chip>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {plan.legs.map((leg, index) => {
                  const legLine = LINE_BY_ID[leg.lineId as keyof typeof LINE_BY_ID];
                  return (
                    <span
                      key={`${leg.lineId}:${index}`}
                      className="inline-flex items-center gap-1 rounded bg-slate-800/70 px-1.5 py-0.5 text-[10px] text-slate-300"
                    >
                      <LineDot color={legLine?.color ?? "#94a3b8"} className="h-1.5 w-1.5" />
                      {legLine?.name ?? leg.lineId}
                    </span>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="text-[11px] leading-snug text-slate-400">
              {originOpen
                ? "No passenger route found between these stations."
                : "Select an operational origin station to price a journey."}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onBuy}
          disabled={!plan}
          className="flex items-center justify-center gap-2 rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
        >
          <Icon name="ticket" />
          {ticket ? "Reissue ticket" : "Buy simulated ticket"}
        </button>
      </div>

      {feedback ? (
        <p
          role="status"
          aria-live="polite"
          className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] ${
            feedback.ok
              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-400/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {feedback.text}
        </p>
      ) : null}

      {ticket && matrix ? (
        <div className="mt-3 rounded-xl border border-slate-300/20 bg-slate-100 p-2.5 text-slate-950 shadow-lg">
          <div className="flex items-start gap-3">
            <div
              className="grid shrink-0 overflow-hidden rounded-md bg-white p-1"
              style={{ gridTemplateColumns: "repeat(13, minmax(0, 1fr))", width: 96 }}
              role="img"
              aria-label={`Simulated QR code for ticket ${ticket.code}`}
            >
              {matrix.flatMap((row, y) =>
                row.map((filled, x) => (
                  <span
                    key={`${x}:${y}`}
                    aria-hidden
                    className={filled ? "aspect-square bg-slate-950" : "aspect-square bg-white"}
                  />
                )),
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">
                CMRL · simulated e-ticket
              </p>
              <p className="mt-0.5 truncate font-mono text-[12px] font-bold tracking-wide text-slate-900">
                {ticket.code}
              </p>
              <p className="mt-1 truncate text-[11px] font-semibold text-slate-700">
                {ticketOrigin?.shortName ?? ticket.originId} → {ticketDestination?.shortName ?? ticket.destinationId}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-600">
                ₹{ticket.fare} · {formatKm(ticket.distanceMeters)} · valid 2 h
              </p>
            </div>
          </div>
          <p className="mt-1.5 border-t border-slate-300 pt-1 text-[9px] leading-snug text-slate-500">
            Demonstration only — not valid for travel. Fare table is an approximation of CMRL slabs.
          </p>
        </div>
      ) : null}

      {ticket ? (
        <div className="mt-2.5 grid gap-1.5">
          <button
            type="button"
            onClick={onEnter}
            disabled={!atTicketOrigin || ticket.used}
            className="flex items-center justify-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-3 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-500"
          >
            <Icon name="gate" />
            {ticket.used ? "Ticket already used" : stationAccess ? "Inside paid area" : "Enter station gate"}
          </button>
          {!atTicketOrigin ? (
            <p className="text-[10px] leading-snug text-amber-300">
              This ticket was issued at {ticketOrigin?.shortName ?? ticket.originId}. Select that station
              to use the gate.
            </p>
          ) : null}
          {stationAccess ? (
            <button
              type="button"
              onClick={() => setMode("walk")}
              className="flex items-center justify-center gap-2 rounded-lg border border-sky-400/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <Icon name="walk" />
              Walk through the gate
            </button>
          ) : null}
          {gateMessage ? (
            <p role="status" aria-live="polite" className="text-[11px] text-slate-400">
              {gateMessage}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => {
              resetJourney();
              setFeedback(null);
            }}
            className="rounded-lg border border-slate-700/60 px-3 py-1.5 text-[11px] font-medium text-slate-400 transition hover:border-slate-500 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            Clear ticket and journey
          </button>
        </div>
      ) : null}

      {ticketPlan ? (
        <p className="mt-2 text-[10px] leading-snug text-slate-500">
          {ticketPlan.legs.length} leg{ticketPlan.legs.length === 1 ? "" : "s"} ·{" "}
          {formatDuration(Math.round(ticketPlan.distanceMeters / 11))} approximate journey time.
        </p>
      ) : null}
    </Panel>
  );
}
