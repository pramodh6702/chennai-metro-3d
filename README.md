# Chennai Metro 3D Corridor Simulator

Interactive 3D simulation of the Chennai Metro network, built with Next.js, React Three
Fiber, Three.js and Zustand. It models all five corridors, three-car trains with real
stopping physics, automatic doors, fare gates, walking passengers, day/night lighting and
monsoon weather.

> **Not an official CMRL product.** Fares, tickets, QR codes and city geometry are
> simulated. See [DATA_SOURCES.md](./DATA_SOURCES.md) for provenance and accuracy limits.

## What is in the simulation

| Corridor | Published alignment | Stations | Status in the app |
| --- | --- | --- | --- |
| Blue (Line 1) | Wimco Nagar Depot ↔ Chennai International Airport | 26 | In passenger service |
| Green (Line 2) | Central ↔ St. Thomas Mount | 17 | In passenger service |
| Yellow (Line 4) | Lighthouse ↔ Poonamallee Bypass | 27 | Partial: **Porur Junction ↔ Poonamallee Bypass** is in service; the remaining stations are under construction |
| Purple (Line 3) | Madhavaram Milk Colony ↔ SIPCOT 2 | 46 | Under construction |
| Red (Line 5) | Madhavaram Milk Colony ↔ Sholinganallur | 42 | Under construction |

The dataset contains **142 unique stations** and **158 line-stop entries**. Names, Tamil
names, station order, layouts (elevated / underground / at-grade), interchanges and opening
status are compiled from public CMRL and Wikipedia line tables. Interchanges include
Central, Alandur, Vadapalani, Koyambedu, Thirumangalam, St. Thomas Mount, Kilpauk,
Thousand Lights, Thirumayilai, Alwarthirunagar, Valasaravakkam, Karambakkam and
Sholinganallur.

The Yellow Line is deliberately **contiguous**: trains only run between the open
platforms at Porur Junction and Poonamallee Bypass. Under-construction stations are drawn
dimmed and are never treated as stops, so no simulated service runs through a closed site.

## Features

- **Five corridors, one network** – stacked deck heights keep each line readable in 3D
  without z-fighting; actual station layout is shown in the HUD.
- **Trains that behave like trains** – six three-car sets (one per direction on each open
  corridor) accelerate at 1.0 m/s², brake at 1.15 m/s², cruise below the line speed limit,
  stop within 0.35 m of the platform marker and reverse at termini.
- **Working doors** – opening, dwell, closing and interlock. Doors only open once a train
  is stopped at an operational platform and are closed before the train moves.
- **Four cameras** – orbit an aerial view, ride in the driver's cab, stand inside a car as a
  passenger, or walk the platform with WASD and drag-to-look.
- **Saloon interiors** – every car is fitted out with longitudinal benches, grab poles,
  overhead rails with hanging straps, sliding doors that follow the door state, open/closed
  indicator lights and warm saloon lighting. The exterior shell hides automatically while the
  camera is inside, and the leading cab has a windscreen.
- **Network map** – a schematic plan of all five corridors in geographic position (north up)
  with live service highlighting, interchange markers and station selection that feeds the
  rest of the HUD.
- **Tickets and gates** – distance-slab fare preview, simulated CMRL e-ticket with a
  deterministic QR-style code, automatic fare gate, and walk-through flow.
- **Time and weather** – scrubbable clock, 1×/30×/120×/600× time, morning fog, monsoon
  rain, thunderstorm lightning and a full day/night sun cycle.
- **Deterministic city** – 900 m city tiles are generated from tile coordinates, encoded to
  a compact binary payload, decoded and rendered; the same tile always produces the same
  buildings and trees.
- **Landmarks** – schematic models of Marina Beach, Kapaleeshwarar Temple, Ripon Building,
  Chennai Lighthouse, Chennai Port, Guindy National Park and Valluvar Kottam at their
  published approximate locations.
- **Accessible HUD** – semantic buttons, `aria-pressed` states, live status messages,
  progress bars with values, keyboard shortcuts and reduced-motion support.

## Quick start

Requires Node.js 20 or newer (developed on Node 26).

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Strict TypeScript check (`tsc --noEmit`) |
| `npm test` | Vitest unit/data tests |
| `npm run lint` | ESLint |
| `npm run data:stations` | Re-fetch and validate Wikipedia coordinates, then regenerate `station-coordinates.generated.json` |

## Controls

