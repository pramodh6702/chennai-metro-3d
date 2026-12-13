import { describe, expect, it } from "vitest";
import { COASTLINE, LANDMARKS, coastLonAt } from "@/data/landmarks";
import { STATIONS } from "@/data/lines";
import { isWithinChennaiBounds } from "@/lib/geo";

describe("landmark data", () => {
  it("keeps unique ids and real Chennai names", () => {
    expect(LANDMARKS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(LANDMARKS.map((landmark) => landmark.id)).size).toBe(LANDMARKS.length);
    for (const landmark of LANDMARKS) {
      expect(landmark.name.length).toBeGreaterThan(2);
      expect(landmark.note.length).toBeGreaterThan(10);
      expect(landmark.heightM).toBeGreaterThan(0);
    }
    expect(LANDMARKS.map((landmark) => landmark.id)).toContain("kapaleeshwarar-temple");
    expect(LANDMARKS.map((landmark) => landmark.id)).toContain("marina-beach");
  });

  it("places every landmark inside the Chennai bounding box", () => {
    for (const landmark of LANDMARKS) {
      expect(isWithinChennaiBounds(landmark), `${landmark.name} is outside Chennai`).toBe(true);
    }
  });

  it("keeps the schematic coastline ordered north to south", () => {
    for (let i = 1; i < COASTLINE.length; i += 1) {
      const previous = COASTLINE[i - 1];
      const current = COASTLINE[i];
      if (!previous || !current) continue;
      expect(current.lat).toBeLessThan(previous.lat);
      expect(current.lon).toBeLessThan(previous.lon);
    }
    expect(coastLonAt(13.05)).toBeGreaterThan(80.27);
    expect(coastLonAt(13.05)).toBeLessThan(80.3);
  });

  it("puts every metro station west of the schematic shoreline", () => {
    for (const station of STATIONS) {
      expect(station.lon).toBeLessThan(coastLonAt(station.lat));
    }
  });
});
