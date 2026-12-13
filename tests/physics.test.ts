import { describe, expect, it } from "vitest";
import {
  TRAIN_SPEC,
  approachSpeed,
  brakingDistance,
  createDoorState,
  doorsPassable,
  requestDoorOpen,
  stepDoors,
  stepMotion,
  stopToStopSeconds,
} from "@/sim/physics";

describe("train longitudinal physics", () => {
  it("stops exactly at the platform without overshooting", () => {
    let speed = TRAIN_SPEC.maxSpeedMs;
    let distance = 0;
    const target = 1200;
    let iterations = 0;

    while (iterations < 5000) {
      const remaining = target - distance;
      const result = stepMotion({
        speedMs: speed,
        distanceToStopM: remaining,
        dtSeconds: 0.1,
      });
      speed = result.speedMs;
      distance += result.travelledM;
      iterations += 1;
      expect(distance).toBeLessThanOrEqual(target + 1e-6);
      if (result.arrived) break;
    }

    expect(distance).toBeGreaterThan(target - TRAIN_SPEC.stopToleranceM - 0.5);
    expect(distance).toBeLessThanOrEqual(target);
    expect(speed).toBeLessThanOrEqual(0.35);
  });

  it("accelerates away from rest and cruises under the speed limit", () => {
    let speed = 0;
    for (let i = 0; i < 400; i += 1) {
      speed = stepMotion({ speedMs: speed, distanceToStopM: 5000, dtSeconds: 0.1 }).speedMs;
    }
    expect(speed).toBeCloseTo(TRAIN_SPEC.maxSpeedMs, 1);
    expect(speed).toBeLessThanOrEqual(TRAIN_SPEC.maxSpeedMs + 1e-9);
  });

  it("computes braking distance and approach speed consistently", () => {
    expect(brakingDistance(0)).toBe(0);
    expect(brakingDistance(10)).toBeGreaterThan(brakingDistance(5));
    const distance = 200;
    const speed = approachSpeed(distance);
    expect(brakingDistance(speed)).toBeCloseTo(distance, 6);
  });

  it("estimates stop-to-stop time between plausible bounds", () => {
    const seconds = stopToStopSeconds(1500);
    expect(seconds).toBeGreaterThan(75);
    expect(seconds).toBeLessThan(200);
  });
});

describe("door operations", () => {
  it("runs a complete open/close cycle", () => {
    let doors = createDoorState();
    expect(doors.phase).toBe("closed");
    expect(doorsPassable(doors)).toBe(false);

    doors = requestDoorOpen(doors);
    expect(doors.phase).toBe("opening");

    let elapsed = 0;
    while (doors.phase === "opening" && elapsed < 10) {
      doors = stepDoors(doors, 0.1, 3);
      elapsed += 0.1;
    }
    expect(doors.phase).toBe("open");
    expect(doors.progress).toBe(1);
    expect(elapsed).toBeGreaterThanOrEqual(TRAIN_SPEC.doorOpenSeconds - 0.2);
    expect(doorsPassable(doors)).toBe(true);

    while (doors.phase === "open" && elapsed < 30) {
      doors = stepDoors(doors, 0.1, 3);
      elapsed += 0.1;
    }
    expect(doors.phase).toBe("closing");

    while (doors.phase === "closing" && elapsed < 40) {
      doors = stepDoors(doors, 0.1, 3);
      elapsed += 0.1;
    }
    expect(doors.phase).toBe("closed");
    expect(doors.progress).toBe(0);
  });

  it("does not re-open doors that are already cycling", () => {
    const opening = requestDoorOpen(createDoorState());
    expect(requestDoorOpen(opening)).toBe(opening);
  });
});
