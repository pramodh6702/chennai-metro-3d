import { clamp } from "@/lib/geo";
import { TRAIN_SPEC, type DoorPhase } from "@/sim/physics";

/**
 * Interior dimensions of one car. The values are derived from the exterior
 * shell so that the saloon fits exactly inside the body the renderer draws.
 *
 * Car space used by every part below: `x` runs along the car (positive = the
 * direction of travel), `y` is height above the car floor and `z` is lateral
 * (positive = the right-hand side when facing forward).
 */
export const CAR_INTERIOR = {
  length: TRAIN_SPEC.carLengthM,
  width: TRAIN_SPEC.widthM,
  ceilingHeight: 2.42,
  floorThickness: 0.12,
  wallThickness: 0.07,
  /** Half width of the doorway opening in each side wall. */
  doorHalfWidth: 0.84,
  doorHeight: 2.05,
  doorLeafWidth: 0.82,
  doorLeafTravel: 1.28,
  /** Centre-line offset of a closed door leaf. */
  doorLeafGap: 0.43,
  windowSill: 1.12,
  windowHead: 2.12,
  benchDepth: 0.52,
  benchSeatTop: 0.44,
  benchBackTop: 1.06,
  /** Gap between the doorway edge and the first row of seats. */
  benchDoorClearance: 0.35,
  /** Gap between the car end wall and the end of the bench. */
  benchEndClearance: 0.35,
  poleRadius: 0.032,
  poleLateral: 0.72,
  /** Gap between the doorway edge and the vertical grab pole. */
  poleDoorClearance: 0.28,
  railHeight: 2.14,
  railLateral: 0.52,
  railInset: 0.6,
  strapSpacing: 1.7,
  strapLength: 0.24,
  lightLateral: 0.62,
  lightInset: 1.2,
  gangwayHalfWidth: 0.62,
  gangwayHeight: 1.95,
  endWallInset: 0.04,
} as const;

/** Free walking space between the two benches, measured from the centre line. */
export const AISLE_HALF_WIDTH =
  CAR_INTERIOR.width / 2 - CAR_INTERIOR.wallThickness - CAR_INTERIOR.benchDepth;

/**
 * Eye height used by the passenger camera above the car floor. Kept here so the
 * window band can be checked against it: a standing passenger must be able to
 * see out.
 */
export const STANDING_EYE_HEIGHT_M = 1.9;

export type Vec3Tuple = [number, number, number];

export interface InteriorPart {
  id: string;
  /** Centre of the part in car space. */
  position: Vec3Tuple;
  size: Vec3Tuple;
}

export interface InteriorPole {
  id: string;
  x: number;
  z: number;
  radius: number;
  /** Height above the car floor. */
  height: number;
}

export interface CarInteriorOptions {
  /** Close the +x end with a cab windscreen instead of a gangway. */
  leadingCab?: boolean;
  /** Close the -x end with a solid tail wall instead of a gangway. */
  tailWall?: boolean;
}

export interface CarInteriorLayout {
  shells: InteriorPart[];
  glass: InteriorPart[];
  benches: InteriorPart[];
  poles: InteriorPole[];
  rails: InteriorPart[];
  straps: InteriorPart[];
  lights: InteriorPart[];
  doorLeaves: InteriorPart[];
  indicators: InteriorPart[];
  ceiling: number;
}

function sideLabel(side: number): string {
  return side > 0 ? "right" : "left";
}

function endLabel(end: number): string {
  return end > 0 ? "front" : "rear";
}

/**
 * Deterministic layout for one car: floor, ceiling, window band, doorways,
 * gangways, longitudinal benches, grab poles, overhead rails with hanging
 * straps and ceiling light strips.
 */
