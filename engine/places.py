"""Any place in India. Finds and downloads real pictures, then runs the same engine.

Sentinel-1 radar and Sentinel-2 crop pictures: Microsoft Planetary Computer.
Land use: ISRO Bhuvan web map service. Fire points: NASA FIRMS.
"""

import datetime as dt
import hashlib
import json
import math
import os
import re
import time
from pathlib import Path
from urllib.parse import quote

import cv2
import httpx
import numpy as np

from .satellite import Scene

HOST = "https://planetarycomputer.microsoft.com"
INDIA = (68.0, 6.0, 97.5, 37.2)
MAX_KM = 6.0
VILLAGE_KM = 24.0  # an opened village may be bigger; its pictures are then a little coarser


class PlaceError(Exception):
    """Carries a code. The screen turns it into words."""


def size_of(b):
    w = (b[2] - b[0]) * 111.32 * math.cos(math.radians((b[1] + b[3]) / 2))
    return w, (b[3] - b[1]) * 110.6


def check_box(b, date, most=MAX_KM):
    if not (INDIA[0] <= b[0] < b[2] <= INDIA[2] and INDIA[1] <= b[1] < b[3] <= INDIA[3]):
        raise PlaceError("outside")
    w, h = size_of(b)
    if max(w, h) > most:
        raise PlaceError("too_big")
    if min(w, h) < 0.4:
        raise PlaceError("too_small")
    d = dt.date.fromisoformat(date)
    if not dt.date(2017, 3, 1) <= d <= dt.date.today():
        raise PlaceError("date")
    return d


def item_date(i: str) -> str:
    m = re.search(r"_(20\d{6})T", i)
    return f"{m[1][:4]}-{m[1][4:6]}-{m[1][6:]}"


def search_url(col, b, a, z, fields, extra=""):
    return f"{HOST}/api/stac/v1/search?collections={col}&bbox={','.join(f'{x:.5f}' for x in b)}&datetime={a}T00:00:00Z/{z}T23:59:59Z&limit=100{extra}&fields=id,{fields},-links,-assets,-geometry,-bbox"


Q = {
    "radar": "collection=sentinel-1-rtc&item={i}&assets=vv&asset_as_band=true&expression=10*log10(vv)&rescale=-26,0",
    "crop": "collection=sentinel-2-l2a&item={i}&assets=B04&assets=B08&asset_as_band=true&expression=(B08-B04)/(B08%2BB04-2000)&rescale=-0.2,1",
    "burn": "collection=sentinel-2-l2a&item={i}&assets=B8A&assets=B12&asset_as_band=true&expression=(B8A-B12)/(B8A%2BB12-2000)&rescale=-0.6,0.8",
    "colour": "collection=sentinel-2-l2a&item={i}&assets=visual&asset_bidx=visual%7C1,2,3&nodata=0",
    "cloud": "collection=sentinel-2-l2a&item={i}&assets=SCL&nodata=0&rescale=0,11&resampling=nearest",
}


def picture_url(kind, item, b, w, h):
    q = Q[kind].format(i=quote(item))
    if item_date(item) < "2022-01-25" and kind in ("crop", "burn"):
        q = q.replace("-2000", "")  # older files have no fixed offset
    return f"{HOST}/api/data/v1/item/bbox/{','.join(f'{x:.5f}' for x in b)}/{w}x{h}.png?{q}"


PAUSE = 1.5  # seconds between requests: the library is free and shared, so we go slowly
_last = [0.0]


def _get(c: httpx.Client, url, tries=4):
    for n in range(tries):
        time.sleep(max(0.0, _last[0] + PAUSE - time.monotonic()))
        _last[0] = time.monotonic()
        try:
            r = c.get(url)
            if r.status_code == 200:
                return r
            if r.status_code in (403, 429):  # asked to slow down: wait once, then stop
                if n:
                    raise PlaceError("busy")
                time.sleep(PAUSE * 10)
                continue
            if r.status_code < 500:
                raise PlaceError("refused")
        except httpx.HTTPError:
            pass
        if n < tries - 1:
            time.sleep(min(5, 1.5 * (n + 1)))
    raise PlaceError("offline")


