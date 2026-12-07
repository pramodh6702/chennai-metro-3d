import json, os, math, subprocess, sys, urllib.parse

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw")
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "public", "data")
os.makedirs(OUT, exist_ok=True)

def load(name):
    with open(os.path.join(RAW, name), encoding="utf-8") as f:
        return json.load(f)

# ---- landmarks from OSM by name ----
LM_RE = ("Marina Beach|Kapaleeshwarar Temple|Valluvar Kottam|LIC Building|Ripon Building|"
         "Napier Bridge|Guindy National Park|Madras High Court|Fort St. George|San Thome Basilica|"
         "Santhome Basilica|M. A. Chidambaram Stadium|Chennai Lighthouse|Government Museum|"
         "Victoria Public Hall|Government House|Chepauk Stadium|Anna Centenary Library")
lm_path = os.path.join(RAW, "landmarks.json")
if not os.path.exists(lm_path):
    q = ('[out:json][timeout:120];nwr["name"~"^(' + LM_RE + ')$"](12.85,80.05,13.30,80.35);out center tags;')
    url = "https://maps.mail.ru/osm/tools/overpass/api/interpreter?data=" + urllib.parse.quote(q)
    subprocess.run(["curl.exe", "-s", "-A", "ChennaiMetro3D/1.0", "--max-time", "120", url, "-o", lm_path])

landmarks = []
if os.path.exists(lm_path):
    try:
        for e in load("landmarks.json").get("elements", []):
            t = e.get("tags") or {}
            lat = e.get("lat") or (e.get("center") or {}).get("lat")
            lon = e.get("lon") or (e.get("center") or {}).get("lon")
            if lat is None or not t.get("name"):
                continue
            landmarks.append({"name": t["name"], "lat": round(lat, 6), "lon": round(lon, 6),
                              "kind": t.get("tourism") or t.get("historic") or t.get("leisure") or t.get("amenity") or t.get("building") or "landmark"})
    except Exception as ex:
        print("landmarks failed:", ex)
# dedupe by name
seen = set()
landmarks = [l for l in landmarks if not (l["name"] in seen or seen.add(l["name"]))]

# ---- geometry simplification ----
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

def simplify_way(w, eps=0.00007):
    pts = [[round(g["lat"], 6), round(g["lon"], 6)] for g in w.get("geometry", [])]
    if len(pts) < 2:
        return None
    return rdp(pts, eps)

def ways_of(doc):
    out = []
    for w in doc.get("elements", []):
        if w.get("type") != "way":
            continue
        s = simplify_way(w)
        if s and len(s) >= 2:
            out.append(s)
    return out

city = {}
for name, key in [("roads_major", "majorRoads"), ("roads_secondary", "secondaryRoads"),
                  ("railways", "railways"), ("coastline", "coastline"),
                  ("water", "water"), ("parks", "parks")]:
    d = load(f"{name}.json")
    city[key] = ways_of(d)
    print(f"{key}: {len(city[key])} ways")

out = {
    "meta": {
        "attribution": "Map data © OpenStreetMap contributors (ODbL)",
        "origin": {"latitude": 13.0827, "longitude": 80.2707},
    },
    "landmarks": landmarks,
    **city,
}
p = os.path.join(OUT, "chennai-city.json")
with open(p, "w", encoding="utf-8") as f:
    json.dump(out, f, separators=(",", ":"), ensure_ascii=False)
print(f"wrote {p} ({os.path.getsize(p)/1024:.0f} KB), {len(landmarks)} landmarks")
for l in landmarks:
    print("  ", l["name"], l["kind"], l["lat"], l["lon"])
