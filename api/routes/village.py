"""Farmer pages (mobile number + PIN) and witness pages (private link, works once)."""

import datetime as dt
import json

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, select, update

from engine import photos, texts
from engine import villages as places

from .. import files
from .. import security as sec
from .. import service as sv
from ..db import (
    Area,
    Attestation,
    Claim,
    Consent,
    DataRequest,
    Decision,
    Evidence,
    Packet,
    Parcel,
    Person,
    Request_,
    Session,
    User,
    Witness,
    iso,
    now,
)
from ..deps import Me, admin, claim_for, db, fail, farmer, ip, start_session
from ..service import DECLARATION, add_event, audit, write
from .auth import google_note, limit
from .officer import Lang, find_parcel, summary_of

r = APIRouter(prefix="/api")


class Register(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    mobile: str = Field(pattern=r"^\d{10}$")
    pin: str = Field(max_length=6)
    adult: bool
    agreed: bool
    lang: str = Lang


@r.post("/farmer/register")
def register(b: Register, req: Request, res: Response):
    limit(req)
    if not b.adult:
        fail("adults_only")
    if not b.agreed:
        fail("consent_needed")
    if sec.weak_pin(b.pin):
        fail("weak_pin")
    with write() as s:
        if s.scalars(select(User).where(User.login_index == sec.index(b.mobile))).first():
            fail("already_exists", 409)
        u = User(
            role="farmer",
            login_index=sec.index(b.mobile),
            login_enc=sec.enc(b.mobile),
            name_enc=sec.enc(b.name.strip()),
            secret_hash=sec.hash_secret(b.pin),
            backup_hashes=[],
        )
        s.add(u)
        s.flush()
        s.add(Consent(user_id=u.id, person="farmer", purpose="account", language=b.lang))
        start_session(s, req, res, u)
        audit(s, u.id, "account_opened", ip=ip(req))
    return {"ok": True}


class Finish(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    mobile: str = Field("", pattern=r"^(\d{10})?$")
    adult: bool
    agreed: bool
    lang: str = Lang


@r.get("/farmer/google")
def google_name(req: Request):
    return {"name": google_note(req)["name"]}


@r.post("/farmer/google")
def google_finish(b: Finish, req: Request, res: Response):
    """First visit with Google. The account is made only after the farmer agrees."""
    limit(req)
    if not b.adult:
        fail("adults_only")
    if not b.agreed:
        fail("consent_needed")
    n = google_note(req)
    with write() as s:
        k = sec.index(f"google:{n['sub']}")
        u = s.scalars(select(User).where(User.login_index == k)).first()
        if not u:
            u = User(
                role="farmer",
                google=True,
                login_index=k,
                login_enc=sec.enc(b.mobile),
                name_enc=sec.enc(b.name.strip()),
                backup_hashes=[],
            )
            s.add(u)
            s.flush()
            s.add(Consent(user_id=u.id, person="farmer", purpose="account", language=b.lang))
            audit(s, u.id, "account_opened", ip=ip(req))
        start_session(s, req, res, u)
    res.delete_cookie("dz_new", path="/api")
    return {"ok": True}


class NewPin(BaseModel):
    mobile: str = Field(pattern=r"^\d{10}$")
    code: str = Field(max_length=12)
    pin: str = Field(max_length=6)


@r.post("/farmer/new-pin")
def new_pin(b: NewPin, req: Request):
    limit(req)
    if sec.weak_pin(b.pin):
        fail("weak_pin")
    with write() as s:
        u = s.scalars(select(User).where(User.login_index == sec.index(b.mobile), User.role == "farmer")).first()
        if not u or not u.reset_hash or u.reset_until < now() or u.reset_hash != sec.sha(b.code.strip().upper()):
            fail("wrong_code", 401)
        u.secret_hash, u.reset_hash, u.failed_tries, u.locked_until = sec.hash_secret(b.pin), None, 0, None
        s.execute(delete(Session).where(Session.user_id == u.id))
        audit(s, u.id, "pin_changed", ip=ip(req))
    return {"ok": True}


@r.get("/farmer/villages")
def villages(m: Me = Depends(farmer), s=Depends(db)):
    """Villages whose office uses the app."""
    return [
        {
            "code": a.code,
            "name": {"en": a.name_en, "mr": a.name_mr, "hi": a.name_hi or a.name_mr},
            "taluka": places.local(a.taluka),
            "district": places.local(a.district),
        }
        for a in s.scalars(select(Area).order_by(Area.name_en))
    ]


@r.get("/farmer/village")
def village(area: str = "", event: int | None = None, m: Me = Depends(farmer), s=Depends(db)):
    """Field shapes only. No names, no claims."""
    if not area:  # the village of the last claim, else the first one
        area = s.scalars(select(Claim.area).where(Claim.farmer_user == m.id).order_by(Claim.created_at.desc())).first()
    a = s.get(Area, area) if area else s.scalars(select(Area).order_by(Area.opened_at, Area.code)).first()
    if not a:
        fail("not_found", 404)
    L = sv.views(s, a.code)
    v = sv.choose([x for x in L if x.taking] or L, event)
    return {
        "area": a.code,
        "scene": v.scene,
        "scene_meta": sv.scene_meta(v.scene),
        "disaster_date": v.date,
        "event": v.event,
        "events": [x.card() for x in L if x.taking],
        "name": {"en": a.name_en, "mr": a.name_mr, "hi": a.name_hi or a.name_mr},
        "edge": json.loads(a.edge) if a.edge else None,
        "parcels": {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "id": p.id,
                    "geometry": json.loads(p.geojson),
                    "properties": {"parcel": p.id, "area_ha": p.area_ha},
                }
                for p in s.scalars(select(Parcel).where(Parcel.area == a.code, Parcel.drawn.is_(False)))
            ],
        },
    }


