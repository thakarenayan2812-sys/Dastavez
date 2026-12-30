import base64
import datetime as dt
import hashlib
import hmac
import json
import time
from urllib.parse import urlencode, urlsplit

import httpx
from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select

from engine import reader, villages
from engine.decision import POSTS

from .. import config
from .. import security as sec
from ..db import Area, Audit, Claim, DataRequest, Invite, Session, User, iso, now
from ..deps import Me, admin, cookie_for, db, fail, ip, officer, session_of, side, staff, start_session
from ..service import audit, scene_meta, views, choose, write

r = APIRouter(prefix="/api")


class Login(BaseModel):
    login: str = Field(max_length=200)
    secret: str = Field(max_length=200)


class Code(BaseModel):
    code: str = Field(max_length=20)


def limit(req, what="login", n=5):
    if not sec.limiter.ok(f"{what}:{ip(req)}", n):
        fail("too_many_tries", 429)


def wrong(u: User | None):
    if u:
        u.failed_tries += 1
        if u.failed_tries >= sec.LOCK_TRIES:
            u.locked_until, u.failed_tries = now() + dt.timedelta(minutes=sec.LOCK_MIN), 0


@r.post("/login")
def login(b: Login, req: Request, res: Response):
    limit(req)
    err = None
    with write() as s:
        u = s.scalars(select(User).where(User.login_index == sec.index(b.login))).first()
        if u and u.locked_until and u.locked_until > now():
            err = ("locked", 423)
        elif not sec.check_secret(u.secret_hash if u else None, b.secret) or not u.is_active:
            wrong(u)
            audit(s, u.id if u else None, "login_wrong", ip=ip(req))
            err = ("wrong_login", 401)
        else:
            u.failed_tries, u.locked_until = 0, None
            two = u.role != "farmer" and not u.skip_totp
            start_session(s, req, res, u, waiting=two)
            if not two:
                audit(s, u.id, "login", ip=ip(req))
            out = {"next": "code" if two else "home", "role": u.role}
    if err:
        fail(*err)
    sec.limiter.give_back(f"login:{ip(req)}")
    return out


@r.post("/login/code")
def login_code(b: Code, req: Request, res: Response):
    limit(req)
    err = None
    code = b.code.replace(" ", "").replace("-", "").lower()
    with write() as s:
        x, u = session_of(s, req, waiting=True)
        if not u:
            err = ("login_needed", 401)
        elif u.locked_until and u.locked_until > now():
            err = ("locked", 423)
        else:
            step = (
                sec.check_totp(sec.dec(u.totp_enc) or "", code, u.totp_last)
                if u.totp_enc and code.isdigit() and len(code) == 6
                else None
            )
            back = sec.sha(code)
            if step:
                u.totp_last = step
            elif back in (u.backup_hashes or []):
                u.backup_hashes = [h for h in u.backup_hashes if h != back]
                audit(s, u.id, "backup_code_used", ip=ip(req))
            else:
                wrong(u)
                audit(s, u.id, "code_wrong", ip=ip(req))
                err = ("wrong_code", 401)
            if not err:
                u.failed_tries = 0
                s.delete(x)
                start_session(s, req, res, u)
                audit(s, u.id, "login", ip=ip(req))
                role = u.role
    if err:
        fail(*err)
    sec.limiter.give_back(f"login:{ip(req)}")
    return {"next": "home", "role": role}


@r.post("/logout")
def logout(req: Request, res: Response):
    with write() as s:
        name = cookie_for("farmer" if side(req) == "farmer" else "officer")
        tok = req.cookies.get(name)
        if tok:
            s.execute(delete(Session).where(Session.id_hash == sec.sha(tok)))
    res.delete_cookie(name, path="/")
    return {"ok": True}


