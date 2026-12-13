import { clamp } from "@/lib/geo";
import type { Vec3 } from "@/sim/camera";

/**
 * First-person walking around a station platform. The state is deliberately
 * plain data so the movement rules can be unit-tested without three.js.
 */
export interface WalkState {
  x: number;
  z: number;
  /** Platform surface height in scene metres. */
  groundY: number;
  /** Camera yaw in radians. 0 looks towards -Z (north). */
  yaw: number;
  /** Camera pitch in radians, clamped to ±80°. */
  pitch: number;
  eyeHeight: number;
}

export interface WalkBounds {
  originX: number;
  originZ: number;
  /** Platform heading, radians from +X towards +Z. */
  heading: number;
  halfLength: number;
  halfWidth: number;
}

export interface WalkInput {
  /** -1 backwards, +1 forwards. */
  forward: number;
  /** -1 left, +1 right. */
  strafe: number;
  sprint: boolean;
}

export const WALK_SPEED_MS = 3.1;
export const WALK_SPRINT_MS = 6.2;
export const WALK_EYE_HEIGHT_M = 1.68;
export const WALK_MAX_PITCH = (80 * Math.PI) / 180;

export function walkYawForHeading(heading: number): number {
  return Math.atan2(-Math.cos(heading), -Math.sin(heading));
}

export function createWalkState(
  x: number,
  z: number,
  groundY: number,
  heading: number,
): WalkState {
  return {
    x,
    z,
    groundY,
    yaw: walkYawForHeading(heading),
    pitch: 0,
    eyeHeight: WALK_EYE_HEIGHT_M,
  };
}

export function walkDirection(state: WalkState): Vec3 {
  const cosPitch = Math.cos(state.pitch);
  return {
    x: -Math.sin(state.yaw) * cosPitch,
    y: Math.sin(state.pitch),
    z: -Math.cos(state.yaw) * cosPitch,
  };
}

export function walkCameraPosition(state: WalkState): Vec3 {
  return { x: state.x, y: state.groundY + state.eyeHeight, z: state.z };
}

export function lookWalk(state: WalkState, deltaYaw: number, deltaPitch: number): WalkState {
  return {
    ...state,
    yaw: normaliseAngle(state.yaw + deltaYaw),
    pitch: clamp(state.pitch + deltaPitch, -WALK_MAX_PITCH, WALK_MAX_PITCH),
  };
}

export function normaliseAngle(angle: number): number {
  const twoPi = Math.PI * 2;
  return ((angle + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
}

/**
 * Clamp a proposed position to the walkable platform rectangle. The rectangle
 * is aligned with the platform, so walking into the track edge stops you at the
 * yellow line instead of dropping you onto the viaduct.
 */
export function clampToPlatform(
  x: number,
  z: number,
  bounds: WalkBounds,
): { x: number; z: number } {
  const dx = x - bounds.originX;
  const dz = z - bounds.originZ;
  const along = dx * Math.cos(bounds.heading) + dz * Math.sin(bounds.heading);
  const lateral = dx * -Math.sin(bounds.heading) + dz * Math.cos(bounds.heading);
  const clampedAlong = clamp(along, -bounds.halfLength, bounds.halfLength);
  const clampedLateral = clamp(lateral, -bounds.halfWidth, bounds.halfWidth);
  return {
    x:
      bounds.originX +
      clampedAlong * Math.cos(bounds.heading) -
      clampedLateral * Math.sin(bounds.heading),
    z:
      bounds.originZ +
      clampedAlong * Math.sin(bounds.heading) +
      clampedLateral * Math.cos(bounds.heading),
  };
}

export function stepWalk(
  state: WalkState,
  input: WalkInput,
  bounds: WalkBounds,
  dtSeconds: number,
): WalkState {
  const dt = clamp(dtSeconds, 0, 0.1);
  const forward = clamp(input.forward, -1, 1);
  const strafe = clamp(input.strafe, -1, 1);
  const magnitude = Math.hypot(forward, strafe);
  const speed = input.sprint ? WALK_SPRINT_MS : WALK_SPEED_MS;

  if (magnitude <= 1e-4 || dt <= 0) return state;

  const scale = (speed * dt) / Math.max(1, magnitude);
  const sinYaw = Math.sin(state.yaw);
  const cosYaw = Math.cos(state.yaw);
  // Forward on the ground plane, then strafe along the right vector.
  const dx = (-sinYaw * forward + cosYaw * strafe) * scale;
  const dz = (-cosYaw * forward - sinYaw * strafe) * scale;

  const clamped = clampToPlatform(state.x + dx, state.z + dz, bounds);
  return { ...state, x: clamped.x, z: clamped.z };
}
