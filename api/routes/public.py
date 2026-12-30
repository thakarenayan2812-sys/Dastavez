"""Open to anyone: is this file changed? Daily proof, health, contact details. No names anywhere."""

import io
import re

from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy import func, select

from engine import formread, seal, texts
from engine.satellite import all_scenes

from .. import config
from .. import security as sec
from .. import service as sv
from ..db import Area, Decision, Event, Form, Packet, engine, iso
from ..deps import db, fail

r = APIRouter(prefix="/api")
MAX = 15 * 1024 * 1024


@r.get("/health")
def health(s=Depends(db)):
    return {"ok": True, "database": engine.dialect.name, "areas": s.scalar(select(func.count()).select_from(Area))}


@r.get("/forms/{no}/read")
def read_form(no: str, s=Depends(db)):
    """What is printed on this empty form, to be read aloud. Nothing a farmer wrote is ever here."""
    f = s.get(Form, no.strip().upper()[:20])
    if not f:
        fail("no_such_form", 404)
    a, v = s.get(Area, f.area), sv.view(s, f.area, f.event)
    return {
        "no": f.no,
        "lang": f.lang,
        "village": {k: getattr(a, f"name_{k}") or a.name_mr for k in texts.LANGS},
        "event": v.name,
        "parts": formread.parts(),
        "sample": a.sample,
    }


@r.get("/about")
def about():
    return {
        "contact_name": config.opt("CONTACT_NAME"),
        "contact_email": config.opt("CONTACT_EMAIL"),
        "hosting": config.opt("HOSTING"),
        "neon": ".neon.tech" in config.opt("DATABASE_URL"),
        "ask_on": bool(config.opt("GEMINI_API_KEY")),
        "credit": all_scenes()["credit"],
        "public_key": seal.public_key(config.need("SIGNING_KEY")),
    }


def check(s, p: Packet | Decision) -> dict:
    """Recalculate everything from the stored parts and compare."""
    T = type(p)
    out = {
        "id": p.id,
        "kind": "decision" if T is Decision else "file",
        "made": iso(p.created_at),
        "version": p.version,
        "newest": s.scalar(select(func.max(T.version)).where(T.claim_id == p.claim_id)) == p.version,
        "hash": p.hash,
    }
    if not p.content_enc:
        return out | {"result": "erased"}
    body = sec.dec(p.content_enc)
    ch = seal.content_hash(body) if body else ""
    parts = {
        "content": ch == p.content_hash,
        "history": sv.chain_ok(s, p.claim_id)
        and any(
            e.hash == p.event_hash and e.data.get("content") == p.content_hash for e in sv.events_of(s, p.claim_id)
        ),
        "seal": seal.packet_hash(p.id, ch, p.event_hash) == p.hash,
        "signature": seal.signature_ok(seal.public_key(config.need("SIGNING_KEY")), p.hash, p.signature),
    }
    return out | {"parts": parts, "result": "match" if all(parts.values()) else "changed"}


def decided(p, out: dict) -> dict:
    """Only for someone who holds the receipt. It names the officer and the claim, never the farmer."""
    if out["kind"] != "decision" or out["result"] != "match":
        return out
    b = sec.dec(p.content_enc)
    return out | {k: b[k] for k in ("outcome", "claim", "officer", "post_name", "sample")}


@r.get("/verify/{pid}")
def verify(pid: str, h: str = "", s=Depends(db)):
    pid = pid.upper()[:24]
    p = s.get(Decision if pid.startswith("R-") else Packet, pid)
    if not p:
        return {"result": "unknown", "id": pid[:24]}
    out = check(s, p)
    if h and h.lower() != p.hash[:16]:
        out["result"] = "changed"
    return decided(p, out) if h else out


@r.post("/verify/upload")
def verify_upload(file: UploadFile = File(...), s=Depends(db)):
    """Compares the fingerprint of the uploaded file with the one saved when it was made. The upload is not kept."""
    data = file.file.read(MAX + 1)
    if len(data) > MAX:
        fail("too_big", 413)
    if sec.sniff(data) != "application/pdf":
        fail("pdf_needed", 415)
    sha = sec.sha(data)
    for T in (Packet, Decision):
        p = s.scalars(select(T).where(T.pdf_sha == sha)).first()
        if p:
            return decided(p, check(s, p)) | {"file_sha": sha}
    claims = None
    try:
        from pypdf import PdfReader

        t = " ".join((x.extract_text() or "") for x in PdfReader(io.BytesIO(data)).pages[:6])
        m = re.search(r"[PR]-[A-HJ-NP-Z2-9]{8}", t.replace(" ", "") + " " + t)
        claims = m and s.get(Packet if m[0][0] == "P" else Decision, m[0])
    except Exception:
        pass
    return {
        "result": "changed" if claims else "unknown",
        "id": claims.id if claims else None,
        "file_sha": sha,
        "expected_sha": claims.pdf_sha if claims else None,
    }


@r.get("/proof/daily/{day}")
def daily(day: str, s=Depends(db)):
    if not re.fullmatch(r"20\d\d-\d\d-\d\d", day):
        fail("not_found", 404)
    return daily_proof(s, day)


def daily_proof(s, day: str) -> dict:
    """Fingerprints only. No claim numbers, no names."""
    a, z = f"{day}T00:00:00Z", f"{day}T23:59:59Z"
    last = {}
    for e in s.scalars(select(Event).where(Event.at <= z).order_by(Event.seq)):
        last[e.claim_id] = (e.hash, e.at)
    body = {
        "day": day,
        "histories": sorted(h for h, at in last.values() if at >= a),
        "packets": sorted(
            [
                {"id": p.id, "hash": p.hash, "file": p.pdf_sha}
                for T in (Packet, Decision)
                for p in s.scalars(select(T))
                if iso(p.created_at)[:10] == day
            ],
            key=lambda x: x["id"],
        ),
    }
    k = config.need("SIGNING_KEY")
    root = seal.content_hash(body)
    return body | {"root": root, "signature": seal.sign(k, root), "public_key": seal.public_key(k)}
