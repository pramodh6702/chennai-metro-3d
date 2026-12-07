import json, os, sys, urllib.parse, subprocess

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw")
inter = json.load(open(os.path.join(HERE, "intermediate.json"), encoding="utf-8"))
missing = [s["name"] for s in inter["stations"] if s.get("lat") is None]

ALIAS = {
    "Puratchi Thalaivi Dr. J. Jayalalithaa CMBT": ["Puratchi Thalaivi Dr. J. Jayalalithaa CMBT metro station", "CMBT metro station"],
    "Chennai Airport": ["Chennai International Airport metro station"],
    "AG – DMS": ["AG-DMS metro station"],
}
title_for = {}
for name in missing:
    cands = ALIAS.get(name, []) + [f"{name} metro station"]
    title_for[name] = cands

all_titles = sorted({t for v in title_for.values() for t in v})
result = {}
for i in range(0, len(all_titles), 40):
    batch = all_titles[i:i+40]
    url = ("https://en.wikipedia.org/w/api.php?action=query&prop=coordinates&format=json&formatversion=2&redirects=1&titles="
           + urllib.parse.quote("|".join(batch)))
    out = subprocess.run(["curl.exe", "-s", "-A", "ChennaiMetro3D/1.0", url], capture_output=True, text=True, encoding="utf-8").stdout
    try:
        d = json.loads(out)
    except Exception:
        print("bad response", out[:200]); continue
    q = d.get("query", {})
    # map normalized/redirected titles back
    back = {}
    for n in q.get("normalized", []):
        back[n["to"]] = n["from"]
    for r in q.get("redirects", []):
        back[r["to"]] = back.get(r["from"], r["from"])
    for p in q.get("pages", []):
        if "coordinates" in p:
            t = p["title"]
            orig = back.get(t, t)
            result[orig] = (p["coordinates"][0]["lat"], p["coordinates"][0]["lon"])
    print(f"batch {i}: {len(q.get('pages', []))} pages, {sum('coordinates' in p for p in q.get('pages', []))} with coords")

mapped = {}
for name, cands in title_for.items():
    for c in cands:
        if c in result:
            mapped[name] = result[c]
            break
with open(os.path.join(RAW, "wiki_coords.json"), "w", encoding="utf-8") as f:
    json.dump(mapped, f, indent=1, ensure_ascii=False)
print(f"\n{len(mapped)}/{len(missing)} resolved")
print("still missing:", [n for n in missing if n not in mapped])