class FarmerClaim(BaseModel):
    client_id: str = Field(min_length=8, max_length=40)
    area: str = Field(max_length=20)
    event: int | None = None
    crop: str = Field(max_length=40)
    parcel_id: int | None = None
    ring: list[list[float]] | None = Field(None, max_length=60)
    agreed: bool
    declared: bool
    lang: str = Lang


@r.post("/farmer/claims")
def new_claim(b: FarmerClaim, m: Me = Depends(farmer)):
    if not b.agreed:
        fail("consent_needed")
    if not b.declared:
        fail("declaration_needed")
    if b.crop not in texts.CROPS:
        fail("bad_value")
    with write() as s:
        old = s.scalars(select(Claim).where(Claim.client_id == b.client_id)).first()
        if old:
            if old.farmer_user != m.id:
                fail("not_allowed", 403)
            return {"id": old.id, "again": True}
        a = s.get(Area, b.area)
        if not a:
            fail("not_found", 404)
        if len(s.scalars(select(Claim.id).where(Claim.farmer_user == m.id, Claim.state == "open")).all()) >= 10:
            fail("too_many", 429)
        L = [x for x in sv.views(s, a.code) if x.taking]
        v = next((x for x in L if x.event == b.event), None) if b.event else sv.choose(L)
        if not v:
            fail("disaster_closed")
        p = find_parcel(s, a.code, b.parcel_id, b.ring, v.event)
        c = sv.new_claim(
            s,
            a,
            {"name": m.name, "name_mr": "", "mobile": m.login},
            b.crop,
            p,
            m.actor,
            event=v.event,
            farmer_user=m.id,
            client_id=b.client_id,
            sample=a.sample,
        )
        s.add(Consent(claim_id=c.id, user_id=m.id, person="farmer", language=b.lang))
        add_event(s, c, "consent_given", m.actor, person="farmer", on="phone")
        s.add(Consent(claim_id=c.id, user_id=m.id, person="farmer", purpose=DECLARATION, language=b.lang))
        add_event(s, c, "declaration_given", m.actor, on="phone")
        return {"id": c.id}


class Link(BaseModel):
    claim: str = Field(max_length=20)
    code: str = Field(max_length=12)


@r.post("/farmer/link")
def link(b: Link, req: Request, m: Me = Depends(farmer)):
    """Open a paper claim on a phone, with the code printed on the receipt."""
    limit(req)
    with write() as s:
        c = s.get(Claim, b.claim.strip().upper())
        if not c or not c.link_hash or c.link_hash != sec.sha(b.code.strip().upper()) or c.state != "open":
            fail("wrong_code", 401)
        c.farmer_user, c.link_hash = m.id, None
        add_event(s, c, "opened_on_phone", m.actor)
    return {"id": c.id}