@r.get("/me")
def me(req: Request, s=Depends(db)):
    x, u = session_of(s, req, farmer=side(req) == "farmer")
    if not u:
        return {"role": None, "google": google_on()}
    main = u.role == "officer" and u.kind == "main"
    code = u.area or x.area
    a = s.get(Area, code) if code else None
    if main and not a:
        a = s.scalars(select(Area).order_by(Area.opened_at, Area.code).limit(1)).first()
    L = views(s, a.code) if a else []
    v = choose(L, x.event)
    return {
        "role": u.role,
        "main": main,
        "name": sec.dec(u.name_enc),
        "login": sec.dec(u.login_enc),
        "officer": sec.dec(u.officer_enc) if u.officer_enc else None,
        "two_step": bool(u.totp_enc),
        "test_account": u.skip_totp,
        "google": google_on(),
        "area": {
            "code": a.code,
            "name": {"en": a.name_en, "mr": a.name_mr, "hi": a.name_hi or a.name_mr},
            "taluka": villages.local(a.taluka),
            "district": villages.local(a.district),
            "scene": v.scene,
            "edge": json.loads(a.edge) if a.edge else None,
            "sample": a.sample,
            "disaster_date": v.date,
            "waiting": v.waiting,
            "event": v.card(),
            "events": [y.card() for y in L],
        }
        if a
        else None,
    } | ({"scene_meta": scene_meta(v.scene)} if a else {})


# --- farmers can sign in with Google ------------------------------------------
GOOGLE_AUTH, GOOGLE_TOKEN = "https://accounts.google.com/o/oauth2/v2/auth", "https://oauth2.googleapis.com/token"
http_post = httpx.post  # tests replace this


def google_on() -> bool:
    return bool(config.opt("GOOGLE_CLIENT_ID") and config.opt("GOOGLE_CLIENT_SECRET"))


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def _keep(res, name, value, seconds):
    """A short-lived scrambled note in the browser. Nobody can read or change it."""
    res.set_cookie(
        name, sec.enc(value), max_age=seconds, httponly=True, samesite="lax", secure=config.secure_cookie(), path="/api"
    )


@r.get("/google/start")
def google_start(req: Request):
    if not google_on():
        fail("google_off", 404)
    limit(req, "google", 10)
    state, verifier, nonce = sec.new_token(), sec.new_token(), sec.new_token()
    q = {
        "client_id": config.opt("GOOGLE_CLIENT_ID"),
        "redirect_uri": f"{config.public_url()}/api/google/back",
        "response_type": "code",
        "scope": "openid profile",  # no email, no contacts
        "state": state,
        "nonce": nonce,
        "code_challenge": _b64(hashlib.sha256(verifier.encode()).digest()),
        "code_challenge_method": "S256",
        "prompt": "select_account",
    }
    res = RedirectResponse(f"{GOOGLE_AUTH}?{urlencode(q)}", 302)
    _keep(res, "dz_google", {"state": state, "verifier": verifier, "nonce": nonce, "until": time.time() + 600}, 600)
    return res


def _claims(token: str) -> dict:
    p = token.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(p + "=" * (-len(p) % 4)))


@r.get("/google/back")
def google_back(req: Request, code: str = "", state: str = ""):
    note = sec.dec(req.cookies.get("dz_google")) or {}
    bad = RedirectResponse("/farmer?google=failed", 302)
    bad.delete_cookie("dz_google", path="/api")
    if (
        not google_on()
        or not code
        or note.get("until", 0) < time.time()
        or not hmac.compare_digest(note.get("state", ""), state)
    ):
        return bad
    try:  # the answer comes straight from Google over a protected line, so its identity note can be trusted
        x = http_post(
            GOOGLE_TOKEN,
            data={
                "code": code,
                "client_id": config.opt("GOOGLE_CLIENT_ID"),
                "client_secret": config.opt("GOOGLE_CLIENT_SECRET"),
                "redirect_uri": f"{config.public_url()}/api/google/back",
                "grant_type": "authorization_code",
                "code_verifier": note["verifier"],
            },
            timeout=20,
        )
        c = _claims(x.json()["id_token"])
    except (httpx.HTTPError, KeyError, ValueError, IndexError):
        return bad
    if (
        c.get("iss") not in ("https://accounts.google.com", "accounts.google.com")
        or c.get("aud") != config.opt("GOOGLE_CLIENT_ID")
        or c.get("nonce") != note["nonce"]
        or float(c.get("exp", 0)) < time.time()
        or not c.get("sub")
    ):
        return bad
    with write() as s:
        u = s.scalars(select(User).where(User.login_index == sec.index(f"google:{c['sub']}"))).first()
        if u and u.is_active:
            res = RedirectResponse("/farmer", 302)
            start_session(s, req, res, u)
            audit(s, u.id, "login_google", ip=ip(req))
        elif u:
            return bad
        else:  # first time: nothing is saved until the farmer reads the notice and agrees
            res = RedirectResponse("/farmer?google=new", 302)
            _keep(
                res,
                "dz_new",
                {"sub": c["sub"], "name": str(c.get("name") or "")[:80], "until": time.time() + 1200},
                1200,
            )
    res.delete_cookie("dz_google", path="/api")
    return res


