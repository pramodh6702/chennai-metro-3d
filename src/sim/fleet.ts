import { LINE_BY_ID, OPERATIONAL_LINES, type LineId, type MetroLine } from "@/data/lines";
import {
  TRAIN_SPEC,
  createDoorState,
  requestDoorOpen,
  stepDoors,
  stepMotion,
  type DoorPhase,
  type DoorState,
} from "@/sim/physics";
import { hashString } from "@/sim/fares";

export type TrainPhase = "dwelling" | "running" | "terminus";

export interface Train {
  id: string;
  lineId: LineId;
  /** +1 travels towards the last station, -1 towards the first. */
  direction: 1 | -1;
  /** Distance along the route in metres. */
  s: number;
  speedMs: number;
  /** Index into line.stops of the station we are stopped at (or heading from). */
  stopCursor: number;
  phase: TrainPhase;
  doors: DoorState;
  dwellRemaining: number;
}

export interface TrainSnapshot {
  id: string;
  lineId: LineId;
  lineName: string;
  lineColor: string;
  direction: 1 | -1;
  speedKph: number;
  phase: TrainPhase;
  doors: DoorPhase;
  doorProgress: number;
  nextStationId: string;
  nextStationName: string;
  nextStationShort: string;
  remainingMeters: number;
  etaSeconds: number;
  occupancyPercent: number;
  atStationId: string | null;
}

const DWELL_BUDGET =
  TRAIN_SPEC.doorOpenSeconds + TRAIN_SPEC.dwellSeconds + TRAIN_SPEC.doorCloseSeconds + 1;

function createTrain(line: MetroLine, direction: 1 | -1, stopPosition: number): Train {
  const cursor = Math.min(Math.max(stopPosition, 0), line.stops.length - 1);
  const stationIndex = line.stops[cursor] ?? 0;
  const s = line.route.stationS[stationIndex] ?? 0;
  return {
    id: `${line.id}-${direction === 1 ? "fwd" : "rev"}-${cursor}`,
    lineId: line.id,
    direction,
    s,
    speedMs: 0,
    stopCursor: cursor,
    phase: "dwelling",
    doors: createDoorState(),
    dwellRemaining: 6 + cursor * 2,
  };
}

function nextStopIndex(train: Train, line: MetroLine): number | null {
  const candidate = train.stopCursor + train.direction;
  if (candidate < 0 || candidate >= line.stops.length) return null;
  return candidate;
}

/** Simulated train fleet. Pure logic, no React or three.js dependency. */
export class TrainFleet {
  readonly trains: Train[] = [];
  private elapsed = 0;

  constructor(lines: MetroLine[] = OPERATIONAL_LINES) {
    for (const line of lines) {
      if (line.stops.length < 2) continue;
      const last = line.stops.length - 1;
      // Start near the middle of the corridor rather than at the termini so
      // the default city view has a live train in frame. One service in each
      // direction keeps the draw-call budget predictable.
      const lead = Math.round(last * 0.48);
      const rear = Math.max(0, last - Math.round(last * 0.3));
      this.trains.push(createTrain(line, 1, lead), createTrain(line, -1, rear));
    }
  }

  getTrain(id: string): Train | undefined {
    return this.trains.find((train) => train.id === id);
  }

  trainsOnLine(lineId: LineId): Train[] {
    return this.trains.filter((train) => train.lineId === lineId);
  }

  update(dtSeconds: number): void {
    // Clamp huge frame gaps (tab was in the background) and integrate in
    // small steps so physics stays stable at any refresh rate.
    const dt = Math.min(Math.max(dtSeconds, 0), 0.25);
    let remaining = dt;
    while (remaining > 1e-4) {
      const step = Math.min(remaining, 0.1);
      for (const train of this.trains) this.stepTrain(train, step);
      this.elapsed += step;
      remaining -= step;
    }
  }

  private stepTrain(train: Train, dt: number): void {
    const line = LINE_BY_ID[train.lineId];
    if (!line || line.stops.length < 2) return;

    if (train.phase === "running") {
      const target = nextStopIndex(train, line);
      if (target === null) {
        this.beginTerminusDwell(train, line);
        return;
      }
      const targetS = line.route.stationS[line.stops[target] as number] ?? train.s;
      const remainingMeters = Math.abs(targetS - train.s);
      const maxSpeedMs = Math.min(line.maxSpeedKph, TRAIN_SPEC.maxSpeedKph) / 3.6;

      const motion = stepMotion({
        speedMs: train.speedMs,
        distanceToStopM: remainingMeters,
        maxSpeedMs,
        dtSeconds: dt,
      });

      train.s += train.direction * motion.travelledM;
      train.speedMs = motion.speedMs;

      const distanceLeft = Math.abs(targetS - train.s);
      if (motion.arrived || (distanceLeft <= TRAIN_SPEC.stopToleranceM && train.speedMs <= 0.5)) {
        train.s = targetS;
        train.speedMs = 0;
        train.stopCursor = target;
        train.phase = nextStopIndex({ ...train }, line) === null ? "terminus" : "dwelling";
        train.doors = requestDoorOpen(train.doors);
        train.dwellRemaining = DWELL_BUDGET;
      }
      return;
    }

    // Dwelling (or reversing at a terminus).
    train.doors = stepDoors(train.doors, dt);
    train.dwellRemaining -= dt;

    if (train.dwellRemaining > 0 || train.doors.phase !== "closed") return;

    if (train.phase === "terminus") {
      train.direction = train.stopCursor <= 0 ? 1 : -1;
      train.phase = "running";
      return;
    }

    if (nextStopIndex(train, line) === null) {
      this.beginTerminusDwell(train, line);
      return;
    }
    train.phase = "running";
  }

  private beginTerminusDwell(train: Train, line: MetroLine): void {
    train.phase = "terminus";
    train.speedMs = 0;
    train.doors = requestDoorOpen(train.doors);
    train.dwellRemaining = DWELL_BUDGET;
    const stationIndex = line.stops[train.stopCursor] ?? 0;
    train.s = line.route.stationS[stationIndex] ?? train.s;
  }

  snapshot(): TrainSnapshot[] {
    return this.trains.map((train) => {
      const line = LINE_BY_ID[train.lineId];
      const target = nextStopIndex(train, line);
      const targetIndex = target === null ? train.stopCursor : target;
      const stationIndex = line.stops[targetIndex] ?? 0;
      const station = line.stations[stationIndex];
      const targetS = line.route.stationS[stationIndex] ?? train.s;
      const remainingMeters = Math.abs(targetS - train.s);
      const inService = train.phase === "running";

      return {
        id: train.id,
        lineId: train.lineId,
        lineName: line.name,
        lineColor: line.color,
        direction: train.direction,
        speedKph: train.speedMs * 3.6,
        phase: train.phase,
        doors: train.doors.phase,
        doorProgress: train.doors.progress,
        nextStationId: station?.stationId ?? "",
        nextStationName: station?.name ?? "",
        nextStationShort: station?.shortName ?? "",
        remainingMeters,
        etaSeconds: inService
          ? remainingMeters / Math.max(6, train.speedMs * 0.85)
          : train.dwellRemaining,
        occupancyPercent: 15 + (hashString(train.id + Math.floor(this.elapsed / 45)) % 70),
        atStationId:
          train.phase === "dwelling" || train.phase === "terminus"
            ? line.stations[line.stops[train.stopCursor] ?? 0]?.stationId ?? null
            : null,
      };
    });
  }
}

export const fleet = new TrainFleet();
