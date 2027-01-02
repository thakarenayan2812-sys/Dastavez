"""Puts the evidence for one claim together. Used by every screen, the packet and the report."""

from __future__ import annotations

import datetime as dt
import json
import math
import secrets
import threading
import time
from contextlib import contextmanager

import shapely.geometry as sg
from sqlalchemy import select

from engine import checks, decision, names, rules, seal, texts, villages, where
from engine.satellite import scene

from . import security as sec
from .db import (
    IST,
    NOTICE_VERSION,
    Area,
    Attestation,
    Audit,
    Claim,
    Consent,
    Cover,
    Db,
    Decision,
    Disaster,
    Event,
    Evidence,
    Packet,
    Parcel,
    PastClaim,
    Person,
    Reading,
    Request_,
    Witness,
    iso,
    now,
)

_write = threading.RLock()
LINK_MINUTES = 10  # a witness link never works longer than this
_version, _snaps = [0], {}


def touch():
    """Something changed, so remembered villages are read again."""
    _version[0] += 1


class Bus:
    """Tells open officer screens that something changed."""

    def __init__(self):
        self.items, self.n = [], 0

    def say(self, area, claim, kind):
        self.n += 1
        self.items = (self.items + [(self.n, area, {"claim": claim, "kind": kind, "area": area})])[-300:]

    def since(self, n, area=None):
        """New messages. No area means every village, for the main officer."""
        return [(i, d) for i, a, d in self.items if i > n and area in (None, a)]


bus = Bus()


@contextmanager
def write():
    """One writer at a time, so the event chain never forks."""
    with _write:
        s = Db()
        s.info["say"] = []
        try:
            yield s
            s.commit()
            touch()
            for x in s.info["say"]:
                bus.say(*x)
        except BaseException:
            s.rollback()
            raise
        finally:
            s.close()


@contextmanager
def quiet():
    """Saves a log entry without making the screens read everything again."""
    with _write:
        s = Db()
        try:
            yield s
            s.commit()
        finally:
            s.close()


def today() -> str:
    return dt.datetime.now(IST).date().isoformat()


def add_event(db, claim: Claim, type_: str, actor: str, **data) -> Event:
    db.flush()
    last = db.scalars(select(Event).where(Event.claim_id == claim.id).order_by(Event.seq.desc()).limit(1)).first()
    seq, prev = (last.seq + 1, last.hash) if last else (1, seal.ZERO)
    at = iso(now())
    body = {"claim": claim.id, "seq": seq, "type": type_, "actor": actor, "at": at, "data": data}
    e = Event(
        claim_id=claim.id,
        seq=seq,
        type=type_,
        actor=actor,
        at=at,
        data=data,
        prev_hash=prev,
        hash=seal.chain_hash(prev, body),
    )
    db.add(e)
    db.flush()
    db.info.setdefault("say", []).append((claim.area, claim.id, type_))
    return e


def audit(db, user_id, action, target="", ip=""):
    db.add(Audit(user_id=user_id, action=action, target=target, ip=ip))


def fingerprint(claim: Claim, value: str) -> str:
    """Salted fingerprint for the history. Deleting the salt makes it meaningless."""
    return sec.sha((claim.salt or "") + "|" + value)[:24]


# --- shapes ---------------------------------------------------------------
def ring_of(p: Parcel) -> list:
    return json.loads(p.geojson)["coordinates"][0]


def local(lon, lat, lat0):
    return (lon * 111320 * math.cos(math.radians(lat0)), lat * 110600)


def poly_m(ring):
    lat0 = ring[0][1]
    return sg.Polygon([local(x, y, lat0) for x, y in ring]), lat0


def area_ha(ring) -> float:
    return round(poly_m(ring)[0].area / 1e4, 2)


def metres_to(ring, lon, lat) -> float:
    p, lat0 = poly_m(ring)
    return round(p.distance(sg.Point(local(lon, lat, lat0))), 1)


