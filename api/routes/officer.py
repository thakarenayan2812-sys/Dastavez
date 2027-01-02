import datetime as dt
import json
import secrets
import time

from fastapi import APIRouter, BackgroundTasks, Depends, File, Request, Response, UploadFile
from fastapi import Form as F
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from engine import ask as asker
from engine import pdf, photos, reader, seal, texts, villages
from engine.satellite import scene

from .. import config, files
from .. import security as sec
from .. import service as sv
from ..db import (
    IST,
    Area,
    Attestation,
    Claim,
    Consent,
    DataRequest,
    Evidence,
    Form,
    Packet,
    Parcel,
    Person,
    Request_,
    User,
    Witness,
    iso,
    now,
)
from ..deps import Me, claim_for, db, fail, ip, need, officer
from ..service import add_event, audit, write

r = APIRouter(prefix="/api")
Lang = Field("en", pattern="^(en|mr|hi)$")
officer_or_farmer = need("officer", "farmer")
MAX = 10 * 1024 * 1024


def stamp(lang="en"):
    t = dt.datetime.now(IST)
    return f"{texts.day(t.date().isoformat(), lang, True)}, {t:%H:%M}"


def pdf_out(data, name):
    return Response(data, media_type="application/pdf", headers={"Content-Disposition": f'inline; filename="{name}"'})


# --- map and list -----------------------------------------------------------
@r.get("/parcels")
def parcels(m: Me = Depends(officer), s=Depends(db)):
    by = {}
    for c in sv.snap(s, m.area).of(m.event):
        by.setdefault(c.parcel_id, []).append(sv.build(s, c, False))
    out = []
    rows = s.scalars(select(Parcel).where(Parcel.area == m.area)).all()
    facts = sv.field_facts(s, sv.view(s, m.area, m.event), rows)
    folk = {
        p.parcel_id: sv.person_of(p)
        for p in s.scalars(select(Person).where(Person.area == m.area, Person.kind == "farmer"))
        if p.parcel_id
    }
    for p in rows:
        who = folk.get(p.id)
        home = (who or {}).get("home") or {}
        f = facts.get(p.id) or {}
        cs = sorted(
            by.get(p.id, []), key=lambda c: list(("conflict", "missing", "partial", "verified")).index(c["status"])
        )
        x = cs[0] if cs else {}
        out.append(
            {
                "type": "Feature",
                "id": p.id,
                "geometry": json.loads(p.geojson),
                "properties": {
                    "parcel": p.id,
                    "area_ha": p.area_ha,
                    "claim": x.get("id"),
                    "claims": len(cs),
                    "status": x.get("status", "none"),
                    "strength": x.get("strength", 0),
                    "crop": x.get("crop") or home.get("crop"),
                    "wet": f.get("wet"),
                    "fall": round(f["before"] - f["after"], 2) if f.get("before") is not None else None,
                    "person": who["id"] if who else None,
                    **{f"name_{k}": (x.get("name") or (who or {}).get("name") or {}).get(k) for k in texts.LANGS},
                },
            }
        )
    return {"type": "FeatureCollection", "features": out}


SOAKED = 0.5  # the same share at which the radar supports a claim


