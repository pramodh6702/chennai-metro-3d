# Data sources, licences and accuracy

This document records where the simulator's geographic and network data came from, how it
was validated, and what the numbers in the HUD mean. The application deliberately keeps one
source of truth for each kind of data so that the scene, the HUD and the tests cannot drift
apart.

## 1. Metro network data

**File:** `src/data/lines.source.json`

**Used by:** `src/data/lines.ts` (typed registry, route generation, validation), the HUD,
ticket planning and the train fleet.

**Primary sources**

- Wikipedia, *Chennai Metro* and the individual line articles (Blue Line, Green Line,
  Yellow Line / Line 4, Purple Line / Line 3, Red Line / Line 5), retrieved 2026-12-10.
  Wikipedia text is available under CC BY-SA 4.0.
- Chennai Metro Rail Limited (CMRL) public information on corridors, station names, opening
  status and Phase II progress.
- Published station coordinates where available, cross-checked against the Chennai
  bounding box and neighbouring stations.

**What is stored**

- Line id, number, name, Tamil name, colour, opening summary, corridor description,
  published length, design speed and the vertical deck used by the renderer.
- Every station in published order, with English name, short display name, Tamil name,
  layout (`elevated`, `underground`, `at-grade`), opening status and compiled coordinates.
- Depot entries that appear in published tables but are not passenger stops are listed
  under `excluded` (for example Semmancheri Depot and Madhavaram Depot) and are not rendered
  as stations.

**Counts**

| Measure | Value |
| --- | --- |
| Corridors | 5 |
| Unique stations | 142 |
| Line-stop entries | 158 |
| Blue stations | 26 |
| Green stations | 17 |
| Yellow stations | 27 |
| Purple stations | 46 |
| Red stations | 42 |

Interchanges are derived from shared station ids, not from a separate hand-maintained list.
Examples: Central (Blue/Green), Alandur (Blue/Green/Red), Vadapalani (Green/Yellow),
Koyambedu (Green/Red), Thirumangalam (Green/Red), St. Thomas Mount (Green/Red), Kilpauk
(Green/Purple), Thousand Lights (Blue/Purple), Thirumayilai (Yellow/Purple), Alwarthirunagar
and Valasaravakkam (Yellow/Red), Karambakkam (Yellow/Red) and Sholinganallur (Purple/Red).

## 2. Operational status policy

The scene must never imply that a train runs through a construction site, so status is
resolved per line, not only per station:

1. A station is **operational on a line** only when that line's row says it is open.
2. The fleet only stops at indices in `line.stops`, which is the filtered list of operational
   platforms.
3. A partially open corridor is represented by its **contiguous open segment**. If an
   under-construction gap exists, no service is invented across it.
4. Under-construction corridors are drawn dimmed and have no train service.

Current result:

- **Blue** and **Green** are fully operational.
- **Yellow** is partially operational. The contiguous open section is **Porur Junction ↔
  Poonamallee Bypass** (indices 17–26). Lighthouse, Kutchery Road, Thirumayilai, Alwarpet,
  Bharathidasan Road, Boat Club, Nandanam, Panagal Park, Kodambakkam, Kodambakkam
  Powerhouse, Vadapalani, Saligramam, Virugambakkam South, Alwarthirunagar, Valasaravakkam,
  Karambakkam and Alapakkam are shown as Yellow Line construction sites. Several of those
  stations are operational on other lines, but their Yellow platforms are not in service.
- **Purple** and **Red** are under construction and have no passenger service.

If a future update changes the open section, edit `lines.source.json` only; the registry,
station stops, journey planner, fleet and tests derive from it.

## 3. Coordinates

**File:** `src/data/station-coordinates.generated.json`
**Generator:** `scripts/fetch-station-coordinates.mjs`

1. The script reads `lines.source.json` and de-duplicates station ids.
2. It queries Wikipedia/Wikidata for published coordinates in batches of at most 20
   stations, retries HTTP 429 responses, and follows redirect aliases for renamed stations.
3. Every result is validated:
   - must be a finite latitude/longitude;
   - must fall inside the Chennai bounding box `12.7 ≤ lat ≤ 13.4`, `79.9 ≤ lon ≤ 80.5`;
   - must be within 5 km of the compiled anchor for the same station, otherwise the match is
     rejected.
