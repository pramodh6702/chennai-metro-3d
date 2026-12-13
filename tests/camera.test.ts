import { describe, expect, it } from "vitest";
import {
  CAMERA_MODES,
  aerialPose,
  blendPose,
  cameraModeLabel,
  dampingAlpha,
  driverPose,
  forwardVector,
  passengerPose,
  rightVector,
} from "@/sim/camera";
import {
  WALK_MAX_PITCH,
  clampToPlatform,
  createWalkState,
  lookWalk,
  stepWalk,
  walkDirection,
  walkYawForHeading,
  type WalkBounds,
} from "@/sim/walk";

const bounds: WalkBounds = {
  originX: 0,
  originZ: 0,
  heading: 0,
  halfLength: 48,
  halfWidth: 2.55,
};

describe("camera helpers", () => {
  it("builds orthonormal forward and right vectors", () => {
    const forward = forwardVector(0.7);
    const right = rightVector(0.7);
    expect(Math.hypot(forward.x, forward.z)).toBeCloseTo(1, 9);
    expect(Math.hypot(right.x, right.z)).toBeCloseTo(1, 9);
    expect(forward.x * right.x + forward.z * right.z).toBeCloseTo(0, 9);
    expect(forward).toEqual({ x: Math.cos(0.7), y: 0, z: Math.sin(0.7) });
  });

  it("places the driver ahead of the consist and above the rail", () => {
    const pose = driverPose({
      x: 100,
      z: -50,
      heading: 0,
      railY: 10,
      direction: 1,
      trainLengthM: 68.7,
    });
    expect(pose.position.x).toBeGreaterThan(100);
    expect(pose.position.y).toBeCloseTo(12.6, 5);
    expect(pose.target.x).toBeGreaterThan(pose.position.x);
    expect(pose.fov).toBeGreaterThan(50);
  });

  it("places the passenger inside the car looking out of the window", () => {
    const pose = passengerPose({ x: 0, z: 0, heading: 0, railY: 8, direction: 1 });
    // Rail head 8 m + 0.95 m train floor + 1.9 m standing eye height.
    expect(pose.position.y).toBeCloseTo(10.85, 5);
    expect(pose.target.x).toBeGreaterThan(pose.position.x);
    expect(pose.target.z).toBeGreaterThan(pose.position.z);
  });

  it("frames an aerial view above the selected station", () => {
    const pose = aerialPose({ x: 200, z: -400, y: 12 });
    expect(pose.position.y).toBeGreaterThan(pose.target.y);
    expect(pose.position.x).toBeGreaterThan(pose.target.x);
    expect(pose.position.z).toBeGreaterThan(pose.target.z);
  });

  it("blends poses and damps frame-rate independent transitions", () => {
    expect(dampingAlpha(9, 0)).toBe(1);
    expect(dampingAlpha(9, 0.2)).toBeGreaterThan(0.8);
    const from = { position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: 0 }, fov: 50 };
    const to = { position: { x: 10, y: 20, z: 30 }, target: { x: 4, y: 5, z: 6 }, fov: 70 };
    const middle = blendPose(from, to, 0.5);
    expect(middle.position).toEqual({ x: 5, y: 10, z: 15 });
    expect(middle.target).toEqual({ x: 2, y: 2.5, z: 3 });
    expect(middle.fov).toBe(60);
  });

  it("exposes four camera modes with unique labels and shortcuts", () => {
    expect(CAMERA_MODES).toHaveLength(4);
    expect(new Set(CAMERA_MODES.map((mode) => mode.id)).size).toBe(4);
    expect(new Set(CAMERA_MODES.map((mode) => mode.key)).size).toBe(4);
    expect(cameraModeLabel("walk")).toBe("Walk station");
  });
});

describe("platform walking", () => {
  it("starts facing along the platform heading", () => {
    const state = createWalkState(0, 0, 9, 0);
    expect(state.yaw).toBeCloseTo(walkYawForHeading(0), 9);
    const direction = walkDirection(state);
    expect(direction.x).toBeCloseTo(1, 5);
    expect(direction.z).toBeCloseTo(0, 5);
  });

  it("moves forward at walking pace", () => {
    let state = createWalkState(0, 0, 9, 0);
    for (let i = 0; i < 20; i += 1) {
      state = stepWalk(state, { forward: 1, strafe: 0, sprint: false }, bounds, 0.05);
    }
    expect(state.x).toBeGreaterThan(2.8);
    expect(state.x).toBeLessThan(3.4);
    expect(Math.abs(state.z)).toBeLessThan(0.01);
  });

  it("clamps movement to the platform rectangle", () => {
    let state = createWalkState(0, 0, 9, 0);
    for (let i = 0; i < 400; i += 1) {
      state = stepWalk(state, { forward: 1, strafe: 1, sprint: true }, bounds, 0.1);
    }
    expect(state.x).toBeLessThanOrEqual(48.01);
    expect(state.z).toBeLessThanOrEqual(2.56);
    expect(state.x).toBeGreaterThanOrEqual(-48.01);
    expect(state.z).toBeGreaterThanOrEqual(-2.56);
  });

  it("clamps the walk pitch so the horizon stays visible", () => {
    const state = lookWalk(createWalkState(0, 0, 9, 0), 0, 10);
    expect(state.pitch).toBeCloseTo(WALK_MAX_PITCH, 9);
    expect(lookWalk(state, 0, -20).pitch).toBeCloseTo(-WALK_MAX_PITCH, 9);
  });

  it("projects a position back onto the platform when it strays", () => {
    const clamped = clampToPlatform(200, 200, bounds);
    expect(clamped.x).toBeCloseTo(48, 5);
    expect(clamped.z).toBeCloseTo(2.55, 5);
  });
});
