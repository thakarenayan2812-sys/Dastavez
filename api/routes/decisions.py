"""The officer's own decision on a claim. Dastavez never decides: it asks the officer to accept the conditions,
writes the decision down, tells the farmer, and makes a sealed receipt that can be checked."""

import secrets

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from engine import decision as words
from engine import pdf, seal

from .. import config, files
from .. import security as sec
from .. import service as sv
from ..db import Area, Decision, now
from ..deps import Me, claim_for, db, fail, farmer, ip, need, officer
from ..service import add_event, audit, write
from .officer import Lang, _file, pdf_out, stamp

r = APIRouter(prefix="/api")
officer_or_farmer = need("officer", "farmer")


@r.get("/decision-words")
def decision_words(m: Me = Depends(officer)):
    return {"conditions": [{"code": k, "text": v} for k, v in words.CONDITIONS.items()], "posts": words.POSTS}


class DecisionIn(BaseModel):
    outcome: str = Field(pattern="^(approved|rejected)$")
    accepted: list[str] = Field(max_length=12)
    officer: str = Field(max_length=80)
    post: str = Field(pattern=f"^({'|'.join(words.POSTS)})$")
    reason: str = Field("", max_length=600)
    lang: str = Lang
    previous: str | None = Field(None, max_length=24)  # the decision the officer saw on the screen


@r.post("/claims/{cid}/decision")
def decide(cid: str, b: DecisionIn, req: Request, m: Me = Depends(officer)):
    if set(b.accepted) != set(words.CONDITIONS):
        fail("accept_all")
    who, why, g = " ".join(b.officer.split()), b.reason.strip(), b.lang
    if len(who) < 3:
        fail("officer_name")
    with write() as s:
        c = claim_for(s, m, cid)
        d = sv.build(s, c)
        if not d["ring"]:
            fail("field_needed")
        old = d["decision"]
        if (old or {}).get("id") != b.previous:
            fail("decision_changed", 409)
        # a refusal, a changed decision, and an approval against the evidence all need a reason in words
        if len(why) < 5 and (b.outcome == "rejected" or old or d["status"] in ("conflict", "missing")):
            fail("reason_needed")
        rid = "R-" + "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(8))
        a = s.get(Area, c.area)
        place = [getattr(a, f"name_{g}") or a.name_mr] + [x for x in (a.taluka, a.district) if x]
        body = {
            "receipt": rid,
            "claim": cid,
            "lang": g,
            "outcome": b.outcome,
            "reason": why,
            "farmer": d["name"][g],
            "mobile": d["mobile"],
            "crop": d["crop_name"][g],
            "season": d["season_name"][g],
            "area_ha": d["area_ha"],
            "village": ", ".join(place),
            "disaster": d["event_name"][g],
            "field": d["ring"],
            "centre": d["centre"],
            "status": d["status"],
            "completeness": d["completeness"],
            "file_state": d["events"][-1]["hash"]
            if d["events"]
            else "",  # exactly what the officer had in front of them
            "conditions": list(words.CONDITIONS),
            "officer": who,
            "post": b.post,
            "post_name": words.POSTS[b.post],
            "login": m.name,
            "made": stamp(g),
            "replaces": (old or {}).get("id"),
            "sample": d["sample"],
        }
        ch = seal.content_hash(body)
        ev = add_event(s, c, f"decision_{b.outcome}", m.actor, decision=rid, content=ch)
        h = seal.packet_hash(rid, ch, ev.hash)
        sig = seal.sign(config.need("SIGNING_KEY"), h)
        data = pdf.decision(body, f"{config.public_url()}/verify/{rid}?h={h[:16]}", {"hash": h, "signature": sig})
        v = (s.scalar(select(func.max(Decision.version)).where(Decision.claim_id == cid)) or 0) + 1
        s.add(
            Decision(
                id=rid,
                claim_id=cid,
                version=v,
                outcome=b.outcome,
                lang=g,
                content_enc=sec.enc(body),
                content_hash=ch,
                event_hash=ev.hash,
                hash=h,
                signature=sig,
                pdf_file=files.store(s, data),
                pdf_sha=sec.sha(data),
            )
        )
        c.review_state = "reviewed"
        audit(s, m.id, f"claim_{b.outcome}", cid, ip(req))
        return {"id": rid, "version": v, "outcome": b.outcome, "sent": "phone" if c.farmer_user else "paper"}


@r.get("/decisions/{rid}.pdf")
def decision_pdf(rid: str, m: Me = Depends(officer_or_farmer), s=Depends(db)):
    x = s.get(Decision, rid)
    if not x or not x.pdf_file:
        fail("not_found", 404)
    claim_for(s, m, x.claim_id, closed_ok=m.role == "officer")
    return pdf_out(_file(s, x.pdf_file), f"{x.claim_id}_{rid}.pdf")


@r.post("/farmer/decisions/{rid}/seen")
def seen(rid: str, m: Me = Depends(farmer)):
    """The officer can see that the message reached the farmer."""
    with write() as s:
        x = s.get(Decision, rid)
        if not x:
            fail("not_found", 404)
        c = claim_for(s, m, x.claim_id)
        if not x.seen_at:
            x.seen_at = now()
            add_event(s, c, "decision_seen", m.actor, decision=rid)
        return {"ok": True}
