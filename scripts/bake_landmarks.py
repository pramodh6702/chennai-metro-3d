import json, os, subprocess, sys, urllib.parse

sys.stdout.reconfigure(encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "public", "data", "chennai-city.json")
city = json.load(open(p, encoding="utf-8"))

items = [
    ("Marina Beach", "beach"),
    ("Kapaleeshwarar Temple", "temple"),
    ("Valluvar Kottam", "monument"),
    ("LIC Building", "tower"),
    ("Ripon Building", "heritage"),
    ("Napier Bridge", "bridge"),
    ("Guindy National Park", "park"),
    ("Madras High Court", "heritage"),
    ("Fort St. George", "fort"),
    ("San Thome Basilica", "church"),
    ("M. A. Chidambaram Stadium", "stadium"),
    ("Chennai Lighthouse", "tower"),
    ("Government Museum, Chennai", "museum"),
    ("Victoria Public Hall", "heritage"),
]
titles = "|".join(t for t, _ in items)
url = ("https://en.wikipedia.org/w/api.php?action=query&prop=coordinates&format=json&formatversion=2&redirects=1&titles="
       + urllib.parse.quote(titles))
out = subprocess.run(["curl.exe", "-s", "-A", "ChennaiMetro3D/1.0", url], capture_output=True, text=True, encoding="utf-8").stdout
d = json.loads(out)
q = d.get("query", {})
back = {}
for r in q.get("redirects", []):
    back[r["to"]] = r["from"]
for n in q.get("normalized", []):
    back[n["to"]] = back.get(n["from"], n["from"])
coords = {}
for page in q.get("pages", []):
    if "coordinates" in page:
        t = back.get(page["title"], page["title"])
        coords[t] = (page["coordinates"][0]["lat"], page["coordinates"][0]["lon"])
landmarks = []
for title, kind in items:
    if title in coords:
        landmarks.append({"name": title, "lat": round(coords[title][0], 6), "lon": round(coords[title][1], 6), "kind": kind})
city["landmarks"] = landmarks
json.dump(city, open(p, "w", encoding="utf-8"), separators=(",", ":"), ensure_ascii=False)
print(f"landmarks: {len(landmarks)}")
for l in landmarks:
    print("  ", l["name"], l["lat"], l["lon"])