def centre(ring):
    c = sg.Polygon(ring).centroid
    return [round(c.x, 6), round(c.y, 6)]


class View:
    """One village in one disaster: which pictures, which date, and whether claims are taken."""

    def __init__(self, a: Area, c: Cover, d: Disaster):
        self.area, self.event, self.scene, self.state, self.note = a, d.id, c.scene, c.state, c.note
        self.kind, self.date, self.taking = d.kind, d.date, d.taking
        self.name = texts.event_name(d.kind, d.date, d.name)
        self.season = texts.season_of(d.date)
        self.waiting = c.state == "waiting"
        self.looked_at = c.looked_at

    @property
    def meta(self) -> dict:
        """Dates of the pictures. While waiting, the pictures shown are older and prove nothing."""
        m = scene(self.scene).meta
        if not self.waiting:
            return m
        return {"waiting": True, "disaster_date": self.date, "flood_from": self.date, "bbox": m["bbox"]}

    def card(self) -> dict:
        return {
            "id": self.event,
            "kind": self.kind,
            "date": self.date,
            "name": self.name,
            "state": self.state,
            "note": self.note,
            "taking": self.taking,
            "season": self.season,
            "season_name": texts.season_name(self.season),
            "looked_at": iso(self.looked_at),
        }


def views(db, code: str) -> list[View]:
    """Every disaster this village is part of, newest first."""
    a = db.get(Area, code)
    q = select(Cover, Disaster).join(Disaster, Disaster.id == Cover.disaster_id).where(Cover.area == code)
    L = [View(a, c, d) for c, d in db.execute(q).all()]
    return sorted(L, key=lambda v: (v.date, v.event), reverse=True)


def choose(L: list[View], event: int | None = None) -> View | None:
    """The asked disaster, else the newest one that has pictures or takes claims."""
    return next((v for v in L if v.event == event), None) or next((v for v in L if v.taking), None) or (L or [None])[0]


def view(db, code: str, event: int | None = None) -> View:
    return choose(views(db, code), event)


def measure(db, parcel: Parcel, v: View) -> dict | None:
    """The satellite reading of one field for one disaster, measured once and then remembered."""
    if v.waiting:
        return None
    find = select(Reading).where(Reading.parcel_id == parcel.id, Reading.scene == v.scene)
    if r := db.scalars(find).first():
        return r.data
    sc, ring = scene(v.scene), ring_of(parcel)
    if not sc.inside(ring):
        return None
    data = sc.measure(ring)
    data["area_ha"] = parcel.area_ha
    if "say" in db.info:  # already inside write(), which allows one writer at a time
        db.add(Reading(parcel_id=parcel.id, scene=v.scene, data=data))
        db.flush()
        return data
    with write() as own:  # two screens may ask for the same new field at once
        if not own.scalars(find).first():
            own.add(Reading(parcel_id=parcel.id, scene=v.scene, data=data))
    return data


_fields: dict = {}


def field_facts(db, v: View, parcels: list[Parcel]) -> dict[int, dict]:
    """Water and greenness of every field at once, for the village map. A claim still uses the full reading."""
    if v.waiting or not parcels:
        return {}
    key = (v.scene, len(parcels), max(p.id for p in parcels), min(p.id for p in parcels))
    if key in _fields:
        return _fields[key]
    import cv2
    import numpy as np

    sc = scene(v.scene)
    m, ids = sc.meta, np.zeros((sc.h, sc.w), np.int32)
    for i, p in enumerate(parcels, 1):
        cv2.fillPoly(ids, [np.rint(sc.to_px(ring_of(p))).astype(np.int32)], i)
    flat, k = ids.ravel(), len(parcels) + 1
    size = np.maximum(np.bincount(flat, minlength=k), 1)
    mean = lambda a: np.bincount(flat, a.astype(np.float64).ravel(), minlength=k) / size
    wet = mean(sc.newly_wet(m["radar_after"]))
    green = None
    if m.get("crop_before") and m.get("crop_after"):
        green = mean(sc.ndvi(m["crop_before"])), mean(sc.ndvi(m["crop_after"]))
    out = {
        p.id: {
            "wet": round(float(wet[i]), 2),
            "before": round(float(green[0][i]), 2) if green else None,
            "after": round(float(green[1][i]), 2) if green else None,
        }
        for i, p in enumerate(parcels, 1)
    }
    for old in list(_fields)[:-30]:
        _fields.pop(old, None)
    _fields[key] = out
    return out


