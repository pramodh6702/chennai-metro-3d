"""Bake Chennai Metro network + city geometry from OpenStreetMap and Wikipedia sources.

Outputs:
  src/data/network.json        - lines, stations, real OSM track alignment
  public/data/chennai-city.json - roads, water, parks, railways, coastline

Geographic data (c) OpenStreetMap contributors (ODbL).
Station names/order from Wikipedia line articles (CC BY-SA 4.0).
"""
import json, os, math, re, sys, unicodedata, difflib

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw")
ROOT = os.path.dirname(HERE)

def load(name):
    with open(os.path.join(RAW, name), encoding="utf-8") as f:
        return json.load(f)

LINE_META = {
    "blue":   {"ref": "1", "name": "Blue Line",   "color": "#3281c4", "status": "operational", "colorName": "Blue"},
    "green":  {"ref": "2", "name": "Green Line",  "color": "#53b848", "status": "operational", "colorName": "Green"},
    "purple": {"ref": "3", "name": "Purple Line", "color": "#a855f7", "status": "under_construction", "colorName": "Purple"},
    "yellow": {"ref": "4", "name": "Yellow Line", "color": "#f5c542", "status": "partial", "colorName": "Yellow"},
    "red":    {"ref": "5", "name": "Red Line",    "color": "#ef4444", "status": "under_construction", "colorName": "Red"},
}

def wiki_text(k):
    return load(f"wiki_{k}.json")["parse"]["wikitext"]

CANON = {
    "central": "Chennai Central",
    "chennai central": "Chennai Central",
    "puratchi thalaivar dr. m.g. ramachandran central": "Chennai Central",
    "st. thomas mount": "St. Thomas Mount",
    "st thomas mount": "St. Thomas Mount",
    "chennai airport": "Chennai Airport",
    "chennai international airport": "Chennai Airport",
    "cmbt": "CMBT",
    "puratchi thalaivi dr. j. jayalalithaa cmbt": "CMBT",
    "alwar thirunagar": "Alwarthirunagar",
}
def clean_name(n):
    n = n.strip()
    n = re.sub(r"\s*\(.*?\)\s*$", "", n)
    n = re.sub(r"\s+[Mm]etro(\s+[Ss]tation)?$", "", n)
    n = re.sub(r"\s+[Ss]tation$", "", n)
    return n.strip()
def canon(n):
    return CANON.get(n.lower().strip(), n)

def parse_list(k):
    w = wiki_text(k)
    rows, tamil = [], {}
    if k in ("purple", "red"):
        for num, name, ta in re.findall(r"\|\s*(\d+)\s*\|\|\s*\{\{stl\|Chennai Metro\|([^}]+)\}\}\s*\|\|\s*([^|\n]+)", w):
            name = canon(clean_name(name.split("|")[0]))
            ta = ta.strip()
            if ta and not ta.startswith("[") and ta != name:
                tamil[name] = ta
            rows.append((int(num), name))
        out, seen = [], set()
        for _, name in sorted(rows):
            if name not in seen:
                seen.add(name); out.append(name)
        return out, tamil
    for line in w.split("\n"):
        m = re.match(r"^\|\s*\{\{stl\|Chennai Metro\|([^}]+)\}\}", line)
        if m:
            rows.append(canon(clean_name(m.group(1).split("|")[0])))
            continue
        m = re.match(r"^\|\s*\[\[([^\]|]*(?:metro|Metro)[^\]|]*)(?:\|([^\]]+))?\]\]", line)
        if m:
            rows.append(canon(clean_name(m.group(2) or m.group(1))))
    dedup = []
    for r in rows:
        if not dedup or dedup[-1] != r:
            dedup.append(r)
    start = end = None
    for line in w.split("\n"):
        if line.startswith("| start ="):
            start = canon(clean_name(line.split("|")[-1].split("}}")[0].split("|")[-1]))
        if line.startswith("| end ="):
            end = canon(clean_name(line.split("|")[-1].split("}}")[0].split("|")[-1]))
    best, bestscore = [], -1
    n = len(dedup)
    for i in range(n):
        seen = []
        for j in range(i, n):
            if dedup[j] in seen:
                break
            seen.append(dedup[j])
            score = len(seen) + (60 if start in seen else 0) + (60 if end in seen else 0)
            if (dedup[i] in (start, end)) and (dedup[j] in (start, end)) and dedup[i] != dedup[j]:
                score += 40
            if score > bestscore:
                best, bestscore = list(seen), score
    if start and start not in best:
        best.insert(0, start)
    if end and end not in best:
        best.append(end)
    return best, tamil

