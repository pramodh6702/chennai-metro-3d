# Chennai Metro 3D

**Interactive metro digital twin and simulation platform for Chennai.**

A dark, dashboard-style 3D explorer for the Chennai Metro network, built on real
OpenStreetMap track geometry and station data. Ride animated trains, focus corridors,
plan journeys, inspect stations, browse the 2D network map, step inside a coach and try
simulated camera viewpoints.

> Independent visualisation, **not affiliated with Chennai Metro Rail Limited (CMRL)**.
> All train movements are simulated locally in the browser. No live or real-time
> operational data is shown.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 18 + Vite + TypeScript |
| 3D | Three.js, React Three Fiber, Drei |
| State | Zustand |
| Styling | Tailwind CSS + custom CSS design tokens |
| Icons | Lucide React |
| Geo data | OpenStreetMap (ODbL), GeoJSON-style baked layers |
| Fonts | Inter Variable, Space Grotesk (bundled via Fontsource) |

No backend is required - everything runs in the browser from local data.

## Quick start

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview   # preview the production build
```

Node 20+ recommended.

## Features

- **Dark professional dashboard** - top navigation (Overview, Explore, Passenger, Map,
  Live Cameras), collapsible corridor sidebar, bottom simulation bar, floating camera dock.
- **Interactive 3D Chennai** - the city is generated from real OSM road, water, park and
  railway layers, with instanced procedural buildings, trees, streetlights and landmark
  markers placed at verified coordinates.
- **Five metro corridors** - Blue (L1), Green (L2), Purple (L3), Yellow (L4), Red (L5)
  with per-line visibility toggles, corridor focus, interchange identification and
  elevated viaducts, ground track and surface traces for underground sections.
- **Animated 3D trains** - multi-coach trains that accelerate, cruise, brake and dwell at
  platforms along the real alignment, with orientation following the track.
- **Station exploration** - station search, info panels (coordinates, type, status,
  nearby landmarks) and camera fly-to / platform views with a detailed station model.
- **Journey planner** - Dijkstra shortest-path over the station graph, with legs,
  interchange information, all intermediate stops and distance along OSM track.
- **2D network map** - zoomable, pannable geographic SVG map with station selection,
  line toggles, interchange rings and journey highlighting.
- **Passenger experience** - a 3D train interior with seats, doors, grab handles,
  lighting and animated seated/standing passengers.
- **Live cameras** - six simulated 3D viewpoints (city overview, station entrance,
  platform, train following, airport approach, top view). Clearly labelled as simulated,
  never as real CCTV.
- **Day / night** - animated environment lighting, stars, lit windows and streetlights.
- **Graphics settings** - Low / Medium / High quality, labels, city layer and x-ray toggles.
- **Playback controls** - play / pause, 0.5×-4× speed, time-of-day timeline.

## Controls

| Action | Control |
| --- | --- |
| Orbit | Left-drag (rotate mode) |
| Pan | Right-drag / left-drag in pan mode |
| Zoom | Scroll wheel or the + / - dock buttons |
| Reset camera | Dock reset button or `0` |
| Top view | Dock map button or `T` |
| Perspective view | `P` |
| Follow a train | Dock train button or `F` |
| Zoom in / out | `+` / `-` |
| Station | Click a station in 3D, the sidebar, the map or search |

## Project structure

```
src/
  data/network.json        baked lines, stations, track alignment
  data/network.ts          typed accessors, projections, graph helpers
  lib/geo.ts               geographic projection (origin: Chennai Central)
  lib/graph.ts             metro graph + Dijkstra journey planner
  lib/simulation.ts        train physics / dwell / direction engine
  store/useStore.ts        Zustand app state
  hooks/                   simulation polling, city data loading
  components/layout/       Header, Sidebar, BottomControls, CameraDock
  components/three/        Scene, ChennaiCity, MetroNetwork, MetroTrain,
                           TrainInterior, Lighting, CameraRig
  components/dashboard/    Overview, RoutePlanner, StationInformation,
                           NetworkMap, PassengerView, CameraView, Settings
public/
  data/chennai-city.json   roads, water, parks, railways, coastline, landmarks
scripts/                   data baking and QA tooling (see below)
```

## Data & accuracy

**Track and city geometry** come from OpenStreetMap (snapshot December 2026) and are
© OpenStreetMap contributors, licensed under the **ODbL**. Station names and line
ordering were cross-checked against the Wikipedia line articles (CC BY-SA 4.0).

Honest notes on what is verified vs. approximated:

- Station coordinates are real OSM coordinates wherever the station exists in OSM.
- **41 under-construction stations** (Phase 2) have no mapped OSM station node. Their
  positions are derived from nearby OSM place features or interpolated along the
  verified line geometry. They are stored with `approximate: true` and the station panel
  displays an "Approx. location" notice. Never presented as surveyed positions.
- **Yellow Line track** is only fully mapped in OSM for part of its length; the missing
  section is bridged through the verified station coordinates (marked as schematic in
  the baked data).
- **Underground sections** keep their exact geographic x/z position but are drawn as
  surface-level dashed traces in the city view so trains stay visible. Underground
  stations also show a cutaway platform model when focused.
- **Line status** reflects the October 2026 network: Blue and Green operational, Yellow
  partially operational (Poonamallee Bypass - Vadapalani), Purple and Red under
  construction.
- **Train movement is a local simulation** using acceleration/braking curves and fixed
  dwell times - not a timetable and not real-time data. Journey durations are
  deliberately not shown because no verified timetable is used.
- City buildings are procedural (instanced boxes) seeded around the real road network -
  they are representative urban massing, not real individual buildings.
- Landmark markers are stylised representations placed at Wikipedia coordinates.

## Performance

Targeted at laptops (integrated graphics to an RTX 3050):

- Instanced buildings / trees / streetlights (single draw call each).
- Merged road ribbons and track decks; shared train geometries.
- Quality presets control pixel ratio, shadows and city detail density.
- Only ~60-70 draw calls for the full scene.
- City layers load lazily; heavy geometry is memoised.

## Regenerating the data (optional)

`scripts/` contains the Python pipeline used during development:

```bash
python scripts/bake.py          # OSM metro relations + Wikipedia lists -> src/data/network.json
python scripts/bake_city.py     # OSM city extract -> public/data/chennai-city.json
```

The raw OSM extracts in `scripts/raw/` are the December 2026 downloads from the
Overpass API and can be re-fetched with the queries documented in the scripts.

## QA tooling

With the dev server running and `playwright-core` installed (uses the local Chrome):

```bash
node scripts/test.mjs       # 28 end-to-end interaction checks
node scripts/shots2.mjs     # captures screenshots of every tab into shots/
```

## Licence / credits

- Map data © OpenStreetMap contributors, **ODbL**.
- Station names/line facts: Wikipedia, **CC BY-SA 4.0**.
- Fonts: Inter and Space Grotesk, SIL Open Font License.
- Built with Three.js, React Three Fiber, Drei, Zustand, Tailwind CSS and Lucide.
