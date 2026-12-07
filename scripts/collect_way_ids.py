import json, os, glob

RAW = os.path.join(os.path.dirname(__file__), "raw")
ids = set()
for p in glob.glob(os.path.join(RAW, "rel_*.json")):
    try:
        d = json.load(open(p, encoding="utf-8"))
    except Exception:
        continue
    if not d.get("elements"):
        continue
    for m in d["elements"][0]["members"]:
        if m["type"] == "way":
            ids.add(m["ref"])
ids = sorted(ids)
print(len(ids))
chunks = [ids[i:i+50] for i in range(0, len(ids), 50)]
queries = []
for c in chunks:
    queries.append("[out:json];way(id:" + ",".join(str(x) for x in c) + ");out tags;")
open(os.path.join(RAW, "waytag_queries.txt"), "w", encoding="utf-8").write("\n---\n".join(queries))
print("written", len(queries), "queries")
