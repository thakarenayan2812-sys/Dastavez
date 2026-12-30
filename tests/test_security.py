"""The 7 break-in tests from the plan, and the login rules."""

from pathlib import Path

import pyotp
from conftest import client, link, ok

from api import security as sec
from api.db import User, engine
from api.service import write


def other_officer(area="OTHER", mail="o@other.test"):
    from sqlalchemy import select

    with write() as s:
        if not s.scalars(select(User).where(User.login_index == sec.index(mail))).first():
            s.add(
                User(
                    role="officer",
                    login_index=sec.index(mail),
                    login_enc=sec.enc(mail),
                    name_enc=sec.enc("Other"),
                    secret_hash=sec.hash_secret("Long-password-7"),
                    area=area,
                    skip_totp=True,
                    backup_hashes=[],
                )
            )
    c = client()
    ok(c.post("/api/login", json={"login": mail, "secret": "Long-password-7"}))
    return c


def test_1_farmer_cannot_open_another_claim(savita):
    for u in ("/api/claims/DZ-001", "/api/claims/DZ-001/summary", "/api/claims", "/api/parcels", "/api/files/1"):
        assert savita.get(u).status_code in (403, 404), u
    assert (
        savita.post(
            "/api/claims/DZ-001/evidence",
            data={"kind": "photo"},
            files={"file": ("a.jpg", Path("data/samples/photo_DZ-001.jpg").read_bytes())},
        ).status_code
        == 404
    )


def test_2_officer_cannot_leave_their_area(officer):
    o = other_officer()
    p = officer.post("/api/claims/DZ-001/packet", json={"lang": "en"}).json()["id"]
    for u in ("/api/claims/DZ-001", "/api/files/1", f"/api/packets/{p}.pdf", f"/api/packets/{p}"):
        assert o.get(u).status_code == 404, u
    assert (
        o.get("/api/claims").json()["n"] == 0
        and o.post("/api/claims/DZ-001/review", json={"state": "reviewed"}).status_code == 404
    )


OPEN = {
    "/api/health",
    "/api/about",
    "/api/forms/{no}/read",  # only what is printed on the empty form
    "/api/me",
    "/api/verify/{pid}",
    "/api/verify/upload",
    "/api/proof/daily/{day}",
    "/api/login",
    "/api/login/code",
    "/api/logout",
    "/api/invite/{token}",
    "/api/farmer/register",
    "/api/farmer/new-pin",
    "/api/farmer/google",  # refused with 410 without a fresh note from Google
    "/api/google/start",
    "/api/google/back",
    "/api/pictures/{key}/{name}",  # public satellite pictures
    "/api/witness/{token}",
    "/api/witness/{token}/photo",
    "/api/witness/{token}/pass",
    "/api/{rest:path}",
}


def test_3_visitor_is_refused_everywhere():
    from api.routes import auth, disasters, public, tools, village, villages
    from api.routes import officer as of

    n = 0
    c = client()
    for m in (auth, of, village, villages, disasters, tools, public):
        for r in m.r.routes:
            if r.path in OPEN:
                continue
            for meth in r.methods - {"HEAD"}:
                n += 1
                sec.limiter.hits.clear()
                u = r.path.replace("{cid}", "DZ-001")
                u = __import__("re").sub(r"\{\w+\}", "1", u)
                assert c.request(meth, u, json={}).status_code in (401, 422), (
                    meth,
                    r.path,
                    c.request(meth, u, json={}).status_code,
                )
    assert n > 40


def test_3b_no_private_path_answers_422_first():
    """A visitor must not learn anything from a badly formed request either."""
    c = client()
    assert (
        c.post("/api/claims/DZ-001/review", json={"state": "reviewed"}).status_code == 401
        and c.post("/api/admin/officers", json={"name": "ab", "email": "a@b.co", "area": "OTHER"}).status_code == 401
    )


def test_4_sql_in_login_and_search(officer):
    c = client()
    for t in ("' OR 1=1 --", "admin'--", '"; DROP TABLE claims; --'):
        sec.limiter.hits.clear()
        assert c.post("/api/login", json={"login": t, "secret": t}).status_code == 401
    assert (
        officer.get("/api/claims", params={"status": "' OR 1=1 --"}).json()["claims"] == []
        and officer.get("/api/claims").json()["n"] >= 8
    )


def test_5_script_in_a_name(officer):
    from test_claims import paper_claim

    c = paper_claim(officer, name="<script>alert(1)</script>", parcel_id=25)
    r = officer.get(f"/api/claims/{c}")
    assert (
        r.headers["content-type"].startswith("application/json")
        and r.headers["x-content-type-options"] == "nosniff"
        and "script-src 'self'" in r.headers["content-security-policy"]
    )
    assert not [f for f in Path("web/src").rglob("*.jsx") if "dangerouslySetInnerHTML" in f.read_text(encoding="utf-8")]


def test_6_photo_needs_login(officer):
    assert (
        client().get("/api/files/1").status_code == 401 and b"GPS" not in ok(officer.get("/api/files/1")).content[:4000]
    )