def radar_pair(features, day: dt.date):
    """Before and after must come from the same path, or the comparison is not fair."""
    g = {}
    for f in features:
        p = f["properties"]
        g.setdefault((p.get("sat:orbit_state"), p.get("sat:relative_orbit")), []).append((item_date(f["id"]), f["id"]))
    best = None
    for k, v in g.items():
        v.sort()
        d = day.isoformat()
        after = [x for x in v if x[0] >= d]
        before = [
            x for x in v if x[0] <= (day - dt.timedelta(days=20)).isoformat()
        ]  # rivers can already be high in the last days
        if after and before and (best is None or after[0][0] < best[1][0]):
            best = (before[-1], after[0])
    if not best:
        raise PlaceError("no_radar")
    return best


def next_pass(features, item: str) -> str | None:
    """The first picture after this one on the same path."""
    path = lambda f: (f["properties"].get("sat:orbit_state"), f["properties"].get("sat:relative_orbit"))
    me = next(f for f in features if f["id"] == item)
    later = sorted(
        (item_date(f["id"]), f["id"]) for f in features if path(f) == path(me) and item_date(f["id"]) > item_date(item)
    )
    return later[0][1] if later else None


def crop_pair(features, day):
    v = sorted((f["properties"].get("eo:cloud_cover", 100), item_date(f["id"]), f["id"]) for f in features)
    d = day.isoformat()
    b, a = [x for x in v if x[1] < d and x[0] < 40], [x for x in v if x[1] > d and x[0] < 40]
    near = lambda v: min(
        [x for x in v if x[0] < 25] or v[:1], key=lambda x: abs((dt.date.fromisoformat(x[1]) - day).days)
    )[1:]  # nearest clear day, else the clearest
    return (near(b), near(a)) if a and b else None


BHUVAN = "https://bhuvan-vec2.nrsc.gov.in/bhuvan/wms"


def bhuvan_url(st: str, b, w: int, h: int) -> str:
    return (
        f"{BHUVAN}?service=WMS&version=1.1.1&request=GetMap&layers=lulc:{st}_LULC50K_1516&styles="
        f"&bbox={','.join(f'{x:.5f}' for x in b)}&width={w}&height={h}&srs=EPSG:4326&format=image/png"
    )


def land_use(c, st: str | None, b, w: int, h: int) -> bytes | None:
    """ISRO Bhuvan land use for this box, or nothing. It helps, but no result depends on it."""
    if not st:
        return None
    try:
        r = c.get(bhuvan_url(st, b, w, h), timeout=40)
    except httpx.HTTPError:
        return None
    a = cv2.imdecode(np.frombuffer(r.content, np.uint8), cv2.IMREAD_COLOR) if r.status_code == 200 else None
    if a is None or a.shape[:2] != (h, w) or a.std() < 1:
        return None
    return cv2.imencode(".png", cv2.medianBlur(a, 5), [cv2.IMWRITE_PNG_COMPRESSION, 9])[1].tobytes()


def last_before(features, day: dt.date) -> str:
    """The newest radar picture from before the disaster, for a village whose later picture has not been taken yet."""
    old = sorted((item_date(f["id"]), f["id"]) for f in features if item_date(f["id"]) < day.isoformat())
    if not old:
        raise PlaceError("no_radar")
    return old[-1][1]


def clear_before(features, day: dt.date) -> str | None:
    old = [
        (f["properties"].get("eo:cloud_cover", 100), item_date(f["id"]), f["id"])
        for f in features
        if item_date(f["id"]) < day.isoformat()
    ]
    good = [x for x in old if x[0] < 25] or [x for x in sorted(old)[:1] if x[0] < 60]
    return max(good, key=lambda x: x[1])[2] if good else None