line_stations, tamil_names = {}, {}
for k in LINE_META:
    names, ta = parse_list(k)
    line_stations[k] = names
    tamil_names.update(ta)
    print(f"{k:7s} {len(names):2d} stations: {names[0]} -> {names[-1]}")

# ---------------------------------------------------------------- track geometry
REL_ID = {"blue": 7845610, "green": 7845612, "purple": 12824257, "yellow": 12824987, "red": 12828618}
waytags = {}
for f in ("waytags_0.json", "waytags_1.json"):
    p = os.path.join(RAW, f)
    if not os.path.exists(p):
        continue
    try:
        d = load(f)
    except Exception:
        continue
    for e in d.get("elements", []):
        waytags[e["id"]] = e.get("tags", {})

def way_kind(tags):
    try:
        layer = float(tags.get("layer", 0))
    except (TypeError, ValueError):
        layer = 0.0
    if tags.get("tunnel") in ("yes", "building_passage") or layer < 0:
        return "underground"
    if tags.get("bridge") or layer > 0:
        return "elevated"
    return "ground"

def rdp(points, eps):
    if len(points) < 3:
        return points
    def perp(p, a, b):
        ax, ay = a; bx, by = b; px, py = p
        dx, dy = bx - ax, by - ay
        if dx == dy == 0:
            return math.hypot(px - ax, py - ay)
        t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
        return math.hypot(px - (ax + t * dx), py - (ay + t * dy))
    dmax, idx = 0, 0
    for i in range(1, len(points) - 1):
        d = perp(points[i], points[0], points[-1])
        if d > dmax:
            dmax, idx = d, i
    if dmax > eps:
        return rdp(points[:idx+1], eps)[:-1] + rdp(points[idx:], eps)
    return [points[0], points[-1]]

def in_chennai(p):
    return 12.80 <= p[0] <= 13.35 and 80.00 <= p[1] <= 80.40

def relation_track(rid):
    p = os.path.join(RAW, f"rel_{rid}.json")
    if not os.path.exists(p):
        return []
    try:
        d = load(f"rel_{rid}.json")
    except Exception:
        return []
    if not d.get("elements"):
        return []
    segments, cur = [], {"kind": None, "pts": []}
    for m in d["elements"][0]["members"]:
        if m["type"] != "way" or "geometry" not in m:
            continue
        kind = way_kind(waytags.get(m["ref"], {}))
        pts = [(g["lat"], g["lon"]) for g in m["geometry"] if in_chennai((g["lat"], g["lon"]))]
        if len(pts) < 2:
            continue
        if cur["pts"] and cur["kind"] == kind:
            last = cur["pts"][-1]
            if math.hypot(pts[0][0]-last[0], pts[0][1]-last[1]) > math.hypot(pts[-1][0]-last[0], pts[-1][1]-last[1]):
                pts = pts[::-1]
            cur["pts"].extend(pts[1:])
        else:
            if cur["pts"]:
                segments.append(cur)
            cur = {"kind": kind, "pts": pts}
    if cur["pts"]:
        segments.append(cur)
    out = []
    for seg in segments:
        pts, seen = [], set()
        for pt in seg["pts"]:
            key = (round(pt[0], 6), round(pt[1], 6))
            if key not in seen:
                seen.add(key); pts.append([key[0], key[1]])
        pts = rdp(pts, 0.00004)
        if len(pts) >= 2:
            out.append({"kind": seg["kind"], "pts": pts})
    return out

track_by_line = {}
for k, rid in REL_ID.items():
    track_by_line[k] = relation_track(rid)

