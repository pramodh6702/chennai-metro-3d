import { clamp } from "@/lib/geo";

export type CameraMode = "aerial" | "driver" | "passenger" | "walk";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraPose {
  position: Vec3;
  target: Vec3;
  fov: number;
}

export const CAMERA_MODES: {
  id: CameraMode;
  label: string;
  short: string;
  description: string;
  key: string;
}[] = [
  {
    id: "aerial",
    label: "Aerial",
    short: "Aerial",
    description: "Orbit the selected station and the surrounding city.",
    key: "1",
  },
  {
    id: "driver",
    label: "Driver cab",
    short: "Cab",
    description: "Ride in the front cab and watch the platform approach.",
    key: "2",
  },
  {
    id: "passenger",
    label: "Passenger",
    short: "Passenger",
    description: "Stand inside a three-car set and look out of the window.",
    key: "3",
  },
  {
    id: "walk",
    label: "Walk station",
    short: "Walk",
    description: "Walk the platform with WASD, drag to look around.",
    key: "4",
  },
];

export function cameraModeLabel(mode: CameraMode): string {
  return CAMERA_MODES.find((entry) => entry.id === mode)?.label ?? "Aerial";
}

export function cameraModeDescription(mode: CameraMode): string {
  return CAMERA_MODES.find((entry) => entry.id === mode)?.description ?? "";
}

/** Forward unit vector on the XZ plane for a route heading (radians from +X to +Z). */
export function forwardVector(heading: number): Vec3 {
  return { x: Math.cos(heading), y: 0, z: Math.sin(heading) };
}

/** Right-hand unit vector on the XZ plane for a route heading. */
export function rightVector(heading: number): Vec3 {
  return { x: -Math.sin(heading), y: 0, z: Math.cos(heading) };
}

export function moveAhead(origin: Vec3, heading: number, distance: number, y = origin.y): Vec3 {
  const forward = forwardVector(heading);
  return { x: origin.x + forward.x * distance, y, z: origin.z + forward.z * distance };
}

export function shiftSideways(origin: Vec3, heading: number, distance: number): Vec3 {
  const right = rightVector(heading);
  return {
    x: origin.x + right.x * distance,
    y: origin.y,
    z: origin.z + right.z * distance,
  };
}

/** Frame-rate independent exponential smoothing factor. */
export function dampingAlpha(lambda: number, dtSeconds: number): number {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return 1;
  return 1 - Math.exp(-Math.max(0, lambda) * Math.min(dtSeconds, 0.5));
}

export function blendVec3(from: Vec3, to: Vec3, alpha: number): Vec3 {
  const t = clamp(alpha, 0, 1);
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    z: from.z + (to.z - from.z) * t,
  };
}

export function blendPose(from: CameraPose, to: CameraPose, alpha: number): CameraPose {
  return {
    position: blendVec3(from.position, to.position, alpha),
    target: blendVec3(from.target, to.target, alpha),
    fov: from.fov + (to.fov - from.fov) * alpha,
  };
}

export interface DriverPoseInput {
  /** Centre of the three-car set in scene metres. */
  x: number;
  z: number;
  heading: number;
  /** Height of the rail head, in scene metres. */
  railY: number;
  direction: 1 | -1;
  trainLengthM: number;
}

/** Eye point in the leading cab, looking down the track. */
export function driverPose(input: DriverPoseInput): CameraPose {
  const forward = forwardVector(input.heading);
  const distance = input.direction === 1 ? input.trainLengthM / 2 - 1.2 : -(input.trainLengthM / 2 - 1.2);
  const position = {
    x: input.x + forward.x * distance,
    y: input.railY + 2.6,
    z: input.z + forward.z * distance,
  };
  const target = {
    x: position.x + forward.x * 95,
    y: position.y - 2.1,
    z: position.z + forward.z * 95,
  };
  return { position, target, fov: 68 };
}

/**
 * Eye point inside the centre car, standing in the aisle between the benches and
 * looking out of the platform-side window.
 */
export function passengerPose(input: {
  x: number;
  z: number;
  heading: number;
  railY: number;
  direction: 1 | -1;
  /** Standing spot along the car from the train centre, metres (negative = rear). */
  alongM?: number;
  /** Standing spot from the car centre line towards the window, metres. */
  lateralM?: number;
}): CameraPose {
  const forward = forwardVector(input.heading);
  const right = rightVector(input.heading);
  const side = input.direction === 1 ? 1 : -1;
  const along = input.alongM ?? -6.2;
  const lateral = input.lateralM ?? 0.55;
  const position = {
    x: input.x + forward.x * along + right.x * side * lateral,
    y: input.railY + 2.85,
    z: input.z + forward.z * along + right.z * side * lateral,
  };
  const target = {
    x: position.x + forward.x * 10 + right.x * side * 14,
    y: position.y - 0.55,
    z: position.z + forward.z * 10 + right.z * side * 14,
  };
  return { position, target, fov: 62 };
}

export function aerialPose(
  centre: { x: number; z: number; y: number },
  zoom = 1,
): CameraPose {
  const distance = clamp(zoom, 0.35, 3);
  return {
    position: {
      x: centre.x + 700 * distance,
      y: centre.y + 760 * distance,
      z: centre.z + 850 * distance,
    },
    target: { x: centre.x, y: centre.y + 4, z: centre.z },
    fov: 44,
  };
}