@r.get("/farmer/claims")
def mine(m: Me = Depends(farmer), s=Depends(db)):
    out = []
    for c in s.scalars(
        select(Claim).where(Claim.farmer_user == m.id, Claim.state != "erased").order_by(Claim.created_at.desc())
    ):
        d = sv.build(s, c)
        out.append(
            {
                "id": c.id,
                "state": c.state,
                "erase_on": c.erase_on,
                "crop_name": d["crop_name"],
                "event_name": d["event_name"],
                "area_ha": d["area_ha"],
                "ring": d["ring"],
                "scene": d["scene"],
                "scene_meta": d["scene_meta"],
                "summary": summary_of(d),
                "sample": c.sample,
                "have_photo": any(i["code"] == "photo" and i["have"] for i in d["items"]),
                "have_paper": any(i["code"] == "paper" and i["have"] for i in d["items"]),
                "decision": d["decision"],
                "requests": sv.requests_of(s, c, farmer=True),
                "files": [
                    {"id": e["id"], "kind": e["kind"], "doc_name": e["doc_name"], "mime": e["mime"]}
                    for e in d["evidence"]
                    if e["kind"] != "form"
                ],
            }
        )
    return out


@r.post("/farmer/requests/{rid}/done")
def done(rid: int, m: Me = Depends(farmer)):
    with write() as s:
        q = s.get(Request_, rid)
        if not q:
            fail("not_found", 404)
        c = claim_for(s, m, q.claim_id)
        q.done_at = now()
        add_event(s, c, "farmer_replied", m.actor, kind=q.kind)
        return {"ok": True}


# --- my data ----------------------------------------------------------------
@r.get("/farmer/data")
def my_data(m: Me = Depends(farmer), s=Depends(db)):
    u = s.get(User, m.id)
    cs = s.scalars(select(Claim).where(Claim.farmer_user == m.id)).all()
    ids = [c.id for c in cs]
    return {
        "account": {"name": m.name, "mobile": m.login, "opened": iso(u.created_at)},
        "claims": [
            {
                "id": c.id,
                "state": c.state,
                "crop": c.crop,
                "started": iso(c.created_at),
                "erase_on": c.erase_on,
                "details": sec.dec(c.person_enc),
                "decisions": [
                    {"id": x.id, "outcome": x.outcome, "made": iso(x.created_at)}
                    for x in s.scalars(select(Decision).where(Decision.claim_id == c.id).order_by(Decision.version))
                ],
                "field": json.loads(s.get(Parcel, c.parcel_id).geojson) if c.parcel_id else None,
                "files": [
                    {
                        "kind": e.kind,
                        "taken_at": e.taken_at,
                        "location": [e.lon, e.lat] if e.lon else None,
                        "sent": iso(e.created_at),
                    }
                    for e in s.scalars(select(Evidence).where(Evidence.claim_id == c.id))
                ],
            }
            for c in cs
        ],
        "consents": [
            {
                "id": x.id,
                "claim": x.claim_id,
                "purpose": x.purpose,
                "language": x.language,
                "agreed": iso(x.agreed_at),
                "withdrawn": iso(x.withdrawn_at),
            }
            for x in s.scalars(
                select(Consent).where(
                    (Consent.user_id == m.id) | (Consent.claim_id.in_(ids) & (Consent.person == "farmer"))
                )
            )
        ],
        "requests": [
            {
                "id": d.id,
                "claim": d.claim_id,
                "kind": d.kind,
                "text": sec.dec(d.text_enc),
                "asked": iso(d.asked_at),
                "answered": iso(d.answered_at),
                "answer": sec.dec(d.answer_enc),
                "erase_on": d.erase_on,
            }
            for d in s.scalars(select(DataRequest).where(DataRequest.user_id == m.id).order_by(DataRequest.id.desc()))
        ],
        "seen_by": texts.t("The officer for this area", "या भागातील अधिकारी"),
    }


class DataAsk(BaseModel):
    kind: str = Field(pattern="^(correct|erase|complain|nominate)$")
    claim: str | None = Field(None, max_length=20)
    text: str = Field("", max_length=600)


def close(s, c: Claim, actor: str):
    c.state = "closed"
    c.erase_on = (dt.date.fromisoformat(sv.today()) + dt.timedelta(days=365)).isoformat()
    s.execute(
        update(Consent)
        .where(Consent.claim_id == c.id, Consent.person == "farmer", Consent.withdrawn_at.is_(None))
        .values(withdrawn_at=now())
    )
    add_event(s, c, "consent_withdrawn", actor)


