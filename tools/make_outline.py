"""Makes web/public/map/outline.json: state and district edges, dissolved from the village edges in data/villages.

This is the ground of the 'Any place' and 'All villages' maps, so they show something without the internet.
Run: python tools/make_outline.py
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import shapely  # noqa: E402
import shapely.geometry as sg  # noqa: E402

from engine import villages  # noqa: E402


def edges(g, tol, least):
    g = shapely.make_valid(g.buffer(0.004).buffer(-0.004)).simplify(tol)
    L = g.geoms if hasattr(g, "geoms") else [g]
    return [
        [[round(x, 3), round(y, 3)] for x, y in p.exterior.coords]
        for p in L
        if p.geom_type == "Polygon" and p.area > least
    ]


out = []
for st, name in villages.STATES.items():
    if not villages.has(st):
        continue
    by = {}
    for r in villages.db(st).execute("SELECT district, shape FROM v"):
        by.setdefault(r["district"], []).extend(
            sg.Polygon(x).buffer(0) for x in villages.unpack(r["shape"]) if len(x) > 3
        )
    whole = []
    for d, L in by.items():
        g = shapely.union_all(L, grid_size=1e-5)
        whole.append(g.buffer(0.002))
        for ring in edges(g, 0.01, 0.0005):
            f = {"type": "Feature", "properties": {"k": "d"}, "geometry": {"type": "Polygon", "coordinates": [ring]}}
            out.append(f)
    s = shapely.union_all(whole)
    for ring in edges(s, 0.006, 0.002):
        out.append(
            {"type": "Feature", "properties": {"k": "s"}, "geometry": {"type": "Polygon", "coordinates": [ring]}}
        )
    c = s.representative_point()
    out.append(
        {
            "type": "Feature",
            "properties": {"k": "n", "name": villages.local(name)},
            "geometry": {"type": "Point", "coordinates": [round(c.x, 3), round(c.y, 3)]},
        }
    )
    print(st, len(by), "districts")
f = ROOT / "web/public/map/outline.json"
f.parent.mkdir(exist_ok=True)
f.write_text(
    json.dumps({"type": "FeatureCollection", "features": out}, ensure_ascii=False, separators=(",", ":")),
    encoding="utf-8",
)
print(f, round(f.stat().st_size / 1024), "KB")
