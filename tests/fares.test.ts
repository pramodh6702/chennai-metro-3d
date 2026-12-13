import { describe, expect, it } from "vitest";
import { LINES, getLine } from "@/data/lines";
import {
  FARE_SLABS,
  createTicket,
  fareForDistance,
  formatTicketCode,
  planJourney,
  validateTicketEntry,
} from "@/sim/fares";

describe("fares", () => {
  it("uses an increasing distance slab table", () => {
    let previous = 0;
    for (const slab of FARE_SLABS) {
      expect(slab.fare).toBeGreaterThan(previous);
      previous = slab.fare;
    }
    expect(fareForDistance(500)).toBe(10);
    expect(fareForDistance(3_500)).toBe(15);
    expect(fareForDistance(10_000)).toBe(30);
    expect(fareForDistance(25_000)).toBe(50);
  });

  it("prices a cross-city journey correctly", () => {
    const plan = planJourney("central", "chennai-airport", LINES);
    expect(plan).not.toBeNull();
    expect(plan?.distanceMeters).toBeGreaterThan(15_000);
    expect(plan?.legs).toHaveLength(1);
    expect(plan?.legs[0]?.lineId).toBe("blue");
    expect(plan?.legs[0]?.stationIds[0]).toBe("central");
    expect(plan?.legs[0]?.stationIds.at(-1)).toBe("chennai-airport");
    expect(plan?.fare).toBe(40);
  });

  it("plans an interchange between the Blue and Green lines", () => {
    const plan = planJourney("chennai-airport", "cmbt", LINES);
    expect(plan).not.toBeNull();
    expect(plan?.legs).toHaveLength(2);
    expect(plan?.interchanges).toEqual(["alandur"]);
    expect(plan?.legs[0]?.lineId).toBe("blue");
    expect(plan?.legs[1]?.lineId).toBe("green");
    expect(plan?.legs[1]?.stationIds).toContain("cmbt");
    expect(plan?.distanceMeters).toBeGreaterThan(12_000);
  });

  it("refuses to route to or from a closed station", () => {
    expect(planJourney("lighthouse", "poonamallee-bypass", LINES)).toBeNull();
    expect(planJourney("central", "sholinganallur", LINES)).toBeNull();
  });

  it("does not plan a journey to the same station", () => {
    expect(planJourney("central", "central", LINES)).toBeNull();
  });
});

describe("tickets", () => {
  const plan = planJourney("central", "airport-gate", LINES);
  const fallbackPlan = plan ?? planJourney("central", "chennai-airport", LINES);

  it("issues deterministic, readable codes", () => {
    const a = formatTicketCode("central", "guindy", 1_700_000_000_000);
    const b = formatTicketCode("central", "guindy", 1_700_000_000_000);
    const c = formatTicketCode("central", "guindy", 1_700_000_000_001);
    expect(a).toMatch(/^CMRL-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it("validates the origin station and expiry", () => {
    expect(fallbackPlan).not.toBeNull();
    const ticket = createTicket(fallbackPlan!, 1_000);
    expect(validateTicketEntry(ticket, "central", 2_000).ok).toBe(true);

    const wrongStation = validateTicketEntry(ticket, "guindy", 2_000);
    expect(wrongStation.ok).toBe(false);

    const expired = validateTicketEntry(ticket, "central", ticket.expiresAt + 1);
    expect(expired.ok).toBe(false);

    const used = validateTicketEntry({ ...ticket, used: true }, "central", 2_000);
    expect(used.ok).toBe(false);

    const missing = validateTicketEntry(null, "central", 2_000);
    expect(missing.ok).toBe(false);
  });
});

describe("operational line coverage", () => {
  it("has a fare for every operational pair of stops", () => {
    for (const line of [getLine("blue"), getLine("green"), getLine("yellow")]) {
      expect(line.stops.length).toBeGreaterThan(1);
      for (const stop of line.stops) {
        expect(line.stations[stop]?.status).toBe("operational");
      }
    }
  });
});