class Snap:
    """Everything needed to judge the claims of one village, read in a few trips instead of a dozen per claim."""

    def __init__(self, db, area: str):
        get = lambda q: db.scalars(q).all()
        self.area = db.get(Area, area)
        self.views = views(db, area)
        self.claims = get(select(Claim).where(Claim.area == area).order_by(Claim.id))
        self.open = [c for c in self.claims if c.state == "open"]
        ids = select(Claim.id).where(Claim.area == area)
        pids = {c.parcel_id for c in self.claims if c.parcel_id}
        self.parcels = {p.id: p for p in get(select(Parcel).where(Parcel.id.in_(pids)))} if pids else {}
        self.readings = (
            {(r.parcel_id, r.scene): r.data for r in get(select(Reading).where(Reading.parcel_id.in_(pids)))}
            if pids
            else {}
        )
        self.past = (
            group(
                get(select(PastClaim).where(PastClaim.parcel_id.in_(pids)).order_by(PastClaim.season.desc())),
                "parcel_id",
            )
            if pids
            else {}
        )
        self.evidence = group(get(select(Evidence).where(Evidence.claim_id.in_(ids)).order_by(Evidence.id)), "claim_id")
        self.witnesses = group(get(select(Witness).where(Witness.claim_id.in_(ids))), "claim_id")
        self.answers = {a.witness_id: a for a in get(select(Attestation).where(Attestation.claim_id.in_(ids)))}
        who = {i for L in self.witnesses.values() for w in L for i in (w.person_id, *(w.passed or [])) if i}
        self.decisions = {
            x.claim_id: x for x in get(select(Decision).where(Decision.claim_id.in_(ids)).order_by(Decision.version))
        }
        self.people = {p.id: p for p in get(select(Person).where(Person.id.in_(who)))} if who else {}
        self.shapes = {i: sg.Polygon(ring_of(p)) for i, p in self.parcels.items()}

    def view(self, event: int | None) -> View:
        return choose(self.views, event)

    def of(self, event: int | None) -> list[Claim]:
        """Open claims of one disaster. Without a choice, of the one shown first."""
        v = self.view(event)
        return [c for c in self.open if v and self.view(c.event).event == v.event]

    def same_field(self, c: Claim) -> tuple[list, list]:
        """Other open claims of this disaster on the same field, and on a field that covers part of it."""
        me, same, over = self.shapes.get(c.parcel_id), [], []
        for o in self.open:
            if o.id == c.id or o.event != c.event or not o.parcel_id or me is None:
                continue
            if o.parcel_id == c.parcel_id:
                same.append(o.id)
            else:
                q = self.shapes[o.parcel_id]
                if me.intersects(q) and me.intersection(q).area > 0.1 * min(me.area, q.area):
                    over.append(o.id)
        return same, over


def group(rows, key) -> dict:
    out: dict = {}
    for r in rows:
        out.setdefault(getattr(r, key), []).append(r)
    return out


def snap(db, area: str) -> Snap:
    """Remembered until the next change. Inside a change, always read fresh."""
    if "say" in db.info:
        db.flush()
        return Snap(db, area)
    v, old = _version[0], _snaps.get(area)
    if old and old[0] == v and time.monotonic() - old[1] < 30:
        return old[2]
    x = Snap(db, area)
    _snaps[area] = (v, time.monotonic(), x)
    return x


