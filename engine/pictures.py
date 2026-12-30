"""Turns saved satellite pictures into light images for the screens. No measurement uses these copies."""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np

from .satellite import Scene

RAMP = np.array([[214, 186, 150], [226, 196, 118], [150, 186, 96], [76, 139, 69], [30, 82, 46]], float)


def green(v):
    v = v.clip(0, 0.8) / 0.8 * 4
    i = np.clip(v.astype(int), 0, 3)
    f = (v - i)[..., None]
    return (RAMP[i] * (1 - f) + RAMP[i + 1] * f)[..., ::-1].astype(np.uint8)


def outline(s: Scene, date: str) -> dict:
    """The flood edge as shapes, for the 3D view."""
    west, south, east, north = s.meta["bbox"]
    m = cv2.GaussianBlur((s.newly_wet(date) * 255).astype(np.uint8), (0, 0), 3)
    m = (m > 127).astype(np.uint8)
    cs, hi = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    ll = lambda c: [
        [round(west + x / s.w * (east - west), 6), round(north - y / s.h * (north - south), 6)]
        for x, y in np.vstack([c[:, 0], c[:1, 0]])
    ]
    f = []
    for i, c in enumerate(cs):
        if hi[0][i][3] != -1 or cv2.contourArea(c) < 250:
            continue
        rings, j = [ll(cv2.approxPolyDP(c, 1.6, True))], hi[0][i][2]
        while j != -1:
            if cv2.contourArea(cs[j]) > 250:
                rings.append(ll(cv2.approxPolyDP(cs[j], 1.6, True)))
            j = hi[0][j][0]
        f.append({"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": rings}})
    return {"type": "FeatureCollection", "features": f}


def render(s: Scene, out: Path, prefix="", three=True) -> None:
    """Write every layer the screens need: colour, radar, greenness, water, land use."""
    out.mkdir(parents=True, exist_ok=True)
    jpg = lambda n, a, q=84: cv2.imwrite(str(out / f"{prefix}{n}.jpg"), a, [1, q])
    m = s.meta
    for p in s.folder.glob("colour_*.png"):
        jpg(p.stem, (255 * (cv2.imread(str(p)) / 255.0) ** 0.78 * 1.05).clip(0, 255).astype(np.uint8), 87)
    for p in s.folder.glob("swir_*.png"):
        jpg(p.stem, cv2.imread(str(p)), 87)
    for d in s.dates("radar"):
        jpg(f"radar_{d}", cv2.imread(str(s.folder / f"radar_{d}.png")))
        if d != m["radar_before"]:
            (out / f"{prefix}water_{d}.png").write_bytes(s.overlay(s.newly_wet(d)))
        if three:
            (out / f"{prefix}water_{d}.geojson").write_text(json.dumps(outline(s, d)), encoding="utf-8")
    for d in s.dates("crop"):
        jpg(f"green_{d}", green(s.ndvi(d)))
    if m["kind"] == "fire":
        (out / f"{prefix}burn.png").write_bytes(s.overlay(s.burnt(), (239, 120, 35)))
    lu = s.folder / "landuse_bhuvan.png"
    if lu.exists():
        cv2.imwrite(str(out / f"{prefix}landuse.png"), cv2.imread(str(lu)), [16, 9])
