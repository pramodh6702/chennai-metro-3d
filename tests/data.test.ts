import { describe, expect, it } from "vitest";
import {
  INTERCHANGES,
  LINES,
  LINE_BY_ID,
  STATIONS,
  getLine,
  validateMetroData,
} from "@/data/lines";
import { isWithinChennaiBounds } from "@/lib/geo";

describe("Chennai Metro network data", () => {
  it("models all five lines", () => {
    expect(LINES).toHaveLength(5);
    expect(LINES.map((line) => line.id).sort()).toEqual(["blue", "green", "purple", "red", "yellow"]);
    expect(LINES.map((line) => line.number).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("distinguishes operational, partial and under-construction corridors", () => {
    expect(LINE_BY_ID.blue.status).toBe("operational");
    expect(LINE_BY_ID.green.status).toBe("operational");
    expect(LINE_BY_ID.yellow.status).toBe("partially-operational");
    expect(LINE_BY_ID.purple.status).toBe("under-construction");
    expect(LINE_BY_ID.red.status).toBe("under-construction");
    expect(LINE_BY_ID.purple.serviceRange).toBeNull();
    expect(LINE_BY_ID.red.stops).toHaveLength(0);
  });

  it("keeps the published station order on the operational lines", () => {
    const blue = getLine("blue");
    expect(blue.stations[0]?.stationId).toBe("wimco-nagar-depot");
    expect(blue.stations.at(-1)?.stationId).toBe("chennai-airport");
    expect(blue.stations).toHaveLength(26);

    const green = getLine("green");
    expect(green.stations[0]?.stationId).toBe("central");
    expect(green.stations.at(-1)?.stationId).toBe("st-thomas-mount");
    expect(green.stations).toHaveLength(17);

    const yellow = getLine("yellow");
    expect(yellow.stations).toHaveLength(27);
    expect(yellow.stations[0]?.stationId).toBe("lighthouse");
    expect(yellow.stations.at(-1)?.stationId).toBe("poonamallee-bypass");
  });

  it("only stops at operational platforms on the partially open Yellow Line", () => {
    const yellow = getLine("yellow");
    const stops = yellow.stops.map((index) => yellow.stations[index]?.stationId);
    expect(stops).toContain("poonamallee-bypass");
    expect(stops).toContain("porur-junction");
    expect(stops).not.toContain("vadapalani");
    expect(stops).not.toContain("saligramam");
    expect(stops).not.toContain("lighthouse");
    expect(yellow.serviceRange).toEqual({ start: 17, end: 26 });
  });

  it("records the real interchanges between lines", () => {
    const alandur = STATIONS.find((station) => station.id === "alandur");
    expect(alandur?.lines.sort()).toEqual(["blue", "green", "red"]);

    const central = STATIONS.find((station) => station.id === "central");
    expect(central?.lines.sort()).toEqual(["blue", "green"]);

    const vadapalani = STATIONS.find((station) => station.id === "vadapalani");
    expect(vadapalani?.lines.sort()).toEqual(["green", "yellow"]);

    expect(INTERCHANGES.length).toBeGreaterThanOrEqual(10);
  });

  it("places every station inside the Chennai bounding box", () => {
    for (const station of STATIONS) {
      expect(isWithinChennaiBounds(station), `${station.name} is outside Chennai`).toBe(true);
    }
  });

  it("has no structural data problems", () => {
    expect(validateMetroData()).toEqual([]);
  });

  it("keeps Tamil names for the busiest stations", () => {
    expect(LINE_BY_ID.blue.stations.find((s) => s.stationId === "central")?.nameTa).toContain("சென்ட்ரல்");
    expect(LINE_BY_ID.blue.stations.find((s) => s.stationId === "alandur")?.nameTa).toBe(
      "அறிஞர் அண்ணா ஆலந்தூர்",
    );
    expect(LINE_BY_ID.green.stations.find((s) => s.stationId === "egmore")?.nameTa).toBe("எழும்பூர்");
  });

  it("reports plausible route lengths", () => {
    for (const line of LINES) {
      const ratio = line.route.length / (line.lengthKm * 1000);
      expect(ratio, `${line.name} route/length ratio`).toBeGreaterThan(0.55);
      expect(ratio, `${line.name} route/length ratio`).toBeLessThan(1.75);
    }
  });
});
