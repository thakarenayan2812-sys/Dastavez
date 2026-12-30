"""Recent disasters: add one, choose its villages, and take claims from the same minute.

The satellite may not have passed yet. Claims do not wait for it: the pictures are looked for again and again,
and every claim is measured when they arrive.
"""

import datetime as dt
import logging
import shutil
import threading
import time

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from engine import places, texts, villages
from engine.satellite import scene

from .. import config, files
from .. import service as sv
from ..db import Area, Claim, Cover, Disaster, Parcel, Session, iso, now
from ..deps import Me, db, fail, ip, main_officer, officer
from ..service import audit, write
from .tools import slot

r = APIRouter(prefix="/api")
log = logging.getLogger("dastavez")
AGAIN_HOURS, GIVE_UP_DAYS = 6, 60


# --- pictures ---------------------------------------------------------------
def box_for(a: Area) -> list[float]:
    v = villages.get(a.code) if a.edge else None
    return villages.box_of(v) if v else list(scene(a.scene).meta["bbox"])


def fetch(code: str, box, d, have: Cover | None, say=lambda *_: None, v=None) -> tuple[str, str]:
    """Get the pictures of one village for one disaster. Returns the picture folder and its state."""
    if v and d.date == scene("sina").meta["disaster_date"] and files.cut(v):
        scene.cache_clear()
        return code, "ready"  # these came with the app
    mine = f"{code}-d{d.id}v"
    own = have.scene if have and have.scene.startswith(mine) else ""
    key = f"{mine}{int(own[len(mine) :]) + 1 if own else 1}"
    shutil.rmtree(config.LIVE / key, ignore_errors=True)
    lon, lat = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    at = villages.at(lon, lat)
    try:
        m = places.run(
            box,
            d.date,
            "flood",
            config.LIVE,
            say,
            village=key,
            st=at["id"][:2] if at else None,
            early=True,
            have=have.state if own else None,
        )
    except BaseException:
        shutil.rmtree(config.LIVE / key, ignore_errors=True)
        raise
    scene.cache_clear()
    return key, m["state"]


def look(cover_id: int):
    """Look for new pictures for one village. When they arrive, measure every claim that was waiting."""
    with sv.Db() as s:
        c = s.get(Cover, cover_id)
        if not c or c.state == "ready":
            return
        d, a = s.get(Disaster, c.disaster_id), s.get(Area, c.area)
        box, code, was = box_for(a), a.code, c.scene
        v = villages.get(code) if a.edge else None
    try:
        key, state = fetch(code, box, d, c, v=v)
    except Exception as e:
        if not isinstance(e, places.PlaceError):
            log.error("pictures not fetched: %s", type(e).__name__, exc_info=config.opt("DEBUG") == "1")
        with write() as s:
            c = s.get(Cover, cover_id)
            c.looked_at, c.note = now(), str(e) if isinstance(e, places.PlaceError) else "refused"
            s.info["say"].append((code, None, "pictures"))
        return
    with write() as s:
        c = s.get(Cover, cover_id)
        c.scene, c.state, c.looked_at = key, state, now()
        c.note = {"waiting": "no_radar", "half": "cloudy"}.get(state, "")
        if key != code:
            files.keep_scene(s, key)
        if was != key and was.startswith(f"{code}-d{c.disaster_id}v"):
            files.drop(s, f"scene-{was}")
        s.flush()
        if state != "waiting":
            w = sv.view(s, code, c.disaster_id)
            for x in s.scalars(select(Claim).where(Claim.area == code, Claim.event == w.event, Claim.state == "open")):
                if x.parcel_id:
                    sv.note_reading(s, x, sv.measure(s, s.get(Parcel, x.parcel_id), w))
        s.info["say"].append((code, None, "pictures"))


_queue: list[int] = []
_line = threading.Lock()


def look_for(ids: list[int]):
    """One village after another, in the background. The picture library is free and shared, so we go slowly."""
    with _line:
        new = [i for i in ids if i not in _queue]
        _queue.extend(new)
        if len(_queue) != len(new):
            return  # someone is already working through the line

    def work():
        while True:
            with _line:
                if not _queue:
                    return
                i = _queue[0]
            try:
                with slot:
                    look(i)
            except Exception as e:
                log.error("looking for pictures stopped: %s", type(e).__name__)
            with _line:
                _queue.pop(0)

    if new:
        threading.Thread(target=work, daemon=True).start()


def due(s) -> list[int]:
    old = now() - dt.timedelta(hours=AGAIN_HOURS)
    first = (dt.date.fromisoformat(sv.today()) - dt.timedelta(days=GIVE_UP_DAYS)).isoformat()
    q = select(Cover).join(Disaster, Disaster.id == Cover.disaster_id)
    return [
        c.id
        for c in s.scalars(q.where(Cover.state != "ready", Disaster.date >= first))
        if not c.looked_at or c.looked_at < old
    ]


def watch():
    """While the server runs, look again every few hours for villages that still wait."""

    def go():
        time.sleep(20)
        while True:
            try:
                with sv.Db() as s:
                    ids = due(s)
                look_for(ids)
            except Exception as e:
                log.error("could not check for new pictures: %s", type(e).__name__)
            time.sleep(3600)

    threading.Thread(target=go, daemon=True).start()