def test_7_database_is_scrambled():
    from sqlalchemy import select

    from api.db import Base, Blob

    with engine.connect() as c:
        dump = " ".join(str(tuple(r)) for t in Base.metadata.sorted_tables for r in c.execute(t.select()))
    for w in ("Savita", "सविता", "0000000002", "judge@", "Ramesh"):
        assert w not in dump, w
    with engine.connect() as c:
        kept = [bytes(x) for (x,) in c.execute(select(Blob.data).where(Blob.name.not_like("%/%")))]
    assert kept and not any(b[:3] == b"\xff\xd8\xff" or b[:4] == b"%PDF" for b in kept)


# --- login ---
def test_lock_after_five(logins):
    other_officer(mail="lock@x.test")
    c = client()
    t = lambda p: (
        sec.limiter.hits.clear(),
        c.post("/api/login", json={"login": "lock@x.test", "secret": p}).status_code,
    )[1]
    assert [t("wrong") for _ in range(5)] == [401] * 5 and t("Long-password-7") == 423


def test_login_limit(logins):
    c = client()
    assert [c.post("/api/login", json={"login": "a", "secret": "b"}).status_code for _ in range(6)][-1] == 429


def test_invite_two_step_and_switch_off(logins):
    k = sec.new_totp()
    with write() as s:
        s.add(
            User(
                role="admin",
                login_index=sec.index("admin@x.test"),
                login_enc=sec.enc("admin@x.test"),
                name_enc=sec.enc("Admin"),
                secret_hash=sec.hash_secret("Admin-pass-99"),
                totp_enc=sec.enc(k),
                backup_hashes=[sec.sha("backup1234")],
            )
        )
    a = client()
    assert ok(a.post("/api/login", json={"login": "admin@x.test", "secret": "Admin-pass-99"})).json()["next"] == "code"
    assert a.get("/api/admin/officers").status_code == 401
    assert a.post("/api/login/code", json={"code": "000000"}).status_code == 401
    code = pyotp.TOTP(k).now()
    ok(a.post("/api/login/code", json={"code": code}))
    assert a.get("/api/claims").status_code == 403
    sec.limiter.hits.clear()
    b = client()
    b.post("/api/login", json={"login": "admin@x.test", "secret": "Admin-pass-99"})
    assert b.post("/api/login/code", json={"code": code}).status_code == 401
    ok(b.post("/api/login/code", json={"code": "backup1234"}))
    t = (
        ok(a.post("/api/admin/officers", json={"name": "New One", "email": "new@x.test", "area": "SAMPLE1"}))
        .json()["invite"]
        .split("/invite/")[1]
    )
    n = client()
    i = ok(n.get(f"/api/invite/{t}")).json()
    assert n.post(f"/api/invite/{t}", json={"password": "short", "code": "1"}).json()["error"] == "weak_password"
    r = ok(
        n.post(f"/api/invite/{t}", json={"password": "Good-long-pass-1", "code": pyotp.TOTP(i["totp_key"]).now()})
    ).json()
    assert len(r["backup_codes"]) == 8 and client().get(f"/api/invite/{t}").status_code == 410
    ok(n.get("/api/claims"))
    uid = next(o["id"] for o in a.get("/api/admin/officers").json()["officers"] if o["email"] == "new@x.test")
    ok(a.post(f"/api/admin/officers/{uid}/off"))
    assert n.get("/api/claims").status_code == 401


def test_uploads(officer):
    up = lambda n, b: (
        officer.post("/api/claims/DZ-006/evidence", data={"kind": "photo"}, files={"file": (n, b)}).status_code
    )
    assert (
        up("photo.jpg", b"MZ\x90\x00" + b"0" * 500) == 415
        and up("a.jpg", b"\xff\xd8\xff" + b"0" * 200) == 415
        and up("big.jpg", b"\xff\xd8\xff" + b"0" * (10 * 1024 * 1024 + 5)) == 413
    )


def test_witness_link_expires(officer):
    import datetime as dt

    from sqlalchemy import select

    from api.db import Witness, now

    t = link(officer, "DZ-006", "neighbour1")
    assert client().get(f"/api/witness/{t}").status_code == 200
    with write() as s:
        w = s.scalars(select(Witness).where(Witness.token_hash == sec.sha(t))).first()
        w.expires_at = now() - dt.timedelta(days=1)
    assert client().get(f"/api/witness/{t}").status_code == 410


def test_forged_request(officer):
    c = officer
    assert (
        c.post(
            "/api/claims/DZ-006/review", json={"state": "reviewed"}, headers={"Origin": "https://evil.test"}
        ).status_code
        == 403
    )
    c.headers.pop("X-Dastavez")
    assert c.post("/api/claims/DZ-006/review", json={"state": "reviewed"}).status_code == 403


def test_public_limit():
    c = client()
    assert [c.get("/api/about").status_code for _ in range(61)][-1] == 429
