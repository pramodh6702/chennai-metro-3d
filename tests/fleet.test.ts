import { describe, expect, it } from "vitest";
import { LINE_BY_ID, OPERATIONAL_LINES } from "@/data/lines";
import { TrainFleet } from "@/sim/fleet";
import { TRAIN_SPEC } from "@/sim/physics";

describe("train fleet", () => {
  it("creates services only on lines that are open", () => {
    const fleet = new TrainFleet();
    expect(fleet.trains.length).toBeGreaterThanOrEqual(6);
    for (const train of fleet.trains) {
      const line = LINE_BY_ID[train.lineId];
      expect(line.serviceRange).not.toBeNull();
      expect(line.stops.length).toBeGreaterThan(1);
    }
    expect(OPERATIONAL_LINES.every((line) => line.serviceRange !== null)).toBe(true);
  });

  it("keeps every train inside the route and stops at platforms", () => {
    const fleet = new TrainFleet();
    const visited = new Set<string>();

    for (let step = 0; step < 6000; step += 1) {
      fleet.update(0.1);
      for (const train of fleet.trains) {
        const line = LINE_BY_ID[train.lineId];
        expect(train.s).toBeGreaterThanOrEqual(-0.01);
        expect(train.s).toBeLessThanOrEqual(line.route.length + 0.01);

        if (train.phase === "dwelling" || train.phase === "terminus") {
          expect(train.speedMs).toBe(0);
          const stationIndex = line.stops[train.stopCursor] as number;
          expect(Math.abs(train.s - (line.route.stationS[stationIndex] as number))).toBeLessThan(
            TRAIN_SPEC.stopToleranceM + 0.01,
          );
          visited.add(line.stations[stationIndex]?.stationId ?? "?");
        }

        if (train.speedMs > 0.5) {
          expect(train.doors.phase).toBe("closed");
        }
      }
    }

    expect(visited.size).toBeGreaterThan(5);
  });

  it("opens and closes the doors at every station stop", () => {
    const fleet = new TrainFleet();
    const phases = new Set<string>();
    for (let step = 0; step < 2500; step += 1) {
      fleet.update(0.1);
      for (const train of fleet.trains) phases.add(train.doors.phase);
    }
    expect(phases.has("opening")).toBe(true);
    expect(phases.has("open")).toBe(true);
    expect(phases.has("closing")).toBe(true);
  });

  it("never exceeds the line speed limit", () => {
    const fleet = new TrainFleet();
    for (let step = 0; step < 1500; step += 1) {
      fleet.update(0.1);
      for (const train of fleet.trains) {
        expect(train.speedMs).toBeLessThanOrEqual(TRAIN_SPEC.maxSpeedMs + 1e-6);
      }
    }
  });

  it("reverses at the terminus instead of leaving the line", () => {
    const fleet = new TrainFleet();
    const line = LINE_BY_ID.blue;
    const train = fleet.trains.find((entry) => entry.lineId === "blue" && entry.direction === 1);
    expect(train).toBeDefined();
    if (!train) return;

    // Place the train just before the last station so the terminus turnaround
    // happens quickly without simulating a full round trip.
    const lastCursor = line.stops.length - 1;
    const lastStationIndex = line.stops[lastCursor] as number;
    train.stopCursor = lastCursor - 1;
    train.s = (line.route.stationS[lastStationIndex] as number) - 60;
    train.speedMs = 12;
    train.phase = "running";
    train.direction = 1;

    let reversed = false;
    for (let step = 0; step < 1200; step += 1) {
      fleet.update(0.1);
      if (train.direction < 0) {
        reversed = true;
        break;
      }
    }
    expect(reversed).toBe(true);
    expect(train.s).toBeLessThanOrEqual(line.route.length);
  });

  it("produces UI snapshots with a next station and ETA", () => {
    const fleet = new TrainFleet();
    fleet.update(5);
    const snapshots = fleet.snapshot();
    expect(snapshots.length).toBe(fleet.trains.length);
    for (const snapshot of snapshots) {
      expect(snapshot.nextStationName.length).toBeGreaterThan(0);
      expect(Number.isFinite(snapshot.etaSeconds)).toBe(true);
      expect(snapshot.occupancyPercent).toBeGreaterThanOrEqual(15);
      expect(snapshot.occupancyPercent).toBeLessThanOrEqual(85);
      expect(snapshot.speedKph).toBeGreaterThanOrEqual(0);
      expect(snapshot.speedKph).toBeLessThanOrEqual(80.001);
    }
  });
});
