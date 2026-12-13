import { LINES, LINE_BY_ID, type LineId, type MetroLine } from "@/data/lines";
import { offsetSample, sampleAtDistance } from "@/sim/route";
import type { Vec2 } from "@/sim/route";

export const PLATFORM_LATERAL_OFFSET_M = 5;
export const PLATFORM_WIDTH_M = 6;
export const PLATFORM_LENGTH_M = 105;
export const PLATFORM_FLOOR_OFFSET_M = 1.5;
export const CANOPY_HEIGHT_OFFSET_M = 7.2;

export interface StationPlacement {
  lineId: LineId;
  stationId: string;
  index: number;
  /** Centre of the track at the station. */
  track: Vec2;
  /** Centre of the right-hand platform (positive lateral offset). */
  platformRight: Vec2;
  /** Centre of the left-hand platform. */
  platformLeft: Vec2;
  heading: number;
  deckHeight: number;
  platformY: number;
}

export function placementFor(line: MetroLine, index: number): StationPlacement | null {
  const station = line.stations[index];
  const stationS = line.route.stationS[index];
  if (!station || stationS === undefined) return null;
  const track = sampleAtDistance(line.route, stationS);
  const right = offsetSample(line.route, stationS, PLATFORM_LATERAL_OFFSET_M);
  const left = offsetSample(line.route, stationS, -PLATFORM_LATERAL_OFFSET_M);
  return {
    lineId: line.id,
    stationId: station.stationId,
    index,
    track: { x: track.x, z: track.z },
    platformRight: { x: right.x, z: right.z },
    platformLeft: { x: left.x, z: left.z },
    heading: track.heading,
    deckHeight: line.deckHeight,
    platformY: line.deckHeight + PLATFORM_FLOOR_OFFSET_M,
  };
}

export const STATION_PLACEMENTS: StationPlacement[] = LINES.flatMap((line) =>
  line.stations.map((_, index) => placementFor(line, index)).filter((entry): entry is StationPlacement => entry !== null),
);

/**
 * Pick the placement the camera should use for a station. Interchanges appear
 * on several decks, so the focused line wins when it serves the station.
 */
export function findPlacement(
  stationId: string,
  preferredLineId?: LineId,
): StationPlacement | null {
  const preferred = preferredLineId ? LINE_BY_ID[preferredLineId] : null;
  if (preferred) {
    const index = preferred.stations.findIndex((station) => station.stationId === stationId);
    if (index >= 0) return placementFor(preferred, index);
  }
  for (const line of LINES) {
    const index = line.stations.findIndex((station) => station.stationId === stationId);
    if (index >= 0) return placementFor(line, index);
  }
  return null;
}

export function placementsForLine(lineId: LineId): StationPlacement[] {
  return STATION_PLACEMENTS.filter((placement) => placement.lineId === lineId);
}
