import { stationGeo } from "@/data/lines";
import type { MetroStation } from "@/data/lines";
import { haversineMeters } from "@/lib/geo";

/**
 * Simulated Chennai Metro fare table. CMRL prices journeys by distance slab;
 * the exact rupee values are a simulation approximation and must not be used as
 * an official quote.
 */
export const FARE_SLABS = [
  { maxKm: 2, fare: 10 },
  { maxKm: 4, fare: 15 },
  { maxKm: 6, fare: 20 },
  { maxKm: 9, fare: 25 },
  { maxKm: 12, fare: 30 },
  { maxKm: 15, fare: 35 },
  { maxKm: 18, fare: 40 },
  { maxKm: 21, fare: 45 },
  { maxKm: Number.POSITIVE_INFINITY, fare: 50 },
] as const;

export function fareForDistance(distanceMeters: number): number {
  const km = Math.max(0, distanceMeters) / 1000;
  for (const slab of FARE_SLABS) {
    if (km <= slab.maxKm) return slab.fare;
  }
  return 50;
}

export interface JourneyLeg {
  lineId: string;
  stationIds: string[];
  distanceMeters: number;
}

export interface JourneyPlan {
  originId: string;
  destinationId: string;
  distanceMeters: number;
  fare: number;
  legs: JourneyLeg[];
  interchanges: string[];
}

export function straightLineDistance(from: MetroStation, to: MetroStation): number {
  return haversineMeters(stationGeo(from), stationGeo(to));
}

/** Deterministic FNV-1a hash, used for ticket codes and QR blocks. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function formatTicketCode(originId: string, destinationId: string, issuedAt: number): string {
  const hash = hashString(`${originId}|${destinationId}|${issuedAt}`);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  let value = hash;
  for (let i = 0; i < 8; i += 1) {
    code += alphabet[value % alphabet.length];
    value = Math.floor(value / alphabet.length);
  }
  return `CMRL-${code.slice(0, 4)}-${code.slice(4)}`;
}

export interface Ticket {
  code: string;
  originId: string;
  destinationId: string;
  fare: number;
  issuedAt: number;
  expiresAt: number;
  used: boolean;
  distanceMeters: number;
}

export const TICKET_VALIDITY_MS = 2 * 60 * 60 * 1000;

export function createTicket(
  plan: JourneyPlan,
  issuedAt = Date.now(),
): Ticket {
  return {
    code: formatTicketCode(plan.originId, plan.destinationId, issuedAt),
    originId: plan.originId,
    destinationId: plan.destinationId,
    fare: plan.fare,
    issuedAt,
    expiresAt: issuedAt + TICKET_VALIDITY_MS,
    used: false,
    distanceMeters: plan.distanceMeters,
  };
}

export type TicketValidation =
  | { ok: true }
  | { ok: false; reason: string };

export function validateTicketEntry(
  ticket: Ticket | null,
  stationId: string,
  now = Date.now(),
): TicketValidation {
  if (!ticket) return { ok: false, reason: "Buy a ticket before entering the gate" };
  if (ticket.used) return { ok: false, reason: "This ticket has already been used" };
  if (now > ticket.expiresAt) return { ok: false, reason: "This ticket has expired" };
  if (ticket.originId !== stationId) {
    return { ok: false, reason: "Ticket was issued for a different origin station" };
  }
  return { ok: true };
}

interface GraphEdge {
  to: string;
  lineId: string;
  distance: number;
}

interface GraphNode {
  stationId: string;
  lineId: string;
  distance: number;
  previous: GraphNode | null;
}

/**
 * Dijkstra over (station, line) pairs so the planner can report the line to
 * board at each leg and the interchange stations. Only stations with a current
 * passenger service are connected, so journeys never route through a station
 * that is still under construction.
 */
export interface PlannableLine {
  id: string;
  stations: { stationId: string }[];
  stops: number[];
  route: { stationS: number[] };
}