@r.get("/village/people")
def village_people(m: Me = Depends(officer), s=Depends(db)):
    """Everybody the office knows in this village, what happened to their field, and who has not claimed yet."""
    v = sv.view(s, m.area, m.event)
    rows = {p.id: p for p in s.scalars(select(Parcel).where(Parcel.area == m.area))}
    facts = sv.field_facts(s, v, list(rows.values()))
    built = [sv.build(s, c, False) for c in sv.snap(s, m.area).of(m.event)]
    by: dict = {}
    for c in built:
        by.setdefault(c["parcel_id"], []).append(c)
    same = lambda a, b: a["en"].strip().lower() == b["en"].strip().lower()
    out, seen = [], set()
    short = lambda c: (
        {k: c[k] for k in ("id", "status", "completeness", "strength", "answered", "created_at")}
        | {"todo": c["steps"][0]["text"] if c["steps"] else None}
    )
    for p in s.scalars(select(Person).where(Person.area == m.area).order_by(Person.id)):
        d, f = sv.person_of(p), rows.get(p.parcel_id)
        own = next((c for c in by.get(p.parcel_id, []) if same(c["name"], d["name"])), None) if p.parcel_id else None
        if own:
            seen.add(own["id"])
        out.append(
            d
            | {
                "parcel": p.parcel_id,
                "area_ha": f.area_ha if f else None,
                "centre": sv.centre(sv.ring_of(f)) if f else None,
                "wet": (facts.get(p.parcel_id) or {}).get("wet"),
                "before": (facts.get(p.parcel_id) or {}).get("before"),
                "after": (facts.get(p.parcel_id) or {}).get("after"),
                "claim": short(own) if own else None,
            }
        )
    for c in built:  # people who claimed but are not on the office list
        if c["id"] in seen:
            continue
        x = facts.get(c["parcel_id"]) or {}
        out.append(
            {
                "id": c["id"],
                "kind": "farmer",
                "kind_name": texts.PEOPLE["farmer"],
                "name": c["name"],
                "mobile": "",
                "sample": c["sample"],
                "home": {"crop": c["crop"]},
                "parcel": c["parcel_id"],
                "area_ha": c["area_ha"],
                "centre": c["centre"],
                "wet": x.get("wet"),
                "before": x.get("before"),
                "after": x.get("after"),
                "claim": short(c),
            }
        )
    farmers = [p for p in out if p["kind"] == "farmer"]
    soaked = lambda p: (p["wet"] or 0) >= SOAKED
    crops: dict = {}
    for p in farmers:
        k = (p["home"] or {}).get("crop")
        if k:
            q = crops.setdefault(
                k, {"key": k, "name": texts.CROPS.get(k, texts.same(k)), "farmers": 0, "ha": 0, "wet_ha": 0}
            )
            q["farmers"] += 1
            q["ha"] += p["area_ha"] or 0
            q["wet_ha"] += (p["area_ha"] or 0) * (p["wet"] or 0)
    for q in crops.values():
        q["ha"], q["wet_ha"] = round(q["ha"], 1), round(q["wet_ha"], 1)
    return {
        "people": out,
        "measured": bool(facts),
        "stats": {
            "farmers": len(farmers),
            "members": sum((p["home"] or {}).get("household", 0) for p in farmers),
            "fields": len(rows),
            "fields_ha": round(sum(p.area_ha for p in rows.values())),
            "flooded_fields": sum(x["wet"] >= SOAKED for x in facts.values()),
            "flooded_ha": round(sum(rows[i].area_ha * x["wet"] for i, x in facts.items())),
            "claimed": sum(bool(p["claim"]) for p in farmers),
            "claimed_ha": round(sum(p["area_ha"] or 0 for p in farmers if p["claim"]), 1),
            "missed": sum(soaked(p) and not p["claim"] for p in farmers),
            "missed_members": sum(
                (p["home"] or {}).get("household", 0) for p in farmers if soaked(p) and not p["claim"]
            ),
            "dry_claims": sum(bool(p["claim"]) and p["wet"] is not None and p["wet"] <= 0.1 for p in farmers),
            "average": round(sum(c["completeness"] for c in built) / len(built), 1) if built else 0,
        },
        "crops": sorted(crops.values(), key=lambda q: -q["ha"]),
    }


@r.get("/claims")
def claims(status: str | None = None, m: Me = Depends(officer), s=Depends(db)):
    L = [sv.build(s, c, False) for c in sv.snap(s, m.area).of(m.event)]
    count = {k: sum(c["status"] == k for c in L) for k in texts.STATUS}
    L.sort(key=lambda c: (-c["strength"], c["id"]))
    avg = round(sum(c["completeness"] for c in L) / len(L), 1) if L else 0
    return {
        "count": count,
        "n": len(L),
        "average": avg,
        "claims": [c for c in L if not status or c["status"] == status],
    }


_seen: dict = {}


def seen(uid, cid, addr):
    """One log entry per visit, not one per screen refresh."""
    t = time.monotonic()
    if t - _seen.get((uid, cid), -1e9) < 600:
        return
    _seen[(uid, cid)] = t
    with sv.quiet() as s:
        audit(s, uid, "claim_opened", cid, addr)


@r.get("/claims/{cid}")
def one(cid: str, req: Request, later: BackgroundTasks, m: Me = Depends(officer), s=Depends(db)):
    c = claim_for(s, m, cid, closed_ok=True)
    later.add_task(seen, m.id, cid, ip(req))  # written after the answer is sent, so the screen does not wait
    return sv.build(s, c)


@r.get("/claims/{cid}/summary")
def summary(cid: str, m: Me = Depends(officer_or_farmer), s=Depends(db)):
    d = sv.build(s, claim_for(s, m, cid))
    return summary_of(d)


def summary_of(d):
    return texts.farmer_summary(
        d["name"],
        [i["code"] for i in d["items"] if i["have"]],
        [i["code"] for i in d["items"] if not i["have"]],
        d["status"],
        any(not x["done_at"] and x["kind"] not in ("note", "visit") for x in d["requests"]),
    )


class Ask(BaseModel):
    question: str = Field(min_length=2, max_length=400)
    lang: str = Lang


@r.post("/claims/{cid}/ask")
def ask(cid: str, b: Ask, req: Request, m: Me = Depends(officer)):
    if not sec.limiter.ok(f"ask:{m.id}", 12):
        fail("too_many_tries", 429)
    with write() as s:
        d = sv.build(s, claim_for(s, m, cid))
        audit(s, m.id, "file_asked", cid, ip(req))
    return asker.ask(d, b.question, b.lang)


# --- officer actions --------------------------------------------------------
class Review(BaseModel):
    state: str = Field(pattern="^(reviewed|draft)$")


