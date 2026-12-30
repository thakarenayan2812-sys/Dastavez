"""Visits, village report, any place, fire, speed and proof, live updates."""

import asyncio
import csv
import datetime as dt
import io
import json
import re
import threading
import time
import uuid

import cv2
import numpy as np
from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select

from engine import insight, pdf, places, texts, villages
from engine.satellite import Scene, all_scenes, plots_test, scene

from .. import config
from .. import security as sec
from .. import service as sv
from ..db import Area, Claim, Parcel
from ..deps import Me, db, fail, officer, session_of
from .officer import pdf_out, stamp

r = APIRouter(prefix="/api")


def _all(s, m):
    L = [sv.build(s, c, False) for c in sv.snap(s, m.area).of(m.event)]
    return L


# --- field visits -----------------------------------------------------------
def plan(s, m):
    a = s.get(Area, m.area)
    stops = []
    for c in _all(s, m):
        v = [x for x in c["steps"] if x["code"].startswith("visit")]
        if v and c["centre"]:
            stops.append({k: c[k] for k in ("id", "name", "area_ha", "centre", "status")} | {"why": v[0]["text"]})
    here, out, total = a.office, [], 0.0
    km = lambda p, q: float(np.hypot((p[0] - q[0]) * 111.32 * np.cos(np.radians(p[1])), (p[1] - q[1]) * 110.6))
    while stops:  # always go to the nearest next field
        n = min(stops, key=lambda x: km(here, x["centre"]))
        stops.remove(n)
        n["km"] = round(km(here, n["centre"]), 1)
        total += n["km"]
        out.append(n)
        here = n["centre"]
    return {
        "start": a.office,
        "stops": out,
        "km": round(total, 1),
        "area": {"en": a.name_en, "mr": a.name_mr, "hi": a.name_hi or a.name_mr},
        "scene": sv.view(s, m.area, m.event).scene,
        "sample": a.sample,
    }


@r.get("/visits")
def visits(m: Me = Depends(officer), s=Depends(db)):
    return plan(s, m)


@r.get("/visits.pdf")
def visits_pdf(lang: str = "en", m: Me = Depends(officer), s=Depends(db)):
    g = texts.lang(lang)
    return pdf_out(pdf.visit_sheet(g, plan(s, m) | {"made": stamp(g)}), "visit_sheet.pdf")


# --- village report ---------------------------------------------------------
def village_map(s, m, a) -> bytes:
    v = sv.view(s, m.area, m.event)
    sc = scene(v.scene)
    img = sc.backdrop().astype(np.float32)
    img = 255 * (img / 255) ** 0.75
    if not v.waiting:
        wet = sc.newly_wet(sc.meta["radar_after"])
        img[wet] = img[wet] * 0.7 + np.array([170, 128, 32]) * 0.3
    img = img.astype(np.uint8)
    col = {"verified": (56, 124, 62), "partial": (35, 168, 239), "conflict": (47, 67, 184), "missing": (150, 155, 150)}
    img = cv2.resize(img, None, fx=1.4, fy=1.4, interpolation=cv2.INTER_CUBIC)
    for c in _all(s, m):
        p = s.get(Parcel, c["parcel_id"])
        if not p:
            continue
        q = np.rint(sc.to_px(sv.ring_of(p)) * 1.4).astype(np.int32)
        o = img.copy()
        cv2.fillPoly(o, [q], col[c["status"]])
        img = cv2.addWeighted(o, 0.55, img, 0.45, 0)
        cv2.polylines(img, [q], True, (255, 255, 255), 2, cv2.LINE_AA)
        x, y = q[:, 0].max() + 5, int(q[:, 1].mean()) + 5
        for th, k in ((4, (30, 45, 25)), (1, (255, 255, 255))):
            cv2.putText(img, c["id"], (int(x), y), cv2.FONT_HERSHEY_SIMPLEX, 0.55, k, th, cv2.LINE_AA)
    return cv2.imencode(".jpg", img, [1, 85])[1].tobytes()


@r.get("/report.pdf")
def report_pdf(lang: str = "en", m: Me = Depends(officer), s=Depends(db)):
    g = texts.lang(lang)
    a = s.get(Area, m.area)
    L = sorted(_all(s, m), key=lambda c: (-c["strength"], c["id"]))
    return pdf_out(
        pdf.report(
            g,
            {
                "area": {"en": a.name_en, "mr": a.name_mr, "hi": a.name_hi or a.name_mr},
                "sample": a.sample,
                "made": f"{stamp(g)}. {sv.view(s, m.area, m.event).name[g]}",
                "n": len(L),
                "count": {k: sum(c["status"] == k for c in L) for k in texts.STATUS},
                "average": round(sum(c["completeness"] for c in L) / max(1, len(L)), 1),
                "claims": L,
                "map": village_map(s, m, a),
                "credit": all_scenes()["credit"],
            },
        ),
        "village_report.pdf",
    )


