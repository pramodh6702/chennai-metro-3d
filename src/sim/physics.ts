/** Physical constants for the three-car Chennai Metro train set. */
export const TRAIN_SPEC = {
  cars: 3,
  carLengthM: 22.5,
  carGapM: 0.6,
  heightM: 3.6,
  widthM: 2.9,
  maxSpeedKph: 80,
  maxSpeedMs: 80 / 3.6,
  accelerationMs2: 1.0,
  brakingMs2: 1.15,
  /** Service dwell while the doors are fully open. */
  dwellSeconds: 24,
  doorOpenSeconds: 1.8,
  doorCloseSeconds: 2.2,
  stopToleranceM: 0.35,
  platformLengthM: 120,
  platformWidthM: 11,
} as const;

export const TRAIN_LENGTH_M =
  TRAIN_SPEC.cars * TRAIN_SPEC.carLengthM + (TRAIN_SPEC.cars - 1) * TRAIN_SPEC.carGapM;

export type DoorPhase = "closed" | "opening" | "open" | "closing";

export interface DoorState {
  phase: DoorPhase;
  /** 0 = fully closed, 1 = fully open. Used by the renderer. */
  progress: number;
  /** Seconds left before the doors start closing. */
  holdRemaining: number;
}

export function createDoorState(): DoorState {
  return { phase: "closed", progress: 0, holdRemaining: 0 };
}

export function requestDoorOpen(state: DoorState): DoorState {
  if (state.phase !== "closed") return state;
  return { phase: "opening", progress: 0, holdRemaining: 0 };
}

export function stepDoors(
  state: DoorState,
  dtSeconds: number,
  dwellSeconds: number = TRAIN_SPEC.dwellSeconds,
): DoorState {
  switch (state.phase) {
    case "opening": {
      const progress = Math.min(1, state.progress + dtSeconds / TRAIN_SPEC.doorOpenSeconds);
      if (progress >= 1) return { phase: "open", progress: 1, holdRemaining: dwellSeconds };
      return { ...state, progress };
    }
    case "open": {
      const holdRemaining = state.holdRemaining - dtSeconds;
      if (holdRemaining <= 0) return { phase: "closing", progress: 1, holdRemaining: 0 };
      return { ...state, holdRemaining };
    }
    case "closing": {
      const progress = Math.max(0, state.progress - dtSeconds / TRAIN_SPEC.doorCloseSeconds);
      if (progress <= 0) return { phase: "closed", progress: 0, holdRemaining: 0 };
      return { ...state, progress };
    }
    case "closed":
    default:
      return state;
  }
}

export function doorsPassable(state: DoorState): boolean {
  return state.phase !== "closed" && state.progress > 0.8;
}

export function doorPhaseLabel(phase: DoorPhase): string {
  switch (phase) {
    case "opening":
      return "Opening";
    case "open":
      return "Open";
    case "closing":
      return "Closing";
    default:
      return "Closed";
  }
}

/** Distance needed to stop from a given speed. */
export function brakingDistance(speedMs: number, decel: number = TRAIN_SPEC.brakingMs2): number {
  if (speedMs <= 0) return 0;
  return (speedMs * speedMs) / (2 * decel);
}

/**
 * Highest speed from which the train can still stop exactly at the target.
 * Used both by physics and the driver HUD.
 */
export function approachSpeed(distanceToStopM: number, decel: number = TRAIN_SPEC.brakingMs2): number {
  return Math.sqrt(2 * decel * Math.max(0, distanceToStopM));
}

export interface MotionInput {
  speedMs: number;
  distanceToStopM: number;
  maxSpeedMs?: number;
  dtSeconds: number;
  acceleration?: number;
  deceleration?: number;
}

export interface MotionResult {
  speedMs: number;
  travelledM: number;
  arrived: boolean;
  /** +1 accelerating, 0 cruising, -1 braking. */
  effort: -1 | 0 | 1;
}

/**
 * One integration step of a train running towards a platform. The train never
 * overshoots the stop: travelled distance is clamped to the remaining distance.
 */
export function stepMotion(input: MotionInput): MotionResult {
  const {
    dtSeconds,
    maxSpeedMs = TRAIN_SPEC.maxSpeedMs,
    acceleration = TRAIN_SPEC.accelerationMs2,
    deceleration = TRAIN_SPEC.brakingMs2,
  } = input;

  const remaining = Math.max(0, input.distanceToStopM);
  const target = Math.min(maxSpeedMs, approachSpeed(remaining, deceleration));

  let speed = Math.max(0, input.speedMs);
  let effort: -1 | 0 | 1 = 0;
  if (speed < target - 0.01) {
    speed = Math.min(target, speed + acceleration * dtSeconds);
    effort = 1;
  } else if (speed > target + 0.01) {
    speed = Math.max(target, speed - deceleration * dtSeconds);
    effort = -1;
  }

  speed = Math.min(speed, maxSpeedMs);
  const travelled = Math.min(speed * dtSeconds, remaining);

  // If the step consumed the remaining distance, bleed the speed down to a
  // realistic creep instead of slamming to zero at full speed.
  let finalSpeed = travelled < speed * dtSeconds - 1e-9 ? Math.max(0, speed * 0.35) : speed;
  if (remaining - travelled <= 1e-6) finalSpeed = 0;

  return {
    speedMs: finalSpeed,
    travelledM: travelled,
    arrived: remaining - travelled <= TRAIN_SPEC.stopToleranceM && finalSpeed <= 0.35,
    effort,
  };
}

/** Time to travel a distance from rest to rest, ignoring speed limits. */
export function stopToStopSeconds(distanceM: number): number {
  const accelPhaseDistance = Math.min(distanceM / 2, (TRAIN_SPEC.maxSpeedMs ** 2) / (2 * TRAIN_SPEC.accelerationMs2));
  const accelTime = Math.sqrt((2 * accelPhaseDistance) / TRAIN_SPEC.accelerationMs2);
  const decelTime = Math.sqrt((2 * accelPhaseDistance) / TRAIN_SPEC.brakingMs2);
  const cruiseDistance = distanceM - accelPhaseDistance * 2;
  const cruiseTime = cruiseDistance > 0 ? cruiseDistance / TRAIN_SPEC.maxSpeedMs : 0;
  return accelTime + cruiseTime + decelTime;
}