@r.post("/claims/{cid}/review")
def review(cid: str, b: Review, m: Me = Depends(officer)):
    with write() as s:
        c = claim_for(s, m, cid)
        c.review_state = b.state
        add_event(s, c, "marked_reviewed" if b.state == "reviewed" else "review_reopened", m.actor)
        return {"ok": True}


class Note(BaseModel):
    kind: str = Field(pattern="^(note|visit|photo|paper|field|witness)$")
    text: str = Field("", max_length=600)


@r.post("/claims/{cid}/requests")
def add_request(cid: str, b: Note, m: Me = Depends(officer)):
    if b.kind in ("note", "visit") and not b.text.strip():
        fail("write_something")
    with write() as s:
        c = claim_for(s, m, cid)
        s.add(
            Request_(
                claim_id=cid, kind=b.kind, text_enc=sec.enc(b.text.strip()) if b.text.strip() else None, by_name=m.name
            )
        )
        if b.kind not in ("note", "visit"):
            c.review_state = "more_asked"
        add_event(
            s,
            c,
            {"note": "note_added", "visit": "visit_recorded"}.get(b.kind, "evidence_asked"),
            m.actor,
            kind=b.kind,
            text=sv.fingerprint(c, b.text),
        )
        return {"ok": True}


@r.get("/claims/{cid}/people")
def people(cid: str, m: Me = Depends(officer), s=Depends(db)):
    """Who can be asked about this claim. Nearest farmers first. The officer chooses."""
    c = claim_for(s, m, cid)
    S = sv.snap(s, c.area)
    me = S.shapes.get(c.parcel_id)
    asked = {w.person_id: w.role for w in S.witnesses.get(cid, []) if w.person_id}
    passed = {i for w in S.witnesses.get(cid, []) for i in (w.passed or [])}
    who = sv.person(c)["name"]["en"].strip().lower()
    rows = s.execute(
        select(Person, Parcel.geojson).outerjoin(Parcel, Parcel.id == Person.parcel_id).where(Person.area == c.area)
    ).all()
    out = {
        "farmers": [],
        "officials": [],
        "where": sv.where_is(s, c)["lines"] if c.parcel_id else [],
        "photos": [
            {"id": e.id, "official": e.origin == "official"}
            for e in S.evidence.get(cid, [])
            if e.kind == "photo" and e.file and (e.distance_m is None or e.distance_m <= 200)
        ],
        "may_show": sv.may_show(s, c),
    }
    for p, g in rows:
        d = sv.person_of(p) | {"role": asked.get(p.id), "metres": None, "passed": p.id in passed}
        if p.kind != "farmer":
            out["officials"].append(d)
            continue
        if p.parcel_id == c.parcel_id or d["name"]["en"].strip().lower() == who:
            continue  # nobody is a witness for their own field
        if g and me is not None:
            x, y = json.loads(g)["coordinates"][0][0]
            d["metres"] = round(sv.metres_to(sv.ring_of(S.parcels[c.parcel_id]), x, y))
        out["farmers"].append(d)
    out["farmers"].sort(key=lambda d: (d["metres"] is None, d["metres"] or 0))
    return out


class AskWho(BaseModel):
    person_id: int
    photo_id: int | None = None  # a photo of the field to show, chosen by the officer


@r.post("/claims/{cid}/witness-link/{role}")
def witness_link(cid: str, role: str, b: AskWho, m: Me = Depends(officer)):
    if role not in texts.ROLES:
        fail("not_found", 404)
    tok = sec.new_token()
    with write() as s:
        c = claim_for(s, m, cid)
        p = s.get(Person, b.person_id)
        if not p or p.area != c.area or (p.kind == "farmer") == (role == "official"):
            fail("wrong_person")
        if p.parcel_id and p.parcel_id == c.parcel_id:
            fail("wrong_person")
        ws = {w.role: w for w in s.scalars(select(Witness).where(Witness.claim_id == cid))}
        if any(w.person_id == p.id and k != role for k, w in ws.items()):
            fail("person_used", 409)
        if any(p.id in (w.passed or []) for w in ws.values()):
            fail("person_passed", 409)
        if b.photo_id:
            e = s.get(Evidence, b.photo_id)
            if not e or e.claim_id != cid or e.kind != "photo" or not e.file:
                fail("not_found", 404)
            if not sv.may_show(s, c):
                fail("photo_private", 403)
        w = ws.get(role)
        if w and s.scalars(select(Attestation).where(Attestation.witness_id == w.id)).first():
            fail("already_answered", 409)
        if not w:
            w = Witness(claim_id=cid, role=role)
            s.add(w)
        w.token_hash, w.expires_at, w.person_id = sec.sha(tok), now() + dt.timedelta(minutes=sv.LINK_MINUTES), p.id
        w.photo_id = b.photo_id
        add_event(
            s, c, "witness_link_made", m.actor, role=role, person=sv.fingerprint(c, str(p.id)), photo=bool(b.photo_id)
        )
        return {
            "url": f"{config.public_url()}/w/{tok}",
            "minutes": sv.LINK_MINUTES,
            "until": iso(w.expires_at),
            "person": sv.person_of(p),
        }