def google_note(req: Request) -> dict:
    n = sec.dec(req.cookies.get("dz_new")) or {}
    if n.get("until", 0) < time.time():
        fail("google_again", 410)
    return n


class Officer(BaseModel):
    name: str = Field(max_length=80)
    post: str = Field(pattern=f"^({'|'.join(POSTS)})$")


@r.get("/settings")
def settings(m: Me = Depends(officer)):
    """What the settings page needs to know about this server. Only the state of each setting, never a key."""
    host = urlsplit(config.public_url())
    return {
        "posts": POSTS,
        "address": config.public_url(),
        "phones": host.hostname not in ("localhost", "127.0.0.1", "::1"),
        "secure": host.scheme == "https",
        "google": google_on(),
        "papers": "none" if not reader.available() else "english" if reader.english_only() else "all",
    }


@r.post("/me/officer")
def set_officer(b: Officer, req: Request, m: Me = Depends(officer)):
    name = " ".join(b.name.split())
    if len(name) < 3:
        fail("officer_name")
    with write() as s:
        s.get(User, m.id).officer_enc = sec.enc({"name": name, "post": b.post})
        audit(s, m.id, "officer_details", ip=ip(req))
    return {"name": name, "post": b.post}


@r.get("/me/logins")
def logins(m: Me = Depends(staff), s=Depends(db)):
    return {
        "sessions": [
            {"id": x.id, "device": x.device, "at": iso(x.created_at), "this": x.id == m.sid}
            for x in s.scalars(
                select(Session)
                .where(Session.user_id == m.id, Session.expires_at > now(), Session.waiting_code.is_(False))
                .order_by(Session.id.desc())
            )
        ],
        "log": [
            {"at": iso(a.at), "action": a.action, "target": a.target, "ip": a.ip}
            for a in s.scalars(select(Audit).where(Audit.user_id == m.id).order_by(Audit.id.desc()).limit(40))
        ],
    }


@r.post("/me/logins/end")
def end_others(req: Request, m: Me = Depends(staff)):
    with write() as s:
        n = s.execute(delete(Session).where(Session.user_id == m.id, Session.id != m.sid)).rowcount
        audit(s, m.id, "other_logins_ended", ip=ip(req))
    return {"ended": n}


# --- first login with an invite link ---
def _invite(s, token) -> tuple[Invite, User]:
    i = s.get(Invite, sec.sha(token))
    if not i or i.used_at or i.expires_at < now():
        fail("link_expired", 410)
    return i, s.get(User, i.user_id)


@r.get("/invite/{token}")
def invite(token: str, req: Request, s=Depends(db)):
    limit(req, "invite", 20)
    i, u = _invite(s, token)
    email, k = sec.dec(u.login_enc), sec.dec(i.totp_enc)
    return {"name": sec.dec(u.name_enc), "email": email, "totp_uri": sec.totp_uri(k, email), "totp_key": k}


class Accept(BaseModel):
    password: str = Field(max_length=200)
    code: str = Field(max_length=10)


@r.post("/invite/{token}")
def accept(token: str, b: Accept, req: Request, res: Response):
    limit(req, "invite", 20)
    if sec.weak_password(b.password):
        fail("weak_password")
    with write() as s:
        i, u = _invite(s, token)
        k = sec.dec(i.totp_enc)
        step = sec.check_totp(k, b.code.replace(" ", ""), 0)
        if not step:
            fail("wrong_code", 401)
        codes = [sec.new_token()[:10].lower().replace("-", "a").replace("_", "b") for _ in range(8)]
        u.secret_hash, u.totp_enc, u.totp_last, u.is_active = sec.hash_secret(b.password), sec.enc(k), step, True
        u.backup_hashes = [sec.sha(c) for c in codes]
        u.failed_tries, u.locked_until, i.used_at = 0, None, now()
        s.execute(delete(Session).where(Session.user_id == u.id))
        start_session(s, req, res, u)
        audit(s, u.id, "account_opened", ip=ip(req))
        role = u.role
    return {"backup_codes": codes, "role": role}


