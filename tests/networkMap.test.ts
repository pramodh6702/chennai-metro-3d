import { describe, expect, it } from "vitest";
import { LINES, type LineId, type MetroLine } from "@/data/lines";
import { projectToScene } from "@/lib/geo";
import { buildNetworkMap } from "@/sim/networkMap";

function syntheticLine(
  id: LineId,
  stations: { id: string; lat: number; lon: number; status?: "operational" | "under-construction" }[],
): MetroLine {
  return {
    id,
    number: 1,
    name: id,
    color: "#ffffff",
    status: "operational",
    opened: "2000",
    corridor: "test",
    lengthKm: 1,
    maxSpeedKph: 80,
    deckHeight: 9,
    stations: stations.map((station, index) => ({
      stationId: station.id,
      name: station.id,
      shortName: station.id,
      lat: station.lat,
      lon: station.lon,
      layout: "elevated" as const,
      status: station.status ?? "operational",
      coordinateSource: "wikipedia" as const,
      index,
    })),
    serviceRange: { start: 0, end: stations.length - 1 },
    stops: stations.map((_, index) => index),
    route: { lineId: id, points: [], cumulative: [], stationS: [], length: 0, sampleSpacing: 1 },
  };
}

describe("network map layout", () => {
  it("keeps every real station inside the unit square", () => {
    const model = buildNetworkMap(LINES);
    for (const line of model.lines) {
      for (const point of line.points) {
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(1);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThanOrEqual(1);
      }
    }
    for (const station of model.stations) {
      expect(station.x).toBeGreaterThanOrEqual(0);
      expect(station.x).toBeLessThanOrEqual(1);
      expect(station.y).toBeGreaterThanOrEqual(0);
      expect(station.y).toBeLessThanOrEqual(1);
    }
  });

  it("gives a shared station the same position on every line", () => {
    const model = buildNetworkMap(LINES);
    const seen = new Map<string, { x: number; y: number }>();
    for (const line of model.lines) {
      line.points.forEach((point, index) => {
        const source = LINES.find((entry) => entry.id === line.id)?.stations[index];
        if (!source) return;
        const previous = seen.get(source.stationId);
        if (previous) {
          expect(point.x).toBeCloseTo(previous.x, 9);
          expect(point.y).toBeCloseTo(previous.y, 9);
        } else {
          seen.set(source.stationId, point);
        }
      });
    }
    expect(seen.size).toBeGreaterThan(50);
  });

  it("flags exactly the multi-line stations as interchanges", () => {
    const model = buildNetworkMap(LINES);
    for (const station of model.stations) {
      expect(station.interchange).toBe(station.lineIds.length > 1);
    }
    expect(model.stations.filter((station) => station.interchange).length).toBeGreaterThan(5);
    expect(model.stations.find((station) => station.stationId === "central")?.interchange).toBe(true);
  });

  it("preserves the aspect ratio of the geographic extent", () => {
    // One line running north and one running east from the same origin.
    const vertical = syntheticLine("blue", [
      { id: "a", lat: 13.0, lon: 80.2 },
      { id: "b", lat: 13.05, lon: 80.2 },
    ]);
    const horizontal = syntheticLine("green", [
      { id: "a", lat: 13.0, lon: 80.2 },
      { id: "c", lat: 13.0, lon: 80.25 },
    ]);
    const model = buildNetworkMap([vertical, horizontal]);

    const origin = projectToScene({ lat: 13.0, lon: 80.2 });
    const north = projectToScene({ lat: 13.05, lon: 80.2 });
    const east = projectToScene({ lat: 13.0, lon: 80.25 });
    const expected = Math.abs(east.x - origin.x) / Math.abs(north.z - origin.z);

    expect(model.aspect).toBeCloseTo(expected, 3);
  });

  it("is deterministic and does not mutate its input", () => {
    const before = JSON.stringify(LINES.map((line) => line.stations.map((s) => s.stationId)));
    const first = buildNetworkMap(LINES);
    const second = buildNetworkMap(LINES);
    expect(first).toEqual(second);
    expect(JSON.stringify(LINES.map((line) => line.stations.map((s) => s.stationId)))).toBe(before);
  });

  it("handles an empty network", () => {
    expect(buildNetworkMap([])).toEqual({ lines: [], stations: [], aspect: 1 });
  });
});
