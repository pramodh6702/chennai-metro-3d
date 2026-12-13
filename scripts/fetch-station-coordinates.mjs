#!/usr/bin/env node
/**
 * Regenerates src/data/station-coordinates.generated.json from the station
 * source of truth (src/data/lines.source.json) plus Wikipedia coordinates.
 *
 * Rules:
 *  - Coordinates are only accepted from Wikidata/Wikipedia when they fall
 *    inside the Greater Chennai bounding box and are within 5 km of the
 *    compiled anchor. This prevents "High Court" style false matches.
 *  - Stations whose published article has no coordinate keep the compiled
 *    approximate anchor and are marked `source: "approximate"`.
 *  - Nothing is invented at runtime: the output is a build artefact and is
 *    committed so the app can render without network access.
 *
 * Usage: npm run data:stations
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const sourcePath = path.join(root, "src/data/lines.source.json");
const outPath = path.join(root, "src/data/station-coordinates.generated.json");

const CHENNAI_BOUNDS = { minLat: 12.7, maxLat: 13.4, minLon: 79.9, maxLon: 80.5 };
const MAX_DRIFT_KM = 5;

const TITLE_OVERRIDES = {
  central: "Puratchi Thalaivar Dr. M.G. Ramachandran Central metro station",
  cmbt: "Puratchi Thalaivi Dr. J. Jayalalithaa CMBT metro station",
  alandur: "Arignar Anna Alandur metro station",
  "chennai-airport": "Chennai International Airport metro station",
  "ag-dms": "AG – DMS metro station",
  "sir-theagaraya-college": "Sir Theagaraya College metro station",
  "wimco-nagar-depot": "Wimco Nagar Depot metro station",
  "pachaiyappas-college": "Pachaiyappa's College metro station",
  "st-thomas-mount": "St. Thomas Mount metro station",
};

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function inBounds(c) {
  return (
    c.lat >= CHENNAI_BOUNDS.minLat &&
    c.lat <= CHENNAI_BOUNDS.maxLat &&
    c.lon >= CHENNAI_BOUNDS.minLon &&
    c.lon <= CHENNAI_BOUNDS.maxLon
  );
}

async function fetchCoordinates(stations) {
  const result = new Map();
  const entries = [...stations.values()];
  const batchSize = 20; // two candidate titles per station, MediaWiki caps a query at 50 titles

  for (let i = 0; i < entries.length; i += batchSize) {
    const batch = entries.slice(i, i + batchSize);
    const titleToStation = new Map();
    for (const s of batch) {
      const title = TITLE_OVERRIDES[s.id] ?? `${s.name} metro station`;
      titleToStation.set(title, s);
      titleToStation.set(`${s.name} metro`, s);
    }

    const params = new URLSearchParams({
      action: "query",
      prop: "coordinates",
      redirects: "1",
      format: "json",
      titles: [...titleToStation.keys()].join("|"),
    });

    let payload;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, {
          headers: { "User-Agent": "chennai-metro-sim/1.0 (station coordinate import)" },
        });
        if (response.status === 429) {
          await new Promise((resolve) => setTimeout(resolve, 2500 * (attempt + 1)));
          continue;
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        payload = await response.json();
        break;
      } catch (error) {
        if (attempt === 3) {
          console.warn(`  ! coordinate batch ${i / batchSize + 1} failed: ${error.message}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
      }
    }
    if (!payload) continue;
    await new Promise((resolve) => setTimeout(resolve, 700));

    // Map the final (post-normalisation/post-redirect) page title back to the
    // title we asked for, because the API reports the resolved title.
    const alias = new Map();
    for (const entry of payload?.query?.normalized ?? []) alias.set(entry.to, entry.from);
    for (const entry of payload?.query?.redirects ?? []) alias.set(entry.to, entry.from);

    const pages = payload?.query?.pages ?? {};
    for (const page of Object.values(pages)) {
      const coord = page.coordinates?.[0];
      if (!coord) continue;
      let title = page.title;
      const seen = new Set();
      while (alias.has(title) && !seen.has(title)) {
        seen.add(title);
        title = alias.get(title);
      }
      const station = titleToStation.get(title) ?? titleToStation.get(page.title);
      if (!station) continue;
      result.set(station.id, {
        lat: coord.lat,
        lon: coord.lon,
        title: page.title,
      });
    }
  }
  return result;
}

function interpolateMissing(lineStations, coords) {
  const known = lineStations
    .map((s, index) => ({ index, coord: coords.get(s.id) }))
    .filter((entry) => entry.coord?.lat !== undefined);

  if (known.length === 0) {
    throw new Error(`No coordinates available for line ${lineStations[0]?.name ?? "?"}`);
  }

  for (let i = 0; i < lineStations.length; i += 1) {
    const station = lineStations[i];
    if (coords.has(station.id)) continue;

    const before = [...known].reverse().find((k) => k.index < i);
    const after = known.find((k) => k.index > i);

    let lat;
    let lon;
    if (before && after) {
      const t = (i - before.index) / (after.index - before.index);
      lat = before.coord.lat + (after.coord.lat - before.coord.lat) * t;
      lon = before.coord.lon + (after.coord.lon - before.coord.lon) * t;
    } else if (before && known.length >= 2) {
      const prev = [...known].reverse()[1];
      const dLat = before.coord.lat - prev.coord.lat;
      const dLon = before.coord.lon - prev.coord.lon;
      const span = before.index - prev.index || 1;
      const steps = i - before.index;
      lat = before.coord.lat + (dLat / span) * steps;
      lon = before.coord.lon + (dLon / span) * steps;
    } else if (after && known.length >= 2) {
      const next = known[1];
      const dLat = next.coord.lat - after.coord.lat;
      const dLon = next.coord.lon - after.coord.lon;
      const span = next.index - after.index || 1;
      const steps = after.index - i;
      lat = after.coord.lat - (dLat / span) * steps;
      lon = after.coord.lon - (dLon / span) * steps;
    } else {
      lat = before?.coord.lat ?? after.coord.lat;
      lon = before?.coord.lon ?? after.coord.lon;
    }

    coords.set(station.id, { lat, lon, source: "interpolated" });
  }
}

async function main() {
  const source = JSON.parse(await readFile(sourcePath, "utf8"));
  console.info(`Loaded ${source.lines.length} lines from lines.source.json`);

  const stations = new Map();
  const duplicateCheck = new Map();
  for (const line of source.lines) {
    for (const station of line.stations) {
      const previous = duplicateCheck.get(station.id);
      if (previous && (previous.name !== station.name)) {
        throw new Error(`Station id collision: ${station.id} (${previous.name} vs ${station.name})`);
      }
      duplicateCheck.set(station.id, station);
      if (!stations.has(station.id)) {
        stations.set(station.id, { ...station, line: line.id });
      }
    }
  }
  console.info(`Unique stations: ${stations.size}`);

  const fetched = await fetchCoordinates(stations);
  console.info(`Wikipedia coordinates found: ${fetched.size}`);

  const accepted = new Map();
  let rejected = 0;
  for (const [id, coord] of fetched) {
    const station = stations.get(id);
    const compiled = { lat: station.lat, lon: station.lon };
    if (!inBounds(coord)) {
      console.warn(`  ! ${station.name}: coordinate outside Chennai bounds, ignored`);
      rejected += 1;
      continue;
    }
    const drift = haversineKm(compiled, coord);
    if (drift > MAX_DRIFT_KM) {
      console.warn(
        `  ! ${station.name}: ${drift.toFixed(1)} km from compiled anchor (${coord.title}); keeping compiled value`,
      );
      rejected += 1;
      continue;
    }
    accepted.set(id, { lat: coord.lat, lon: coord.lon, source: "wikipedia", title: coord.title });
  }

  const coords = new Map();
  for (const [id, station] of stations) {
    const wiki = accepted.get(id);
    coords.set(id, wiki ?? { lat: station.lat, lon: station.lon, source: "approximate" });
  }

  for (const line of source.lines) {
    interpolateMissing(line.stations, coords);
  }

  const output = {
    generatedAt: new Date().toISOString(),
    source: "Wikipedia/Wikidata coordinates validated against compiled anchors (ODbL / CC BY-SA attribution in README).",
    precisionNote:
      "Coordinates marked approximate are compiled/interpolated to roughly 100-250 m and are for visualisation only.",
    stations: Object.fromEntries(
      [...coords.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, value]) => [
          id,
          {
            lat: Number(value.lat.toFixed(6)),
            lon: Number(value.lon.toFixed(6)),
            source: value.source,
          },
        ]),
    ),
  };

  await writeFile(outPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");

  const counts = { wikipedia: 0, approximate: 0, interpolated: 0 };
  for (const value of Object.values(output.stations)) counts[value.source] += 1;
  console.info(
    `Wrote ${outPath}\n  verified: ${counts.wikipedia}\n  approximate: ${counts.approximate}\n  interpolated: ${counts.interpolated}\n  rejected: ${rejected}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
