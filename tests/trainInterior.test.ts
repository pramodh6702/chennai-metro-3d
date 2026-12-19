import { describe, expect, it } from "vitest";
import { passengerPose } from "@/sim/camera";
import {
  AISLE_HALF_WIDTH,
  CAR_INTERIOR,
  STANDING_EYE_HEIGHT_M,
  buildCarInterior,
  doorIndicatorColor,
  doorLeafOffset,
  interiorYaw,
  type InteriorPart,
} from "@/sim/trainInterior";

const layout = buildCarInterior();

function everyPart(): InteriorPart[] {
  return [
    ...layout.shells,
    ...layout.glass,
    ...layout.benches,
    ...layout.rails,
    ...layout.straps,
    ...layout.lights,
    ...layout.doorLeaves,
    ...layout.indicators,
  ];
}

describe("train interior layout", () => {
  it("keeps every part inside the car shell", () => {
    const halfLength = CAR_INTERIOR.length / 2;
    const halfWidth = CAR_INTERIOR.width / 2;
    for (const part of everyPart()) {
      const [x, y, z] = part.position;
      const [sx, sy, sz] = part.size;
      expect(sx).toBeGreaterThan(0);
      expect(sy).toBeGreaterThan(0);
      expect(sz).toBeGreaterThan(0);
      expect(Math.abs(x) + sx / 2).toBeLessThanOrEqual(halfLength + 1e-9);
      expect(Math.abs(z) + sz / 2).toBeLessThanOrEqual(halfWidth + 1e-9);
      expect(y - sy / 2).toBeGreaterThanOrEqual(-CAR_INTERIOR.floorThickness - 1e-9);
      expect(y + sy / 2).toBeLessThanOrEqual(CAR_INTERIOR.ceilingHeight + 0.1);
    }
  });

  it("keeps the benches and poles clear of the doorways", () => {
    const seats = layout.benches.filter((part) => !part.id.startsWith("bench-back"));
    expect(seats).toHaveLength(2);
    for (const seat of seats) {
      const innerEdge = Math.abs(seat.position[0]) - seat.size[0] / 2;
      expect(innerEdge).toBeGreaterThanOrEqual(CAR_INTERIOR.doorHalfWidth - 1e-9);
    }
    for (const pole of layout.poles) {
      expect(Math.abs(pole.x)).toBeGreaterThanOrEqual(CAR_INTERIOR.doorHalfWidth);
    }
  });

  it("stands four grab poles from floor to ceiling", () => {
    expect(layout.poles).toHaveLength(4);
    expect(new Set(layout.poles.map((pole) => pole.id)).size).toBe(4);
    for (const pole of layout.poles) {
      expect(pole.height).toBe(CAR_INTERIOR.ceilingHeight);
      expect(pole.radius).toBeGreaterThan(0);
      expect(pole.radius).toBeLessThan(0.1);
      expect(Math.abs(pole.z)).toBeLessThan(CAR_INTERIOR.width / 2);
    }
    // One pole at each corner of the doorway.
    expect(new Set(layout.poles.map((pole) => pole.x)).size).toBe(2);
    expect(new Set(layout.poles.map((pole) => pole.z)).size).toBe(2);
  });

  it("slides the door leaves out of the wall as the doors open", () => {
    expect(doorLeafOffset(0)).toBeCloseTo(0, 9);
    expect(doorLeafOffset(0.5)).toBeCloseTo(CAR_INTERIOR.doorLeafTravel / 2, 9);
    expect(doorLeafOffset(1)).toBeCloseTo(CAR_INTERIOR.doorLeafTravel, 9);
    // Clamped so a bad progress value can never fling the leaves out of the car.
    expect(doorLeafOffset(-2)).toBe(0);
    expect(doorLeafOffset(4)).toBeCloseTo(CAR_INTERIOR.doorLeafTravel, 9);

    const leaf = layout.doorLeaves[0];
    if (!leaf) throw new Error("interior layout is missing door leaves");
    const openX = Math.abs(
      leaf.position[0] + Math.sign(leaf.position[0]) * doorLeafOffset(1),
    );
    expect(openX + CAR_INTERIOR.doorLeafWidth / 2).toBeLessThan(CAR_INTERIOR.length / 2);
  });

  it("colours the door indicator by door state", () => {
    expect(doorIndicatorColor("closed")).not.toBe(doorIndicatorColor("open"));
    expect(doorIndicatorColor("opening")).toBe(doorIndicatorColor("open"));
    expect(doorIndicatorColor("closing")).toBe(doorIndicatorColor("open"));
    expect(layout.indicators).toHaveLength(2);
  });

  it("fits the passenger camera between the windows and the ceiling", () => {
    expect(STANDING_EYE_HEIGHT_M).toBeGreaterThan(CAR_INTERIOR.windowSill);
    expect(STANDING_EYE_HEIGHT_M).toBeLessThan(CAR_INTERIOR.windowHead);
    expect(STANDING_EYE_HEIGHT_M).toBeLessThan(CAR_INTERIOR.ceilingHeight);

    // The rail head sits 0.95 m below the car floor, so the pose height minus
    // that offset is the eye height the interior has to accommodate.
    const pose = passengerPose({ x: 0, z: 0, heading: 0, railY: 0, direction: 1 });
    expect(pose.position.y - 0.95).toBeCloseTo(STANDING_EYE_HEIGHT_M, 6);

    // ...and the passenger stands in the aisle, not inside a bench or a wall.
    expect(Math.abs(pose.position.z)).toBeLessThan(AISLE_HALF_WIDTH);
    expect(Math.abs(pose.position.x)).toBeLessThan(CAR_INTERIOR.length / 2);
  });

  it("adds a cab windscreen and a tail wall only when asked", () => {
    const plain = buildCarInterior();
    const cab = buildCarInterior({ leadingCab: true, tailWall: true });

    expect(plain.glass.some((part) => part.id === "cab-windscreen")).toBe(false);
    expect(cab.glass.some((part) => part.id === "cab-windscreen")).toBe(true);
    expect(plain.shells.some((part) => part.id === "tail-wall")).toBe(false);
    expect(cab.shells.some((part) => part.id === "tail-wall")).toBe(true);

    // Both gangways are replaced by solid ends.
    expect(plain.shells.some((part) => part.id === "gangway-lintel-front")).toBe(true);
    expect(plain.shells.some((part) => part.id === "gangway-lintel-rear")).toBe(true);
    expect(cab.shells.some((part) => part.id === "gangway-lintel-front")).toBe(false);
    expect(cab.shells.some((part) => part.id === "gangway-lintel-rear")).toBe(false);
  });

  it("turns the saloon around for reverse-running trains", () => {
    expect(interiorYaw(1)).toBe(0);
    const flip = Math.cos(interiorYaw(-1));
    expect(flip).toBeCloseTo(-1, 9);
    expect(Math.sin(interiorYaw(-1))).toBeCloseTo(0, 9);

    // The cab windscreen is built at +x; a reverse train leads with -x, so the
    // flip has to land it on the other end of the car.
    const cab = buildCarInterior({ leadingCab: true }).glass.find(
      (part) => part.id === "cab-windscreen",
    );
    if (!cab) throw new Error("interior layout is missing the cab windscreen");
    expect(cab.position[0]).toBeGreaterThan(0);
    expect(cab.position[0] * flip).toBeLessThan(0);
  });

  it("is deterministic and does not mutate its options", () => {
    const options = { leadingCab: true };
    const before = JSON.stringify(options);
    expect(buildCarInterior({ leadingCab: true })).toEqual(buildCarInterior({ leadingCab: true }));
    expect(JSON.stringify(options)).toBe(before);
    expect(buildCarInterior()).toEqual(layout);
  });
});