4. Rejected or missing matches keep the compiled/interpolated coordinate and are marked
   `approximate`. Accepted matches are marked `wikipedia`.
5. The generated file is committed so the app builds offline and deterministically.

Current provenance:

| Source | Stations |
| --- | --- |
| `wikipedia` (validated published coordinate) | 27 |
| `approximate` (compiled/interpolated) | 115 |
| Total | 142 |

**Accuracy caveat:** approximate coordinates are intended to be accurate to roughly
100–250 m, which is adequate for a schematic city view but not for navigation or engineering.
The HUD marks them with `≈` and the station list tooltip points here. Coordinates are never
presented as survey-grade.

## 4. Scene geometry

### Deck heights

Blue 9 m, Green 11.5 m, Yellow 14 m, Purple 16.5 m, Red 19 m. These values are a **visual
separation aid** so five corridors can be seen at once without z-fighting. They are not the
real vertical alignment; underground corridors are drawn at their deck height for the same
reason. The HUD reports the published layout separately.

### City tiles

**File:** `src/sim/tiles.ts`

City tiles are procedural, deterministic and illustrative:

- 900 m square tiles with a 4 × 4 block grid, roads, buildings and trees.
- Seeded only by tile coordinates (`mulberry32` + coordinate hash), so the same tile is
  identical on every client and after reload.
- Generated → encoded to a compact binary payload (`CMT1` magic, 12-byte header, 10-byte
  buildings, 6-byte trees) → decoded → rendered. Round-trip behaviour is unit-tested.
- Tiles whose centre lies east of the schematic coastline are skipped so buildings are not
  placed in the Bay of Bengal.
- Buildings inside landmark clearances are removed to avoid intersections with the
  schematic landmark models.

These are **not OpenStreetMap building footprints** and must not be read as real addresses
or property boundaries.

### Coastline and landmarks

**File:** `src/data/landmarks.ts`

- The coastline is a coarse north–south polyline through published approximate points on
  the Bay of Bengal. It is used only to separate land from water and to place the sand band.
- Landmarks use published approximate coordinates and are rendered as low-poly schematic
  stand-ins: Marina Beach, Kapaleeshwarar Temple, Ripon Building, Chennai Lighthouse,
  Chennai Port, Guindy National Park and Valluvar Kottam.
- The models are not architectural reconstructions. Their labels make clear that they are
  landmarks, not station infrastructure.

### OpenStreetMap and ODbL

The geographic layer follows OSM-compatible conventions (WGS84, local metric projection,
north = −Z) and the UI carries the standard attribution:

> © OpenStreetMap contributors, Open Database License (ODbL)

The current build **does not download or bundle OSM extracts at build or run time**; the
city fabric is procedural. The attribution is retained because the project is designed to
accept OSM-derived context tiles or footprints, and any such data must remain under ODbL
with attribution. If OSM data is added later, record the extract date, the Overpass/planet
source, the licence notice and any modifications here.

## 5. Fares and tickets

**File:** `src/sim/fares.ts`

- Distance slabs are a simulation approximation of CMRL pricing (₹10 to ₹50 by distance).
- Journey planning is Dijkstra over `(station, line)` pairs, restricted to operational
  stops, with a 90 m walking penalty for interchanges.
- Tickets, codes and QR-style matrices are deterministic and local. They are **not valid for
  travel** and are not connected to any ticketing system.
- No personal data is collected. Nothing is sent to a server.

## 6. Live data

There is no live feed. Train positions, occupancies, delays and weather are simulated.
Tamil names and station status were compiled on 2026-12-10; always check CMRL for current
service information.

## 7. Licence summary

| Asset | Licence / status |
| --- | --- |
| Application source code | Demonstration/educational use; no separate licence file is included |
| Station names, order and status compiled from Wikipedia | CC BY-SA 4.0, attribution to Wikipedia contributors |
| CMRL public information | © Chennai Metro Rail Limited; used for factual reference |
| OpenStreetMap attribution/conventions | ODbL; see above |
| Procedural city tiles, train models, landmark models | Original work created for this project |
| Ticket codes, QR-style matrices | Simulated; no real ticketing standard |

When reusing or redistributing this project, preserve the attribution above and keep the
"simulated" labels on fares, tickets and city geometry.
