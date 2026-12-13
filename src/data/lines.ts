import sourceData from "./lines.source.json";
import generatedCoordinates from "./station-coordinates.generated.json";
import { haversineMeters, projectToScene, type GeoPoint } from "@/lib/geo";
import { buildRouteGeometry, type RouteGeometry, type Vec2 } from "@/sim/route";

export type LineId = "blue" | "green" | "yellow" | "purple" | "red";
export type LineStatus = "operational" | "partially-operational" | "under-construction";
export type StationStatus = "operational" | "under-construction";
export type StationLayout = "elevated" | "underground" | "at-grade";
export type CoordinateSource = "wikipedia" | "approximate" | "interpolated";

export interface MetroStation {
  id: string;
  name: string;
  shortName: string;
  nameTa?: string;
  lat: number;
  lon: number;
  layout: StationLayout;
  /** Operational if *any* line serves this station today. */
  status: StationStatus;
  coordinateSource: CoordinateSource;
  lines: LineId[];
}

export interface LineStation {
  stationId: string;
  name: string;
  shortName: string;
  nameTa?: string;
  lat: number;
  lon: number;
  layout: StationLayout;
  status: StationStatus;
  coordinateSource: CoordinateSource;
  index: number;
}

export interface MetroLine {
  id: LineId;
  number: number;
  name: string;
  nameTa?: string;
  color: string;
  status: LineStatus;
  opened: string;
  corridor: string;
  lengthKm: number;
  maxSpeedKph: number;
  deckHeight: number;
  stations: LineStation[];
  /** First and last index that currently sees passenger service. */
  serviceRange: { start: number; end: number } | null;
  /** Indices trains stop at (skips closed stations inside the service range). */
  stops: number[];
  route: RouteGeometry;
}

interface SourceStation {
  id: string;
  name: string;
  shortName?: string;
  nameTa?: string;
  layout: StationLayout;
  status?: StationStatus;
  lat: number;
  lon: number;
}

interface SourceLine {
  id: LineId;
  number: number;
  name: string;
  nameTa?: string;
  color: string;
  status: LineStatus;
  opened: string;
  corridor: string;
  lengthKm: number;
  maxSpeedKph: number;
  deckHeight: number;
  stations: SourceStation[];
}

const coordinateTable = generatedCoordinates.stations as Record<
  string,
  { lat: number; lon: number; source: CoordinateSource }
>;

const registry = new Map<string, MetroStation>();

function resolveCoordinate(station: SourceStation): {
  lat: number;
  lon: number;
  source: CoordinateSource;
} {
  const generated = coordinateTable[station.id];
  if (generated) {
    return { lat: generated.lat, lon: generated.lon, source: generated.source };
  }
  return { lat: station.lat, lon: station.lon, source: "approximate" };
}

function registerStation(station: SourceStation, lineId: LineId): MetroStation {
  const coordinate = resolveCoordinate(station);
  const existing = registry.get(station.id);
  if (existing) {
    if (!existing.lines.includes(lineId)) existing.lines.push(lineId);
    if (station.status === "operational") existing.status = "operational";
    return existing;
  }
  const created: MetroStation = {
    id: station.id,
    name: station.name,
    shortName: station.shortName ?? station.name,
    nameTa: station.nameTa,
    lat: coordinate.lat,
    lon: coordinate.lon,
    layout: station.layout,
    status: station.status ?? "operational",
    coordinateSource: coordinate.source,
    lines: [lineId],
  };
  registry.set(station.id, created);
  return created;
}

function buildLine(line: SourceLine): MetroLine {
  const lineStations: LineStation[] = line.stations.map((station, index) => {
    const registered = registerStation(station, line.id);
    return {
      stationId: station.id,
      name: station.name,
      shortName: station.shortName ?? station.name,
      nameTa: station.nameTa,
      lat: registered.lat,
      lon: registered.lon,
      layout: station.layout,
      status: station.status ?? (line.status === "operational" ? "operational" : "under-construction"),
      coordinateSource: registered.coordinateSource,
      index,
    };
  });

  const stops = lineStations
    .filter((station) => station.status === "operational")
    .map((station) => station.index);

  let serviceRange: MetroLine["serviceRange"] = null;
  if (stops.length >= 2) {
    serviceRange = { start: Math.min(...stops), end: Math.max(...stops) };
  }

  const scenePoints: Vec2[] = lineStations.map((station) =>
    projectToScene({ lat: station.lat, lon: station.lon }),
  );

  return {
    id: line.id,
    number: line.number,
    name: line.name,
    nameTa: line.nameTa,
    color: line.color,
    status: line.status,
    opened: line.opened,
    corridor: line.corridor,
    lengthKm: line.lengthKm,
    maxSpeedKph: line.maxSpeedKph,
    deckHeight: line.deckHeight,
    stations: lineStations,
    serviceRange,
    stops,
    route: buildRouteGeometry(line.id, scenePoints),
  };
}

