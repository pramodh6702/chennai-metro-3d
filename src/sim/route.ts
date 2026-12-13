import { distance2D, type LocalPoint } from "@/lib/geo";

export interface Vec2 {
  x: number;
  z: number;
}

export interface RouteGeometry {
  lineId: string;
  /** Densely sampled centre line, in scene metres. */
  points: Vec2[];
  /** Cumulative distance at each sample, in metres. */
  cumulative: number[];
  /** Distance of each station from the start of the route, in metres. */
  stationS: number[];
  /** Total length in metres. */
  length: number;
  /** Sample spacing target used to build the route. */
  sampleSpacing: number;
}

export interface RouteSample {
  x: number;
  z: number;
  /** Heading in radians, measured from +X towards +Z. */
  heading: number;
  index: number;
}

const CENTRIPETAL_ALPHA = 0.5;

function knot(t: number, a: Vec2, b: Vec2): number {
  return t + Math.max(1e-6, Math.pow(distance2D(a, b), CENTRIPETAL_ALPHA));
}

/**
 * Centripetal Catmull-Rom interpolation (Barry-Goldman). Unlike the uniform
 * variant this cannot loop between unevenly spaced control points, which
 * matters because metro stations are not evenly spaced.
 */
function catmullRom(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const t0 = 0;
  const t1 = knot(t0, p0, p1);
  const t2 = knot(t1, p1, p2);
  const t3 = knot(t2, p2, p3);
  const tt = t1 + (t2 - t1) * t;

  const lerpPoint = (a: Vec2, b: Vec2, ta: number, tb: number): Vec2 => {
    const denominator = tb - ta;
    const w = denominator === 0 ? 0 : (tt - ta) / denominator;
    return { x: a.x + (b.x - a.x) * w, z: a.z + (b.z - a.z) * w };
  };

  const a1 = lerpPoint(p0, p1, t0, t1);
  const a2 = lerpPoint(p1, p2, t1, t2);
  const a3 = lerpPoint(p2, p3, t2, t3);
  const b1 = lerpPoint(a1, a2, t0, t2);
  const b2 = lerpPoint(a2, a3, t1, t3);
  return lerpPoint(b1, b2, t1, t2);
}

/**
 * Build a smooth, arc-length parameterised route through the supplied station
 * coordinates. Stations are guaranteed to land exactly on the sampled line.
 */
export function buildRouteGeometry(
  lineId: string,
  stationPoints: Vec2[],
  sampleSpacing = 4,
): RouteGeometry {
  if (stationPoints.length < 2) {
    throw new Error(`Line ${lineId} needs at least two stations to build a route`);
  }

  // Insert two shape points per inter-station segment. Smoothing through those
  // points keeps the alignment close to the published corridor while still
  // guaranteeing that the curve passes exactly through each station.
  const controls: { point: Vec2; stationIndex: number | null }[] = [];
  stationPoints.forEach((point, index) => {
    controls.push({ point, stationIndex: index });
    const next = stationPoints[index + 1];
    if (!next) return;
    for (const t of [1 / 3, 2 / 3]) {
      controls.push({
        point: { x: point.x + (next.x - point.x) * t, z: point.z + (next.z - point.z) * t },
        stationIndex: null,
      });
    }
  });

  const points: Vec2[] = [];
  const controlStart: number[] = [];

  const push = (point: Vec2) => {
    const last = points[points.length - 1];
    if (last && distance2D(last, point) < 1e-4) return;
    points.push({ x: point.x, z: point.z });
  };

  for (let segment = 0; segment < controls.length - 1; segment += 1) {
    const p1 = (controls[segment] as { point: Vec2 }).point;
    const p2 = (controls[segment + 1] as { point: Vec2 }).point;
    const p0 =
      segment === 0
        ? { x: 2 * p1.x - p2.x, z: 2 * p1.z - p2.z }
        : (controls[segment - 1] as { point: Vec2 }).point;
    const p3 =
      segment + 2 >= controls.length
        ? { x: 2 * p2.x - p1.x, z: 2 * p2.z - p1.z }
        : (controls[segment + 2] as { point: Vec2 }).point;

    push(p1);
    controlStart.push(points.length - 1);

    const segmentLength = distance2D(p1, p2);
    const steps = Math.max(2, Math.ceil(segmentLength / sampleSpacing));
    for (let step = 1; step < steps; step += 1) {
      push(catmullRom(p0, p1, p2, p3, step / steps));
    }
  }

  const lastControl = controls[controls.length - 1] as { point: Vec2 };
  push(lastControl.point);
  controlStart.push(points.length - 1);

  const cumulative: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += distance2D(points[i - 1] as Vec2, points[i] as Vec2);
    cumulative.push(total);
  }

  const stationS: number[] = [];
  controls.forEach((control, controlIndex) => {
    if (control.stationIndex === null) return;
    const sampleIndex = controlStart[controlIndex] ?? points.length - 1;
    stationS[control.stationIndex] = cumulative[sampleIndex] ?? total;
  });
  const lastStation = stationPoints.length - 1;
  stationS[lastStation] = total;

  return {
    lineId,
    points,
    cumulative,
    stationS,
    length: total,
    sampleSpacing,
  };
}

/** Binary search the sample index that straddles a distance. */
export function sampleAtDistance(route: RouteGeometry, distance: number): RouteSample {
  const clamped = Math.min(Math.max(distance, 0), route.length);
  const cumulative = route.cumulative;

  let low = 0;
  let high = cumulative.length - 1;
  while (low < high - 1) {
    const mid = (low + high) >> 1;
    if ((cumulative[mid] as number) <= clamped) low = mid;
    else high = mid;
  }

  const start = route.points[low] as Vec2;
  const end = route.points[high] as Vec2;
  const startS = cumulative[low] as number;
  const endS = cumulative[high] as number;
  const span = endS - startS;
  const t = span <= 1e-6 ? 0 : (clamped - startS) / span;

  return {
    x: start.x + (end.x - start.x) * t,
    z: start.z + (end.z - start.z) * t,
    heading: Math.atan2(end.z - start.z, end.x - start.x),
    index: low,
  };
}

/** Scenario-friendly helper: position at a distance, with an offset to the left/right. */
export function offsetSample(
  route: RouteGeometry,
  distance: number,
  lateralOffset: number,
): { x: number; z: number; heading: number } {
  const sample = sampleAtDistance(route, distance);
  const normalX = -Math.sin(sample.heading);
  const normalZ = Math.cos(sample.heading);
  return {
    x: sample.x + normalX * lateralOffset,
    z: sample.z + normalZ * lateralOffset,
    heading: sample.heading,
  };
}

/** Nearest point on the route to an arbitrary scene position. */
export function projectOntoRoute(
  route: RouteGeometry,
  position: LocalPoint,
): { distance: number; lateral: number } {
  let best = { distance: 0, lateral: Infinity };
  for (let i = 1; i < route.points.length; i += 1) {
    const a = route.points[i - 1] as Vec2;
    const b = route.points[i] as Vec2;
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lengthSq = abx * abx + abz * abz;
    const apx = position.x - a.x;
    const apz = position.z - a.z;
    const t = lengthSq <= 1e-9 ? 0 : Math.min(1, Math.max(0, (apx * abx + apz * abz) / lengthSq));
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const lateral = Math.hypot(position.x - px, position.z - pz);
    if (lateral < best.lateral) {
      best = {
        distance: (route.cumulative[i - 1] as number) + Math.sqrt(lengthSq) * t,
        lateral,
      };
    }
  }
  return best;
}