# Yellow: use the full-line OSM alignment when available (covers under-construction section)
try:
    yf = load("yellow_full.json")
    ways = [e for e in yf.get("elements", []) if e.get("type") == "way" and e.get("geometry")]
    if ways:
        w = ways[0]
        pts = [[round(g["lat"], 6), round(g["lon"], 6)] for g in w["geometry"] if in_chennai((g["lat"], g["lon"]))]
        pts = rdp(pts, 0.00004)
        track_by_line["yellow"] = [{"kind": "elevated", "pts": pts}]
except Exception as e:
    print("yellow full track unavailable:", e)

for k in LINE_META:
    t = track_by_line.get(k, [])
    print(f"{k:7s} track: {len(t)} segs, {sum(len(s['pts']) for s in t)} pts")

def dist_m(a, b):
    return math.hypot((a[0]-b[0])*110574, (a[1]-b[1])*111320*math.cos(math.radians(13.08)))

# complete partial alignments using the verified station coordinates (flagged schematic)
def complete_track(k, segs):
    names = line_stations[k]
    known = [n for n in names if stations[n]["lat"] is not None]
    pts = [p for s in segs for p in s["pts"]]
    if not pts or not known:
        return segs
    def nearest_idx(ll):
        best, bi = 1e18, 0
        for i, n in enumerate(names):
            if stations[n]["lat"] is None:
                continue
            d = dist_m((stations[n]["lat"], stations[n]["lon"]), ll)
            if d < best:
                best, bi = d, i
        return bi
    i0, i1 = nearest_idx(pts[0]), nearest_idx(pts[-1])
    if i0 > i1:
        segs = [{"kind": s["kind"], "pts": s["pts"][::-1]} for s in reversed(segs)]
        i0, i1 = i1, i0
    kind0 = segs[0]["kind"] if segs else "elevated"
    kind1 = segs[-1]["kind"] if segs else "elevated"
    out = []
    if i0 > 0:
        head = [[stations[names[i]]["lat"], stations[names[i]]["lon"]] for i in range(i0-1, -1, -1)]
        out.append({"kind": kind0, "pts": head, "schematic": True})
    out.extend(segs)
    if i1 < len(names) - 1:
        tail = [[stations[names[i]]["lat"], stations[names[i]]["lon"]] for i in range(i1+1, len(names))]
        out.append({"kind": kind1, "pts": tail, "schematic": True})
    return out

# stations must carry coordinates before completion
# ---------------------------------------------------------------- station coordinates
nodes = load("stations.json")["elements"]
def norm(n):
    n = unicodedata.normalize("NFKD", n).lower()
    n = n.replace("–", "-").replace("'", "").replace(".", "").replace(",", "")
    n = re.sub(r"\b(metro|station|junction|terminus)\b", "", n)
    n = re.sub(r"\s+", " ", n).strip()
    return n

ALIASES = {
    "Chennai Central": ["central", "puratchi thalaivar dr m g ramachandran central"],
    "Chennai Airport": ["chennai international airport", "airport"],
    "CMBT": ["chennai mofussil bus terminus", "kilambakkam"],
    "St. Thomas Mount": ["st thomas mount", "parangimalai"],
    "High Court": ["madras high court"],
    "Government Estate": ["arasar govt estate"],
    "Alwarthirunagar": ["alwar thirunagar"],
    "AG – DMS": ["ag dms", "ag-dms"],
}

named = []
for n in nodes:
    t = n.get("tags") or {}
    nm = t.get("name:en") or t.get("name")
    if not nm:
        continue
    named.append({"lat": n["lat"], "lon": n["lon"], "name": nm, "norm": norm(nm), "tamil": t.get("name")})

def find_coord(name):
    variants = {norm(name)} | {norm(a) for a in ALIASES.get(name, [])}
    for nd in named:
        if nd["norm"] in variants:
            if nd["norm"] == "koyambedu" and name == "CMBT":
                continue
            return nd["lat"], nd["lon"], "osm"
    ta = tamil_names.get(name)
    if ta:
        for nd in named:
            if nd["tamil"] == ta:
                return nd["lat"], nd["lon"], "osm-tamil"
    best, bs = None, 0.0
    for nd in named:
        for v in variants:
            if not v:
                continue
            score = difflib.SequenceMatcher(None, v, nd["norm"]).ratio()
            if (v in nd["norm"] or nd["norm"] in v) and abs(len(v) - len(nd["norm"])) < 12:
                score = max(score, 0.9)
            if score > bs:
                bs, best = score, nd
    if best and bs >= 0.86:
        return best["lat"], best["lon"], "osm-fuzzy"
    return None