@r.get("/report.csv")
def report_csv(m: Me = Depends(officer), s=Depends(db)):
    b = io.StringIO()
    w = csv.writer(b)
    w.writerow(
        [
            "claim",
            "farmer",
            "crop",
            "area_ha",
            "status",
            "flood",
            "damage",
            "field",
            "grower",
            "items_present_of_8",
            "strength_of_evidence",
            "officer_decision",
            "newly_wet_share",
            "longitude",
            "latitude",
            "sample",
        ]
    )
    safe = lambda x: (
        "'" + x if isinstance(x, str) and x[:1] in "=+-@\t" else x
    )  # stops a name running as a spreadsheet formula
    for c in _all(s, m):
        w.writerow(
            [
                safe(x)
                for x in [
                    c["id"],
                    c["name"]["en"],
                    c["crop"],
                    c["area_ha"],
                    c["status"],
                    *c["questions"],
                    c["completeness"],
                    c["strength"],
                    (c["decision"] or {}).get("outcome", ""),
                    c["wet"],
                    *(c["centre"] or ["", ""]),
                    "yes" if c["sample"] else "no",
                ]
            ]
        )
    return Response(
        "\ufeff" + b.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="village_claims.csv"'},
    )


@r.get("/report.geojson")
def report_geo(m: Me = Depends(officer), s=Depends(db)):
    f = [
        {
            "type": "Feature",
            "geometry": json.loads(s.get(Parcel, c["parcel_id"]).geojson),
            "properties": {
                "claim": c["id"],
                "status": c["status"],
                "crop": c["crop"],
                "area_ha": c["area_ha"],
                "items_present_of_8": c["completeness"],
                "strength_of_evidence": c["strength"],
                "sample": c["sample"],
            },
        }
        for c in _all(s, m)
        if c["parcel_id"]
    ]
    return Response(
        json.dumps({"type": "FeatureCollection", "features": f}, ensure_ascii=False),
        media_type="application/geo+json",
        headers={"Content-Disposition": 'attachment; filename="village_claims.geojson"'},
    )


# --- time machine -----------------------------------------------------------
@r.get("/timeline")
def timeline(m: Me = Depends(officer), s=Depends(db)):
    v = sv.view(s, m.area, m.event)
    if v.waiting:
        return []
    sc = scene(v.scene)
    return [{"date": d, "wet": sc.wet_share(d)} for d in sc.dates("radar")]


# --- any place and fire -----------------------------------------------------
jobs: dict[str, dict] = {}
slot = threading.Semaphore(1)


class Place(BaseModel):
    box: list[float] = Field(min_length=4, max_length=4)
    date: str = Field(pattern=r"^20\d\d-\d\d-\d\d$")
    kind: str = Field("flood", pattern="^(flood|fire)$")


