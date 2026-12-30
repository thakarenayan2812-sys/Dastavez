"""Measures flood water, crop greenness and burn change from saved satellite pictures.

Radar  (Sentinel-1): calm water looks dark. A spot is newly wet when it is below -14 dB
                     after the flood, was above -14 dB before, and is at least 3 dB darker.
Crop   (Sentinel-2): NDVI, a greenness number. A big fall means the crop suffered.
Burn   (Sentinel-2): NBR. A sharp fall suggests burning, but harvest lowers it too.
"""

from __future__ import annotations

import functools
import json
import math
import os
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent / "data" / "satellite"
WET_DB, DROP_DB = -14.0, 3.0  # our starting points, not official limits
SMOOTH_M = 50  # smooth radar over about 50 m
NOT_CLEAR = (0, 1, 2, 3, 8, 9, 10, 11)  # Sentinel-2 classes that are cloud, shadow, snow, no data
LAND_USE = {
    (255, 255, 115): "crop_land",
    (255, 242, 30): "plantation",
    (255, 255, 190): "fallow",
    (168, 0, 0): "village",
    (0, 62, 222): "river",
    (255, 26, 255): "scrub",
}


def window(m: np.ndarray) -> tuple:
    """The smallest part of the picture that holds the field."""
    y, x = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0))
    return np.s_[y[0] : y[-1] + 1, x[0] : x[-1] + 1]