# --- one claim ------------------------------------------------------------
def person(c: Claim) -> dict:
    p = sec.dec(c.person_enc) or {}
    n = p.get("name") or "Removed"
    gone = {"mr": "काढून टाकले", "hi": "हटा दिया गया"}
    own = {k: p.get(f"name_{k}") or (n if p else gone[k]) for k in ("mr", "hi")}
    if p.get("name_mr") and not p.get("name_hi"):
        own["hi"] = p["name_mr"]  # the same script
    return {"name": {"en": n, **own}, "mobile": p.get("mobile", "")}


def build(db, c: Claim, detail=True) -> dict:
    S = snap(db, c.area)
    parcel, v = S.parcels.get(c.parcel_id), S.view(c.event)
    meta = v.meta
    m = (S.readings.get((parcel.id, v.scene)) or measure(db, parcel, v)) if parcel and not v.waiting else None
    ev = S.evidence.get(c.id, [])
    wit, att = {w.role: w for w in S.witnesses.get(c.id, [])}, S.answers
    ans = [(r, att[w.id]) for r, w in sorted(wit.items(), key=lambda x: list(texts.ROLES).index(x[0])) if w.id in att]
    photos, papers = [e for e in ev if e.kind == "photo"], [e for e in ev if e.kind == "paper"]
    located = sorted((p for p in photos if p.distance_m is not None), key=lambda p: p.distance_m)
    A = [a for _, a in ans]
    facts = dict(
        pixels=m["pixels"] if m else 0,
        wet=m["wet"] if m else 0.3,
        clear=m["clear"] if m else 0,
        before=m["before"] if m else None,
        after=m["after"] if m else None,
        flood_yes=sum(a.flood == "yes" for a in A),
        flood_no=sum(a.flood == "no" for a in A),
        damage_yes=sum(a.damage == "yes" for a in A),
        damage_no=sum(a.damage == "no" for a in A),
        names_claimant=sum(a.grower == "named" for a in A),
        names_other=sum(a.grower == "other" for a in A),
        near=sum(a.grower == "near" for a in A),
        written=sum(bool(a.grower_enc) for a in A),
        paper=any(p.mark == "checked" for p in papers),
        paper_waiting=any(p.mark == "waiting" for p in papers),
        photo_metres=located[0].distance_m if located else None,
        official=bool(located and located[0].origin == "official"),
        answered=len(A),
        unsure=sum((a.flood == "unsure") + (a.damage == "unsure") + (a.grower == "unsure") for a in A),
    )
    res = rules.evaluate(facts)
    have = {"field": bool(parcel), "photo": bool(located), "radar": bool(m), "crop": bool(m), "paper": bool(papers)}
    have |= {r: any(x == r for x, _ in ans) for r in texts.ROLES}
    items = [{"code": k, "name": n, "have": have[k]} for k, n in texts.ITEMS]
    who, ring = person(c), ring_of(parcel) if parcel else None
    out = {
        "id": c.id,
        "name": who["name"],
        "crop": c.crop,
        "crop_name": texts.CROPS.get(c.crop, texts.t(c.crop, c.crop)),
        "season": c.season,
        "season_name": texts.season_name(c.season),
        "event": v.event,
        "event_name": v.name,
        "waiting": v.waiting,
        "area_ha": parcel.area_ha if parcel else None,
        "parcel_id": c.parcel_id,
        "centre": centre(ring) if ring else None,
        "status": res["overall"],
        "questions": res["questions"],
        "strength": res["strength"],
        "completeness": sum(have.values()),
        "answered": len(A),
        "review_state": c.review_state,
        "state": c.state,
        "source": c.source,
        "on_phone": bool(c.farmer_user),
        "sample": c.sample,
        "created_at": iso(c.created_at),
        "wet": facts["wet"] if m else None,
        "decision": decision_of(S.decisions.get(c.id)),
    }
    steps = rules.next_steps(facts)
    if not m:  # nothing to say about the satellite, so no visit because of it
        steps = [s for s in steps if s["code"] not in ("visit_small", "visit_unsure")]
    out["steps"] = [s | {"text": texts.step_text(s)} for s in steps]
    out["checks"] = checks.run(_check_ctx(S, c, parcel, photos, papers, ans, who, meta))
    if not detail:
        return out
    rs = texts.reasons(facts, m, meta, who["name"])
    sat = (
        [
            rules.satellite_flood(m["pixels"], m["wet"]),
            rules.satellite_crop(m["pixels"], m["clear"], m["before"], m["after"]),
        ]
        if m
        else ["unsure"] * 2
    )
    out |= {
        "mobile": who["mobile"],
        "ring": ring,
        "disaster_date": c.disaster_date,
        "form_no": c.form_no,
        "thumbprint": c.thumbprint,
        "reasons": [
            {"q": q, "status": s, "text": r, "satellite": sat[i] if i < 2 else None}
            for i, (q, s, r) in enumerate(zip(texts.QUESTIONS["flood"], res["questions"], rs))
        ],
        "items": items,
        "satellite": m,
        "scene": v.scene,
        "dates": {k: meta.get(k) for k in ("radar_before", "radar_after", "crop_before", "crop_after")},
        "land_use": texts.LAND_USE.get(m["land_use"]) if m and m.get("land_use") else None,
        "uncertain": texts.uncertainties(facts, m, meta, located[0].loc_source if located else None),
        "witnesses": [_witness(r, wit.get(r), att, S.people) for r in texts.ROLES],
        "declared": None,
        "evidence": [
            {
                "id": e.id,
                "kind": e.kind,
                "doc_type": e.doc_type,
                "doc_name": texts.DOCS.get(e.doc_type),
                "mime": e.mime,
                "has_file": bool(e.file),
                "taken_at": e.taken_at,
                "distance_m": e.distance_m,
                "loc_source": e.loc_source,
                "origin": e.origin or "own",
                "office": e.office,
                "mark": e.mark,
                "mark_name": texts.MARKS.get(e.mark),
                "read": sec.dec(e.read_enc),
                "by": e.by,
                "sha256": e.sha256,
                "at": iso(e.created_at),
                "lon": e.lon,
                "lat": e.lat,
            }
            for e in ev
        ],
        "history": history(S, parcel, c),
        "requests": requests_of(db, c),
        "events": [
            {"seq": e.seq, "type": e.type, "actor": e.actor, "at": e.at, "data": e.data, "hash": e.hash[:16]}
            for e in events_of(db, c.id)
        ],
        "chain_ok": chain_ok(db, c.id),
        "packets": [
            {"id": p.id, "version": p.version, "lang": p.lang, "at": iso(p.created_at), "hash": p.hash}
            for p in db.scalars(select(Packet).where(Packet.claim_id == c.id).order_by(Packet.version.desc()))
        ],
        "consents": [
            {
                "person": x.person,
                "purpose": x.purpose,
                "language": x.language,
                "at": iso(x.agreed_at),
                "withdrawn": iso(x.withdrawn_at),
            }
            for x in db.scalars(select(Consent).where(Consent.claim_id == c.id))
        ],
    }
    out["declared"] = next(
        (x["at"] for x in out["consents"] if x["purpose"] == DECLARATION and not x["withdrawn"]), None
    )
    out["scene_meta"] = scene_meta(v.scene)
    out["ledger"] = ledger(out)
    return out