class SamePerson(BaseModel):
    same: bool


@r.post("/claims/{cid}/grower/{role}")
def compare_names(cid: str, role: str, b: SamePerson, m: Me = Depends(officer)):
    """The officer reads both names and says whether they are one person."""
    with write() as s:
        c = claim_for(s, m, cid)
        w = s.scalars(select(Witness).where(Witness.claim_id == cid, Witness.role == role)).first()
        a = s.scalars(select(Attestation).where(Attestation.witness_id == w.id)).first() if w else None
        if not a or not a.grower_enc:
            fail("not_found", 404)
        a.grower, a.grower_by = ("named" if b.same else "other"), m.name
        add_event(s, c, "names_compared", m.actor, role=role, same=b.same)
        return {"ok": True}


# --- evidence files ---------------------------------------------------------
def _file(s, n: str) -> bytes:
    d = files.fetch(s, n) if n else None
    if d is None:
        fail("not_found", 404)
    return d


def photo_place(data: bytes, info: dict, lon=None, lat=None) -> tuple:
    """Where a photo was taken: from the photo file, else from words printed on it, else from the phone."""
    if info["lon"] is not None:
        return info["lon"], info["lat"], "photo"
    if p := photos.read_stamp(data):
        return *p, "stamp"
    if lon is not None and lat is not None:
        return lon, lat, "phone"
    return None, None, "none"


@r.post("/photo-check")
def photo_check(
    file: UploadFile = File(...),
    area: str = F("", max_length=20),
    parcel_id: int | None = F(None),
    ring: str | None = F(None, max_length=4000),
    m: Me = Depends(officer_or_farmer),
    s=Depends(db),
):
    """Before a claim is saved: was this photo really taken in this field? Nothing is stored."""
    data = file.file.read(MAX + 1)
    if len(data) > MAX:
        fail("too_big", 413)
    if sec.sniff(data) not in ("image/jpeg", "image/png"):
        fail("wrong_file", 415)
    try:
        info = photos.read(data)
    except Exception:
        fail("wrong_file", 415)
    p = s.get(Parcel, parcel_id) if parcel_id else None
    try:
        edge = sv.ring_of(p) if p else [[float(x), float(y)] for x, y in json.loads(ring or "null")]
    except (TypeError, ValueError):
        fail("field_needed")
    if len(edge) < 3:
        fail("field_needed")
    if edge[0] != edge[-1]:
        edge.append(edge[0])
    lon, lat, src = photo_place(data, info)
    d = sv.metres_to(edge, lon, lat) if src != "none" else None
    return {
        "source": src,
        "lon": lon,
        "lat": lat,
        "metres": d,
        "inside": d is not None and d < 1,
        "taken_at": info["taken_at"],
    }


@r.post("/claims/{cid}/evidence")
def add_evidence(
    cid: str,
    file: UploadFile = File(...),
    kind: str = F(..., pattern="^(photo|paper|form)$"),
    doc_type: str = F("other", max_length=20),
    lon: float | None = F(None, ge=-180, le=180),
    lat: float | None = F(None, ge=-90, le=90),
    taken_at: str | None = F(None, pattern=r"^20\d\d-\d\d-\d\dT\d\d:\d\d"),
    mark: str = F("waiting", pattern="^(waiting|checked|doubtful)$"),
    client_id: str | None = F(None, max_length=40),
    origin: str = F("own", pattern="^(own|official)$"),
    office: str = F("", max_length=80),
    m: Me = Depends(officer_or_farmer),
):
    data = file.file.read(MAX + 1)
    if len(data) > MAX:
        fail("too_big", 413)
    mime = sec.sniff(data)
    if not mime or (kind == "photo" and mime == "application/pdf"):
        fail("wrong_file", 415)
    if kind == "form" and m.role != "officer":
        fail("not_allowed", 403)
    info = {"lon": None, "lat": None, "taken_at": None, "phash": None}
    if mime != "application/pdf":
        try:
            info = photos.read(data)
        except Exception:
            fail("wrong_file", 415)
    with write() as s:
        c = claim_for(s, m, cid)
        if client_id and (old := s.scalars(select(Evidence).where(Evidence.client_id == client_id)).first()):
            if old.claim_id != cid:
                fail("not_allowed", 403)
            return {"id": old.id, "again": True}
        e = Evidence(
            claim_id=cid,
            kind=kind,
            doc_type=doc_type if kind == "paper" and doc_type in texts.DOCS else "other" if kind == "paper" else "",
            mime=mime,
            sha256=sec.sha(data),
            by=m.role,
            client_id=client_id,
            mark=mark if m.role == "officer" and kind == "paper" else "waiting" if kind == "paper" else "",
        )
        if kind == "photo":
            e.phash, e.origin, e.office = info["phash"], origin, office.strip() or None
            # an official photo must carry its own position; where it was uploaded from says nothing
            e.lon, e.lat, src = photo_place(data, info, *((lon, lat) if origin == "own" else (None, None)))
            e.loc_source = src
            e.taken_at = info["taken_at"] or taken_at
            if src != "none" and c.parcel_id:
                e.distance_m = sv.metres_to(sv.ring_of(s.get(Parcel, c.parcel_id)), e.lon, e.lat)
        e.file = files.store(s, data)
        s.add(e)
        s.flush()
        add_event(
            s,
            c,
            f"{kind}_added",
            m.actor,
            file=e.sha256,
            doc=e.doc_type,
            mark=e.mark,
            place=e.loc_source if kind == "photo" else "",
            origin=e.origin if kind == "photo" else "",
        )
        if m.role == "farmer":
            for q in s.scalars(
                select(Request_).where(Request_.claim_id == cid, Request_.kind == kind, Request_.done_at.is_(None))
            ):
                q.done_at = now()
        return {"id": e.id, "source": e.loc_source, "metres": e.distance_m}


