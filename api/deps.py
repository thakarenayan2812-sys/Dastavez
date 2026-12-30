"""Who is asking, and are they allowed. Every private path goes through here, on the server."""

import datetime as dt

from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import select

from engine.decision import POSTS

from . import config
from . import security as sec
from .db import Area, Claim, ReadDb, Session, User, now

# Officers and farmers use different cookies, so one browser can hold both logins at the same time
COOKIE, FARMER_COOKIE = "dastavez", "dastavez_farmer"


def cookie_for(role: str) -> str:
    return FARMER_COOKIE if role == "farmer" else COOKIE


def side(r: Request) -> str:
    """Which login this request is about. Pictures cannot send a header, so they say it in the address."""
    return "farmer" if (r.headers.get("x-side") or r.query_params.get("side")) == "farmer" else "staff"


def fail(code: str, status=400):
    raise HTTPException(status, code)


def ip(r: Request) -> str:
    return r.client.host if r.client else "?"


def db():
    s = ReadDb()
    try:
        yield s
    finally:
        s.close()


def start_session(s, r: Request, res: Response, u: User, waiting=False):
    tok = sec.new_token()
    mins = 10 if waiting else sec.SESSION_HOURS * 60
    s.add(
        Session(
            id_hash=sec.sha(tok),
            user_id=u.id,
            waiting_code=waiting,
            expires_at=now() + dt.timedelta(minutes=mins),
            device=(r.headers.get("user-agent") or "")[:120],
        )
    )
    res.set_cookie(
        cookie_for(u.role),
        tok,
        max_age=mins * 60,
        httponly=True,
        samesite="lax",
        secure=config.secure_cookie(),
        path="/",
    )


def session_of(s, r: Request, waiting=False, farmer=False):
    tok = r.cookies.get(FARMER_COOKIE if farmer else COOKIE)
    if not tok:
        return None, None
    row = s.execute(
        select(Session, User).join(User, User.id == Session.user_id).where(Session.id_hash == sec.sha(tok))
    ).first()
    if not row or row[0].expires_at < now() or row[0].waiting_code != waiting or not row[1].is_active:
        return None, None
    return row[0], row[1]


class Me:
    def __init__(self, u: User, x: Session):
        self.id, self.role, self.sid = u.id, u.role, x.id
        self.main = u.role == "officer" and u.kind == "main"
        self.area = u.area or x.area
        self.event = x.event  # the disaster this officer is looking at; empty means the newest
        self.google = bool(u.google)
        self.name, self.login = sec.dec(u.name_enc) or "", sec.dec(u.login_enc) or ""
        self.actor = f"{u.role}#{u.id}"
        self.officer = sec.dec(u.officer_enc) if u.officer_enc else None

    def signed(self, lang: str) -> str:
        """The name printed on papers: the officer's own name and post, or the name of the login until they are set."""
        o = self.officer
        return f"{o['name']}, {POSTS[o['post']][lang]}" if o else self.name


def need(*roles):
    def f(r: Request, s=Depends(db)) -> Me:
        as_farmer = roles == ("farmer",) or ("farmer" in roles and side(r) == "farmer")
        x, u = session_of(s, r, farmer=as_farmer)
        if not u:
            other = session_of(s, r, farmer=not as_farmer)[1]
            fail(*(("not_allowed", 403) if other else ("login_needed", 401)))
        if u.role not in roles:
            fail("not_allowed", 403)
        m = Me(u, x)
        if m.main and not m.area:  # the main officer starts in the first village
            m.area = s.scalars(select(Area.code).order_by(Area.opened_at, Area.code)).first()
        return m

    return f


officer, admin, farmer = need("officer"), need("admin"), need("farmer")
staff, anyone = need("officer", "admin"), need("officer", "admin", "farmer")


def main_officer(m: Me = Depends(officer)) -> Me:
    if not m.main:
        fail("not_allowed", 403)
    return m


def claim_for(s, me: Me, cid: str, closed_ok=False) -> Claim:
    """The claim, only if this person may see it. The same answer for 'not yours' and 'does not exist'."""
    c = s.get(Claim, cid)
    if (
        not c
        or (me.role == "officer" and c.area != me.area)
        or (me.role == "farmer" and c.farmer_user != me.id)
        or me.role == "admin"
    ):
        fail("not_found", 404)
    if c.state == "erased" or (c.state == "closed" and not closed_ok):
        fail("claim_closed", 410)
    return c
