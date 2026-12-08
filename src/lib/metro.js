import rawData from '../data/metro.json';

export const ORIGIN = rawData.meta.origin;

const LAT_M = 110574;
const LON_M = 111320 * Math.cos((ORIGIN.latitude * Math.PI) / 180);

/** Project latitude/longitude to local metres (x east, z south). */
export function project(latitude, longitude) {
  return {
    x: (longitude - ORIGIN.longitude) * LON_M,
    z: -(latitude - ORIGIN.latitude) * LAT_M,
  };
}

export function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const la1 = (a.latitude * Math.PI) / 180;
  const la2 = (b.latitude * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const LINES = rawData.lines;
export const LINE_BY_ID = new Map(LINES.map((l) => [l.id, l]));

export const ROUTES = rawData.routes || [];
export const SIMULATOR = rawData.simulator || {};

export const STATIONS = rawData.stations.map((s) => ({
  ...s,
  ...project(s.latitude, s.longitude),
  lineNames: (s.lines || []).map((id) => LINE_BY_ID.get(id)?.name ?? id),
}));

// Previous/next station + sequence position on each serving line.
{
  const byId = new Map(STATIONS.map((s) => [s.id, s]));
  for (const station of STATIONS) {
    station.lineInfo = {};
    for (const lineId of station.lines || []) {
      const line = LINE_BY_ID.get(lineId);
      if (!line) continue;
      const idx = line.stationIds.indexOf(station.id);
      station.lineInfo[lineId] = {
        index: idx,
        count: line.stationIds.length,
        prevId: idx > 0 ? line.stationIds[idx - 1] : null,
        nextId: idx < line.stationIds.length - 1 ? line.stationIds[idx + 1] : null,
        prevName: idx > 0 ? byId.get(line.stationIds[idx - 1])?.name ?? null : null,
        nextName:
          idx < line.stationIds.length - 1
            ? byId.get(line.stationIds[idx + 1])?.name ?? null
            : null,
      };
    }
  }
}

// Extra search aliases (commonly used names/abbreviations; stations
// themselves are never invented — these only aid search).
const EXTRA_ALIASES = {
  central: ['Chennai Central', 'MGR Central', 'Puratchi Thalaivar Dr M G Ramachandran Central'],
  cmbt: ['Chennai MGR Bus Terminus', 'Koyambedu Bus Stand'],
  'chennai-international-airport': ['Chennai Airport', 'Airport Metro'],
  'ag-dms': ['AG-DMS', 'Anna Salai'],
  'st-thomas-mount': ['Parangimalai', 'St Thomas Mount'],
  elcot: ['Elcot Park', 'ELCOT SEZ'],
  'sipcot-1': ['SIPCOT I', 'Siruseri SIPCOT'],
  'sipcot-2': ['SIPCOT II', 'Siruseri SIPCOT'],
  'chennai-trade-centre': ['Trade Centre', 'Nandambakkam'],
  'classical-tamil-institute': ['Classical Tamil Institute', 'CTI'],
};
export function stationAliases(station) {
  return [...(station.altNames || []), ...(EXTRA_ALIASES[station.id] || [])];
}

export const STATION_BY_ID = new Map(STATIONS.map((s) => [s.id, s]));

export const STATUS_LABEL = {
  operational: 'Operational',
  partial: 'Partially operational',
  under_construction: 'Under construction',
};

export const statusLabel = (s) => STATUS_LABEL[s] ?? s;
export const isOpen = (s) => s === 'operational' || s === 'partial';

export const TYPE_HEIGHT = { elevated: 13, ground: 2, underground: 1 };
export const stationHeight = (s) => TYPE_HEIGHT[s?.type] ?? 2;

export const STATS = {
  stations: STATIONS.length,
  lines: LINES.length,
  operationalLines: LINES.filter((l) => l.status === 'operational').length,
  openLines: LINES.filter((l) => isOpen(l.status)).length,
  interchangeCount: STATIONS.filter((s) => s.interchange).length,
  routeKm: LINES.reduce((sum, l) => sum + (l.lengthKm || 0), 0),
  operationalStations: STATIONS.filter((s) => s.status === 'operational' && s.service !== 'pass').length,
  servedStations: STATIONS.filter((s) => s.service !== 'pass').length,
};

/* Fares: distance-band slabs imported from upstream routes.json.
   The slabs themselves are marked "approximate" upstream (CMRL's own
   fare page could not be retrieved by that project); the 20% digital
   discount is reported as verified there. We surface that status. */
const fareRoute = ROUTES.find((r) => r.id === 'line-4-poonamallee-vadapalani') || ROUTES[0];
export const FARE_INFO = fareRoute?.fares
  ? {
      currency: fareRoute.fares.currency,
      min: fareRoute.fares.min,
      max: fareRoute.fares.max,
      slabs: fareRoute.fares.bands?.slabs || [],
      bandsStatus: fareRoute.fares.bands?.status || 'approximate',
      bandsNote: fareRoute.fares.bands?.note || null,
      digitalDiscountPercent: fareRoute.fares.digitalDiscount?.percent ?? 20,
      digitalDiscountStatus: fareRoute.fares.digitalDiscount?.status || null,
      digitalDiscountNote: fareRoute.fares.digitalDiscount?.appliesTo || null,
    }
  : null;

export function fareForDistance(km) {
  if (!FARE_INFO || !Number.isFinite(km)) return null;
  const slab = FARE_INFO.slabs.find((s) => s.upToKm == null || km <= s.upToKm) || FARE_INFO.slabs[FARE_INFO.slabs.length - 1];
  if (!slab) return null;
  const fare = slab.fare;
  const digitalFare = Math.round(fare * (1 - FARE_INFO.digitalDiscountPercent / 100));
  return { fare, digitalFare, upToKm: slab.upToKm, status: FARE_INFO.bandsStatus };
}

/* ------------------------------------------------------------------ graph */
/** Adjacency: stationId -> [{ to, lineId, km }] */
const graph = new Map();
function addEdge(a, b, lineId, km) {
  if (!graph.has(a)) graph.set(a, []);
  graph.get(a).push({ to: b, lineId, km });
}
for (const line of LINES) {
  for (let i = 0; i < line.stationIds.length - 1; i += 1) {
    const a = STATION_BY_ID.get(line.stationIds[i]);
    const b = STATION_BY_ID.get(line.stationIds[i + 1]);
    if (!a || !b) continue;
    const km = haversineKm(a, b);
    addEdge(a.id, b.id, line.id, km);
    addEdge(b.id, a.id, line.id, km);
  }
}

/** Dijkstra shortest path. Returns { stationIds, edges, distanceKm } or null. */
export function findJourney(fromId, toId) {
  if (!STATION_BY_ID.has(fromId) || !STATION_BY_ID.has(toId)) return null;
  if (fromId === toId) {
    return { stationIds: [fromId], edges: [], distanceKm: 0, legs: [] };
  }
  const dist = new Map([[fromId, 0]]);
  const prev = new Map(); // id -> { from, lineId, km }
  const visited = new Set();
  // Small graph (144 nodes): simple priority via repeated min scan is plenty.
  for (;;) {
    let current = null;
    let best = Infinity;
    for (const [id, d] of dist) {
      if (!visited.has(id) && d < best) {
        best = d;
        current = id;
      }
    }
    if (current === null) break;
    if (current === toId) break;
    visited.add(current);
    for (const e of graph.get(current) ?? []) {
      const nd = best + e.km;
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, { from: current, lineId: e.lineId, km: e.km });
      }
    }
  }
  if (!prev.has(toId) && toId !== fromId) return null;

  const stationIds = [toId];
  const edges = [];
  let cursor = toId;
  while (cursor !== fromId) {
    const p = prev.get(cursor);
    if (!p) return null;
    edges.unshift({ from: p.from, to: cursor, lineId: p.lineId, km: p.km });
    stationIds.unshift(p.from);
    cursor = p.from;
  }

  // Group consecutive edges on the same line into legs.
  const legs = [];
  for (const e of edges) {
    const last = legs[legs.length - 1];
    if (last && last.lineId === e.lineId) {
      last.stationIds.push(e.to);
      last.km += e.km;
    } else {
      legs.push({ lineId: e.lineId, stationIds: [e.from, e.to], km: e.km });
    }
  }
  return { stationIds, edges, distanceKm: dist.get(toId) ?? 0, legs };
}

