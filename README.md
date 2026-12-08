# Chennai Metro 3D · Digital Twin

An interactive 3D digital twin and simulation of the complete Chennai Metro
network — all five corridors, 146 stations — with a train simulator, a
first-person Walk Mode, journey planning with fares, and day/night/weather
environments. Built on open data; no paid services, no API keys, no tracking.

This project began as a rebuild of the earlier Vercel deployment
(`chennai-metro-3d-tau.vercel.app`) and has since been extended with the
dataset and simulator concepts of the upstream
[madesh-ops/chennai-metro-3d](https://github.com/madesh-ops/chennai-metro-3d)
project (MIT Licence — see Credits). It is an independent visualisation,
not affiliated with Chennai Metro Rail Limited.

## Run it

Requirements: Node.js 18+ (developed with Node 26 via fnm; on this Windows
machine use `npm.cmd` if PowerShell blocks `npm.ps1`).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build -> dist/
npm run preview    # serve the production build
```

## What's inside

| Tab | What it does |
| --- | --- |
| **Overview** | Network totals (5 lines · 146 stations · 16 interchanges · ~171 km modelled), line status, simulated departures, journey planner, station detail |
| **Explore** | 3D digital twin on the real OSM alignment: search stations (English/Tamil/aliases), show/hide or focus corridors, click stations to inspect (previous/next, sequence, accuracy/source), time-of-day scrubber, play/pause + 1×–8× speed, day/night lighting |
| **Simulator** | Ride any of the 6 routes (Line 1, Line 2, Line 4 west **Poonamallee Bypass–Vadapalani** with its 11 served + 6 pass-through stations, and preview rides for Line 3, Line 4-east, Line 5). Acceleration/braking/dwell/doors, speed sections (Porur Jn–Vadapalani 40 km/h reported), Cinematic/Driver/Passenger/Free cameras, announcements |
| **Walk** | First-person generic elevated station: street entrance → ticket counter (fare by distance band) → fare gates → escalator → platform → board the train. WASD + drag-look + mobile joystick, collision, gate blocking until ticket is scanned |
| **Passenger** | Simulated coach interior (seating, grab rails/straps, passengers) |
| **Map** | 2D geographic network map from the track alignments: drag pan, scroll zoom, station click, dashed under-construction lines |
| **Live Cameras** | Simulated camera viewpoints (City Overview, Chennai Central entrance, Alandur platform, Train Following, Airport Approach, Network Top View) — “Simulated · not CCTV” |

Plus: a **Journey Planner** (shortest path over the station graph with
legs/transfers/distance/estimated time and distance-band fare — ₹10–50
slabs marked *approximate*, 20% digital discount *verified* upstream;
preview sections are labelled not-yet-applicable), **weather**
(clear/cloudy/rain), and **sound** (generated train hum, door chimes and
English/Tamil announcements via `speechSynthesis` — Tamil is spoken only
if the browser has a Tamil voice; Tamil text is always shown).

## Data & accuracy

`src/data/metro.json` is generated from the upstream project's data by
`scripts/import-upstream-data.mjs`:

- `network.json` — OpenStreetMap track alignments, structures
  (elevated/underground/at-grade) and station nodes (snapshot 2026-10-05)
- `stations.json` — 146 curated stations: English/Tamil names, aliases,
  type, service (stop/pass), coordinates and notes
- `routes.json` — 5 corridors, 6 routes, lengths, status, headway, fares
- `tracks.json` — rolling stock (Alstom Metropolis, 3 cars, 67.8 m,
  80 km/h operating) and operations (accel 1.0 m/s², brake 0.85 m/s²,
  dwell 22 s — all *assumed* typical values, not CMRL-published)

Every station carries an **accuracy classification** (Verified OSM /
Verified station coordinates / Approximate) and a source, shown in the
station detail panel. 64 of 146 positions are approximate (interpolated
or locality/bus-stop placements, mostly on Lines 3/5). See
[`docs/STATION_COMPLETENESS.md`](docs/STATION_COMPLETENESS.md) for the
per-corridor counts, interchange list, CMRL-map cross-check (145/146
names found; the miss is the map's “Chennai Airport” abbreviation) and
known naming differences between sources. Regenerate/verify with:

```bash
node scripts/import-upstream-data.mjs <upstream-src-data-dir>
node scripts/check-stations.mjs [cmrl-map-text.txt]
```

See [`docs/AUDIT.md`](docs/AUDIT.md) for the Phase-1 audit against the
upstream repo/live app/CMRL map and the feature inventory.

## Project structure

```
index.html                  Vite entry, title/meta
scripts/
  import-upstream-data.mjs  upstream JSON -> src/data/metro.json
  check-stations.mjs        station completeness checker
docs/
  AUDIT.md                  repo/live-app audit + feature inventory
  STATION_COMPLETENESS.md   station verification report
src/
  main.jsx / App.jsx        App shell, tabs, simulator + walk state
  styles.css                Dark “ink” UI theme
  data/metro.json           Lines, stations, routes, simulator params, fares
  lib/metro.js              Projection, stats, search, Dijkstra graph,
                            buildRouteJourney(), fare slabs
  lib/sound.js              Generated audio: hum, chimes, announcements
  lib/walkInput.js          Shared joystick input (mutable, no re-renders)
  lib/viewpoints.js         "Live camera" presets
  three/MetroCanvas.jsx     Three.js scene: tracks, stations, trains,
                            simulator engine + cameras, walk station,
                            coach interior, city, rain, day/night
  components/               Header, NetworkPanel, JourneyPlanner,
                            StationDetail, Timeline, SettingsPanel,
                            CameraViews, MapView, OverviewDashboard,
                            SimulatorPanel, WalkHud
```

## Tech & performance notes

React 18 · Vite 6 · Three.js (imperative scene, OrbitControls from
`three/addons`) · lucide-react · plain CSS. Trains, station buildings and
track ribbons are exaggerated in scale so they remain readable at city
scale; the simulator train follows the real alignment with station
stopping positions measured along it. The procedural city blocks are
stylised — the upstream OSM building-tile pipeline (worker-streamed
1 km tiles, landmarks, traffic) is **not** ported here; see Phase 4 note
in `docs/AUDIT.md`.

## Credits & licences

- Network, station and route data imported from
  [madesh-ops/chennai-metro-3d](https://github.com/madesh-ops/chennai-metro-3d)
  — MIT Licence © madesh-ops and Chennai Metro 3D contributors.
- Map data © OpenStreetMap contributors (ODbL) · Station names/lists:
  Wikipedia (CC BY-SA 4.0) · Official names/status cross-checked against
  the CMRL Phase I & II map.
- No audio assets are used: all sound is synthesised in-browser.
