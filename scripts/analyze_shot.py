import sys
from collections import Counter
try:
    from PIL import Image
except ImportError:
    Image = None

path = sys.argv[1]
if Image is None:
    print("PIL not installed")
    sys.exit(1)
img = Image.open(path).convert('RGB')
w, h = img.size
print("size", w, h)
px = img.load()
sat = 0
bright = 0
colors = Counter()
for y in range(0, h, 3):
    for x in range(0, w, 3):
        r, g, b = px[x, y]
        mx, mn = max(r, g, b), min(r, g, b)
        if mx > 40 and (mx - mn) / mx > 0.35:
            sat += 1
        if mx > 90:
            bright += 1
        colors[(r // 24 * 24, g // 24 * 24, b // 24 * 24)] += 1
total = (w // 3) * (h // 3)
print(f"saturated px: {sat} ({sat/total:.2%}), bright px: {bright} ({bright/total:.2%})")
print("top colors:")
for c, n in colors.most_common(12):
    print("  ", c, f"{n/total:.1%}")