class Mark(BaseModel):
    mark: str = Field(pattern="^(waiting|checked|doubtful)$")


class Read(BaseModel):
    name: str | None = Field(None, max_length=80)
    area_ha: float | None = Field(None, ge=0, le=1000)
    season: str | None = Field(None, max_length=20)


def _ev(s, m, eid) -> tuple[Evidence, Claim]:
    e = s.get(Evidence, eid)
    if not e:
        fail("not_found", 404)
    return e, claim_for(s, m, e.claim_id, closed_ok=m.role == "officer")


@r.post("/evidence/{eid}/mark")
def mark(eid: int, b: Mark, m: Me = Depends(officer)):
    with write() as s:
        e, c = _ev(s, m, eid)
        if e.kind != "paper":
            fail("not_allowed")
        e.mark = b.mark
        add_event(s, c, "paper_marked", m.actor, file=e.sha256, mark=b.mark)
        return {"ok": True}


@r.delete("/evidence/{eid}")
def remove_evidence(eid: int, m: Me = Depends(officer)):
    """Takes back a file the office added. What the farmer sent stays. The history keeps that it was there."""
    with write() as s:
        e, c = _ev(s, m, eid)
        claim_for(s, m, c.id)  # a closed claim is not changed any more
        if e.by != "officer":
            fail("farmers_file", 403)
        for w in s.scalars(select(Witness).where(Witness.photo_id == eid)):
            w.photo_id = None
        add_event(s, c, f"{e.kind}_removed", m.actor, file=e.sha256, doc=e.doc_type)
        files.drop(s, e.file)
        s.delete(e)
        return {"ok": True}


@r.post("/evidence/{eid}/read")
def read_paper(eid: int, m: Me = Depends(officer), s=Depends(db)):
    """Suggests what the paper says. Nothing is saved until a person confirms."""
    e, _ = _ev(s, m, eid)
    if not reader.available():
        fail("reader_off", 503)
    if e.kind == "photo" or e.mime == "application/pdf":
        fail("picture_needed")
    try:
        return reader.read(_file(s, e.file))
    except (ValueError, RuntimeError):
        fail("cannot_read", 422)


@r.post("/evidence/{eid}/confirm")
def confirm_read(eid: int, b: Read, m: Me = Depends(officer)):
    with write() as s:
        e, c = _ev(s, m, eid)
        e.read_enc = sec.enc(b.model_dump())
        add_event(
            s,
            c,
            "paper_read_confirmed",
            m.actor,
            file=e.sha256,
            details=sv.fingerprint(c, json.dumps(b.model_dump(), sort_keys=True)),
        )
        return {"ok": True}


@r.get("/files/{eid}")
def file(eid: int, req: Request, original: int = 0, m: Me = Depends(officer_or_farmer), s=Depends(db)):
    e, c = _ev(s, m, eid)
    if not e.file:
        fail("not_found", 404)
    data, mime = _file(s, e.file), e.mime
    if original and m.role == "officer":
        with write() as w:
            audit(w, m.id, "original_file_opened", f"{c.id}/{eid}", ip(req))
    elif mime != "application/pdf":
        data, mime = photos.clean_copy(data), "image/jpeg"
    return Response(
        data,
        media_type=mime,
        headers={
            "Cache-Control": "private, max-age=600",
            "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'"
            + ("" if mime == "application/pdf" else "; sandbox"),
            "Content-Disposition": "inline",
        },
    )


# --- packet -----------------------------------------------------------------
class PacketIn(BaseModel):
    lang: str = Lang


