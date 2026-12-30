"""Real villages: find one, open it with fresh satellite pictures, and give it its own login."""

import json
import re
import secrets
import threading
import uuid

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from engine import pictures, places, plots, texts, villages
from engine.satellite import all_scenes, scene

from .. import config, files, sample
from .. import security as sec
from .. import service as sv
from ..db import Area, Claim, Cover, Disaster, Parcel, Person, Session, User, cover_for, iso, now
from ..deps import Me, db, fail, ip, main_officer, officer
from ..service import audit, write
from . import disasters
from .tools import jobs, slot

r = APIRouter(prefix="/api")

READY_NAMES = {  # names in local script for the villages that come ready
    "Dhokbabulgaon": ("ढोकबाभुळगाव", "ढोकबाभुलगाँव"),
    "Sawaleshwar": ("सावळेश्वर", "सावलेश्वर"),
    "ArjunSond": ("अर्जुनसोंड", "अर्जुनसोंड"),
    "Mundhewadi": ("मुंढेवाडी", "मुंढेवाड़ी"),
    "Pakani": ("पाकणी", "पाकणी"),
    "Wirwade Kh": ("विरवडे खुर्द", "विरवडे खुर्द"),
    "Nandgaon": ("नांदगाव", "नांदगाँव"),
    "Shivani": ("शिवणी", "शिवणी"),
    "Ramhingani": ("रामहिंगणी", "रामहिंगणी"),
    "Gotewadi": ("गोटेवाडी", "गोटेवाड़ी"),
    "Pophali": ("पोफळी", "पोफली"),
    "Katewadi": ("काटेवाडी", "काटेवाड़ी"),
}


def ready() -> list[str]:
    """Villages whose pictures come with the app."""
    b = scene("sina").meta["bbox"]
    q = villages.db("MH").execute(
        "SELECT id FROM v WHERE w>=? AND s>=? AND e<=? AND n<=? AND name NOT LIKE '%Corp%' ORDER BY name", b[:2] + b[2:]
    )
    return [f"MH-{x[0]}" for x in q]