DECLARATION = "self declaration"


def decision_of(x: Decision | None) -> dict | None:
    """The newest decision, for the officer's screen and the farmer's phone."""
    b = sec.dec(x.content_enc) if x and x.content_enc else None
    if not b:
        return None
    return {
        "id": x.id,
        "outcome": x.outcome,
        "outcome_name": decision.OUTCOMES[x.outcome],
        "version": x.version,
        "at": iso(x.created_at),
        "seen_at": iso(x.seen_at),
        "officer": b["officer"],
        "post_name": b["post_name"],
        "reason": b["reason"],
        "told": decision.told(b),
        "next": decision.NEXT[x.outcome],
    }


def scene_meta(key: str) -> dict:
    """What a screen must know to draw this village."""
    m = scene(key).meta
    keep = (
        "bbox",
        "size",
        "kind",
        "disaster_date",
        "flood_from",
        "radar_before",
        "radar_after",
        "crop_before",
        "crop_after",
    )
    return {"key": key} | {k: m.get(k) for k in keep} | {"land": (scene(key).folder / "landuse_bhuvan.png").exists()}


def person_of(p: Person) -> dict:
    d = sec.dec(p.name_enc) or {}
    n = d.get("name", "-")
    return {
        "id": p.id,
        "kind": p.kind,
        "kind_name": texts.PEOPLE[p.kind],
        "name": {"en": n, "mr": d.get("name_mr") or n, "hi": d.get("name_hi") or d.get("name_mr") or n},
        "mobile": d.get("mobile", ""),
        "sample": p.sample,
        "home": {k: d[k] for k in ("household", "crop", "water", "tenure", "since", "animals") if k in d} or None,
    }