@r.post("/farmer/claims/{cid}/withdraw")
def withdraw(cid: str, m: Me = Depends(farmer)):
    with write() as s:
        c = claim_for(s, m, cid)
        close(s, c, m.actor)
        return {"erase_on": c.erase_on}


@r.post("/farmer/data")
def ask_data(b: DataAsk, m: Me = Depends(farmer)):
    if b.kind != "erase" and len(b.text.strip()) < 2:
        fail("write_something")
    with write() as s:
        c = (
            claim_for(s, m, b.claim, closed_ok=True)
            if b.claim
            else s.scalars(select(Claim).where(Claim.farmer_user == m.id)).first()
        )
        if b.kind == "erase" and not b.claim:
            fail("not_found", 404)
        if (
            b.kind == "erase"
            and s.scalars(select(DataRequest).where(DataRequest.claim_id == c.id, DataRequest.kind == "erase")).first()
        ):
            fail("already_exists", 409)
        if b.kind == "erase" and c.state == "open":
            close(s, c, m.actor)
        s.add(
            DataRequest(
                user_id=m.id,
                claim_id=c.id if c else None,
                area=c.area if c else None,
                kind=b.kind,
                text_enc=sec.enc(b.text.strip()) if b.text.strip() else None,
                erase_on=c.erase_on if b.kind == "erase" else None,
            )
        )
        if c:
            add_event(s, c, f"data_{b.kind}_asked", m.actor)
        return {"ok": True, "erase_on": c.erase_on if b.kind == "erase" else None}


def erase_claim(s, c: Claim, actor: str):
    """Removes the person and the salt. The history chain still checks out."""
    for e in s.scalars(select(Evidence).where(Evidence.claim_id == c.id)):
        files.drop(s, e.file)
        e.file = e.read_enc = e.phash = e.lon = e.lat = e.taken_at = e.distance_m = None
        e.loc_source, e.sha256, e.office = "none", "", None
    for p in s.scalars(select(Packet).where(Packet.claim_id == c.id)):
        files.drop(s, p.pdf_file)
        p.pdf_file, p.content_enc = None, ""
    for x in s.scalars(select(Decision).where(Decision.claim_id == c.id)):
        files.drop(s, x.pdf_file)
        x.pdf_file, x.content_enc = None, ""
    for w in s.scalars(select(Witness).where(Witness.claim_id == c.id)):
        w.token_hash = w.person_id = w.photo_id = w.passed = None
    s.execute(delete(Attestation).where(Attestation.claim_id == c.id))
    s.execute(delete(Request_).where(Request_.claim_id == c.id))
    s.execute(update(DataRequest).where(DataRequest.claim_id == c.id).values(text_enc=None, answer_enc=None))
    pid = c.parcel_id
    c.person_enc = c.salt = c.parcel_id = c.link_hash = None
    c.state = "erased"
    s.flush()
    p = s.get(Parcel, pid) if pid else None
    if p and p.drawn and not s.scalars(select(Claim).where(Claim.parcel_id == pid)).first():
        from ..db import PastClaim, Reading

        s.execute(delete(Reading).where(Reading.parcel_id == pid))
        s.execute(delete(PastClaim).where(PastClaim.parcel_id == pid))
        s.delete(p)
    add_event(s, c, "details_erased", actor)


@r.post("/admin/erasures/{did}")
def erase(did: int, req: Request, m: Me = Depends(admin)):
    with write() as s:
        d = s.get(DataRequest, did)
        c = s.get(Claim, d.claim_id) if d and d.claim_id else None
        if not c or d.kind != "erase" or c.state == "erased":
            fail("not_found", 404)
        if not c.sample and sv.today() < (d.erase_on or "9999"):
            fail("too_early")
        erase_claim(s, c, m.actor)
        d.answered_at = now()
        audit(s, m.id, "claim_erased", c.id, ip(req))
        return {"ok": True}


# --- witness ----------------------------------------------------------------
def _w(s, token) -> tuple[Witness, Claim]:
    w = s.scalars(select(Witness).where(Witness.token_hash == sec.sha(token))).first()
    c = s.get(Claim, w.claim_id) if w else None
    if not w or not c or c.state != "open" or w.expires_at < now():
        fail("link_expired", 410)
    return w, c


