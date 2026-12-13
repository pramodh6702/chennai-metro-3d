"use client";

import { create } from "zustand";
import { LINES, LINE_BY_ID, STATION_BY_ID, getStation, type LineId } from "@/data/lines";
import { clamp } from "@/lib/geo";
import { createTicket, planJourney, validateTicketEntry, type JourneyPlan, type Ticket } from "@/sim/fares";
import type { CameraMode } from "@/sim/camera";
import type { Weather } from "@/sim/environment";
import { fleet, type TrainSnapshot } from "@/sim/fleet";

export type { CameraMode };

interface SimulationState {
  timeMinutes: number;
  timeScale: number;
  paused: boolean;
  weather: Weather;
  trains: TrainSnapshot[];
  lastTick: number;
  setTimeMinutes: (minutes: number) => void;
  setTimeScale: (scale: number) => void;
  togglePaused: () => void;
  setWeather: (weather: Weather) => void;
  applyTick: (timeMinutes: number, trains: TrainSnapshot[]) => void;
}

export const useSimulationStore = create<SimulationState>()((set) => ({
  timeMinutes: 8 * 60 + 10,
  timeScale: 30,
  paused: false,
  weather: "clear",
  trains: [],
  lastTick: 0,
  setTimeMinutes: (timeMinutes) => set({ timeMinutes: clamp(timeMinutes, 0, 1439.99) }),
  setTimeScale: (timeScale) => set({ timeScale }),
  togglePaused: () => set((state) => ({ paused: !state.paused })),
  setWeather: (weather) => set({ weather }),
  applyTick: (timeMinutes, trains) => set({ timeMinutes, trains, lastTick: Date.now() }),
}));

interface MetroState {
  mode: CameraMode;
  focusedLineId: LineId;
  selectedStationId: string;
  activeTrainId: string | null;
  ticket: Ticket | null;
  ticketPlan: JourneyPlan | null;
  stationAccess: boolean;
  gateMessage: string;
  gateOpen: boolean;
  setMode: (mode: CameraMode) => void;
  focusLine: (lineId: LineId) => void;
  selectStation: (stationId: string) => void;
  setActiveTrain: (trainId: string | null) => void;
  purchaseTicket: (destinationId: string) => { ok: boolean; message: string };
  enterStation: () => { ok: boolean; message: string };
  markTicketUsed: () => void;
  resetJourney: () => void;
  setGateOpen: (open: boolean) => void;
}

export const useMetroStore = create<MetroState>()((set, get) => ({
  mode: "aerial",
  focusedLineId: "blue",
  selectedStationId: "central",
  activeTrainId: fleet.trainsOnLine("blue")[0]?.id ?? null,
  ticket: null,
  ticketPlan: null,
  stationAccess: false,
  gateMessage: "",
  gateOpen: false,

  setMode: (mode) =>
    set((state) => {
      if (mode === "driver" || mode === "passenger") {
        const line = LINE_BY_ID[state.focusedLineId];
        if (!line || line.stops.length < 2) return state;
        const onFocusedLine =
          state.activeTrainId?.startsWith(`${state.focusedLineId}-`) ?? false;
        return {
          mode,
          activeTrainId: onFocusedLine
            ? state.activeTrainId
            : fleet.trainsOnLine(line.id)[0]?.id ?? null,
        };
      }
      return { mode };
    }),

  focusLine: (lineId) =>
    set(() => {
      const line = LINE_BY_ID[lineId];
      const preferred = line.stations.find((station) => station.status === "operational") ?? line.stations[0];
      return {
        focusedLineId: lineId,
        selectedStationId: preferred?.stationId ?? "central",
        activeTrainId:
          line.stops.length >= 2 ? fleet.trainsOnLine(line.id)[0]?.id ?? null : null,
      };
    }),

  selectStation: (selectedStationId) =>
    set((state) => {
      const sameOrigin = state.ticket?.originId === selectedStationId;
      return {
        selectedStationId,
        gateOpen: sameOrigin ? state.gateOpen : false,
        stationAccess: sameOrigin ? state.stationAccess : false,
        gateMessage: sameOrigin ? state.gateMessage : "",
      };
    }),

  setActiveTrain: (activeTrainId) => set({ activeTrainId }),

  purchaseTicket: (destinationId) => {
    const { selectedStationId } = get();
    if (!selectedStationId) return { ok: false, message: "Select an origin station first" };
    if (selectedStationId === destinationId) {
      return { ok: false, message: "Origin and destination must be different" };
    }
    const origin = STATION_BY_ID[selectedStationId];
    const destination = STATION_BY_ID[destinationId];
    if (!origin || !destination) return { ok: false, message: "Unknown station" };
    if (origin.status !== "operational" || destination.status !== "operational") {
      return { ok: false, message: "This station is not open for passenger service yet" };
    }
    const plan = planJourney(selectedStationId, destinationId, LINES);
    if (!plan) return { ok: false, message: "No route found between these stations" };
    const ticket = createTicket(plan);
    set({
      ticket,
      ticketPlan: plan,
      stationAccess: false,
      gateOpen: false,
      gateMessage: "",
    });
    return { ok: true, message: `Ticket ${ticket.code} issued for ₹${ticket.fare}` };
  },

  enterStation: () => {
    const { ticket, selectedStationId } = get();
    const validation = validateTicketEntry(ticket, selectedStationId);
    if (!validation.ok) {
      set({ gateMessage: validation.reason, gateOpen: false });
      return { ok: false, message: validation.reason };
    }
    set({ stationAccess: true, gateMessage: "Gate open — walk through", gateOpen: true });
    return { ok: true, message: "Gate open — walk through" };
  },

  markTicketUsed: () =>
    set((state) => ({
      ticket: state.ticket ? { ...state.ticket, used: true } : null,
      stationAccess: false,
      gateOpen: false,
    })),

  resetJourney: () =>
    set({
      ticket: null,
      ticketPlan: null,
      stationAccess: false,
      gateOpen: false,
      gateMessage: "",
      activeTrainId: null,
    }),

  setGateOpen: (gateOpen) => set({ gateOpen }),
}));

/** Resolve the train the camera should follow. */
export function resolveActiveTrain(
  trains: TrainSnapshot[],
  activeTrainId: string | null,
  focusedLineId: LineId,
): TrainSnapshot | null {
  if (trains.length === 0) return null;
  const exact = activeTrainId ? trains.find((train) => train.id === activeTrainId) : undefined;
  if (exact) return exact;
  return trains.find((train) => train.lineId === focusedLineId) ?? trains[0] ?? null;
}

export function stationName(stationId: string): string {
  return getStation(stationId).shortName;
}