@r.post("/analyse")
def analyse(b: Place, m: Me = Depends(officer)):
    v = None
    try:
        places.check_box(b.box, b.date)
        v = villages.at((b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2)
    except places.PlaceError as e:
        fail(f"place_{e}")
    except ValueError:
        fail("place_date")
    if not sec.limiter.ok(f"analyse:{m.id}", 6):
        fail("too_many_tries", 429)
    j = uuid.uuid4().hex[:12]
    jobs[j] = {"step": "waiting", "percent": 2, "by": m.id}
    for k in list(jobs)[:-40]:
        jobs.pop(k, None)

    def work():
        with slot:
            try:
                jobs[j] |= {
                    "result": places.run(
                        b.box,
                        b.date,
                        b.kind,
                        config.CACHE,
                        lambda st, p: jobs[j].update(step=st, percent=p),
                        st=v["id"][:2] if v else None,
                    ),
                    "step": "done",
                    "percent": 100,
                }
            except places.PlaceError as e:
                jobs[j] |= {"error": f"place_{e}"}
            except Exception:
                jobs[j] |= {"error": "place_refused"}

    threading.Thread(target=work, daemon=True).start()
    return {"job": j}


@r.get("/analyse/{j}")
def job(j: str, m: Me = Depends(officer)):
    x = jobs.get(j)
    if not x or x["by"] != m.id:
        fail("not_found", 404)
    return {k: v for k, v in x.items() if k != "by"}


_saved: dict = {}


@r.get("/places")
def saved(m: Me = Depends(officer)):
    if not _saved:
        for k in ("punjab", "fire"):
            sc = scene(k)
            M = sc.meta
            res = (
                {
                    "share": sc.wet_share(M["radar_after"]),
                    "km2": round(float(sc.newly_wet(M["radar_after"]).sum()) * sc.mx * sc.my / 1e6, 2),
                    "agree": sc.two_satellites(),
                }
                if M["kind"] == "flood"
                else sc.fire() | {"firms": {"state": "no_key", "points": []}}
            )
            _saved[k] = {"id": k, "built_in": True, "result": res} | {
                x: M.get(x)
                for x in (
                    "kind",
                    "bbox",
                    "size",
                    "disaster_date",
                    "title",
                    "place",
                    "items",
                    "radar_before",
                    "radar_after",
                    "crop_before",
                    "crop_after",
                    "burn_before",
                    "burn_after",
                )
            }
    mine = [
        json.loads(p.read_text(encoding="utf-8"))
        for p in sorted(config.CACHE.glob("*/meta.json"), key=lambda p: -p.stat().st_mtime)[:12]
    ]
    return {"places": list(_saved.values()) + mine, "firms_key": bool(config.opt("FIRMS_MAP_KEY"))}


_read: dict = {}


def place_scene(pid: str) -> Scene:
    if pid in ("punjab", "fire"):
        return scene(pid)
    f = config.CACHE / pid / "meta.json"
    if not re.fullmatch(r"[0-9a-f]{12}", pid) or not f.exists():
        fail("not_found", 404)
    return Scene(pid, json.loads(f.read_text(encoding="utf-8")), f.parent)


@r.get("/places/{pid}/insight")
def place_insight(pid: str, m: Me = Depends(officer), s=Depends(db)):
    """What the pictures mean: land, crops, villages, and where to go first."""
    if pid not in _read:
        sc = place_scene(pid)
        _read[pid] = (insight.explain(sc), insight.picture(sc))
        for k in list(_read)[:-24]:
            _read.pop(k, None)
    d = _read[pid][0]
    have = set(s.scalars(select(Area.code).where(Area.code.in_([v["id"] for v in d["villages"]]))))
    return d | {"villages": [v | {"opened": v["id"] in have} for v in d["villages"]]}


@r.get("/places/{pid}/change.png")
def place_change(pid: str, m: Me = Depends(officer)):
    data = _read[pid][1] if pid in _read else insight.picture(place_scene(pid))
    return Response(data, media_type="image/png", headers={"Cache-Control": "private, max-age=3600"})


@r.get("/places/{pid}/{name}.png")
def place_png(pid: str, name: str, m: Me = Depends(officer)):
    if not re.fullmatch(r"[0-9a-f]{12}", pid) or not re.fullmatch(r"[a-z]+(_\d{4}-\d\d-\d\d)?", name):
        fail("not_found", 404)
    p = config.CACHE / pid / f"{name}.png"
    if not p.exists():
        fail("not_found", 404)
    return Response(p.read_bytes(), media_type="image/png", headers={"Cache-Control": "private, max-age=3600"})


# --- measured proof ---------------------------------------------------------
@r.post("/proof/speed")
def speed(m: Me = Depends(officer)):
    return plots_test(scene("district")) | {"at": dt.datetime.now(dt.timezone.utc).isoformat()}


@r.get("/proof/agreement")
def agreement(m: Me = Depends(officer)):
    return [
        {
            "scene": k,
            "title": scene(k).meta["title"],
            "place": scene(k).meta["place"],
            "date": scene(k).meta["radar_after"],
            **scene(k).two_satellites(),
        }
        for k in ("village", "sina", "punjab")
    ]


@r.get("/proof/prep-times")
def prep(m: Me = Depends(officer), s=Depends(db)):
    return [
        {"claim": c.id, "seconds": c.prep_seconds, "source": c.source}
        for c in s.scalars(
            select(Claim).where(Claim.area == m.area, Claim.prep_seconds.is_not(None)).order_by(Claim.id)
        )
    ]


# --- live updates -----------------------------------------------------------
@r.get("/stream")
async def stream(req: Request, m: Me = Depends(officer)):
    def still_in():
        with sv.Db() as s:
            return session_of(s, req)[1] is not None

    async def go():
        n = sv.bus.n
        t = time.monotonic()
        yield "retry: 3000\n: hello\n\n"
        while not await req.is_disconnected():
            for i, d in sv.bus.since(n, None if m.main else m.area):
                n = i
                yield f"data: {json.dumps(d)}\n\n"
            if time.monotonic() - t > 15:
                t = time.monotonic()
                if not await asyncio.to_thread(still_in):
                    return
                yield ": still here\n\n"
            await asyncio.sleep(0.4)

    return StreamingResponse(
        go(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )
