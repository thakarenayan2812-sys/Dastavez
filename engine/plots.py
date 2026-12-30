"""Made-up field plots inside a real village edge.

Real land records are private, so the prototype never uses them. These plots follow the size of
ordinary farm plots and stay on farm land, but no plot belongs to a real person.
"""

from __future__ import annotations

import math
import random

import numpy as np
from shapely import affinity
from shapely.geometry import Polygon
from shapely.prepared import prep

from .satellite import WET_DB, Scene

MOST = 900
FARM = ("crop_land", "plantation", "fallow", None)


def make(shape, sc: Scene, seed: str, most=MOST) -> list[list]:
    """Rings of plots, in longitude and latitude."""
    rnd = random.Random(seed)
    lat0 = shape.centroid.y
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110600
    lon0 = shape.centroid.x
    m = affinity.affine_transform(shape, [kx, 0, 0, ky, -lon0 * kx, -lat0 * ky])
    grow = max(1.0, math.sqrt(m.area / (110 * 95) / most))  # a big village gets bigger plots, not thousands
    turn = rnd.uniform(-12, 12)
    r = max(abs(v) for v in m.bounds) * 1.5
    inside = prep(m.buffer(-6))
    river = sc.radar(sc.meta["radar_before"]) < WET_DB
    lu = None
    if (sc.folder / "landuse_bhuvan.png").exists():
        import cv2

        lu = cv2.cvtColor(cv2.imread(str(sc.folder / "landuse_bhuvan.png")), cv2.COLOR_BGR2RGB).astype(int)
    from .satellite import LAND_USE

    keys = np.array(list(LAND_USE))
    names = list(LAND_USE.values())

    def farm(ring):
        px = np.clip(sc.to_px(ring).astype(int), 0, [sc.w - 1, sc.h - 1])
        mid = px.mean(0).astype(int)
        pts = np.vstack([px, [mid]])
        if river[pts[:, 1], pts[:, 0]].mean() > 0.1:
            return False
        if lu is None:
            return True
        c = lu[mid[1], mid[0]]
        d = np.abs(keys - c).sum(1)
        return (names[int(d.argmin())] if d.min() < 60 else "other") in FARM

    out, x = [], -r
    while x < r:
        w = rnd.uniform(62, 150) * grow
        y = -r + rnd.uniform(0, 60)
        while y < r:
            h = rnd.uniform(60, 130) * grow
            if rnd.random() > 0.05:
                j = lambda: rnd.uniform(-3, 3)
                q = Polygon(
                    [
                        (x + 3 + j(), y + 3 + j()),
                        (x + w - 3 + j(), y + 3 + j()),
                        (x + w - 3 + j(), y + h - 3 + j()),
                        (x + 3 + j(), y + h - 3 + j()),
                    ]
                )
                q = affinity.rotate(q, turn, origin=(0, 0))
                if q.is_valid and inside.contains(q):
                    ring = [[round(a / kx + lon0, 6), round(b / ky + lat0, 6)] for a, b in q.exterior.coords]
                    if sc.inside(ring) and farm(ring):
                        out.append(ring)
            y += h
        x += w
    if len(out) > most:
        out = [out[i] for i in sorted(rnd.sample(range(len(out)), most))]
    return out
