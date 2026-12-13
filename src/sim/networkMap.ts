import { projectToScene } from "@/lib/geo";
import type { LineId, MetroLine, StationStatus } from "@/data/lines";

export interface NormalisedPoint {
  /** 0..1 across the geographic extent (0 = west). */
  x: number;
  /** 0..1 across the geographic extent (0 = north, SVG-ready). */
  y: number;
}

export interface NetworkMapLine {
  id: LineId;
  name: string;
  color: string;
  /** Station polyline in route order, normalised. */
  points: NormalisedPoint[];
  /** First/last index currently in passenger service, if any. */
  serviceRange: { start: number; end: number } | null;
}

export interface NetworkMapStation extends NormalisedPoint {
  stationId: string;
  name: string;
  status: StationStatus;
  interchange: boolean;
  lineIds: LineId[];
}

export interface NetworkMapModel {
  lines: NetworkMapLine[];
  stations: NetworkMapStation[];
  /** Width / height of the used part of the normalised square. */
  aspect: number;
}

/**
 * Project every station with the same WGS84 transform as the 3D scene, then
 * normalise all points into a unit square. The same station therefore lands on
 * the same pixel on every line, north stays up and relative distances are
 * preserved (one uniform scale for both axes).
 */
export function buildNetworkMap(lines: MetroLine[]): NetworkMapModel {
  const projected = lines.map((line) =>
    line.stations.map((station) => {
      const point = projectToScene({ lat: station.lat, lon: station.lon });
      // Scene z grows south, SVG y grows down: they share a direction.
      return { stationId: station.stationId, name: station.shortName, status: station.status, x: point.x, y: point.z };
    }),
  );

  const all = projected.flat();
  if (all.length === 0) return { lines: [], stations: [], aspect: 1 };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of all) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const span = Math.max(spanX, spanY, 1e-9);
  // Centre the shorter axis so the drawing sits in the middle of the square.
  const offsetX = (span - spanX) / 2;
  const offsetY = (span - spanY) / 2;

  const normalise = (point: { x: number; y: number }): NormalisedPoint => ({
    x: (point.x - minX + offsetX) / span,
    y: (point.y - minY + offsetY) / span,
  });

  const stationInfo = new Map<
    string,
    { name: string; status: StationStatus; lineIds: LineId[] }
  >();
  lines.forEach((line) => {
    for (const station of line.stations) {
      const existing = stationInfo.get(station.stationId);
      if (existing) {
        if (!existing.lineIds.includes(line.id)) existing.lineIds.push(line.id);
        if (station.status === "operational") existing.status = "operational";
      } else {
        stationInfo.set(station.stationId, {
          name: station.shortName,
          status: station.status,
          lineIds: [line.id],
        });
      }
    }
  });

  const stations: NetworkMapStation[] = [...stationInfo.entries()].map(([stationId, info]) => {
    const first = all.find((point) => point.stationId === stationId);
    const position = first ? normalise(first) : { x: 0.5, y: 0.5 };
    return {
      stationId,
      name: info.name,
      status: info.status,
      interchange: info.lineIds.length > 1,
      lineIds: info.lineIds,
      ...position,
    };
  });

  return {
    lines: lines.map((line, index) => ({
      id: line.id,
      name: line.name,
      color: line.color,
      points: (projected[index] ?? []).map(normalise),
      serviceRange: line.serviceRange,
    })),
    stations,
    aspect: spanY > 0 ? spanX / spanY : 1,
  };
}
