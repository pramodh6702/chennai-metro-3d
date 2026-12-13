import { describe, expect, it } from "vitest";
import {
  buildRouteGeometry,
  offsetSample,
  projectOntoRoute,
  sampleAtDistance,
} from "@/sim/route";
import { projectToScene, unprojectFromScene, CITY_ORIGIN, haversineMeters } from "@/lib/geo";
import { getLine } from "@/data/lines";

const square = [
  { x: 0, z: 0 },
  { x: 1000, z: 0 },
  { x: 1000, z: 1000 },
  { x: 2000, z: 1000 },
];

describe("geo projection", () => {
  it("round-trips WGS84 coordinates through the scene projection", () => {
    const point = { lat: 13.0827, lon: 80.2707 };
    const local = projectToScene(point);
    const back = unprojectFromScene(local);
    expect(back.lat).toBeCloseTo(point.lat, 9);
    expect(back.lon).toBeCloseTo(point.lon, 9);
    expect(haversineMeters(point, CITY_ORIGIN)).toBeGreaterThan(1000);
  });

  it("keeps north pointing towards -Z", () => {
    const north = projectToScene({ lat: CITY_ORIGIN.lat + 0.01, lon: CITY_ORIGIN.lon });
    expect(north.z).toBeLessThan(0);
    expect(Math.abs(north.x)).toBeLessThan(0.001);
  });
});

describe("route geometry", () => {
  it("builds a monotonically increasing arc-length table", () => {
    const route = buildRouteGeometry("test", square, 10);
    expect(route.length).toBeGreaterThan(2900);
    expect(route.length).toBeLessThan(3300);
    for (let i = 1; i < route.cumulative.length; i += 1) {
      expect(route.cumulative[i] as number).toBeGreaterThan(route.cumulative[i - 1] as number);
    }
    expect(route.stationS).toHaveLength(4);
    for (let i = 1; i < route.stationS.length; i += 1) {
      expect(route.stationS[i] as number).toBeGreaterThan(route.stationS[i - 1] as number);
    }
  });

  it("passes exactly through every station coordinate", () => {
    const route = buildRouteGeometry("test", square, 5);
    route.stationS.forEach((distance, index) => {
      const sample = sampleAtDistance(route, distance);
      const expected = square[index] as { x: number; z: number };
      expect(Math.hypot(sample.x - expected.x, sample.z - expected.z)).toBeLessThan(0.75);
    });
  });

  it("samples the ends of the route", () => {
    const route = buildRouteGeometry("test", square, 10);
    const start = sampleAtDistance(route, 0);
    const end = sampleAtDistance(route, route.length);
    expect(start.x).toBeCloseTo(0, 3);
    expect(start.z).toBeCloseTo(0, 3);
    expect(end.x).toBeCloseTo(2000, 3);
    expect(end.z).toBeCloseTo(1000, 3);
  });

  it("keeps the train on the track when offsetting to the platform", () => {
    const route = buildRouteGeometry("test", square, 10);
    const centre = sampleAtDistance(route, 500);
    const platform = offsetSample(route, 500, 5);
    expect(Math.hypot(platform.x - centre.x, platform.z - centre.z)).toBeCloseTo(5, 3);
  });

  it("projects arbitrary points back onto the route", () => {
    const route = buildRouteGeometry("test", square, 10);
    const projected = projectOntoRoute(route, { x: 500, z: 25 });
    expect(projected.distance).toBeGreaterThan(480);
    expect(projected.distance).toBeLessThan(520);
    expect(projected.lateral).toBeCloseTo(25, 0);
  });

  it("builds every real line so that consecutive stations are ordered", () => {
    for (const line of [getLine("blue"), getLine("green"), getLine("yellow")]) {
      for (let i = 1; i < line.route.stationS.length; i += 1) {
        expect(line.route.stationS[i] as number).toBeGreaterThan(line.route.stationS[i - 1] as number);
      }
    }
  });
});