# --- screens ----------------------------------------------------------------
@r.get("/disasters")
def all_of_them(m: Me = Depends(officer), s=Depends(db)):
    """The main officer sees every disaster. A village office sees the ones of its own village."""
    n = dict(
        ((a, e), k)
        for a, e, k in s.execute(
            select(Claim.area, Claim.event, func.count()).where(Claim.state == "open").group_by(Claim.area, Claim.event)
        )
    )
    A = {a.code: a for a in s.scalars(select(Area))}
    by = {}
    for c in s.scalars(select(Cover).order_by(Cover.id)):
        if m.main or c.area == m.area:
            by.setdefault(c.disaster_id, []).append(c)
    out = []
    for d in s.scalars(select(Disaster).order_by(Disaster.date.desc(), Disaster.id.desc())):
        L = by.get(d.id, [])
        if not L and not m.main:
            continue
        out.append(
            {
                "id": d.id,
                "kind": d.kind,
                "date": d.date,
                "name": texts.event_name(d.kind, d.date, d.name),
                "taking": d.taking,
                "claims": sum(n.get((c.area, d.id), 0) for c in L),
                "villages": [
                    {
                        "code": c.area,
                        "name": {k: getattr(A[c.area], f"name_{k}") or A[c.area].name_mr for k in texts.LANGS},
                        "state": c.state,
                        "note": c.note,
                        "looking": c.id in _queue,
                        "looked_at": iso(c.looked_at),
                        "claims": n.get((c.area, d.id), 0),
                    }
                    for c in L
                ],
            }
        )
    return out


class New(BaseModel):
    kind: str = Field(pattern="^(flood|rain|cyclone)$")
    date: str = Field(pattern=r"^20\d\d-\d\d-\d\d$")
    name: str = Field("", max_length=80)
    villages: list[str] = Field(min_length=1, max_length=400)


def join(s, d: Disaster, codes: list[str]) -> list[int]:
    """Add villages to a disaster. Until its own pictures come, the last known picture is only a background."""
    new = []
    for code in dict.fromkeys(codes):
        L = sv.views(s, code)
        if not L:
            fail("not_found", 404)
        if any(v.event == d.id for v in L):
            continue
        c = Cover(area=code, disaster_id=d.id, scene=L[0].scene, state="waiting", note="looking")
        s.add(c)
        s.flush()
        new.append(c.id)
        s.info["say"].append((code, None, "disaster"))
    return new


@r.post("/disasters")
def add(b: New, req: Request, m: Me = Depends(main_officer)):
    try:
        day = dt.date.fromisoformat(b.date)
    except ValueError:
        fail("place_date")
    if not dt.date(2017, 3, 1) <= day <= dt.date.fromisoformat(sv.today()):
        fail("place_date")
    name = " ".join(b.name.split())
    with write() as s:
        if s.scalars(
            select(Disaster).where(Disaster.kind == b.kind, Disaster.date == b.date, Disaster.name == name)
        ).first():
            fail("already_exists", 409)
        d = Disaster(kind=b.kind, date=b.date, name=name)
        s.add(d)
        s.flush()
        ids = join(s, d, b.villages)
        s.get(Session, m.sid).event = d.id
        audit(s, m.id, "disaster_added", f"{d.id} {b.kind} {b.date}", ip(req))
        out = {"id": d.id, "name": texts.event_name(d.kind, d.date, d.name), "villages": len(ids)}
    look_for(ids)
    return out


class More(BaseModel):
    villages: list[str] = Field(min_length=1, max_length=400)


@r.post("/disasters/{did}/villages")
def more(did: int, b: More, m: Me = Depends(main_officer)):
    with write() as s:
        d = s.get(Disaster, did)
        if not d:
            fail("not_found", 404)
        ids = join(s, d, b.villages)
    look_for(ids)
    return {"villages": len(ids)}


class Taking(BaseModel):
    on: bool


@r.post("/disasters/{did}/taking")
def taking(did: int, b: Taking, req: Request, m: Me = Depends(main_officer)):
    """Stop or start new claims. Claims already made stay open to the officer."""
    with write() as s:
        d = s.get(Disaster, did)
        if not d:
            fail("not_found", 404)
        d.taking = b.on
        audit(s, m.id, "disaster_open" if b.on else "disaster_closed", str(did), ip(req))
        for c in s.scalars(select(Cover).where(Cover.disaster_id == did)):
            s.info["say"].append((c.area, None, "disaster"))
    return {"ok": True}


@r.post("/disasters/{did}/look")
def look_now(did: int, m: Me = Depends(officer), s=Depends(db)):
    """Check at once whether new pictures have arrived."""
    q = select(Cover).where(Cover.disaster_id == did, Cover.state != "ready")
    ids = [c.id for c in s.scalars(q) if m.main or c.area == m.area]
    look_for(ids)
    return {"looking": len(ids)}


@r.post("/disasters/{did}/go")
def go(did: int, m: Me = Depends(officer)):
    """Show this disaster on every page."""
    with write() as s:
        if not any(v.event == did for v in sv.views(s, m.area)):
            fail("not_found", 404)
        s.get(Session, m.sid).event = did
    return {"ok": True}