export function buildCarInterior(options: CarInteriorOptions = {}): CarInteriorLayout {
  const C = CAR_INTERIOR;
  const halfLength = C.length / 2;
  const halfWidth = C.width / 2;

  const shells: InteriorPart[] = [];
  const glass: InteriorPart[] = [];
  const benches: InteriorPart[] = [];
  const poles: InteriorPole[] = [];
  const rails: InteriorPart[] = [];
  const straps: InteriorPart[] = [];
  const lights: InteriorPart[] = [];
  const doorLeaves: InteriorPart[] = [];
  const indicators: InteriorPart[] = [];

  shells.push({
    id: "floor",
    position: [0, -C.floorThickness / 2, 0],
    size: [C.length - 0.1, C.floorThickness, C.width - 0.14],
  });
  shells.push({
    id: "ceiling",
    position: [0, C.ceilingHeight + 0.04, 0],
    size: [C.length - 0.12, 0.08, C.width - 0.14],
  });

  // Side walls: two solid segments either side of the single doorway, each
  // split into a waist panel, a window band and an upper panel.
  const wallZ = halfWidth - C.wallThickness / 2;
  const segmentLength = halfLength - C.doorHalfWidth;
  const segmentX = (halfLength + C.doorHalfWidth) / 2;
  const windowHeight = C.windowHead - C.windowSill;
  const upperHeight = C.ceilingHeight - C.windowHead;

  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const id = `${sideLabel(side)}-${endLabel(end)}`;
      const z = side * wallZ;
      shells.push({
        id: `wall-lower-${id}`,
        position: [end * segmentX, C.windowSill / 2, z],
        size: [segmentLength, C.windowSill, C.wallThickness],
      });
      glass.push({
        id: `window-${id}`,
        position: [end * segmentX, C.windowSill + windowHeight / 2, z],
        size: [segmentLength - 0.06, windowHeight - 0.02, 0.03],
      });
      shells.push({
        id: `wall-upper-${id}`,
        position: [end * segmentX, C.windowHead + upperHeight / 2, z],
        size: [segmentLength, upperHeight, C.wallThickness],
      });
    }
    shells.push({
      id: `wall-over-door-${sideLabel(side)}`,
      position: [0, C.doorHeight + (C.ceilingHeight - C.doorHeight) / 2, side * wallZ],
      size: [C.doorHalfWidth * 2, C.ceilingHeight - C.doorHeight, C.wallThickness],
    });
  }

  // End walls: a cab windscreen at the leading end, a solid tail wall at the
  // rear of the set, gangways between cars.
  const innerHalfWidth = halfWidth - C.endWallInset;
  for (const end of [-1, 1]) {
    const x = end * (halfLength - C.endWallInset);
    const isCab = end === 1 && options.leadingCab === true;
    const isTail = end === -1 && options.tailWall === true;

    if (isCab) {
      const sillY = 1.02;
      const headY = 2.12;
      const pillarHalfWidth = 1.15;
      shells.push({
        id: "cab-waist",
        position: [x, sillY / 2, 0],
        size: [0.06, sillY, innerHalfWidth * 2],
      });
      shells.push({
        id: "cab-header",
        position: [x, headY + (C.ceilingHeight - headY) / 2, 0],
        size: [0.06, C.ceilingHeight - headY, innerHalfWidth * 2],
      });
      glass.push({
        id: "cab-windscreen",
        position: [x, (sillY + headY) / 2, 0],
        size: [0.03, headY - sillY, pillarHalfWidth * 2],
      });
      for (const side of [-1, 1]) {
        shells.push({
          id: `cab-pillar-${sideLabel(side)}`,
          position: [x, (sillY + headY) / 2, side * (pillarHalfWidth + (innerHalfWidth - pillarHalfWidth) / 2)],
          size: [0.06, headY - sillY, innerHalfWidth - pillarHalfWidth],
        });
      }
      continue;
    }

    if (isTail) {
      shells.push({
        id: "tail-wall",
        position: [x, C.ceilingHeight / 2, 0],
        size: [0.06, C.ceilingHeight, innerHalfWidth * 2],
      });
      continue;
    }

    const panelWidth = innerHalfWidth - C.gangwayHalfWidth;
    for (const side of [-1, 1]) {
      shells.push({
        id: `gangway-panel-${endLabel(end)}-${sideLabel(side)}`,
        position: [x, C.ceilingHeight / 2, side * (C.gangwayHalfWidth + panelWidth / 2)],
        size: [0.06, C.ceilingHeight, panelWidth],
      });
    }
    shells.push({
      id: `gangway-lintel-${endLabel(end)}`,
      position: [x, C.gangwayHeight + (C.ceilingHeight - C.gangwayHeight) / 2, 0],
      size: [0.06, C.ceilingHeight - C.gangwayHeight, C.gangwayHalfWidth * 2],
    });
  }

  // Longitudinal benches on both sides, clear of the doorway.
  const benchMinX = C.doorHalfWidth + C.benchDoorClearance;
  const benchMaxX = halfLength - C.benchEndClearance;
  const benchLength = benchMaxX - benchMinX;
  const benchCentreX = (benchMinX + benchMaxX) / 2;
  const seatZ = halfWidth - C.wallThickness - C.benchDepth / 2;
  const backZ = halfWidth - C.wallThickness - 0.05;

  for (const side of [-1, 1]) {
    const label = sideLabel(side);
    benches.push({
      id: `bench-${label}`,
      position: [benchCentreX, C.benchSeatTop / 2, side * seatZ],
      size: [benchLength, C.benchSeatTop, C.benchDepth],
    });
    benches.push({
      id: `bench-back-${label}`,
      position: [benchCentreX, (C.benchSeatTop + C.benchBackTop) / 2, side * backZ],
      size: [benchLength, C.benchBackTop - C.benchSeatTop, 0.1],
    });
  }

  // Four vertical grab poles, one at each corner of the doorway.
  const poleX = C.doorHalfWidth + C.poleDoorClearance;
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      poles.push({
        id: `pole-${sideLabel(side)}-${endLabel(end)}`,
        x: end * poleX,
        z: side * C.poleLateral,
        radius: C.poleRadius,
        height: C.ceilingHeight,
      });
    }
  }

  // Overhead grab rails with evenly spaced hanging straps.
  const railLength = C.length - C.railInset * 2;
  const strapHalfSpan = railLength / 2 - 0.25;
  const strapCount = Math.floor((strapHalfSpan * 2) / C.strapSpacing) + 1;
  const strapStart = -((strapCount - 1) * C.strapSpacing) / 2;

  for (const side of [-1, 1]) {
    rails.push({
      id: `rail-${sideLabel(side)}`,
      position: [0, C.railHeight, side * C.railLateral],
      size: [railLength, 0.05, 0.05],
    });
    for (let index = 0; index < strapCount; index += 1) {
      straps.push({
        id: `strap-${sideLabel(side)}-${index}`,
        position: [
          strapStart + index * C.strapSpacing,
          C.railHeight - C.strapLength / 2 - 0.02,
          side * C.railLateral,
        ],
        size: [0.045, C.strapLength, 0.045],
      });
    }
  }

  // Ceiling light strips.
  const lightLength = C.length - C.lightInset * 2;
  for (const side of [-1, 1]) {
    lights.push({
      id: `light-${sideLabel(side)}`,
      position: [0, C.ceilingHeight - 0.02, side * C.lightLateral],
      size: [lightLength, 0.03, 0.16],
    });
  }

  // Interior faces of the sliding doors plus the "doors open" indicator.
  for (const side of [-1, 1]) {
    for (const leaf of [-1, 1]) {
      doorLeaves.push({
        id: `door-${sideLabel(side)}-${endLabel(leaf)}`,
        position: [leaf * C.doorLeafGap, C.doorHeight / 2, side * (halfWidth - 0.04)],
        size: [C.doorLeafWidth, C.doorHeight, 0.05],
      });
    }
    indicators.push({
      id: `door-indicator-${sideLabel(side)}`,
      position: [0, C.doorHeight + 0.16, side * (halfWidth - C.wallThickness - 0.02)],
      size: [0.5, 0.09, 0.03],
    });
  }

  return {
    shells,
    glass,
    benches,
    poles,
    rails,
    straps,
    lights,
    doorLeaves,
    indicators,
    ceiling: C.ceilingHeight,
  };
}

/** How far each door leaf has slid out of the wall, in metres. */
export function doorLeafOffset(progress: number): number {
  return CAR_INTERIOR.doorLeafTravel * clamp(progress, 0, 1);
}

/**
 * Y rotation for the interior group. Cars are laid out with the cab at local
 * +x, but reverse-running trains lead with the other end, so the saloon is
 * turned to keep the windscreen (and tail wall) at the correct end.
 */
export function interiorYaw(direction: 1 | -1): number {
  return direction === 1 ? 0 : Math.PI;
}

/** Indicator colour: green once the doors are releasing, red while locked. */
export function doorIndicatorColor(phase: DoorPhase): string {
  switch (phase) {
    case "opening":
    case "open":
    case "closing":
      return "#34d399";
    default:
      return "#f87171";
  }
}