wiki_coords = {}
p = os.path.join(RAW, "wiki_coords.json")
if os.path.exists(p):
    wiki_coords = json.load(open(p, encoding="utf-8"))

stations = {}
order_index = {}
for k, names in line_stations.items():
    for i, nm in enumerate(names):
        st = stations.setdefault(nm, {"name": nm, "lines": [], "lat": None, "lon": None, "source": None, "approximate": False})
        if k not in st["lines"]:
            st["lines"].append(k)
        order_index[(k, nm)] = i
        if st["lat"] is None:
            c = find_coord(nm)
            if c:
                st["lat"], st["lon"], st["source"] = c
for nm, st in stations.items():
    if st["lat"] is None and nm in wiki_coords:
        st["lat"], st["lon"] = wiki_coords[nm]
        st["source"] = "wikipedia"

# place-name approximate coordinates for u/c stations lacking exact data
places = []
try:
    for e in load("places_named.json").get("elements", []):
        t = e.get("tags") or {}
        nm = t.get("name")
        if not nm:
            continue
        lat = e.get("lat") or (e.get("center") or {}).get("lat")
        lon = e.get("lon") or (e.get("center") or {}).get("lon")
        if lat is None:
            continue
        places.append({"name": nm, "lat": lat, "lon": lon, "tags": t})
except Exception as ex:
    print("places unavailable:", ex)

def track_points(k):
    return [(p[0], p[1]) for seg in track_by_line.get(k, []) for p in seg["pts"]]

def nearest_on_track(k, ll):
    pts = track_points(k)
    if not pts:
        return None
    best = min(pts, key=lambda p: dist_m(p, ll))
    return best, dist_m(best, ll)

for nm, st in stations.items():
    if st["lat"] is not None:
        continue
    # 1) named place feature close to the line
    cand = []
    n0 = norm(nm)
    for pl in places:
        pn = norm(pl["name"])
        if pn == n0 or difflib.SequenceMatcher(None, pn, n0).ratio() > 0.92:
            for k in st["lines"]:
                near = nearest_on_track(k, (pl["lat"], pl["lon"]))
                if near and near[1] < 3000:
                    cand.append((near[1], pl))
    if cand:
        cand.sort(key=lambda c: c[0])
        pl = cand[0][1]
        st["lat"], st["lon"], st["source"] = pl["lat"], pl["lon"], "osm-place"
        st["approximate"] = True
        continue
    # 2) interpolate along track between nearest known stations
    k = st["lines"][0]
    names = line_stations[k]
    idx = order_index[(k, nm)]
    lo = idx - 1
    while lo >= 0 and stations[names[lo]]["lat"] is None:
        lo -= 1
    hi = idx + 1
    while hi < len(names) and stations[names[hi]]["lat"] is None:
        hi += 1
    if lo >= 0 and hi < len(names):
        a = stations[names[lo]]; b = stations[names[hi]]
        f = (idx - lo) / (hi - lo)
        st["lat"] = a["lat"] + (b["lat"] - a["lat"]) * f
        st["lon"] = a["lon"] + (b["lon"] - a["lon"]) * f
        st["source"] = "interpolated"
        st["approximate"] = True
        continue
    # one-sided: extend past the last known station along the line direction
    anchor_i = lo if lo >= 0 else hi
    if anchor_i >= 0:
        a = stations[names[anchor_i]]
        other_i = 0 if anchor_i > idx else len(names) - 1
        b = stations[names[other_i]]
        if b["lat"] is None:
            b = next((stations[names[x]] for x in range(len(names)) if stations[names[x]]["lat"] is not None), None)
        if b is not None:
            dx, dy = b["lon"] - a["lon"], b["lat"] - a["lat"]
            ln = math.hypot(dx, dy) or 1
            step = 0.012 / ln  # ~1.2 km in degrees
            d = abs(idx - anchor_i)
            st["lat"] = a["lat"] + dy * step * d
            st["lon"] = a["lon"] + dx * step * d
            st["source"] = "extrapolated"
            st["approximate"] = True

