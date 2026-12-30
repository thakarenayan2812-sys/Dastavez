"""Packs the open DataMeet village boundaries into one small file per state in data/villages.

Source: https://github.com/datameet/indian_village_boundaries (Census 2001 villages, ODbL licence).
Run once:  python tools/make_villages.py <folder of that repository>
"""

import glob
import json
import math
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from shapely.geometry import MultiPolygon, Polygon, shape

from engine.villages import ROOT, STATES, pack

src = Path(sys.argv[1])
ROOT.mkdir(parents=True, exist_ok=True)
for st in STATES:
    f0 = ROOT / f"{st.lower()}.db"
    f0.unlink(missing_ok=True)
    c = sqlite3.connect(f0)
    c.execute(
        "CREATE TABLE v(id INTEGER PRIMARY KEY, name TEXT, taluka TEXT, district TEXT, w REAL, s REAL, e REAL, n REAL, km2 REAL, shape BLOB)"
    )
    rows = 0
    for f in sorted(glob.glob(str(src / st.lower() / "*.geojson"))):
        for x in json.load(open(f, encoding="utf-8"))["features"]:
            p, g = x["properties"], x["geometry"]
            name = " ".join(str(p.get("NAME") or "").split())
            if not g or not name:
                continue
            g = shape(g)
            if not g.is_valid:
                g = g.buffer(0)
            parts = [
                q for q in (g.geoms if isinstance(g, MultiPolygon) else [g]) if isinstance(q, Polygon) and q.area > 0
            ]
            if not parts:
                continue
            g = MultiPolygon(parts)
            tal = p.get("SUB_DIST") or p.get("SUB_DISTRICT") or p.get("TALUK") or p.get("SUB_DIST_CODE") or ""
            small = [q.simplify(2e-4) for q in parts]
            w, s, e, n = g.bounds
            km2 = g.area * 111.32 * math.cos(math.radians((s + n) / 2)) * 110.6
            rows += 1
            c.execute(
                "INSERT INTO v VALUES(?,?,?,?,?,?,?,?,?,?)",
                (
                    rows,
                    name.title() if name.isupper() else name,
                    " ".join(str(tal).split()).title(),
                    " ".join(str(p.get("DISTRICT") or "").split()).title(),
                    *(round(v, 5) for v in (w, s, e, n)),
                    round(km2, 2),
                    pack([list(q.exterior.coords) for q in small if not q.is_empty]),
                ),
            )
    c.executescript(
        "CREATE INDEX v_name ON v(name COLLATE NOCASE); CREATE INDEX v_place ON v(district, taluka); CREATE INDEX v_w ON v(w);"
    )
    c.commit()
    c.execute("VACUUM")
    c.close()
    print(st, rows, "villages,", round(f0.stat().st_size / 1e6, 1), "MB")