def run(
    box, date, kind, folder: Path, say=lambda *_: None, client=None, village=None, st=None, early=False, have=None
) -> dict:
    """Download, measure and save. say(step, percent) reports progress. village is the folder name of an opened village.

    early: a recent disaster may have no satellite picture yet. Save the pictures from before it and say so.
    have: what we already hold, "waiting" or "half". Then stop at once when nothing newer exists."""
    day = check_box(box, date, VILLAGE_KM if village else MAX_KM)
    c = client or httpx.Client(timeout=90, headers={"User-Agent": "Dastavez student project"}, follow_redirects=False)
    wkm, hkm = size_of(box)
    s = 1200 / max(wkm, hkm)
    w, h = round(wkm * s), round(hkm * s)
    key = village or hashlib.sha256(json.dumps([[round(x, 5) for x in box], date, kind]).encode()).hexdigest()[:12]
    out = folder / key
    if (out / "meta.json").exists():
        return json.loads((out / "meta.json").read_text(encoding="utf-8")) | {"saved": True}
    out.mkdir(parents=True, exist_ok=True)
    D = lambda n: (day + dt.timedelta(days=n)).isoformat()
    meta = {"kind": kind, "bbox": box, "size": [w, h], "disaster_date": date, "items": {}}
    end = min(day + dt.timedelta(days=50), dt.date.today()).isoformat()

    def save(kind_, item):
        d = item_date(item)
        r = _get(c, picture_url(kind_, item, box, w, h))
        img = cv2.imdecode(
            np.frombuffer(r.content, np.uint8), cv2.IMREAD_COLOR if kind_ == "colour" else cv2.IMREAD_GRAYSCALE
        )
        if img is None or img.shape[:2] != (h, w):
            raise PlaceError("refused")
        cv2.imwrite(str(out / f"{kind_}_{d}.png"), img)
        meta["items"][f"{kind_}_{d}"] = item
        return d

    if kind == "flood":
        say("search_radar", 8)
        f = _get(
            c,
            search_url(
                "sentinel-1-rtc",
                box,
                D(-60),
                min(day + dt.timedelta(days=28), dt.date.today()).isoformat(),
                "properties.sat:orbit_state,properties.sat:relative_orbit",
            ),
        ).json()["features"]
        meta["flood_from"] = date
        try:
            b, a = radar_pair(f, day)
        except PlaceError:
            if not early or have:
                raise
            b, a, meta["waiting"] = (None, last_before(f, day)), None, True
        if a and have == "half":  # only a clear crop picture was missing
            g = _get(c, search_url("sentinel-2-l2a", box, D(-50), end, "properties.eo:cloud_cover")).json()["features"]
            if not crop_pair(g, day):
                raise PlaceError("cloudy")
        say("radar", 25)
        meta["radar_before"] = save("radar", b[1])
        if a:
            say("radar", 40)
            meta["radar_after"] = save("radar", a[1])
        if a:  # one more pass shows how the water went down
            nxt = next_pass(f, a[1])
            if nxt:
                save("radar", nxt)
    say("search_crop", 52)
    f = _get(c, search_url("sentinel-2-l2a", box, D(-50), end, "properties.eo:cloud_cover")).json()["features"]
    pair = None if meta.get("waiting") else crop_pair(f, day)
    if not pair and early and (old := clear_before(f, day)):  # a picture to look at while we wait
        say("crop", 62)
        meta["crop_before"] = save("crop", old)
        say("colour", 86)
        for k in ("cloud", "colour"):
            try:
                save(k, old)
            except PlaceError:
                pass
    if pair:
        k = "crop" if kind == "flood" else "burn"
        say("crop", 62)
        meta[f"{k}_before"] = save(k, pair[0][1])
        meta[f"{k}_after"] = save(k, pair[1][1])
        say("clouds", 76)
        [save("cloud", p[1]) for p in pair]
        say("colour", 86)
        try:
            meta["colour"] = [save("colour", p[1]) for p in pair]
        except PlaceError:
            pass  # only for looking at; the measurement does not need it
    elif kind == "fire":
        raise PlaceError("cloudy")
    if st:
        say("land", 90)
        lu = land_use(c, st, box, w, h)
        if lu:
            (out / "landuse_bhuvan.png").write_bytes(lu)
            meta["items"]["landuse_bhuvan"] = f"ISRO/NRSC Bhuvan WMS, layer lulc:{st}_LULC50K_1516"
    say("measure", 94)
    sc = Scene(key, meta, out)
    res = {}
    if meta.get("waiting"):
        meta["state"] = "waiting"
    elif kind == "flood":
        meta["state"] = "ready" if pair else "half"
        m = sc.newly_wet(meta["radar_after"])
        res = {"share": round(float(m.mean()), 3), "km2": round(float(m.sum()) * sc.mx * sc.my / 1e6, 2)}
        (out / "result.png").write_bytes(sc.overlay(m))
        if pair:
            meta["cloud_note"] = True
            res["agree"] = sc.two_satellites()
    else:
        res = sc.fire()
        (out / "result.png").write_bytes(sc.overlay(sc.burnt(), (196, 113, 63)))
        res["firms"] = firms(box, day, c)
    meta |= {"id": key, "result": res, "made": dt.date.today().isoformat()}
    (out / "meta.json").write_text(json.dumps(meta), encoding="utf-8")
    say("done", 100)
    return meta | {"saved": False}