def where_is(db, c: Claim, asked: Person | None = None) -> dict:
    """Directions to the field for someone who has never seen it from above."""
    v = view(db, c.area, c.event)
    ring = ring_of(db.get(Parcel, c.parcel_id))
    own, others = None, []
    if asked and asked.parcel_id and (p := db.get(Parcel, asked.parcel_id)):
        own = ring_of(p)
        others = [
            json.loads(g)["coordinates"][0] for g in db.scalars(select(Parcel.geojson).where(Parcel.area == c.area))
        ]
    edge = json.loads(v.area.edge) if v.area.edge else None

    def name(x):
        a = db.get(Area, x["id"])
        return {"en": a.name_en, "mr": a.name_mr, "hi": a.name_hi or a.name_mr} if a else villages.local(x["name"])

    return where.describe(ring, v.scene, edge, own, others, real=bool(edge), name=name)


def may_show(db, c: Claim) -> bool:
    """A photo goes to a witness only when the farmer was told so. Older consents do not cover it."""
    if c.sample and not c.farmer_user:
        return True  # made-up people
    return any(
        x.notice_version >= NOTICE_VERSION and not x.withdrawn_at
        for x in db.scalars(select(Consent).where(Consent.claim_id == c.id, Consent.person == "farmer"))
    )


def _witness(role, w, att, people):
    a = att.get(w.id) if w else None
    who = people.get(w.person_id) if w else None
    return {
        "role": role,
        "role_name": texts.ROLES[role],
        "asked": person_of(who) if who else None,
        "until": iso(w.expires_at) if w and w.token_hash and not a else None,
        "link": bool(w and w.token_hash),
        "passed": [person_of(people[i]) for i in (w.passed or []) if i in people] if w else [],
        "link_expired": bool(w and w.expires_at and w.expires_at < now()),
        "answer": None
        if not a
        else {
            "flood": a.flood,
            "damage": a.damage,
            "grower": a.grower,
            "grower_name": sec.dec(a.grower_enc),
            "grower_by": a.grower_by,
            "at": iso(a.answered_at),
            "via": a.via,
            "entered_by": a.entered_by,
            "distance_km": a.distance_km,
        },
    }


def _check_ctx(S: Snap, c, parcel, photos, papers, ans, who, meta):
    others = [
        {"claim": o.id, "phash": e.phash}
        for o in S.open
        if o.id != c.id
        for e in S.evidence.get(o.id, [])
        if e.kind == "photo" and e.phash
    ]
    same, over = S.same_field(c)
    return {
        "photos": [
            {"phash": p.phash, "taken_at": p.taken_at, "distance_m": p.distance_m, "official": p.origin == "official"}
            for p in photos
        ],
        "other_photos": others,
        "flood_from": meta.get("flood_from", c.disaster_date),
        "answers": [{"role": r, "device": a.device_hash, "km": a.distance_km} for r, a in ans],
        "same_parcel": same,
        "overlaps": over,
        "papers": [sec.dec(p.read_enc) or {} for p in papers],
        "names": [who["name"]["en"], who["name"]["mr"], who["name"]["hi"]],
        "area_ha": parcel.area_ha if parcel else 0,
        "season": c.season,
        "past": history(S, parcel, c)["claims"],
    }