@r.get("/witness/{token}")
def witness(token: str, s=Depends(db)):
    w, c = _w(s, token)
    if s.scalars(select(Attestation).where(Attestation.witness_id == w.id)).first():
        fail("already_answered", 409)
    p = s.get(Parcel, c.parcel_id)
    a = sv.view(s, c.area, c.event)
    return {  # nothing here says who made the claim: the witness must name the grower without a hint
        "role": w.role,
        "role_name": texts.ROLES[w.role],
        "event_name": a.name,
        "crop_name": texts.CROPS.get(c.crop),
        "ring": sv.ring_of(p),
        "scene": a.scene,
        "scene_meta": sv.scene_meta(a.scene),
        "disaster_date": c.disaster_date,
        "sample": c.sample,
        "until": iso(w.expires_at),
        "asked": sv.person_of(s.get(Person, w.person_id))["name"] if w.person_id else None,
        "where": sv.where_is(s, c, s.get(Person, w.person_id) if w.person_id else None),
        "photo": bool(_shown(s, w, c)),
    }


def _shown(s, w: Witness, c: Claim) -> Evidence | None:
    e = s.get(Evidence, w.photo_id) if w.photo_id else None
    return e if e and e.claim_id == c.id and e.kind == "photo" and e.file else None


@r.get("/witness/{token}/photo")
def witness_photo(token: str, s=Depends(db)):
    """The photo the officer chose, without its hidden data. Ends with the link."""
    w, c = _w(s, token)
    e = _shown(s, w, c)
    data = files.fetch(s, e.file) if e else None
    if not data:
        fail("not_found", 404)
    return Response(photos.clean_copy(data), media_type="image/jpeg", headers={"Cache-Control": "no-store"})


class Pass(BaseModel):
    agreed: bool


@r.post("/witness/{token}/pass")
def does_not_know(token: str, b: Pass):
    """This person does not know the field. That is not evidence for or against anyone. The officer asks someone else."""
    if not b.agreed:
        fail("consent_needed")
    with write() as s:
        w, c = _w(s, token)
        if s.scalars(select(Attestation).where(Attestation.witness_id == w.id)).first():
            fail("already_answered", 409)
        if w.person_id:
            w.passed = [*(w.passed or []), w.person_id]
        w.token_hash = w.person_id = w.photo_id = w.expires_at = None
        add_event(s, c, "witness_does_not_know", w.role, role=w.role)
    return {"ok": True}


class Answers(BaseModel):
    answer_id: str = Field(min_length=8, max_length=40)
    flood: str = Field(pattern="^(yes|no|unsure)$")
    damage: str = Field(pattern="^(yes|no|unsure)$")
    grower_name: str | None = Field(None, max_length=80)  # empty means "I do not know"
    agreed: bool
    lang: str = Lang
    device: str | None = Field(None, max_length=60)
    lon: float | None = Field(None, ge=-180, le=180)
    lat: float | None = Field(None, ge=-90, le=90)


@r.post("/witness/{token}")
def answer(token: str, b: Answers):
    if not b.agreed:
        fail("consent_needed")
    with write() as s:
        w, c = _w(s, token)
        old = s.scalars(select(Attestation).where(Attestation.witness_id == w.id)).first()
        if old:
            if old.answer_id == b.answer_id:
                return {"ok": True, "again": True}
            fail("already_answered", 409)
        km = None
        if b.lon is not None and b.lat is not None:
            km = round(
                sv.metres_to(sv.ring_of(s.get(Parcel, c.parcel_id)), b.lon, b.lat) / 1000
            )  # rough distance only; the place itself is not kept
        who = sv.grower(c, b.grower_name)
        s.add(
            Attestation(
                witness_id=w.id,
                claim_id=c.id,
                flood=b.flood,
                damage=b.damage,
                **who,
                answer_id=b.answer_id,
                device_hash=sec.index(b.device) if b.device else None,
                distance_km=km,
            )
        )
        s.add(Consent(claim_id=c.id, person=w.role, language=b.lang))
        add_event(s, c, "consent_given", w.role, person=w.role, on="phone")
        add_event(
            s,
            c,
            "witness_answered",
            w.role,
            role=w.role,
            via="phone",
            flood=b.flood,
            damage=b.damage,
            grower=who["grower"],
        )
        for q in s.scalars(
            select(Request_).where(Request_.claim_id == c.id, Request_.kind == "witness", Request_.done_at.is_(None))
        ):
            q.done_at = now()
    return {"ok": True}