export function estimateJourney(journey) {
  if (!journey) return null;
  const stops = journey.edges.length;
  const transfers = Math.max(0, journey.legs.length - 1);
  const minutes = (journey.distanceKm / 38) * 60 + stops * 0.45 + transfers * 3;
  return { stops, transfers, minutes: Math.round(minutes) };
}

/* ------------------------------------------------------- simulator routes */
export const ROUTE_LINE_LOCAL = {
  'line-1': 'blue',
  'line-2': 'green',
  'line-3': 'purple',
  'line-4': 'yellow',
  'line-5': 'red',
};
export const ROUTE_BY_ID = new Map(ROUTES.map((r) => [r.id, r]));

/**
 * Build a simulator journey along one upstream route between two stations.
 * Distances are measured along the modelled track alignment (nearest point
 * on the polyline per station), in journey-local metres from the origin.
 * Speed sections (Line 4) are converted to journey-local intervals.
 */
export function buildRouteJourney(routeId, fromId, toId) {
  const route = ROUTE_BY_ID.get(routeId);
  if (!route) return null;
  const localLineId = ROUTE_LINE_LOCAL[route.line];
  const line = LINE_BY_ID.get(localLineId);
  if (!line) return null;

  const fromIdx = route.stationIds.indexOf(fromId);
  const toIdx = route.stationIds.indexOf(toId);
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return null;
  const dir = toIdx > fromIdx ? 1 : -1;
  const sliceIds = route.stationIds.slice(Math.min(fromIdx, toIdx), Math.max(fromIdx, toIdx) + 1);
  if (dir < 0) sliceIds.reverse();

  // Flattened track polyline (projected metres) + cumulative distances.
  const pts = [];
  for (const seg of line.track || []) {
    for (const [lat, lon] of seg.pts) {
      const p = project(lat, lon);
      if (!pts.length || Math.hypot(p.x - pts[pts.length - 1].x, p.z - pts[pts.length - 1].z) > 1) {
        pts.push(p);
      }
    }
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  }
  const absDistOf = (station) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < pts.length; i += 1) {
      const d = (pts[i].x - station.x) ** 2 + (pts[i].z - station.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = cum[i];
      }
    }
    return best;
  };

  const startAbs = absDistOf(STATION_BY_ID.get(fromId));
  const preview = route.status !== 'open';
  const stations = sliceIds.map((id) => {
    const st = STATION_BY_ID.get(id);
    const abs = absDistOf(st);
    return {
      id,
      name: st?.name ?? id,
      tamil: st?.tamil ?? null,
      abs,
      localM: Math.abs(abs - startAbs),
      service: st?.service || 'stop',
      // Under-construction preview routes stop everywhere (upstream behaviour).
      stop: preview || st?.service !== 'pass',
    };
  });
  stations.sort((a, b) => a.localM - b.localM);
  stations.forEach((s, i) => {
    s.localM = i === 0 ? 0 : s.localM;
  });
  const totalM = stations[stations.length - 1].localM;

  // Speed-section intervals in journey-local metres (Line 4 sections).
  const limits = [];
  for (const sec of SIMULATOR.sections || []) {
    const a = STATION_BY_ID.get(sec.from);
    const b = STATION_BY_ID.get(sec.to);
    if (!a || !b) continue;
    // Only apply sections whose stations lie inside this journey's span.
    const loAbs = Math.min(startAbs, startAbs + dir * totalM);
    const hiAbs = Math.max(startAbs, startAbs + dir * totalM);
    const aAbs = absDistOf(a);
    const bAbs = absDistOf(b);
    const sLo = Math.max(0, Math.min(Math.abs(aAbs - startAbs), Math.abs(bAbs - startAbs)));
    const sHi = Math.min(totalM, Math.max(Math.abs(aAbs - startAbs), Math.abs(bAbs - startAbs)));
    if (sHi > sLo && aAbs >= loAbs - 1 && bAbs <= hiAbs + 1) {
      limits.push({ fromM: sLo, toM: sHi, maxKmh: sec.maxSpeedKmh });
    } else if (route.line === 'line-4' && aAbs >= loAbs - 1 && aAbs <= hiAbs + 1) {
      limits.push({ fromM: sLo, toM: sHi, maxKmh: sec.maxSpeedKmh });
    }
  }

  return {
    route,
    line,
    localLineId,
    fromId,
    toId,
    dir,
    startAbs,
    totalM,
    stations,
    limits,
    preview,
    maxSpeedKmh: SIMULATOR.rollingStock?.operatingSpeedKmh || 80,
  };
}

export function formatHour(h) {
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function searchStations(query, visibleLines) {
  const q = query.trim().toLowerCase();
  return STATIONS.filter((s) => {
    if (visibleLines && !s.lines.some((id) => visibleLines[id])) return false;
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      (s.tamil ?? '').includes(q) ||
      stationAliases(s).some((a) => a.toLowerCase().includes(q)) ||
      s.lines.some((id) => LINE_BY_ID.get(id)?.name.toLowerCase().includes(q))
    );
  });
}