def packet_content(d: dict, g: str, pid: str, m: Me) -> dict:
    A = texts.ANSWERS
    w = []
    for x in d["witnesses"]:
        a = x["answer"]
        w.append(
            {"who": x["role_name"][g]}
            | (
                {
                    "flood": A[a["flood"]][g],
                    "damage": A[a["damage"]][g],
                    "grower": a["grower_name"] or A[a["grower"]][g],
                    "at": texts.day(a["at"], g, True),
                }
                if a
                else {}
            )
        )
    return {
        "packet": pid,
        "claim": d["id"],
        "lang": g,
        "farmer": d["name"][g],
        "crop": d["crop_name"][g],
        "season": d["season_name"][g],
        "area_ha": d["area_ha"],
        "disaster_date": d["disaster_date"],
        "disaster": d["event_name"][g],
        "centre": d["centre"],
        "field": d["ring"],
        "status": d["status"],
        "completeness": d["completeness"],
        "strength": d["strength"],
        "dates": d["dates"],
        "sample": d["sample"],
        "questions": [{"q": q["q"][g], "status": q["status"], "why": q["text"][g]} for q in d["reasons"]],
        "evidence": [
            {"id": e["id"], "source": e["source"][g], "date": e["date"], "text": e["text"][g]} for e in d["ledger"]
        ],
        "files": sorted(e["sha256"] for e in d["evidence"] if e["sha256"]),
        "witnesses": w,
        "gaps": [i["name"][g] for i in d["items"] if not i["have"]],
        "uncertain": [u[g] for u in d["uncertain"]],
        "checks": [x["text"][g] for x in d["checks"]],
        "history": [
            {
                "season": h["season_name"][g],
                "scheme": h["scheme"][g],
                "decision": h["decision_name"][g],
                "reason": h["reason"][g],
            }
            for h in d["history"]["claims"]
        ],
        "made": stamp(g),
        "officer": m.signed(g),
    }


@r.post("/claims/{cid}/packet")
def make_packet(cid: str, b: PacketIn, m: Me = Depends(officer)):
    with write() as s:
        c = claim_for(s, m, cid)
        d = sv.build(s, c)
        if not d["ring"]:
            fail("field_needed")
        pid = "P-" + "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(8))
        body = packet_content(d, b.lang, pid, m)
        ch = seal.content_hash(body)
        ev = add_event(s, c, "packet_sealed", m.actor, packet=pid, content=ch)
        h = seal.packet_hash(pid, ch, ev.hash)
        sig = seal.sign(config.need("SIGNING_KEY"), h)
        pics = pdf.field_pictures(d["scene"], d["ring"], d["dates"]) if d["satellite"] else None
        data = pdf.packet(
            body | {"_pictures": pics}, f"{config.public_url()}/verify/{pid}?h={h[:16]}", {"hash": h, "signature": sig}
        )
        v = (s.scalar(select(func.max(Packet.version)).where(Packet.claim_id == cid)) or 0) + 1
        s.add(
            Packet(
                id=pid,
                claim_id=cid,
                version=v,
                lang=b.lang,
                content_enc=sec.enc(body),
                content_hash=ch,
                event_hash=ev.hash,
                hash=h,
                signature=sig,
                pdf_file=files.store(s, data),
                pdf_sha=sec.sha(data),
            )
        )
        return {"id": pid, "version": v}


@r.get("/packets/{pid}.pdf")
def packet_pdf(pid: str, m: Me = Depends(officer_or_farmer), s=Depends(db)):
    p = s.get(Packet, pid)
    if not p or not p.pdf_file:
        fail("not_found", 404)
    claim_for(s, m, p.claim_id, closed_ok=m.role == "officer")
    return pdf_out(_file(s, p.pdf_file), f"{p.claim_id}_{pid}.pdf")


@r.get("/packets/{pid}")
def packet_web(pid: str, m: Me = Depends(officer), s=Depends(db)):
    p = s.get(Packet, pid)
    if not p or not p.pdf_file:
        fail("not_found", 404)
    c = claim_for(s, m, p.claim_id, closed_ok=True)
    return {
        "content": sec.dec(p.content_enc),
        "hash": p.hash,
        "signature": p.signature,
        "url": f"{config.public_url()}/verify/{pid}?h={p.hash[:16]}",
        "version": p.version,
        "scene_meta": sv.scene_meta(sv.view(s, c.area, c.event).scene),
    }


# --- paper first ------------------------------------------------------------
class Forms(BaseModel):
    count: int = Field(1, ge=1, le=25)
    lang: str = Lang


@r.post("/paper/forms")
def make_forms(b: Forms, m: Me = Depends(officer)):
    with write() as s:
        n = max([int(x[2:]) for x in s.scalars(select(Form.no))] or [0])
        nos = [f"F-{n + i + 1:04d}" for i in range(b.count)]
        ev = sv.view(s, m.area, m.event).event
        for x in nos:
            s.add(Form(no=x, area=m.area, lang=b.lang, event=ev))
    return {"forms": nos}


@r.get("/paper/forms")
def list_forms(m: Me = Depends(officer), s=Depends(db)):
    used = dict(s.execute(select(Claim.form_no, Claim.id).where(Claim.form_no.is_not(None))).all())
    return [
        {"no": f.no, "lang": f.lang, "at": iso(f.created_at), "claim": used.get(f.no), "event": f.event}
        for f in s.scalars(select(Form).where(Form.area == m.area).order_by(Form.no.desc()).limit(60))
    ]