def history(S: Snap, parcel, c) -> dict:
    """What the records say about earlier claims. Never judged as right or wrong."""
    rows = S.past.get(parcel.id, []) if parcel else []
    return {
        "available": bool(rows),
        "claims": [
            {
                "season": p.season,
                "season_name": texts.season_name(p.season),
                "scheme": texts.t(p.scheme_en, p.scheme_mr),
                "decision": p.decision,
                "decision_name": texts.DECISIONS[p.decision],
                "reason": texts.t(p.reason_en, p.reason_mr),
                "sample": p.sample,
            }
            for p in rows
        ],
    }


def requests_of(db, c, farmer=False):
    q = select(Request_).where(Request_.claim_id == c.id).order_by(Request_.id.desc())
    if farmer:
        q = q.where(Request_.kind.not_in(["note", "visit"]))
    return [
        {
            "id": r.id,
            "kind": r.kind,
            "text": sec.dec(r.text_enc),
            "by": r.by_name,
            "at": iso(r.asked_at),
            "done_at": iso(r.done_at),
        }
        for r in db.scalars(q)
    ]


def events_of(db, cid):
    return db.scalars(select(Event).where(Event.claim_id == cid).order_by(Event.seq)).all()


def chain_ok(db, cid) -> bool:
    return seal.check_chain(
        [
            {
                "claim": e.claim_id,
                "seq": e.seq,
                "type": e.type,
                "actor": e.actor,
                "at": e.at,
                "data": e.data,
                "prev_hash": e.prev_hash,
                "hash": e.hash,
            }
            for e in events_of(db, cid)
        ]
    )