class Scene:
    def __init__(self, key: str, meta: dict, folder: Path):
        self.key, self.meta, self.folder = key, meta, folder
        self.w, self.h = meta["size"]
        self.west, self.south, self.east, self.north = meta["bbox"]
        lat = math.radians((self.south + self.north) / 2)
        self.mx = (self.east - self.west) * 111320 * math.cos(lat) / self.w  # metres per picture pixel
        self.my = (self.north - self.south) * 110600 / self.h
        self._cache: dict = {}

    # --- reading pictures -------------------------------------------------
    def _grey(self, name: str) -> np.ndarray:
        a = cv2.imread(str(self.folder / f"{name}.png"), cv2.IMREAD_GRAYSCALE)
        if a is None:
            raise FileNotFoundError(name)
        return a.astype(np.float32)

    def dates(self, kind: str) -> list[str]:
        return sorted(p.stem.split("_", 1)[1] for p in self.folder.glob(f"{kind}_*.png"))

    def _memo(self, key, make):
        if key not in self._cache:
            self._cache[key] = make()
        return self._cache[key]

    def ndvi(self, date):
        return self._memo(("n", date), lambda: self._grey(f"crop_{date}") / 255 * 1.2 - 0.2)

    def nbr(self, date):
        return self._memo(("b", date), lambda: self._grey(f"burn_{date}") / 255 * 1.4 - 0.6)

    def radar(self, date) -> np.ndarray:
        def make():
            power = 10 ** ((self._grey(f"radar_{date}") / 255 * 26 - 26) / 10)  # average in power, not dB
            kx, ky = (max(1, round(SMOOTH_M / m) | 1) for m in (self.mx, self.my))
            return 10 * np.log10(np.maximum(cv2.blur(power, (kx, ky), borderType=cv2.BORDER_REFLECT), 1e-6))

        return self._memo(("r", date), make)

    def clear(self, date) -> np.ndarray | None:
        if not (self.folder / f"cloud_{date}.png").exists():
            return None
        return self._memo(
            ("c", date), lambda: ~np.isin(np.rint(self._grey(f"cloud_{date}") / 255 * 11).astype(int), NOT_CLEAR)
        )

    # --- maps -------------------------------------------------------------
    def newly_wet(self, after: str, wet_db=WET_DB, drop_db=DROP_DB, part=np.s_[:, :]) -> np.ndarray:
        """part limits the work to one window of the picture. The answer inside it is the same."""
        a, b = self.radar(after)[part], self.radar(self.meta["radar_before"])[part]
        return (a < wet_db) & (b >= wet_db) & (b - a >= drop_db)  # wet now, was not water before, and clearly darker

    # --- shapes -----------------------------------------------------------
    def to_px(self, ring) -> np.ndarray:
        p = np.asarray(ring, float)
        return np.stack(
            [
                (p[:, 0] - self.west) / (self.east - self.west) * self.w,
                (self.north - p[:, 1]) / (self.north - self.south) * self.h,
            ],
            1,
        )

    def mask(self, ring) -> np.ndarray:
        m = np.zeros((self.h, self.w), np.uint8)
        cv2.fillPoly(m, [np.rint(self.to_px(ring)).astype(np.int32)], 1)
        return m.astype(bool)

    def inside(self, ring) -> bool:
        p = np.asarray(ring, float)
        return bool(
            (p[:, 0] >= self.west).all()
            and (p[:, 0] <= self.east).all()
            and (p[:, 1] >= self.south).all()
            and (p[:, 1] <= self.north).all()
        )

    # --- one parcel -------------------------------------------------------
    def measure(self, ring) -> dict:
        """Everything the satellites say about one field."""
        m = self.mask(ring)
        if not m.any():
            raise ValueError("The field is outside the satellite picture")
        win = window(m)
        meta, area_m2 = self.meta, float(m.sum()) * self.mx * self.my
        out = {"pixels": int(round(area_m2 / 100)), "area_ha": round(area_m2 / 1e4, 2)}  # 10 m satellite pixels
        out["radar"] = [
            {
                "date": d,
                "wet": round(float(self.newly_wet(d, part=win)[m[win]].mean()), 3),
                "db": round(float(self.radar(d)[m].mean()), 1),
            }
            for d in self.dates("radar")
        ]
        crop = []
        for d in self.dates("crop"):
            c = self.clear(d)
            crop.append(
                {
                    "date": d,
                    "value": round(float(np.median(self.ndvi(d)[m])), 3),
                    "clear": round(float(c[m].mean()), 2) if c is not None else None,
                }
            )
        out["crop"] = crop
        pick = {c["date"]: c for c in crop}
        out["wet"] = next(r["wet"] for r in out["radar"] if r["date"] == meta["radar_after"])
        if meta.get("crop_before") in pick and meta.get("crop_after") in pick:
            b, a = pick[meta["crop_before"]], pick[meta["crop_after"]]
            out["before"], out["after"] = b["value"], a["value"]
            out["clear"] = min(x["clear"] if x["clear"] is not None else 1.0 for x in (b, a))
        else:  # no clear picture near this date: the crop answer stays "unsure"
            out["before"] = out["after"] = out["clear"] = 0.0
        out["sureness"] = self.sureness(m)
        out["land_use"] = self.land_use(m)
        return out

    def sureness(self, m) -> dict:
        """Run the flood check with 15 settings. A firm result does not change with the settings."""
        after = self.meta["radar_after"]
        w = window(m)
        s = [
            float(self.newly_wet(after, t, d, w)[m[w]].mean()) for t in (-15, -14.5, -14, -13.5, -13) for d in (2, 3, 4)
        ]
        lo, hi = min(s), max(s)
        firm = lo >= 0.5 or hi <= 0.1
        return {"low": round(lo, 2), "high": round(hi, 2), "runs": len(s), "firm": firm}

    def land_use(self, m) -> str | None:
        p = self.folder / "landuse_bhuvan.png"
        if not p.exists():
            return None
        img = self._memo("lu", lambda: cv2.cvtColor(cv2.imread(str(p)), cv2.COLOR_BGR2RGB))
        c = np.median(img[m], axis=0)
        best = min(LAND_USE, key=lambda k: float(np.abs(np.array(k) - c).sum()))
        return LAND_USE[best] if np.abs(np.array(best) - c).sum() < 60 else None

    # --- whole picture ----------------------------------------------------
    def backdrop(self) -> np.ndarray:
        """The best picture to look at: colour after the flood, else any colour, else radar."""
        for n in [f"colour_{self.meta.get('crop_after')}", *sorted(p.stem for p in self.folder.glob("colour_*.png"))]:
            if (self.folder / f"{n}.png").exists():
                return cv2.imread(str(self.folder / f"{n}.png"))
        return cv2.imread(str(self.folder / f"radar_{self.meta['radar_before']}.png"))

    def wet_share(self, date) -> float:
        return round(float(self.newly_wet(date).mean()), 3)

    def two_satellites(self, square_m=71) -> dict:
        """Do the radar flood map and the crop pictures agree? They come from different satellites."""
        meta = self.meta
        wet = self.newly_wet(meta["radar_after"]).astype(np.float32)
        a, b = self.ndvi(meta["crop_before"]), self.ndvi(meta["crop_after"])
        clear = np.ones_like(wet, bool)
        for d in (meta["crop_before"], meta["crop_after"]):
            c = self.clear(d)
            if c is not None:
                clear &= c
        river = self.radar(meta["radar_before"]) < WET_DB
        sx, sy = max(1, round(square_m / self.mx)), max(1, round(square_m / self.my))
        res = {"flooded": [0, 0], "dry": [0, 0]}
        for y in range(0, self.h - sy + 1, sy):
            for x in range(0, self.w - sx + 1, sx):
                s = np.s_[y : y + sy, x : x + sx]
                before = float(np.median(a[s]))
                if clear[s].mean() < 0.95 or river[s].mean() > 0.05 or before < 0.40:
                    continue
                share = wet[s].mean()
                k = "flooded" if share >= 0.9 else "dry" if share <= 0.1 else None
                if k:
                    res[k][0] += 1
                    res[k][1] += before - float(np.median(b[s])) >= 0.25
        return {k: {"squares": n, "lost": l, "share": round(l / n, 3) if n else None} for k, (n, l) in res.items()}

    # --- fire -------------------------------------------------------------
    def fire(self) -> dict:
        """Active fire spots and strong burn change between two dates."""
        a = self.nbr(self.meta["burn_after"])
        n, lab, stat, cen = cv2.connectedComponentsWithStats((a < -0.5).astype(np.uint8))
        spots = []
        for i in range(1, n):
            px = stat[i, cv2.CC_STAT_AREA] * self.mx * self.my / 100
            if px >= 2:
                x, y = cen[i]
                spots.append(
                    {
                        "lon": round(float(self.west + x / self.w * (self.east - self.west)), 5),
                        "lat": round(float(self.north - y / self.h * (self.north - self.south)), 5),
                        "size_m2": int(px * 100),
                    }
                )
        return {"spots": spots, "burn_share": round(float(self.burnt().mean()), 3)}

    def burnt(self) -> np.ndarray:
        b, a = self.nbr(self.meta["burn_before"]), self.nbr(self.meta["burn_after"])
        return (b - a >= 0.27) & (a < -0.05)

    def overlay(self, mask: np.ndarray, rgb=(31, 122, 153), alpha=165, edge=(255, 255, 255)) -> bytes:
        """A see-through PNG of a yes/no map, with a thin edge."""
        m = cv2.GaussianBlur((mask * 255).astype(np.uint8), (0, 0), 1.6)
        o = np.zeros((*mask.shape, 4), np.uint8)
        o[..., :3] = rgb[::-1]
        o[..., 3] = (m.astype(np.float32) / 255 * alpha).astype(np.uint8)
        e = cv2.morphologyEx((m > 127).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3))) > 0
        o[e] = (*edge[::-1], 210)
        return cv2.imencode(".png", o, [cv2.IMWRITE_PNG_COMPRESSION, 9])[1].tobytes()


