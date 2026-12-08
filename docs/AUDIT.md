# Project audit — Chennai Metro 3D

Phase 1 deliverable. Audited 2026-12-08 against:

- GitHub repo `madesh-ops/chennai-metro-3d` (MIT Licence; cloned read-only
  for audit at commit `a9074f4`, “Merge pull request #11 … stations-page-search”)
- Live app <https://madesh-ops.github.io/chennai-metro-3d/> and its
  `/simulator/`, `/explore/`, `/routes/`, `/stations/`, `/about/` pages
- Official CMRL Phase I & II network map PDF (text-extracted; see
  `docs/STATION_COMPLETENESS.md`)
- The local project in this folder (Vite + React rebuild of the earlier
  Vercel deployment `chennai-metro-3d-tau.vercel.app`)

Nothing in the upstream repo was modified. Improvements port its data and
concepts into the local architecture (see “Plan” at the end); upstream code
remains the reference implementation.

## Upstream architecture (madesh-ops/chennai-metro-3d)

Next.js 16 (static GitHub Pages export) · React 19 · `@react-three/fiber`
+ drei · three 0.186 · Zustand · Tailwind 4 · strict TypeScript.

- **Pages:** `/` landing, `/simulator` (train ride, `?route=&from=&to=&walk=1`),
  `/explore`, `/routes` (planner + network map), `/stations` + `/stations/[id]`,
  `/about` (provenance/accuracy classes).
- **Simulation:** framework-free `SimulationEngine` + pre-integrated
  jerk-limited trajectory (`TrainController.ts`, 50 Hz integration, exact
  scrubbing/speeds 0.5–4×); dwell cycle settle→doors open→dwell→close→depart;
  pass-through stations on Line 4; speed sections (Porur–Vadapalani 40 km/h
  reported, else 80 km/h assumed). Snapshot ≤10 Hz to React; 3D reads the
  engine sample per frame.
- **Cameras (all six):** Cinematic shot director, Driver, Passenger
  (drag-look spots), Map, Free (orbit + pad), Walk.
- **Walk Mode:** generic elevated-station floor plan shared by geometry and
  collision (`walkPlan.ts`/`concourseModel.ts`/`walkSpace.ts`): street →
  ticket counter → fare gates → escalators → platform → board any door →
  ride → alight → exit gates → ticket box → street. WASD + pointer-lock/touch
  drag + thumbstick; circle-vs-rect collide-and-slide; fare gates block until
  scanned. Underground concourses **not modelled yet**.
- **City:** real OSM footprints/roads/water/parks streamed as 332 gzip
  1 km tiles decoded in a Web Worker within 700 m of the lines; heights
  estimated; landmarks (10 modelled), flyovers, instanced traffic and crowds.
- **Audio:** `speechSynthesis` announcements (en-IN, ta-IN only if the
  browser has a Tamil voice; Tamil text always shown in-car), recorded train
  clips (`public/audio/*.mp3`, owner-supplied, not covered by MIT), synthesised
  cabin/street sounds; per-bus settings.
- **Fares:** distance slabs ₹10/20/30/40/50 (≤2/5/12/21/>21 km, *approximate*),
  20% digital discount (*verified*), Line 4 west range ₹10–40 *reported*.
  Single-journey ticket only; QR is decorative.
- **Data:** `network.json` (OSM track/structure/stations, snapshot
  2026-10-05), `stations.json` (146 curated records), `routes.json`
  (5 lines, 6 routes, fares), `tracks.json` (rolling stock/operations, every
  value tagged verified/reported/assumed), `landmarks.json`. Generator scripts
  in `scripts/osm/` (Overpass fetch + bake).
- **Tests:** 19 `node --test` files (~134 cases: route model/stop accuracy,
  fares, walk gating, tiles, …); CI runs `npm test` only. Playwright is a
  devDependency with no specs.
- **Deployment:** `next build` static export to GitHub Pages
  (`.github/workflows/pages.yml`), Node 22.

## Local project architecture (this folder)

Vite 6 · React 18 · imperative Three.js (no R3F) · plain CSS · lucide-react.
Single-page app, tab state in `App.jsx`; `MetroCanvas.jsx` owns the whole
three.js scene (tracks/stations/trains/city/interior) with mutable refs;
`lib/metro.js` holds projection, stats, search and the Dijkstra journey graph.

| Area | Local (before this session) |
| --- | --- |
| Pages/routes | One page, 5 tabs (Overview/Explore/Passenger/Map/Live Cameras) |
| Data | `src/data/metro.json` — 144 stations, sparse schematic track (695 pts) from the Vercel build |
| 3D city | Procedural instanced blocks (seeded), grid ground; no OSM footprints |
| Trains | Ambient ping-pong trains at constant speed, no stops/doors |
| Cameras | Orbit + top/follow/track presets, zoom; no driver/cinematic/walk |
| Passenger | Static coach interior scene (orbit) |
| Map | SVG from track points, pan/zoom/reset, station click |
| Planner | Dijkstra shortest path, legs/transfers/time; no fare |
| Sound/ticketing/weather | None · none · day/night via time-of-day slider only |
| Tests | None (build + manual browser check) |

## Feature inventory

Working / Partial / Missing — upstream vs local baseline:

| Feature | Upstream | Local (baseline → after this session) |
| --- | --- | --- |
| Complete 5-line network, 146 stations | Working | Partial (144, schematic) → **Working** (146, OSM alignment, see STATION_COMPLETENESS.md) |
| Station DB (Tamil, aliases, type, status, prev/next, accuracy/source) | Working | Partial (Tamil partial, no alias/accuracy) → **Working** (fields ported; UI shows prev/next, sequence, accuracy/source, pass-through note) |
| Global search incl. Tamil/aliases | Working | Partial (name/Tamil) → **Working** (aliases + Tamil) |
| Geographical map (all corridors, zoom/pan/reset, status styling) | Working | Working → Working (real alignments; dashed UC) |
| Journey planner over network graph | Working | Working → Working + fare (approx. slabs) + pass-station guard |
| Line 4 simulator (stops, pass stations, accel/brake, doors, dwell) | Working | Missing → **Working (core)** — see Plan/Phase 5 |
| Other corridor rides | Working (UC = preview) | Missing → **Working (preview)** via 6-route simulator |
| Cameras: cinematic/driver/passenger/map/free | Working | Partial (orbit/top/follow/track) → **Working (core)** in simulator |
| Walk Mode (counter→gates→platform→board) | Working (elevated only) | Missing → **Partial** (generic elevated station, ticket→gate→platform→board) |
| Ticketing/fares | Working (single-journey, decorative QR) | Missing → **Partial** (fare in planner + walk counter ticket at full fare; QR-style card) |
| Announcements/sound | Working | Missing → **Partial** (speechSynthesis EN + Tamil text/voice if available, WebAudio hum/beeps, toggles) |
| OSM city tiles, landmarks, traffic, crowds | Working | Partial (procedural blocks, no traffic/landmarks) → **Partial** (unchanged; documented) |
| Day/night + weather | Working (rain/clouds) | Partial (day/night lighting) → **Partial** (+ rain toggle) |
| Mobile controls | Working (pads, touch) | Partial (responsive CSS, touch orbit) → **Partial** (+ walk joystick) |
| Tests/CI | Working (19 files) | Missing → **Partial** (`scripts/check-stations.mjs` + build + browser click-through; no unit framework) |

## Known limitations (both codebases)

- Lines 3, 5 and Line 4-east are under construction: rides are **previews**
  (every station a stop, illustrative timings). 64 of 146 station positions
  are approximate (interpolated/locality/bus-stop) — flagged per station.
- Acceleration/braking/dwell are *assumed* typical values (1.0 / 0.85 m/s²,
  22 s); only the Porur–Vadapalani 40 km/h limit is *reported*.
- Walk-mode station interiors are one generic procedural plan, not a survey;
  underground concourses are not modelled (upstream or locally).
- Building heights, flyover geometry, landmark models and shop signage are
  estimated/procedural where OSM has no detail.
- This is an independent visualisation, not affiliated with CMRL.

## Development plan (this session)

1. **Phase 1 — Audit:** this report + `docs/STATION_COMPLETENESS.md`.
2. **Phase 2 — Complete network:** import upstream OSM network + curated
   stations/routes into `src/data/metro.json` via
   `scripts/import-upstream-data.mjs`; verify with
   `scripts/check-stations.mjs` against CMRL map names.
3. **Phase 3 — Explorer:** alias/Tamil search, prev/next + sequence +
   accuracy in station detail, pass-station handling in planner, fare display.
4. **Phase 5 — Simulator:** Line 4 Poonamallee Bypass–Vadapalani first
   (served/pass stations, accel/brake/dwell/doors, speed sections), then the
   other five routes as previews; driver/cinematic/passenger/free cameras.
5. **Phase 6 — Walk Mode (core):** first-person generic elevated station —
   entrance → ticket counter → gates → escalator → platform → board train.
6. **Phase 7 — Extras:** weather toggle (clear/cloudy/rain), sound
   (announcements + generated train/cabin audio, on/off/volume), mobile
   joystick for walk mode.
7. **Phase 8 — Testing:** `check-stations`, production build, headless-browser
   click-through of every tab (screenshots), no console exceptions.

Phase 4 (OSM city tiles/landmarks/traffic) is **not** ported in this session:
the upstream tile pipeline (bake scripts + binary tiles + worker) is a large
subsystem; the local procedural city remains and is labelled as such.

### Session outcome (2026-12-08)

- **Phase 2 done:** `scripts/import-upstream-data.mjs` converts upstream
  `network/stations/routes/tracks.json` into `src/data/metro.json`
  (146 stations, real OSM alignments decimated to ~60 m, fares and
  simulator parameters included). `scripts/check-stations.mjs` passes
  all hard checks; CMRL map presence 145/146 (see STATION_COMPLETENESS.md).
- **Phase 3 done:** alias/Tamil search, prev/next + sequence + accuracy
  in station detail, pass-station guard + fare in planner.
- **Phase 5 core done:** Simulator tab with all 6 routes; Line 4 west
  served/pass pattern, accel 1.0 / brake 0.85 m/s², dwell 22 s, animated
  doors, speed sections; Cinematic/Driver/Passenger/Free cameras.
  Verified in-browser: departs Poonamallee Bypass, reaches 80 km/h,
  brakes 80 → 53 → 21 → 0 km/h and arrives at Poonamallee with doors open.
  Differences from upstream: no pre-integrated trajectory (live kinematic
  integration instead — pause/scrub is not frame-exact), single exterior
  train model with a parented interior for the Passenger camera.
- **Phase 6 core done:** Walk tab — generic elevated station
  (entrance → counter → gates → escalator → platform → board), WASD +
  drag-look + thumbstick, gate blocking until ticket scanned, zone HUD.
  Verified end-to-end in-browser (buy ticket ₹30 Vadapalani→Central,
  tap gates, escalator, board → Green Line passenger camera).
  Underground stations are **not** walkable (generic elevated plan only),
  matching upstream's current limitation.
- **Phase 7 core done:** fare display in planner + walk ticket card,
  weather toggle (clear/cloudy/rain particles + fog/light dimming),
  generated sound (train hum, door chimes, EN speech + Tamil text/voice
  when available) with on/off/volume/settings.
- **Phase 8:** `check-stations` + production build + headless-Chrome
  click-through of every tab with screenshots and zero console
  exceptions. No unit-test framework was added (upstream's 19 test files
  remain upstream); lint/typecheck scripts do not exist locally.