def ledger(d: dict) -> list[dict]:
    """Numbered evidence list. The packet and 'Ask the file' point to these numbers."""
    t, join, same, L = texts.t, texts.join, texts.same, []
    add = lambda src, date, text: L.append({"id": f"E{len(L) + 1}", "source": src, "date": date, "text": text})
    m = d["satellite"]
    if d["ring"]:
        add(
            t("Field on map", "नकाशावरील शेत"),
            d["created_at"][:10],
            t(
                f"Field of {d['area_ha']} ha marked for this claim",
                f"या दाव्यासाठी {d['area_ha']} हेक्टर शेत दाखवले",
                f"इस दावे के लिए {d['area_ha']} हेक्टेयर खेत दिखाया गया",
            ),
        )
    if m:
        for r in m["radar"]:
            add(
                t("Sentinel-1 radar", "Sentinel-1 रडार"),
                r["date"],
                t(
                    f"{round(r['wet'] * 100)}% of the field newly under water",
                    f"शेताचा {round(r['wet'] * 100)}% भाग नव्याने पाण्याखाली",
                    f"खेत का {round(r['wet'] * 100)}% हिस्सा नए पानी के नीचे",
                ),
            )
        for x in m["crop"]:
            if x["date"] in (d["dates"]["crop_before"], d["dates"]["crop_after"]):
                add(
                    t("Sentinel-2 crop picture", "Sentinel-2 पीक चित्र"),
                    x["date"],
                    t(f"Greenness {x['value']:.2f}", f"हिरवेपणा {x['value']:.2f}", f"हरियाली {x['value']:.2f}"),
                )
        s = m["sureness"]
        add(
            t("Settings test", "सेटिंग चाचणी"),
            None,
            t(
                f"Flood share stays between {round(s['low'] * 100)}% and {round(s['high'] * 100)}% over {s['runs']} settings",
                f"{s['runs']} सेटिंगमध्ये पुराचा भाग {round(s['low'] * 100)}% ते {round(s['high'] * 100)}%",
                f"{s['runs']} सेटिंग में बाढ़ का हिस्सा {round(s['low'] * 100)}% से {round(s['high'] * 100)}%",
            ),
        )
    if d["land_use"]:
        add(t("ISRO Bhuvan land use, 2015-16", "इस्रो भुवन जमीन वापर, 2015-16"), None, d["land_use"])
    for e in d["evidence"]:
        if e["kind"] == "photo":
            dist = "" if e["distance_m"] is None else e["distance_m"]
            w = (
                t("no location", "स्थान नाही")
                if dist == ""
                else t("inside the field", "शेताच्या आत")
                if dist < 1
                else t(
                    f"{texts.far(dist)['en']} from the field",
                    f"शेतापासून {texts.far(dist)['mr']}",
                    f"खेत से {texts.far(dist)['hi']}",
                )
            )
            src = t("Photo", "फोटो", "फ़ोटो")
            if e["origin"] == "official":
                src = join(
                    t("Official photo", "अधिकृत फोटो", "सरकारी फ़ोटो"), same(f"({e['office']})" if e["office"] else "")
                )
            add(src, (e["taken_at"] or e["at"])[:10], w)
        elif e["kind"] == "paper":
            n = e["doc_name"] or texts.DOCS["other"]
            add(t("Paper", "कागद"), e["at"][:10], {k: f"{n[k]}: {e['mark_name'][k]}" for k in texts.LANGS})
    for w in d["witnesses"]:
        a = w["answer"]
        if a:
            add(
                w["role_name"],
                a["at"][:10],
                {
                    k: f"{texts.t('Water', 'पाणी')[k]}: {texts.ANSWERS[a['flood']][k]}. {texts.t('Damage', 'नुकसान')[k]}: {texts.ANSWERS[a['damage']][k]}. "
                    f"{texts.t('Grower', 'पीक घेणारे')[k]}: {texts.ANSWERS[a['grower']][k]}."
                    for k in texts.LANGS
                },
            )
    for p in d["history"]["claims"]:
        add(
            t("Earlier claim record", "आधीच्या दाव्याची नोंद"),
            None,
            {
                k: f"{p['season_name'][k]}, {p['scheme'][k]}: {p['decision_name'][k]}"
                + (f" ({p['reason'][k]})" if p["reason"][k] else "")
                for k in texts.LANGS
            },
        )
    return L


def next_claim_id(db, prefix) -> str:
    n = max([int(x.split("-")[1]) for x in db.scalars(select(Claim.id).where(Claim.id.like(f"{prefix}-%")))] or [0]) + 1
    return f"{prefix}-{n:03d}"


def grower(c: Claim, written: str | None) -> dict:
    """What to store when a witness writes who grew the crop. Empty means the witness does not know."""
    w = " ".join((written or "").split())[:80]
    if not w:
        return {"grower": "unsure", "grower_enc": None}
    return {"grower": names.compare(w, person(c)["name"]), "grower_enc": sec.enc(w)}


def new_claim(
    db, area: Area, who: dict, crop: str, parcel: Parcel | None, actor: str, event: int | None = None, **kw
) -> Claim:
    v = view(db, area.code, event)
    kw.setdefault("season", v.season)
    c = Claim(
        id=next_claim_id(db, area.prefix),
        area=area.code,
        parcel_id=parcel.id if parcel else None,
        person_enc=sec.enc(who),
        salt=secrets.token_hex(16),
        crop=crop,
        event=v.event,
        disaster=v.kind,
        disaster_date=v.date,
        **kw,
    )
    db.add(c)
    db.flush()
    add_event(
        db,
        c,
        "claim_started",
        actor,
        crop=crop,
        source=c.source,
        parcel=c.parcel_id,
        person=fingerprint(c, who.get("name", "")),
    )
    if parcel:
        note_reading(db, c, measure(db, parcel, v))
    return c


def note_reading(db, c: Claim, m: dict | None):
    if m:
        add_event(
            db,
            c,
            "satellite_checked",
            "engine",
            wet=m["wet"],
            before=m["before"],
            after=m["after"],
            pixels=m["pixels"],
        )