@r.get("/paper/forms/{no}.pdf")
def form_pdf(no: str, m: Me = Depends(officer), s=Depends(db)):
    f = s.get(Form, no)
    if not f or f.area != m.area:
        fail("not_found", 404)
    a, v = s.get(Area, m.area), sv.view(s, m.area, f.event)
    return pdf_out(
        pdf.blank_form(
            f.lang,
            no,
            f"{config.public_url()}/f/{no}",
            {"en": a.name_en, "mr": a.name_mr, "hi": a.name_hi or a.name_mr}[f.lang]
            + (f", {villages.local(a.taluka)[f.lang]}" if a.taluka else ""),
            v.scene,
            a.sample,
            json.loads(a.edge) if a.edge else None,
            v.name[f.lang],
        ),
        f"{no}.pdf",
    )


class PaperAnswer(BaseModel):
    flood: str = Field(pattern="^(yes|no|unsure)$")
    damage: str = Field(pattern="^(yes|no|unsure)$")
    grower_name: str | None = Field(None, max_length=80)  # as written on the slip; empty means "not sure"
    agreed: bool


class PaperClaim(BaseModel):
    form_no: str = Field(max_length=20)
    lang: str = Lang
    name: str = Field(min_length=2, max_length=80)
    name_mr: str = Field("", max_length=80)
    mobile: str = Field("", pattern=r"^(\d{10})?$")
    crop: str = Field(max_length=40)
    season: str = Field("", max_length=20)  # empty: the season of the disaster
    parcel_id: int | None = None
    ring: list[list[float]] | None = Field(None, max_length=60)
    agreed: bool
    declared: bool
    thumbprint: bool
    witnesses: dict[str, PaperAnswer] = {}
    seconds: int | None = Field(None, ge=0, le=86400)


def find_parcel(s, area: str, pid, ring, event=None) -> Parcel:
    if pid:
        p = s.get(Parcel, pid)
        if not p or p.area != area:
            fail("not_found", 404)
        return p
    if not ring or len(ring) < 3 or any(len(x) != 2 for x in ring):
        fail("field_needed")
    if ring[0] != ring[-1]:
        ring = ring + [ring[0]]
    import shapely.geometry as sg

    q = sg.Polygon(ring)
    ha = sv.area_ha(ring)
    if not q.is_valid or not 0.02 <= ha <= 40:
        fail("bad_shape")
    if not scene(sv.view(s, area, event).scene).inside(ring):
        fail("outside")
    p = Parcel(
        area=area,
        geojson=json.dumps({"type": "Polygon", "coordinates": [[[round(x, 6), round(y, 6)] for x, y in ring]]}),
        area_ha=ha,
        drawn=True,
    )
    s.add(p)
    s.flush()
    return p


@r.post("/paper/claims")
def paper_claim(b: PaperClaim, m: Me = Depends(officer)):
    if not b.agreed:
        fail("consent_needed")
    if not b.declared:
        fail("declaration_needed")
    if b.crop not in texts.CROPS:
        fail("bad_value")
    if any(k not in texts.ROLES for k in b.witnesses):
        fail("bad_value")
    if any(not a.agreed for a in b.witnesses.values()):
        fail("consent_needed")
    with write() as s:
        f = s.get(Form, b.form_no)
        if not f or f.area != m.area:
            fail("no_such_form", 404)
        if s.scalars(select(Claim).where(Claim.form_no == b.form_no)).first():
            fail("form_used", 409)
        a = s.get(Area, m.area)
        v = sv.view(s, m.area, f.event)
        if not v.taking:
            fail("disaster_closed")
        p = find_parcel(s, m.area, b.parcel_id, b.ring, v.event)
        c = sv.new_claim(
            s,
            a,
            {"name": b.name.strip(), "name_mr": b.name_mr.strip(), "mobile": b.mobile},
            b.crop,
            p,
            m.actor,
            event=v.event,
            **({"season": b.season} if b.season else {}),
            source="paper",
            form_no=b.form_no,
            thumbprint=b.thumbprint,
            sample=a.sample,
            prep_seconds=b.seconds,
        )
        s.add(Consent(claim_id=c.id, person="farmer", language=b.lang))
        add_event(s, c, "consent_given", m.actor, person="farmer", on="paper", thumbprint=b.thumbprint)
        s.add(Consent(claim_id=c.id, person="farmer", purpose=sv.DECLARATION, language=b.lang))
        add_event(s, c, "declaration_given", m.actor, on="paper")
        for role, x in b.witnesses.items():
            who = sv.grower(c, x.grower_name)
            w = Witness(claim_id=c.id, role=role)
            s.add(w)
            s.flush()
            s.add(Consent(claim_id=c.id, person=role, language=b.lang))
            s.add(
                Attestation(
                    witness_id=w.id,
                    claim_id=c.id,
                    flood=x.flood,
                    damage=x.damage,
                    **who,
                    answer_id=secrets.token_hex(16),
                    via="paper",
                    entered_by=m.name,
                )
            )
            add_event(
                s,
                c,
                "witness_answered",
                m.actor,
                role=role,
                via="paper",
                flood=x.flood,
                damage=x.damage,
                grower=who["grower"],
            )
        return {"id": c.id}


