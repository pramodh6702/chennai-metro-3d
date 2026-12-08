/**
 * Import the Chennai Metro network dataset from the upstream
 * madesh-ops/chennai-metro-3d repository (MIT-licensed code/data;
 * underlying map data © OpenStreetMap contributors, ODbL) into this
 * project's src/data/metro.json schema.
 *
 * Usage:
 *   node scripts/import-upstream-data.mjs <upstream-src-data-dir> [output.json]
 *
 * <upstream-src-data-dir> must contain network.json, stations.json,
 * routes.json and tracks.json from the upstream repo (src/data/).
 * Track points are decimated to ~60 m spacing per structure segment so
 * the 3D ribbon geometry and SVG map stay light, while following the
 * real OSM alignment.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = process.argv[2];
if (!srcDir) {
  console.error('usage: node scripts/import-upstream-data.mjs <upstream-src-data-dir> [output.json]');
  process.exit(1);
}
const outPath =
  process.argv[3] ||
  join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'metro.json');

const read = (name) => JSON.parse(readFileSync(join(srcDir, name), 'utf-8'));
const network = read('network.json');
const stationsFile = read('stations.json');
const routesFile = read('routes.json');
const tracksFile = read('tracks.json');

// --- projection calibration (fitted against network station lat/lon) ---
const UP_ORIGIN = network.meta.origin; // { lat: 13.0827, lon: 80.2753 }
const LAT_M = 111184.4;
const LON_M = 108306.1;
const toLatLon = ([x, z]) => [
  Number((UP_ORIGIN.lat - z / LAT_M).toFixed(6)),
  Number((UP_ORIGIN.lon + x / LON_M).toFixed(6)),
];

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// --- full corridor station sequences -------------------------------------
const routeById = new Map(routesFile.routes.map((r) => [r.id, r]));
const fullLineStations = {
  'line-1': routeById.get('line-1-wimco-nagar-depot-airport').stationIds,
  'line-2': routeById.get('line-2-central-st-thomas-mount').stationIds,
  'line-3': routeById.get('line-3-madhavaram-sipcot').stationIds,
  'line-5': routeById.get('line-5-madhavaram-sholinganallur').stationIds,
};
{
  const west = routeById.get('line-4-poonamallee-vadapalani').stationIds; // Bypass -> ... -> Vadapalani
  const east = routeById.get('line-4-vadapalani-lighthouse').stationIds; // Vadapalani -> ... -> Lighthouse
  // Lighthouse -> Vadapalani -> ... -> Poonamallee Bypass
  const eastReversed = [...east].reverse();
  const westFromJunction = [...west].reverse().slice(1); // Saligramam ... Poonamallee Bypass
  fullLineStations['line-4'] = eastReversed.concat(westFromJunction);
  if (eastReversed[eastReversed.length - 1] !== 'vadapalani') {
    throw new Error('Line 4 junction mismatch: east section must end at Vadapalani');
  }
}
const LINE_ID_MAP = {
  'line-1': 'blue',
  'line-2': 'green',
  'line-3': 'purple',
  'line-4': 'yellow',
  'line-5': 'red',
};
const LINE_STATUS = {
  'line-1': 'operational',
  'line-2': 'operational',
  'line-3': 'under_construction',
  'line-4': 'partial',
  'line-5': 'under_construction',
};
const routeMetaByLine = new Map(routesFile.lines.map((l) => [l.id, l]));

// Line-4 stations served at opening (Poonamallee Bypass-Vadapalani section).
const line4Served = new Set(
  routeById.get('line-4-poonamallee-vadapalani').stationIds.filter((id) => {
    const s = stationsFile.stations.find((x) => x.id === id);
    return s && s.service === 'stop';
  }),
);

// --- network station lookup (by name / OSM name) --------------------------
const networkStationByNormName = new Map();
for (const line of network.lines) {
  for (const s of line.stations || []) {
    const key = norm(s.name);
    const existing = networkStationByNormName.get(key);
    // Prefer entries backed by a real OSM node.
    if (!existing || (s.osmId != null && existing.osmId == null)) {
      networkStationByNormName.set(key, s);
    }
  }
}

// --- canonical station records --------------------------------------------
const linesOf = new Map(); // stationId -> [local line ids]
for (const [upId, localId] of Object.entries(LINE_ID_MAP)) {
  for (const sid of fullLineStations[upId]) {
    if (!linesOf.has(sid)) linesOf.set(sid, []);
    linesOf.get(sid).push(localId);
  }
}

function stationStatus(st, lineIds) {
  // Operational if trains can stop here on serving line: any serving line
  // that is open for this station (Line 4 west served set counts for Line 4).
  const upLines = Object.entries(LINE_ID_MAP)
    .filter(([, local]) => lineIds.includes(local))
    .map(([up]) => up);
  const openFor = (up) => {
    if (up === 'line-1' || up === 'line-2') return true;
    if (up === 'line-4') return line4Served.has(st.id);
    return false;
  };
  if (upLines.some(openFor)) return 'operational';
  // Line 4 Arcot Road stations: infrastructure on the open section, but
  // trains pass without stopping at opening (see the `service` field).
  if (st.service === 'pass') return 'operational';
  return 'under_construction';
}

const DISPLAY_NAME_OVERRIDES = {
  central: 'Chennai Central',
};

// Sanity: every corridor sequence is duplicate-free and every curated
// station belongs to at least one corridor.
for (const [upId, ids] of Object.entries(fullLineStations)) {
  if (new Set(ids).size !== ids.length) throw new Error(`Duplicate stations in ${upId} sequence`);
}
for (const st of stationsFile.stations) {
  if (!linesOf.has(st.id)) throw new Error(`Station ${st.id} is not in any corridor sequence`);
}

const stations = [];
const unresolved = [];
for (const st of stationsFile.stations) {
  const lineIds = linesOf.get(st.id) || [];
  let lat = null;
  let lon = null;
  let accuracy = null;
  let source = null;

  const netEntry =
    networkStationByNormName.get(norm(st.osmName)) ||
    networkStationByNormName.get(norm(st.name));

  if (st.coordinates && st.coordinates.lat != null) {
    lat = st.coordinates.lat;
    lon = st.coordinates.lon;
    accuracy =
      st.coordinates.quality === 'station' ? 'Verified (station coordinates)' : 'Approximate';
    source =
      st.coordinates.source === 'mtc-gtfs'
        ? 'MTC GTFS bus stop'
        : st.coordinates.source === 'wiki-stations'
          ? 'Wikipedia station article'
          : st.coordinates.source || 'stations.json';
  } else if (netEntry) {
    lat = netEntry.lat;
    lon = netEntry.lon;
    if (netEntry.quality === 'interpolated') {
      accuracy = 'Approximate';
      source = 'Wikipedia station list, placed on the track (interpolated)';
    } else if (netEntry.osmId != null) {
      accuracy = 'Verified (OpenStreetMap)';
      source = 'OpenStreetMap station node';
    } else {
      accuracy = 'Approximate';
      source = 'OpenStreetMap (network.json)';
    }
  }

  if (lat == null) unresolved.push(st.id);

  stations.push({
    id: st.id,
    name: DISPLAY_NAME_OVERRIDES[st.id] || st.name,
    upstreamName: st.name,
    tamil: st.nameTa || null,
    tamilVerified: Boolean(st.nameTaVerified),
    altNames: st.altNames || [],
    latitude: lat,
    longitude: lon,
    lines: lineIds,
    interchange: lineIds.length > 1,
    type: st.type === 'elevated-double-decker' ? 'elevated' : st.type,
    rawType: st.type,
    service: st.service || 'stop',
    terminus: Boolean(st.terminus),
    status: stationStatus(st, lineIds),
    approximate: accuracy ? accuracy.startsWith('Approximate') : true,
    accuracy: accuracy || 'Approximate (interpolated between neighbours)',
    source: source || 'Interpolated between neighbouring stations',
    notes: st.notes || null,
  });
}

// Fallback: interpolate any unresolved coordinates between line neighbours.
if (unresolved.length) {
  const byId = new Map(stations.map((s) => [s.id, s]));
  for (const [upId] of Object.entries(LINE_ID_MAP)) {
    const ids = fullLineStations[upId];
    for (let i = 0; i < ids.length; i += 1) {
      const s = byId.get(ids[i]);
      if (!s || s.latitude != null) continue;
      const prev = [...ids].slice(0, i).reverse().map((id) => byId.get(id)).find((x) => x && x.latitude != null);
      const next = ids.slice(i + 1).map((id) => byId.get(id)).find((x) => x && x.latitude != null);
      if (prev && next) {
        const f = (i - ids.indexOf(prev.id)) / (ids.indexOf(next.id) - ids.indexOf(prev.id));
        s.latitude = Number((prev.latitude + (next.latitude - prev.latitude) * f).toFixed(6));
        s.longitude = Number((prev.longitude + (next.longitude - prev.longitude) * f).toFixed(6));
      }
      console.error(`interpolated position for ${s.id}`);
    }
  }
}
for (const s of stations) {
  if (s.latitude == null) throw new Error(`No coordinates for station ${s.id}`);
}

// --- lines with decimated track segments ----------------------------------
function decimateSegments(line) {
  const pts = line.track;
  const cum = [0];
  for (let i = 1; i < pts.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const kindAt = (d) => {
    for (const [a, b, kind] of line.structure || []) {
      if (d >= a && (d < b || b === line.lengthM)) return kind;
    }
    return 'elevated';
  };
  const kindMap = { elevated: 'elevated', underground: 'underground', 'at-grade': 'ground' };
  const runs = [];
  let cur = { kind: kindMap[kindAt(0)] || 'elevated', idx: [0] };
  for (let i = 1; i < pts.length; i += 1) {
    const k = kindMap[kindAt(cum[i])] || 'elevated';
    if (k !== cur.kind) {
      runs.push(cur);
      cur = { kind: k, idx: [i - 1] };
    }
    cur.idx.push(i);
  }
  runs.push(cur);

  const segments = [];
  for (const run of runs) {
    const kept = [];
    let lastCum = -Infinity;
    for (const i of run.idx) {
      if (cum[i] - lastCum >= 60) {
        kept.push(i);
        lastCum = cum[i];
      }
    }
    const lastIdx = run.idx[run.idx.length - 1];
    if (kept[kept.length - 1] !== lastIdx) kept.push(lastIdx);
    if (kept.length < 2) continue;
    segments.push({ kind: run.kind, pts: kept.map((i) => toLatLon(pts[i])) });
  }
  return segments;
}

const lines = network.lines
  .slice()
  .sort((a, b) => a.id.localeCompare(b.id))
  .map((line) => {
    const meta = routeMetaByLine.get(line.id) || {};
    const localId = LINE_ID_MAP[line.id];
    return {
      id: localId,
      upId: line.id,
      ref: line.id.replace('line-', ''),
      name: meta.colourName || line.colourName,
      color: meta.colour || line.osmColour,
      colorName: (meta.colourName || line.colourName || '').replace(' Line', ''),
      status: LINE_STATUS[line.id],
      statusNote: meta.status || null,
      stationIds: fullLineStations[line.id],
      track: decimateSegments(line),
      lengthKm: meta.lengthKm || Number((line.lengthM / 1000).toFixed(2)),
      lengthSource: meta.lengthKm ? 'routes.json (reported)' : 'OpenStreetMap track length (network.json)',
      termini: meta.termini || null,
    };
  });

// --- simulator parameters (flatten {value,status} wrappers) ----------------
const flatten = (obj) => {
  const o = {};
  for (const [k, v] of Object.entries(obj || {})) {
    o[k] = v && typeof v === 'object' && 'value' in v ? v.value : v;
  }
  return o;
};
const simulator = {
  rollingStock: flatten(tracksFile.rollingStock),
  operations: flatten(tracksFile.operations),
  sections: tracksFile.sections || [],
  alignment: tracksFile.alignment
    ? { status: tracksFile.alignment.status, method: tracksFile.alignment.method }
    : null,
};

const data = {
  meta: {
    origin: { latitude: 13.0827, longitude: 80.2707 },
    attribution:
      'Map data © OpenStreetMap contributors (ODbL) · Station names: Wikipedia (CC BY-SA 4.0). Network/station/route data imported from madesh-ops/chennai-metro-3d (MIT Licence, © madesh-ops and Chennai Metro 3D contributors); see scripts/import-upstream-data.mjs.',
    upstreamSnapshot: network.meta.snapshot || null,
    lastVerified: stationsFile.meta?.lastVerified || routesFile.meta?.lastVerified || null,
  },
  lines,
  stations,
  routes: routesFile.routes,
  simulator,
};

writeFileSync(outPath, JSON.stringify(data));
console.log(
  `wrote ${outPath}: ${lines.length} lines, ${stations.length} stations, ` +
    `${lines.reduce((n, l) => n + l.track.reduce((m, s) => m + s.pts.length, 0), 0)} track points, ` +
    `${data.routes.length} routes`,
);