export const LINES: MetroLine[] = (sourceData.lines as SourceLine[]).map(buildLine);
export const LINE_BY_ID: Record<LineId, MetroLine> = LINES.reduce(
  (acc, line) => {
    acc[line.id] = line;
    return acc;
  },
  {} as Record<LineId, MetroLine>,
);
export const STATIONS: MetroStation[] = [...registry.values()];
export const STATION_BY_ID: Record<string, MetroStation> = STATIONS.reduce(
  (acc, station) => {
    acc[station.id] = station;
    return acc;
  },
  {} as Record<string, MetroStation>,
);

export const INTERCHANGES: MetroStation[] = STATIONS.filter((station) => station.lines.length > 1);
export const OPERATIONAL_LINES: MetroLine[] = LINES.filter(
  (line) => line.serviceRange !== null,
);

export function getStation(id: string): MetroStation {
  const station = STATION_BY_ID[id];
  if (!station) throw new Error(`Unknown station: ${id}`);
  return station;
}

export function getLine(id: LineId): MetroLine {
  const line = LINE_BY_ID[id];
  if (!line) throw new Error(`Unknown line: ${id}`);
  return line;
}

export function lineStationIndex(line: MetroLine, stationId: string): number {
  return line.stations.findIndex((station) => station.stationId === stationId);
}

export function stationGeo(station: MetroStation): GeoPoint {
  return { lat: station.lat, lon: station.lon };
}

/**
 * Structural validation used by tests and during development. It is
 * deliberately dependency-free so it can run in the browser, in Vitest and in
 * a build check.
 */
export function validateMetroData(): string[] {
  const issues: string[] = [];
  const seenIds = new Set<string>();

  for (const line of LINES) {
    if (line.stations.length < 2) issues.push(`${line.name} has fewer than two stations`);
    const ids = new Set<string>();
    for (const station of line.stations) {
      if (ids.has(station.stationId)) {
        issues.push(`${line.name} lists ${station.stationId} more than once`);
      }
      ids.add(station.stationId);
    }
    for (let i = 1; i < line.stations.length; i += 1) {
      const previous = line.stations[i - 1];
      const current = line.stations[i];
      if (!previous || !current) continue;
      const spacing = haversineMeters(previous, current);
      if (spacing < 150) {
        issues.push(
          `${line.name}: ${previous.name} → ${current.name} is only ${spacing.toFixed(0)} m apart`,
        );
      }
      if (spacing > 8_000) {
        issues.push(
          `${line.name}: ${previous.name} → ${current.name} is ${(spacing / 1000).toFixed(1)} km apart`,
        );
      }
    }
    if (line.route.length < 1_000) {
      issues.push(`${line.name} route is implausibly short (${line.route.length.toFixed(0)} m)`);
    }
    if (line.route.stationS.length !== line.stations.length) {
      issues.push(`${line.name} route station offsets do not match the station list`);
    }
    if (line.stops.length > 0 && line.status === "operational" && line.stops.length !== line.stations.length) {
      issues.push(`${line.name} is operational but has closed stations in its list`);
    }
  }

  for (const station of STATIONS) {
    if (seenIds.has(station.id)) issues.push(`Duplicate station id ${station.id}`);
    seenIds.add(station.id);
    if (station.lines.length === 0) issues.push(`${station.name} is not attached to a line`);
  }

  return issues;
}

/** Distance between two consecutive stations on a line, in metres. */
export function interStationDistance(line: MetroLine, fromIndex: number, toIndex: number): number {
  const a = line.route.stationS[fromIndex];
  const b = line.route.stationS[toIndex];
  if (a === undefined || b === undefined) return 0;
  return Math.abs(b - a);
}