def slug(x: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", x.lower())[:18] or "village"


def new_password() -> str:
    """Easy to read out: no letters that look alike."""
    a = "abcdefghjkmnpqrstuvwxyz23456789"
    return "-".join("".join(secrets.choice(a) for _ in range(4)) for _ in range(3))


def add_login(s, a: Area) -> dict:
    """One login for this village office. The password is shown once."""
    u = s.scalars(select(User).where(User.area == a.code, User.kind == "village")).first()
    pw = new_password()
    if not u:
        base = slug(a.name_en) + (f".{slug(a.taluka)}" if a.taluka else "")
        login, n = base, 1
        while s.scalars(select(User.id).where(User.login_index == sec.index(login))).first():
            n += 1
            login = f"{base}{n}"
        u = User(
            role="officer",
            kind="village",
            login_index=sec.index(login),
            login_enc=sec.enc(login),
            name_enc=sec.enc(f"{a.name_en} office"),
            area=a.code,
            skip_totp=True,
            backup_hashes=[],
        )
        s.add(u)
    u.secret_hash, u.failed_tries, u.locked_until, u.is_active = sec.hash_secret(pw), 0, None, True
    s.flush()
    s.query(Session).filter(Session.user_id == u.id).delete()
    return {"login": sec.dec(u.login_enc), "password": pw}


def make_area(s, v: dict, date: str, disaster=None, key="", state="ready") -> tuple[Area, dict]:
    """Save an opened village: its edge, made-up plots, made-up people and one login."""
    key = key or v["id"]
    sc, shp = scene(key), villages.shape_of(v)
    mr, hi = READY_NAMES.get(v["name"], (v["name"], v["name"]))
    c = shp.representative_point()
    a = Area(
        code=v["id"],
        name_en=v["name"],
        name_mr=mr,
        name_hi=hi,
        taluka=v["taluka"],
        district=v["district"],
        state=v["state"],
        edge=json.dumps(v["rings"]),
        scene=key,
        disaster=disaster.kind if disaster else "flood",
        disaster_date=date,
        prefix=v["id"].replace("-", ""),
        sample=True,
        office=[round(c.x, 5), round(c.y, 5)],
    )
    s.add(a)
    s.flush()
    if disaster:
        s.add(Cover(area=a.code, disaster_id=disaster.id, scene=key, state=state, looked_at=now()))
        s.flush()
    else:
        cover_for(s, a)
    P = []
    for ring in plots.make(shp, sc, v["id"]):
        P.append(
            Parcel(
                area=a.code,
                geojson=json.dumps({"type": "Polygon", "coordinates": [ring]}),
                area_ha=sv.area_ha(ring),
            )
        )
    s.add_all(P)
    s.flush()
    sample.people(s, a)
    return a, add_login(s, a)


def names(a: Area) -> dict:
    return {"en": a.name_en, "mr": a.name_mr, "hi": a.name_hi or a.name_mr}


def card(a: Area) -> dict:
    return {
        "code": a.code,
        "name": names(a),
        "taluka": villages.local(a.taluka),
        "district": villages.local(a.district),
        "state": villages.local(a.state),
        "disaster_date": a.disaster_date,
        "bbox": scene_box(a),
        "sample": a.sample,
    }


def scene_box(a: Area):
    if a.edge:
        xy = [p for ring in json.loads(a.edge) for p in ring]
        return [min(p[0] for p in xy), min(p[1] for p in xy), max(p[0] for p in xy), max(p[1] for p in xy)]
    return all_scenes()["scenes"].get(a.scene, {}).get("bbox")


# --- find -------------------------------------------------------------------
@r.get("/villages/states")
def states(m: Me = Depends(officer)):
    return {"states": villages.states(), "credit": villages.CREDIT}


@r.get("/villages/districts")
def districts(st: str = "MH", m: Me = Depends(officer)):
    if not (st in villages.STATES and villages.has(st)):
        fail("not_found", 404)
    return villages.districts(st)


@r.get("/villages/search")
def search(q: str = "", st: str = "MH", district: str = "", taluka: str = "", m: Me = Depends(officer), s=Depends(db)):
    if not (st in villages.STATES and villages.has(st)) or max(map(len, (q, district, taluka))) > 60:
        fail("not_found", 404)
    L = villages.search(q, st, district or None, taluka or None, 40)
    have = set(s.scalars(select(Area.code).where(Area.code.in_([x["id"] for x in L]))))
    return [shown(x) | {"opened": x["id"] in have} for x in L]


def shown(v: dict) -> dict:
    return v | {k: villages.local(v[k]) for k in ("taluka", "district", "state")}


@r.get("/villages/at")
def at(lon: float, lat: float, m: Me = Depends(officer)):
    v = villages.at(lon, lat)
    if not v:
        fail("not_found", 404)
    return shown(v)


@r.get("/villages/edge/{vid}")
def edge(vid: str, m: Me = Depends(officer)):
    v = villages.get(vid)
    if not v:
        fail("not_found", 404)
    return shown(v)


# --- open -------------------------------------------------------------------
class Open(BaseModel):
    village: str = Field(max_length=16)
    disaster: int


@r.post("/villages/open")
def open_village(b: Open, req: Request, m: Me = Depends(main_officer), s=Depends(db)):
    v = villages.get(b.village)
    if not v:
        fail("not_found", 404)
    if s.get(Area, v["id"]):
        fail("already_exists", 409)
    D = s.get(Disaster, b.disaster)
    if not D:
        fail("not_found", 404)
    box, date = villages.box_of(v), D.date
    try:
        places.check_box(box, date, places.VILLAGE_KM)
    except places.PlaceError as e:
        fail(f"place_{e}")
    except ValueError:
        fail("place_date")
    j = uuid.uuid4().hex[:12]
    jobs[j] = {"step": "waiting", "percent": 2, "by": m.id}
    addr = ip(req)

    def work():
        with slot:
            try:
                key, state = disasters.fetch(
                    v["id"], box, D, None, lambda st, p: jobs[j].update(step=st, percent=min(p, 92)), v
                )
                jobs[j] |= {"step": "fields", "percent": 95}
                with write() as w:
                    a, login = make_area(w, v, date, D, key, state)
                    if key != v["id"]:
                        files.keep_scene(w, key)
                    audit(w, m.id, "village_opened", v["id"], addr)
                    done = card(a) | {"access": login}
                jobs[j] |= {"result": done, "step": "done", "percent": 100}
            except places.PlaceError as e:
                jobs[j] |= {"error": f"place_{e}"}
            except Exception as e:
                import logging

                logging.getLogger("dastavez").error(
                    "village not opened: %s", type(e).__name__, exc_info=config.opt("DEBUG") == "1"
                )
                jobs[j] |= {"error": "place_refused"}

    threading.Thread(target=work, daemon=True).start()
    return {"job": j}


@r.get("/villages/opened")
def opened(m: Me = Depends(main_officer), s=Depends(db)):
    n = dict(s.execute(select(Claim.area, func.count()).where(Claim.state == "open").group_by(Claim.area)).all())
    last = dict(
        s.execute(
            select(Claim.area, func.max(Claim.created_at)).where(Claim.state == "open").group_by(Claim.area)
        ).all()
    )
    log = {u.area: sec.dec(u.login_enc) for u in s.scalars(select(User).where(User.kind == "village"))}
    out = [
        card(a)
        | {
            "events": [x.card() for x in sv.views(s, a.code)],
            "rings": json.loads(a.edge) if a.edge else None,
            "claims": n.get(a.code, 0),
            "last": iso(last.get(a.code)),
            "login": log.get(a.code),
            "now": a.code == m.area,
        }
        for a in s.scalars(select(Area).order_by(Area.opened_at, Area.name_en))
    ]
    return sorted(out, key=lambda x: (-x["claims"], x["name"]["en"]))


@r.post("/villages/{code}/go")
def go(code: str, m: Me = Depends(main_officer)):
    with write() as s:
        if not s.get(Area, code):
            fail("not_found", 404)
        x = s.get(Session, m.sid)
        x.area = code
        if x.event and not any(v.event == x.event for v in sv.views(s, code)):
            x.event = None
    return {"ok": True}


@r.post("/claims/{cid}/go")
def go_to_claim(cid: str, m: Me = Depends(main_officer)):
    """The main officer opened a claim of another village: move there first."""
    with write() as s:
        c = s.get(Claim, cid)
        if not c:
            fail("not_found", 404)
        x = s.get(Session, m.sid)
        x.area, x.event = c.area, c.event
    return {"ok": True}


@r.post("/villages/{code}/login")
def fresh_login(code: str, req: Request, m: Me = Depends(main_officer)):
    """A new password for the village office. The old one stops at once."""
    with write() as s:
        a = s.get(Area, code)
        if not a:
            fail("not_found", 404)
        out = add_login(s, a)
        audit(s, m.id, "village_password", code, ip(req))
    return out


# --- pictures of opened villages (public satellite data, no personal details) ---
_drawing = threading.Lock()
KEY = r"([A-Z]{2}-\d{1,7}|SAMPLE\d)(-d\d{1,6}v\d{1,4})?"


@r.get("/pictures/{key}/{name}")
def picture(key: str, name: str):
    if not re.fullmatch(KEY, key) or not re.fullmatch(r"[a-z]+(_20\d\d-\d\d-\d\d)?\.(jpg|png|geojson)", name):
        fail("not_found", 404)
    f = config.LIVE / key / "web" / name
    if not f.exists():
        with _drawing:
            if not f.exists():
                try:
                    pictures.render(scene(key), config.LIVE / key / "web")
                except KeyError:
                    fail("not_found", 404)
    if not f.exists():
        fail("not_found", 404)
    kind = {"jpg": "image/jpeg", "png": "image/png", "geojson": "application/geo+json"}[name.rsplit(".", 1)[1]]
    return Response(f.read_bytes(), media_type=kind, headers={"Cache-Control": "public, max-age=86400"})


# --- people the officer can ask ----------------------------------------------
class NewPerson(BaseModel):
    kind: str = Field(max_length=16)
    name: str = Field(min_length=2, max_length=80)
    mobile: str = Field("", pattern=r"^(\d{10})?$")


@r.post("/people")
def add_person(b: NewPerson, m: Me = Depends(officer)):
    if b.kind not in texts.PEOPLE:
        fail("bad_value")
    with write() as s:
        a = s.get(Area, m.area)
        p = Person(
            area=m.area, kind=b.kind, name_enc=sec.enc({"name": b.name.strip(), "mobile": b.mobile}), sample=a.sample
        )
        s.add(p)
        s.flush()
        return sv.person_of(p)