def cut_ready(village: str, box, folder: Path, block) -> dict | None:
    """Cut one village out of the big picture that comes with the app. Works without internet."""
    m = block.meta
    w0, s0, e0, n0 = m["bbox"]
    if not (w0 <= box[0] and s0 <= box[1] and box[2] <= e0 and box[3] <= n0):
        return None
    W, H = m["size"]
    x0, x1 = (round((v - w0) / (e0 - w0) * W) for v in (box[0], box[2]))
    y0, y1 = (round((n0 - v) / (n0 - s0) * H) for v in (box[3], box[1]))
    k = 1200 / max(x1 - x0, y1 - y0)
    w, h = round((x1 - x0) * k), round((y1 - y0) * k)
    out = folder / village
    out.mkdir(parents=True, exist_ok=True)
    for p in block.folder.glob("*.png"):
        a = cv2.imread(str(p), cv2.IMREAD_COLOR if p.stem.startswith(("colour", "landuse")) else cv2.IMREAD_GRAYSCALE)
        exact = p.stem.startswith(("cloud", "landuse"))  # these hold class numbers, so they must not be blended
        a = cv2.resize(a[y0:y1, x0:x1], (w, h), interpolation=cv2.INTER_NEAREST if exact else cv2.INTER_CUBIC)
        cv2.imwrite(str(out / p.name), a, [cv2.IMWRITE_PNG_COMPRESSION, 2])
    edge = lambda x, y: (round(w0 + x / W * (e0 - w0), 6), round(n0 - y / H * (n0 - s0), 6))
    (a0, b1), (a1, b0) = edge(x0, y0), edge(x1, y1)
    meta = {q: v for q, v in m.items() if q not in ("title", "place", "ready_block")}
    meta |= {"bbox": [a0, b0, a1, b1], "size": [w, h], "id": village, "made": dt.date.today().isoformat()}
    (out / "meta.json").write_text(json.dumps(meta), encoding="utf-8")
    return meta


def firms(box, day, c) -> dict:
    """NASA fire points. Needs a free key."""
    key = os.environ.get("FIRMS_MAP_KEY")
    if not key:
        return {"state": "no_key", "points": []}
    pts, state = [], "ok"
    for src in ("VIIRS_SNPP_SP", "VIIRS_SNPP_NRT"):
        try:
            r = c.get(
                f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{quote(key)}/{src}/{','.join(f'{x:.4f}' for x in box)}/5/{(day - dt.timedelta(days=4)).isoformat()}"
            )
        except httpx.HTTPError:
            state = "offline"
            continue
        rows = r.text.strip().splitlines()
        if r.status_code != 200 or not rows or "latitude" not in rows[0]:
            state = "refused"
            continue
        h = rows[0].split(",")
        state = "ok"
        pts += [
            {"lat": float(v["latitude"]), "lon": float(v["longitude"]), "date": v["acq_date"]}
            for v in (dict(zip(h, x.split(","))) for x in rows[1:])
        ]
        if pts:
            break
    return {"state": state, "points": pts[:500]}