export function planJourney(
  originId: string,
  destinationId: string,
  lines: PlannableLine[],
): JourneyPlan | null {
  if (originId === destinationId) return null;

  const adjacency = new Map<string, GraphEdge[]>();
  const nodeKey = (stationId: string, lineId: string) => `${stationId}::${lineId}`;

  const addEdge = (from: string, to: string, lineId: string, distance: number) => {
    const key = nodeKey(from, lineId);
    const list = adjacency.get(key) ?? [];
    list.push({ to, lineId, distance });
    adjacency.set(key, list);
  };

  for (const line of lines) {
    for (let i = 1; i < line.stops.length; i += 1) {
      const previousIndex = line.stops[i - 1];
      const currentIndex = line.stops[i];
      if (previousIndex === undefined || currentIndex === undefined) continue;
      const a = line.stations[previousIndex];
      const b = line.stations[currentIndex];
      if (!a || !b) continue;
      const sa = line.route.stationS[previousIndex] ?? 0;
      const sb = line.route.stationS[currentIndex] ?? 0;
      const distance = Math.abs(sb - sa);
      if (distance <= 0) continue;
      addEdge(a.stationId, b.stationId, line.id, distance);
      addEdge(b.stationId, a.stationId, line.id, distance);
    }
  }

  const queue: GraphNode[] = [];
  const best = new Map<string, number>();
  const starts: GraphNode[] = [];
  for (const [key] of adjacency) {
    if (key.startsWith(`${originId}::`)) {
      const node: GraphNode = {
        stationId: originId,
        lineId: key.split("::")[1] as string,
        distance: 0,
        previous: null,
      };
      queue.push(node);
      best.set(key, 0);
      starts.push(node);
    }
  }

  // Allow walking between platforms at the origin without a line change fare.
  if (starts.length === 0) return null;

  let destinationNode: GraphNode | null = null;

  while (queue.length > 0) {
    queue.sort((a, b) => a.distance - b.distance);
    const current = queue.shift() as GraphNode;
    const key = nodeKey(current.stationId, current.lineId);
    if ((best.get(key) ?? Infinity) < current.distance) continue;

    if (current.stationId === destinationId) {
      destinationNode = current;
      break;
    }

    const edges = adjacency.get(key) ?? [];

    // Transfer to another line at the same station (penalty models the walk).
    for (const [otherKey] of adjacency) {
      if (!otherKey.startsWith(`${current.stationId}::`)) continue;
      const otherLine = otherKey.split("::")[1] as string;
      if (otherLine === current.lineId) continue;
      const transferDistance = current.distance + 90;
      if (transferDistance < (best.get(otherKey) ?? Infinity)) {
        best.set(otherKey, transferDistance);
        queue.push({
          stationId: current.stationId,
          lineId: otherLine,
          distance: transferDistance,
          previous: current,
        });
      }
    }

    for (const edge of edges) {
      const nextKey = nodeKey(edge.to, edge.lineId);
      const nextDistance = current.distance + edge.distance;
      if (nextDistance < (best.get(nextKey) ?? Infinity)) {
        best.set(nextKey, nextDistance);
        queue.push({
          stationId: edge.to,
          lineId: edge.lineId,
          distance: nextDistance,
          previous: current,
        });
      }
    }
  }

  if (!destinationNode) return null;

  const chain: GraphNode[] = [];
  let node: GraphNode | null = destinationNode;
  while (node) {
    chain.unshift(node);
    node = node.previous;
  }

  const legs: JourneyLeg[] = [];
  const interchanges: string[] = [];
  let total = 0;

  for (let i = 1; i < chain.length; i += 1) {
    const previousStep = chain[i - 1] as GraphNode;
    const step = chain[i] as GraphNode;
    const stepDistance = step.distance - previousStep.distance;

    if (previousStep.lineId !== step.lineId) {
      interchanges.push(step.stationId);
      legs.push({
        lineId: step.lineId,
        stationIds: [step.stationId],
        distanceMeters: 0,
      });
      continue;
    }

    total += stepDistance;
    const lastLeg = legs[legs.length - 1];
    if (lastLeg && lastLeg.lineId === step.lineId) {
      lastLeg.stationIds.push(step.stationId);
      lastLeg.distanceMeters += stepDistance;
    } else {
      legs.push({
        lineId: step.lineId,
        stationIds: [previousStep.stationId, step.stationId],
        distanceMeters: stepDistance,
      });
    }
  }

  return {
    originId,
    destinationId,
    distanceMeters: total,
    fare: fareForDistance(total),
    legs,
    interchanges,
  };
}