class Seconds(BaseModel):
    seconds: int = Field(ge=0, le=86400)


@r.post("/claims/{cid}/prep-time")
def prep_time(cid: str, b: Seconds, m: Me = Depends(officer)):
    with write() as s:
        c = claim_for(s, m, cid)
        c.prep_seconds = b.seconds
        add_event(s, c, "file_prepared", m.actor, seconds=b.seconds)
        return {"ok": True}


@r.post("/claims/{cid}/receipt")
def make_receipt(cid: str, b: PacketIn, m: Me = Depends(officer)):
    g = b.lang
    code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(8))
    with write() as s:
        c = claim_for(s, m, cid)
        d = sv.build(s, c)
        c.link_hash = sec.sha(code)
        L = pdf.L
        ev = d["evidence"]
        rows = [
            (L["farmer"][g], d["name"][g]),
            (L["mobile"][g], d["mobile"] or "-"),
            (L["crop"][g], f"{d['crop_name'][g]}, {d['season_name'][g]}"),
            (L["area"][g], f"{d['area_ha']} {L['ha'][g]}"),
            (L["formno"][g], d["form_no"] or "-"),
        ]
        rows += [(texts.t("Code to open this claim on a phone", "फोनवर हा दावा उघडण्याचा कोड")[g], code)]
        con = next((x for x in d["consents"] if x["person"] == "farmer" and not x["withdrawn"]), None)
        txt = (
            texts.t(
                f"Agreed on {texts.day(con['at'], 'en', True)}.",
                f"{texts.day(con['at'], 'mr', True)} रोजी संमती दिली.",
                f"{texts.day(con['at'], 'hi', True)} को सहमति दी.",
            )
            if con
            else texts.t("No consent recorded.", "संमती नोंदलेली नाही.")
        )[g]
        if d["declared"]:
            txt += " " + texts.t("Self declaration signed.", "स्वयंघोषणा दिली आहे.")[g]
        data = pdf.receipt(
            g,
            {
                "claim": cid,
                "sample": d["sample"],
                "made": stamp(g),
                "officer": m.signed(g),
                "rows": rows,
                "papers": [f"{e['doc_name'][g]}: {e['mark_name'][g]}" for e in ev if e["kind"] == "paper"],
                "consent": txt,
            },
        )
        add_event(s, c, "receipt_printed", m.actor)
    return pdf_out(data, f"{cid}_receipt.pdf")


@r.post("/claims/{cid}/pin-reset")
def pin_reset(cid: str, m: Me = Depends(officer)):
    code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(8))
    with write() as s:
        c = claim_for(s, m, cid)
        u = s.get(User, c.farmer_user) if c.farmer_user else None
        if not u:
            fail("no_phone_account", 404)
        u.reset_hash, u.reset_until = sec.sha(code), now() + dt.timedelta(minutes=30)
        add_event(s, c, "pin_reset_code", m.actor)
    return {"code": code, "minutes": 30}


# --- people's data requests -------------------------------------------------
@r.get("/data-requests")
def data_requests(m: Me = Depends(officer), s=Depends(db)):
    return [
        {
            "id": d.id,
            "claim": d.claim_id,
            "kind": d.kind,
            "text": sec.dec(d.text_enc),
            "asked_at": iso(d.asked_at),
            "answered_at": iso(d.answered_at),
            "answer": sec.dec(d.answer_enc),
            "due": (d.asked_at + dt.timedelta(days=90)).date().isoformat(),
        }
        for d in s.scalars(
            select(DataRequest)
            .where(DataRequest.area == m.area, DataRequest.kind != "erase")
            .order_by(DataRequest.id.desc())
        )
    ]


class Answer(BaseModel):
    answer: str = Field(min_length=2, max_length=600)
    name: str | None = Field(None, max_length=80)
    name_mr: str | None = Field(None, max_length=80)
    mobile: str | None = Field(None, pattern=r"^\d{10}$")


@r.post("/data-requests/{did}")
def answer_request(did: int, b: Answer, m: Me = Depends(officer)):
    with write() as s:
        d = s.get(DataRequest, did)
        if not d or d.area != m.area or d.kind == "erase":
            fail("not_found", 404)
        d.answer_enc, d.answered_at = sec.enc(b.answer), now()
        if d.kind == "correct" and d.claim_id and (b.name or b.name_mr or b.mobile):
            c = claim_for(s, m, d.claim_id)
            p = sec.dec(c.person_enc) or {}
            p |= {k: v for k, v in (("name", b.name), ("name_mr", b.name_mr), ("mobile", b.mobile)) if v}
            c.person_enc = sec.enc(p)
            add_event(s, c, "details_corrected", m.actor, person=sv.fingerprint(c, p["name"]))
        return {"ok": True}