| Input | Action |
| --- | --- |
| `1` / `2` / `3` / `4` | Aerial / driver cab / passenger / walk |
| `Space` | Pause or resume |
| `[` / `]` | Slower / faster clock |
| `N` | Next service on the focused line |
| `M` | Open or close the network map |
| `W A S D` | Walk around the selected platform |
| Arrow keys | Look around while walking |
| Shift | Sprint while walking |
| Mouse drag | Orbit in aerial mode, look in walk mode |
| `?` | Controls and data notes |

## Architecture

```
src/
  app/                     Next.js App Router shell, fonts, global styles
  components/
    MetroCanvas.tsx        WebGL viewport (client-only, ssr: false)
    SimulatorApp.tsx       Layout, keyboard shortcuts, desktop/mobile HUD
    hud/                   Panels: network, trains, tickets, environment, help
    scene/                 R3F scene: tracks, stations, trains, city, coast,
                           landmarks, weather, environment, camera rig
  data/
    lines.source.json      Source of truth for lines, stations and statuses
    lines.ts               Typed registry, route building, validation
    station-coordinates.generated.json
    landmarks.ts           Landmark coordinates and schematic coastline
  lib/geo.ts               WGS84 → local metre projection (north = −Z)
  scene/                   Theme, station placement, canvas label textures
  sim/                     Pure simulation logic (physics, fleet, fares,
                           environment, tiles, camera, walking)
  store/useMetroStore.ts   Zustand stores for simulation and UI state
scripts/fetch-station-coordinates.mjs
tests/                     74 Vitest tests
```

Design rules that keep it maintainable:

- **Simulation is pure and testable.** `src/sim` has no React or three.js imports, so
  physics, fares, tiles, camera poses and walking are covered by unit tests.
- **The renderer reads mutable state per frame.** `TrainFleet` is advanced once by
  `SimulationTicker`; `TrainLayer` reads train transforms in `useFrame`, while the HUD
  receives snapshots at 5 Hz. This avoids re-rendering React 60 times a second.
- **Geometry and materials are shared.** Tracks use curves and instancing; city buildings,
  trees and roads are instanced; train parts reuse unit boxes and cached materials.
- **Only the visible city is built.** Tiles are regenerated only when the camera or active
  train crosses a 900 m tile boundary, and water tiles are skipped.
- **One source of truth for coordinates.** `lines.source.json` + the generated coordinate
  table feed `lines.ts`; the scene never hard-codes station positions.

## Accuracy and limitations

- Coordinates marked `approximate` are compiled/interpolated to roughly 100–250 m and are
  for visualisation only. 27 stations use coordinates validated against Wikipedia; 115 use
  compiled/interpolated positions. The HUD flags approximate stations with `≈`.
- Deck heights (Blue 9 m, Green 11.5 m, Yellow 14 m, Purple 16.5 m, Red 19 m) are a
  **visual separation aid**, not real vertical alignments. Underground corridors are drawn
  at their deck height so the whole network stays visible.
- City buildings, trees, roads and landmark models are procedural/schematic. They preserve
  the approximate position of real landmarks but are not architectural reconstructions.
- Fares use a distance-slab approximation of CMRL pricing. Tickets and QR codes are
  simulated and are not valid for travel.
- The simulation is offline: it does not fetch live train positions, disruptions or fares.
- No external API key or secret is used. Wikipedia requests in the data script are
  rate-limited, retried and validated against a Chennai bounding box.

## Tests

```bash
npm test          # 74 tests
npm run typecheck
npm run lint
npm run build
```

Coverage includes network structure and station ordering, interchanges, operational vs
under-construction filtering, route geometry, train physics, door phases, terminus
reversals, fleet snapshots, fare slabs and journey planning, ticket validation, deterministic
tile generation/encoding/decoding, camera poses, walking bounds, coastline ordering and
landmark placement.

## Data and attribution

- Station names, order, Tamil names, layouts and opening status: Wikipedia Chennai Metro
  line articles and CMRL public information, retrieved 2026-12-10. Wikipedia text is
  available under CC BY-SA 4.0.
- Map context and OpenStreetMap-derived conventions: © OpenStreetMap contributors,
  available under the Open Database License (ODbL).
- Landmark coordinates: published approximate coordinates for the real landmarks.
- See [DATA_SOURCES.md](./DATA_SOURCES.md) for the exact files, validation rules and
  caveats.

The application code is provided for demonstration and educational use. Third-party data
and map assets remain subject to their own licences.