@functools.lru_cache(maxsize=None)
def all_scenes() -> dict:
    return json.loads((ROOT / "scenes.json").read_text(encoding="utf-8"))


LIVE: Path | None = None  # folder of villages opened in the app; the server sets it
bring_back = None  # a function that restores such a folder from the database when the disk is new


# how many villages stay ready in memory. A small server sets SCENES to a low number
@functools.lru_cache(maxsize=int(os.environ.get("SCENES") or 64))
def scene(key: str) -> Scene:
    if key in all_scenes()["scenes"]:
        return Scene(key, all_scenes()["scenes"][key], ROOT / key)
    if LIVE is None or not key.replace("-", "").isalnum():
        raise KeyError(key)
    d = LIVE / key
    if not (d / "meta.json").exists() and bring_back:
        bring_back(key)
    if not (d / "meta.json").exists():
        raise KeyError(key)
    return Scene(key, json.loads((d / "meta.json").read_text(encoding="utf-8")), d)


def plots_test(sc: Scene, step_px=5) -> dict:
    """Speed test: check every plot of a large real area, reading the pictures fresh."""
    import time

    fresh = Scene(sc.key, sc.meta, sc.folder)
    t0 = time.perf_counter()
    fresh.radar(sc.meta["radar_before"])
    fresh.radar(sc.meta["radar_after"])
    t1 = time.perf_counter()
    wet = fresh.newly_wet(sc.meta["radar_after"]).astype(np.float32)
    rows, cols = fresh.h // step_px, fresh.w // step_px
    share = wet[: rows * step_px, : cols * step_px].reshape(rows, step_px, cols, step_px).mean((1, 3))
    flooded = int((share >= 0.5).sum())
    t2 = time.perf_counter()
    ha = step_px**2 * fresh.mx * fresh.my / 1e4
    return {
        "plots": rows * cols,
        "plot_ha": round(ha, 2),
        "area_km2": round(rows * cols * ha / 100, 1),
        "flooded": flooded,
        "read_seconds": round(t1 - t0, 3),
        "check_seconds": round(t2 - t1, 4),
        "seconds": round(t2 - t0, 3),
    }
