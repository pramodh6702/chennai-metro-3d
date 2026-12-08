/**
 * Station completeness checker for src/data/metro.json.
 *
 *   node scripts/check-stations.mjs [cmrl-map-text.txt]
 *
 * Hard failures (exit 1): duplicate station ids, stations with no line,
 * missing coordinates, duplicate stations within a corridor sequence,
 * per-corridor counts differing from the verified upstream/CMRL counts.
 * Warnings: missing Tamil names, approximate positions, pass-through
 * stations, and (when a CMRL map text extraction is supplied) station
 * names not found on the official Phase I & II map.
 *
 * The expected counts are the upstream madesh-ops/chennai-metro-3d
 * network (OpenStreetMap + Wikipedia station lists, verified against
 * CMRL sources there; see docs/STATION_COMPLETENESS.md).
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'src', 'data', 'metro.json'), 'utf-8'));

const EXPECTED_PER_LINE = { blue: 26, green: 17, purple: 48, yellow: 27, red: 45 };
const EXPECTED_TERMINI = {
  blue: ['wimco-nagar-depot', 'chennai-international-airport'],
  green: ['central', 'st-thomas-mount'],
  purple: ['madhavaram-milk-colony', 'sipcot-2'],
  yellow: ['lighthouse', 'poonamallee-bypass'],
  red: ['madhavaram-milk-colony', 'sholinganallur'],
};

let failures = 0;
const warn = [];
const fail = (msg) => {
  failures += 1;
  console.log(`FAIL  ${msg}`);
};

const ids = data.stations.map((s) => s.id);
if (new Set(ids).size !== ids.length) fail('duplicate station ids');
console.log(`stations: ${data.stations.length} unique records`);

for (const line of data.lines) {
  const expected = EXPECTED_PER_LINE[line.id];
  const ok = line.stationIds.length === expected;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'}  ${line.name} (${line.id}): ${line.stationIds.length} stations` +
      (ok ? '' : ` (expected ${expected})`),
  );
  if (!ok) failures += 1;
  if (new Set(line.stationIds).size !== line.stationIds.length) {
    fail(`${line.id}: duplicate stations in sequence`);
  }
  const [first, last] = EXPECTED_TERMINI[line.id];
  if (line.stationIds[0] !== first || line.stationIds[line.stationIds.length - 1] !== last) {
    fail(`${line.id}: termini ${line.stationIds[0]} -> ${line.stationIds[line.stationIds.length - 1]} (expected ${first} -> ${last})`);
  }
}

const byId = new Map(data.stations.map((s) => [s.id, s]));
for (const s of data.stations) {
  if (!s.lines || s.lines.length === 0) fail(`${s.id}: no corridor membership`);
  if (s.latitude == null || s.longitude == null) fail(`${s.id}: missing coordinates`);
  for (const lineId of s.lines) {
    const line = data.lines.find((l) => l.id === lineId);
    if (!line || !line.stationIds.includes(s.id)) fail(`${s.id}: listed on ${lineId} but not in its sequence`);
  }
}

const interchanges = data.stations.filter((s) => s.lines.length > 1);
console.log(`interchanges: ${interchanges.length} (${interchanges.map((s) => s.id).join(', ')})`);

const noTamil = data.stations.filter((s) => !s.tamil).map((s) => s.id);
if (noTamil.length) warn.push(`no Tamil name modelled: ${noTamil.join(', ')}`);
const approx = data.stations.filter((s) => s.approximate);
console.log(`approximate positions: ${approx.length} of ${data.stations.length}`);
const passStations = data.stations.filter((s) => s.service === 'pass').map((s) => s.id);
console.log(`pass-through stations (Line 4 at opening): ${passStations.join(', ')}`);
const inService = data.stations.filter((s) => s.status === 'operational' && s.service !== 'pass');
console.log(`stations served by open lines: ${inService.length}`);

// --- optional CMRL map presence check -----------------------------------
const cmrlPath = process.argv[2];
if (cmrlPath) {
  const text = readFileSync(cmrlPath, 'utf-8').toUpperCase();
  const words = new Set(text.match(/[A-Z0-9']+/g) || []);
  const editDistance = (a, b) => {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j += 1) m[0][j] = j;
    for (let i = 1; i <= a.length; i += 1) {
      for (let j = 1; j <= b.length; j += 1) {
        m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return m[a.length][b.length];
  };
  const wordOnMap = (w) => {
    const up = w.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (up.length < 3) return true;
    if (words.has(up)) return true;
    const maxDist = up.length >= 6 ? 2 : 1;
    for (const cand of words) {
      if (Math.abs(cand.length - up.length) <= maxDist && editDistance(up, cand) <= maxDist) return true;
    }
    return false;
  };
  const textFlat = text.replace(/[^A-Z0-9]/g, '');
  const notFound = [];
  for (const s of data.stations) {
    const names = [s.name, ...(s.altNames || [])];
    const found = names.some(
      (n) =>
        // PDF extraction merges words (e.g. "METROEGMORE"), so also try a
        // substring match on the fully concatenated text.
        textFlat.includes(n.toUpperCase().replace(/[^A-Z0-9]/g, '')) ||
        n.toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(/\s+/).filter(Boolean).every(wordOnMap),
    );
    if (!found) notFound.push(s.id);
  }
  console.log(`\nCMRL Phase I & II map presence: ${data.stations.length - notFound.length}/${data.stations.length} station names found (fuzzy token match)`);
  if (notFound.length) {
    warn.push(`names not found on CMRL map text (check spelling/renames): ${notFound.join(', ')}`);
  }
}

for (const w of warn) console.log(`WARN  ${w}`);
console.log(failures ? `\n${failures} hard failure(s)` : '\nAll hard checks passed.');
process.exit(failures ? 1 : 0);