# Yellow's OSM alignment only covered part of the line; bridge the rest with verified station coordinates
track_by_line["yellow"] = complete_track("yellow", track_by_line.get("yellow", []))

missing = [s["name"] for s in stations.values() if s["lat"] is None]
approx = [s["name"] for s in stations.values() if s["approximate"]]
print(f"\nstations: {len(stations)} | missing: {len(missing)} | approximate: {len(approx)}")
print("MISSING:", missing)
print("APPROX:", approx)

# ---------------------------------------------------------------- final network
def slug(n):
    s = unicodedata.normalize("NFKD", n).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

# canonical duplicate station names across lines (same station complex)
MERGE = {"cmbt": "CMBT"}
station_ids = {}
for nm in stations:
    station_ids[nm] = slug(nm)

lines_out = []
for k, meta in LINE_META.items():
    names = line_stations[k]
    segs = track_by_line.get(k, [])
    length = sum(dist_m(segs[i]["pts"][j], segs[i]["pts"][j+1]) for i in range(len(segs)) for j in range(len(segs[i]["pts"])-1)) if segs else 0
    lines_out.append({
        "id": k,
        "ref": meta["ref"],
        "name": meta["name"],
        "color": meta["color"],
        "colorName": meta["colorName"],
        "status": meta["status"],
        "stationIds": [station_ids[n] for n in names],
        "track": segs,
        "lengthKm": round(length / 1000, 2),
    })

# per-station track kind -> station type
def classify_station(st):
    kinds = []
    for k in st["lines"]:
        pts = track_points(k)
        if not pts or st["lat"] is None:
            continue
        near = min(pts, key=lambda p: dist_m(p, (st["lat"], st["lon"])))
        d = dist_m(near, (st["lat"], st["lon"]))
        for seg in track_by_line[k]:
            if any(abs(pp[0]-near[0]) < 1e-9 and abs(pp[1]-near[1]) < 1e-9 for pp in seg["pts"]):
                kinds.append((d, seg["kind"]))
    kinds = [kd for kd in kinds if kd[0] < 900]
    if not kinds:
        return "elevated"
    kinds.sort()
    return kinds[0][1]

# operational ranges
OP_RANGE = {"yellow": ("Vadapalani", "Poonamallee Bypass")}

stations_out = []
for nm, st in stations.items():
    if st["lat"] is None:
        continue
    status = "under_construction"
    for k in st["lines"]:
        meta = LINE_META[k]
        if meta["status"] == "operational":
            status = "operational"; break
        if meta["status"] == "partial":
            a, b = OP_RANGE["yellow"]
            names = line_stations["yellow"]
            i, j, si = names.index(a), names.index(b), names.index(nm)
            if min(i, j) <= si <= max(i, j):
                status = "operational"; break
    stations_out.append({
        "id": station_ids[nm],
        "name": nm,
        "tamil": tamil_names.get(nm),
        "latitude": round(st["lat"], 6),
        "longitude": round(st["lon"], 6),
        "lines": st["lines"],
        "interchange": len(st["lines"]) > 1,
        "type": classify_station(st),
        "status": status,
        "approximate": st["approximate"],
        "source": st["source"],
    })

# drop stations without coordinates from line stationIds
valid_ids = {s["id"] for s in stations_out}
for ln in lines_out:
    ln["stationIds"] = [i for i in ln["stationIds"] if i in valid_ids]

out = {
    "meta": {
        "name": "Chennai Metro 3D",
        "generated": "baked from OpenStreetMap + Wikipedia",
        "attribution": "Metro data © OpenStreetMap contributors (ODbL); station names from Wikipedia (CC BY-SA 4.0)",
        "origin": {"latitude": 13.0827, "longitude": 80.2707, "name": "Chennai Central"},
    },
    "lines": lines_out,
    "stations": stations_out,
}
os.makedirs(os.path.join(ROOT, "src", "data"), exist_ok=True)
with open(os.path.join(ROOT, "src", "data", "network.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
print(f"\nwrote src/data/network.json: {len(lines_out)} lines, {len(stations_out)} stations")
for ln in lines_out:
    print(f"  {ln['name']}: {len(ln['stationIds'])} stations, {ln['lengthKm']} km")