# --- admin: officer accounts only ---
class NewOfficer(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=160)
    area: str = Field(max_length=20)


def make_invite(s, u: User) -> str:
    s.execute(delete(Invite).where(Invite.user_id == u.id))
    tok = sec.new_token()
    s.add(
        Invite(
            token_hash=sec.sha(tok),
            user_id=u.id,
            totp_enc=sec.enc(sec.new_totp()),
            expires_at=now() + dt.timedelta(hours=24),
        )
    )
    return f"{config.public_url()}/invite/{tok}"


@r.get("/admin/officers")
def officers(m: Me = Depends(admin), s=Depends(db)):
    live = dict(
        s.execute(
            select(Session.user_id, func.count())
            .where(Session.expires_at > now(), Session.waiting_code.is_(False))
            .group_by(Session.user_id)
        ).all()
    )
    return {
        "areas": [
            {"code": a.code, "name": {"en": a.name_en, "mr": a.name_mr, "hi": a.name_hi or a.name_mr}}
            for a in s.scalars(select(Area))
        ],
        "officers": [
            {
                "id": u.id,
                "name": sec.dec(u.name_enc),
                "email": sec.dec(u.login_enc),
                "area": u.area,
                "active": u.is_active,
                "ready": bool(u.secret_hash),
                "test_account": u.skip_totp,
                "sessions": live.get(u.id, 0),
            }
            for u in s.scalars(select(User).where(User.role == "officer").order_by(User.id))
        ],
    }


@r.post("/admin/officers")
def add_officer(b: NewOfficer, req: Request, m: Me = Depends(admin)):
    with write() as s:
        if not s.get(Area, b.area):
            fail("not_found", 404)
        if s.scalars(select(User).where(User.login_index == sec.index(b.email))).first():
            fail("already_exists", 409)
        u = User(
            role="officer",
            login_index=sec.index(b.email),
            login_enc=sec.enc(b.email.strip().lower()),
            name_enc=sec.enc(b.name.strip()),
            area=b.area,
            backup_hashes=[],
        )
        s.add(u)
        s.flush()
        link = make_invite(s, u)
        audit(s, m.id, "officer_added", f"officer#{u.id}", ip(req))
    return {"invite": link}


@r.post("/admin/officers/{uid}/{what}")
def change_officer(uid: int, what: str, req: Request, m: Me = Depends(admin)):
    if what not in ("on", "off", "invite"):
        fail("not_found", 404)
    out = {"ok": True}
    with write() as s:
        u = s.get(User, uid)
        if not u or u.role != "officer":
            fail("not_found", 404)
        if what == "invite":
            out["invite"] = make_invite(s, u)
        else:
            u.is_active = what == "on"
            if what == "off":
                s.execute(delete(Session).where(Session.user_id == u.id))
                s.execute(delete(Invite).where(Invite.user_id == u.id))
        audit(s, m.id, f"officer_{what}", f"officer#{uid}", ip(req))
    return out


@r.get("/admin/log")
def log(m: Me = Depends(admin), s=Depends(db)):
    return [
        {"at": iso(a.at), "who": a.user_id, "action": a.action, "target": a.target, "ip": a.ip}
        for a in s.scalars(select(Audit).order_by(Audit.id.desc()).limit(200))
    ]


@r.get("/admin/erasures")
def erasures(m: Me = Depends(admin), s=Depends(db)):
    """Only numbers and dates. The admin never sees the person's details."""
    return [
        {
            "id": d.id,
            "claim": d.claim_id,
            "asked_at": iso(d.asked_at),
            "erase_on": d.erase_on,
            "done_at": iso(d.answered_at),
            "sample": bool(c and c.sample),
        }
        for d in s.scalars(select(DataRequest).where(DataRequest.kind == "erase").order_by(DataRequest.id.desc()))
        for c in [s.get(Claim, d.claim_id) if d.claim_id else None]
    ]
