import json
import threading
from pathlib import Path

import pytest
from conftest import client, link, ok

EXPECT = {
    "DZ-001": ("verified verified verified verified", "verified", 8, 100),
    "DZ-002": ("verified verified verified partial", "partial", 7, 88),
    "DZ-003": ("verified verified verified conflict", "conflict", 7, 75),
    "DZ-004": ("conflict conflict verified verified", "conflict", 8, 50),
    "DZ-005": ("partial partial verified verified", "partial", 8, 75),
    "DZ-006": ("partial partial verified missing", "missing", 4, 50),
}
S = Path("data/samples")


def new_form(o):
    return o.post("/api/paper/forms", json={"count": 1, "lang": "mr"}).json()["forms"][0]


def paper_claim(o, **k):
    b = {
        "form_no": new_form(o),
        "lang": "mr",
        "name": "Test Person",
        "name_mr": "चाचणी",
        "mobile": "0000000099",
        "crop": "soybean",
        "parcel_id": 20,
        "agreed": True,
        "declared": True,
        "thumbprint": True,
        "witnesses": {},
    } | k
    return ok(o.post("/api/paper/claims", json=b)).json()["id"]


@pytest.mark.parametrize("c", EXPECT)
def test_plan_table(officer, c):
    d = ok(officer.get(f"/api/claims/{c}")).json()
    q, o, n, st = EXPECT[c]
    assert (d["questions"], d["status"], d["completeness"], d["strength"]) == (q.split(), o, n, st)
    assert d["chain_ok"]
    for lang in ("en", "mr", "hi"):
        assert all(r["text"][lang] for r in d["reasons"])


def test_next_steps(officer):
    g = lambda c: [(s["code"], s["gain"], s["then"]) for s in officer.get(f"/api/claims/{c}").json()["steps"]]
    assert (
        g("DZ-002") == [("paper", 12, "verified")]
        and g("DZ-006")[0] == ("witness", 38, "partial")
        and g("DZ-006")[1][1] == 13
        and g("DZ-001") == []
        and g("DZ-003")[-1][0] == g("DZ-004")[-1][0] == "visit_conflict"
        and g("DZ-005")[0][0] == "visit_small"
    )


def test_checks_flag_but_never_accuse(officer):
    t = {c: officer.get(f"/api/claims/{c}").json() for c in ("DZ-007", "DZ-008", "DZ-003", "DZ-004", "DZ-006")}
    for a, b in (("DZ-007", "DZ-008"), ("DZ-008", "DZ-007")):
        c = [x["code"] for x in t[a]["checks"]]
        assert "photo_reused" in c and "same_parcel" in c and b in str(t[a]["checks"])
    assert (
        "repeat_reason" in str(t["DZ-003"]["checks"])
        and "same_season" in str(t["DZ-004"]["checks"])
        and not t["DZ-006"]["history"]["available"]
    )
    for bad in ("fraud", "suspicious", "fake claim"):
        assert bad not in json.dumps(t).lower()


def test_visits(officer):
    v = officer.get("/api/visits").json()
    assert {s["id"] for s in v["stops"]} >= {"DZ-003", "DZ-004", "DZ-005"} and v["km"] > 0


def test_paper_first_then_live_answers(officer):
    c = paper_claim(officer, parcel_id=21)
    up = lambda f, **d: ok(
        officer.post(f"/api/claims/{c}/evidence", data=d, files={"file": (f, (S / f).read_bytes())})
    ).json()["id"]
    up("letter_savita.png", kind="form")
    pid = up("mismatch_seed_bill.png", kind="paper", doc_type="seed_bill")
    d = officer.get(f"/api/claims/{c}").json()
    assert d["status"] == "missing" and d["source"] == "paper" and d["thumbprint"]
    r = officer.post(f"/api/evidence/{pid}/read")
    if r.status_code == 200:
        assert r.json()["name"] == "Suresh Patil"
    ok(
        officer.post(
            f"/api/evidence/{pid}/confirm", json={"name": "Suresh Patil", "area_ha": 1.9, "season": "rabi-2024"}
        )
    )
    codes = [x["code"] for x in officer.get(f"/api/claims/{c}").json()["checks"]]
    assert {"paper_name", "paper_area", "paper_season"} <= set(codes)
    ok(officer.post(f"/api/evidence/{pid}/mark", json={"mark": "doubtful"}))
    links = [link(officer, c, r) for r in ("neighbour1", "neighbour2", "official")]
    d0 = officer.get(f"/api/claims/{c}").json()
    res = []
    for i, t in enumerate(links):
        w = ok(client().get(f"/api/witness/{t}")).json()
        assert "flood" not in w and "answer" not in json.dumps(w)

    def go(i, t):
        res.append(
            client()
            .post(
                f"/api/witness/{t}",
                json={
                    "answer_id": f"answer-{c}-{i}",
                    "flood": "yes",
                    "damage": "yes",
                    "grower_name": d0["name"]["mr"],
                    "agreed": True,
                    "lang": "mr",
                    "device": f"d{min(i, 1)}",
                },
            )
            .status_code
        )

    th = [threading.Thread(target=go, args=x) for x in enumerate(links)]
    [x.start() for x in th]
    [x.join() for x in th]
    assert res == [200] * 3
    d = officer.get(f"/api/claims/{c}").json()
    assert d["answered"] == 3 and d["chain_ok"] and "same_phone" in [x["code"] for x in d["checks"]]
    again = {"flood": "no", "damage": "no", "grower_name": "Ganesh", "agreed": True}
    assert client().post(f"/api/witness/{links[0]}", json=again | {"answer_id": "different-id"}).status_code == 409
    assert ok(client().post(f"/api/witness/{links[0]}", json=again | {"answer_id": f"answer-{c}-0"})).json()["again"]
    ok(officer.post(f"/api/claims/{c}/receipt", json={"lang": "mr"}))
    assert (
        officer.post(
            "/api/paper/claims",
            json={
                "form_no": d["form_no"],
                "name": "xx",
                "crop": "tur",
                "agreed": True,
                "declared": True,
                "thumbprint": True,
                "parcel_id": 20,
            },
        ).status_code
        == 409
    )


def test_consent_needed(officer):
    assert (
        officer.post(
            "/api/paper/claims",
            json={
                "form_no": new_form(officer),
                "name": "No Consent",
                "crop": "tur",
                "agreed": False,
                "declared": True,
                "thumbprint": False,
                "parcel_id": 22,
            },
        ).json()["error"]
        == "consent_needed"
    )


@pytest.mark.parametrize("lang", ["en", "mr", "hi"])
def test_packet_seal(officer, lang):
    p = ok(officer.post("/api/claims/DZ-002/packet", json={"lang": lang})).json()["id"]
    pdf = ok(officer.get(f"/api/packets/{p}.pdf")).content
    assert pdf[:5] == b"%PDF-"
    anon = client()
    v = ok(anon.get(f"/api/verify/{p}")).json()
    assert v["result"] == "match" and "Savita" not in json.dumps(v)
    up = lambda b: anon.post("/api/verify/upload", files={"file": ("x.pdf", b)}).json()
    assert up(pdf)["result"] == "match"
    assert up(pdf + b"\n%changed")["result"] == "changed"
    assert (
        anon.get(f"/api/verify/{p}?h=0000000000000000").json()["result"] == "changed"
        and anon.get("/api/verify/P-XXXXXXXX").json()["result"] == "unknown"
    )
    import datetime as dt

    from tools.verify_offline import check

    pr = anon.get(f"/api/proof/daily/{dt.datetime.now(dt.timezone.utc).date()}").json()
    assert check(pdf, pr) == "match" and check(pdf + b"x", pr) == "not in this proof"
    pr["packets"][0]["file"] = "0" * 64
    assert check(pdf, pr) == "proof file changed"


def test_packet_change_in_database_is_seen(officer):
    from api import security as sec
    from api.db import Packet
    from api.service import write

    p = officer.post("/api/claims/DZ-005/packet", json={"lang": "en"}).json()["id"]
    with write() as s:
        x = s.get(Packet, p)
        b = sec.dec(x.content_enc)
        b["area_ha"] = 1.2
        x.content_enc = sec.enc(b)
    assert client().get(f"/api/verify/{p}").json()["result"] == "changed"


def test_history_cannot_be_edited(officer):
    from sqlalchemy import text
    from sqlalchemy.exc import DBAPIError

    from api.db import engine

    for q in ("UPDATE events SET type='x'", "DELETE FROM events"):
        with pytest.raises(DBAPIError):
            with engine.begin() as c:
                c.execute(text(q))


def test_request_reaches_farmer(officer, savita):
    ok(officer.post("/api/claims/DZ-002/requests", json={"kind": "paper", "text": "Any seed bill will do"}))
    m = ok(savita.get("/api/farmer/claims")).json()[0]
    q = m["requests"][0]
    assert q["text"] == "Any seed bill will do" and not q["done_at"]
    ok(savita.post(f"/api/farmer/requests/{q['id']}/done"))
    d = officer.get("/api/claims/DZ-002").json()
    assert d["requests"][0]["done_at"] and "evidence_asked" in [e["type"] for e in d["events"]]
    assert "partial" not in json.dumps(m["summary"]).lower()
    ok(officer.post("/api/claims/DZ-002/requests", json={"kind": "note", "text": "private note"}))
    assert "private note" not in savita.get("/api/farmer/claims").text


def test_reports(officer):
    for u in (
        "report.pdf?lang=mr",
        "report.pdf?lang=en",
        "report.pdf?lang=hi",
        "visits.pdf?lang=hi",
        "visits.pdf?lang=mr",
        "report.csv",
        "report.geojson",
    ):
        ok(officer.get(f"/api/{u}"))
    assert len(json.loads(officer.get("/api/report.geojson").text)["features"]) >= 8
    assert ok(officer.get(f"/api/paper/forms/{new_form(officer)}.pdf")).content[:5] == b"%PDF-"


def test_ask_the_file(officer, monkeypatch):
    q = lambda t: ok(officer.post("/api/claims/DZ-002/ask", json={"question": t, "lang": "en"})).json()
    a = q("Should I approve this?")
    assert a["kind"] == "yours" and a["sentences"]
    assert q("Why is this partial?")["kind"] == "found"  # without a key it answers from the file itself
    import httpx

    from engine import ask

    seen = {}

    def h(req):
        seen["body"] = req.content.decode()
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": json.dumps(
                                        {
                                            "sentences": [
                                                {"text": "FARMER has no checked paper.", "evidence": ["Q4"]},
                                                {"text": "Made up.", "evidence": ["E99"]},
                                                {"text": "No source.", "evidence": []},
                                                {"text": "You should approve it.", "evidence": ["Q1"]},
                                            ]
                                        }
                                    )
                                }
                            ]
                        }
                    }
                ]
            },
        )

    monkeypatch.setenv("GEMINI_API_KEY", "test")
    d = officer.get("/api/claims/DZ-002").json()
    r = ask.ask(d, "Why is Savita partial?", "en", httpx.Client(transport=httpx.MockTransport(h)))
    assert (
        [s["text"] for s in r["sentences"]] == ["Savita has no checked paper."]
        and "Savita" not in seen["body"]
        and "0000000002" not in seen["body"]
    )


def test_withdraw_and_erase(officer, logins):
    f = client(farmer=True)
    ok(
        f.post(
            "/api/farmer/register",
            json={
                "name": "Erase Me",
                "mobile": "0000000055",
                "pin": "482915",
                "adult": True,
                "agreed": True,
                "lang": "mr",
            },
        )
    )
    body = {
        "client_id": "client-000001",
        "area": "SAMPLE1",
        "crop": "tur",
        "parcel_id": 30,
        "agreed": True,
        "declared": True,
        "lang": "mr",
    }
    c = ok(f.post("/api/farmer/claims", json=body)).json()["id"]
    assert ok(f.post("/api/farmer/claims", json=body)).json() == {"id": c, "again": True}
    ph = {"file": ("p.jpg", (S / "photo_DZ-001.jpg").read_bytes())}
    a = ok(f.post(f"/api/claims/{c}/evidence", data={"kind": "photo", "client_id": "photo-1"}, files=ph)).json()["id"]
    assert (
        ok(f.post(f"/api/claims/{c}/evidence", data={"kind": "photo", "client_id": "photo-1"}, files=ph)).json()["id"]
        == a
    )
    ok(f.post("/api/farmer/data", json={"kind": "erase", "claim": c}))
    assert c not in officer.get("/api/claims").text and f.get(f"/api/files/{a}").status_code == 410
    from api import service as sv
    from api.db import Claim
    from api.routes.village import erase_claim

    with sv.write() as s:
        erase_claim(s, s.get(Claim, c), "test")
    with sv.Db() as s:
        x = s.get(Claim, c)
        assert x.person_enc is None and x.salt is None and sv.chain_ok(s, c)


def test_backup_round_trip(officer, tmp_path, monkeypatch):
    import argparse

    import manage
    from api import db as D

    f = tmp_path / "b.dzb"
    manage.backup(argparse.Namespace(file=str(f)))
    assert b"Savita" not in f.read_bytes() and f.stat().st_size > 1000
    e2 = D.make_engine(f"sqlite:///{(tmp_path / 'r.db').as_posix()}")
    monkeypatch.setattr(D, "engine", e2)
    manage.restore(argparse.Namespace(file=str(f)))
    from sqlalchemy import func, select

    with e2.connect() as c:
        assert c.execute(select(func.count()).select_from(D.Claim)).scalar() >= 8


def test_officer_takes_back_an_uploaded_file(officer, logins):
    from api.db import Blob, Evidence
    from api.service import Db

    get = lambda: ok(officer.get("/api/claims/DZ-005")).json()
    png = (S / "lease_note_lata.png").read_bytes()
    jpg = (S / "photo_DZ-001.jpg").read_bytes()
    was = get()
    ids = []
    for kind, name, data in (("paper", "a.png", png), ("photo", "b.jpg", jpg)):
        r = officer.post(
            "/api/claims/DZ-005/evidence", data={"kind": kind, "mark": "checked"}, files={"file": (name, data)}
        )
        ids.append(ok(r).json()["id"])
    with Db() as s:
        blobs = [s.get(Evidence, i).file for i in ids]
        assert all(s.get(Blob, b) for b in blobs)

    # another village, a farmer and a visitor cannot remove it
    other = client()
    v = logins["villages"][1]  # the first one is the village of this claim
    ok(other.post("/api/login", json={"login": v["login"], "secret": v["password"]}))
    assert other.delete(f"/api/evidence/{ids[0]}").status_code == 404
    f = client(farmer=True)
    ok(f.post("/api/login", json={"login": logins["farmer"], "secret": logins["pin"]}))
    assert f.delete(f"/api/evidence/{ids[0]}").status_code in (401, 403)
    assert client().delete(f"/api/evidence/{ids[0]}").status_code == 401

    for i in ids:
        ok(officer.delete(f"/api/evidence/{i}"))
        assert officer.get(f"/api/files/{i}").status_code == 404
        assert officer.delete(f"/api/evidence/{i}").status_code == 404
    with Db() as s:
        assert not any(s.get(Blob, b) for b in blobs)  # the picture itself is gone, not only the link
    d = get()
    assert d["evidence"] == was["evidence"] and (d["status"], d["questions"]) == (was["status"], was["questions"])
    assert d["chain_ok"] and [x["type"] for x in d["events"]][-2:] == ["paper_removed", "photo_removed"]

    # what did not come from the office stays
    r = officer.delete(f"/api/evidence/{was['evidence'][0]['id']}")
    assert r.status_code == 403 and get()["evidence"] == was["evidence"]


def test_first_fill_of_an_online_database_goes_in_one_go(tmp_path, monkeypatch):
    """The villages are made in a file by another process and sent as one copy. Another file stands in for Neon here."""
    from types import SimpleNamespace

    from sqlalchemy import func, select
    from sqlalchemy.orm import sessionmaker

    import manage
    from api import config
    from api import db as D
    from api import security as sec

    monkeypatch.setattr(manage, "seed", lambda *a: "step by step")
    monkeypatch.setattr(manage, "fill_online", lambda *a: "one go")
    for kind, role, way in (
        ("postgresql", "", "one go"),
        ("postgresql", "dastavez_app", "step by step"),
        ("sqlite", "", "step by step"),
    ):
        monkeypatch.setenv("APP_ROLE", role)
        monkeypatch.setattr(D, "engine", SimpleNamespace(dialect=SimpleNamespace(name=kind)))
        assert manage.first_fill() == way
    monkeypatch.undo()

    e2 = D.make_engine(f"sqlite:///{(tmp_path / 'online.db').as_posix()}")
    monkeypatch.setattr(D, "engine", e2)
    monkeypatch.setattr(D, "Db", sessionmaker(e2))
    manage.tables()
    L = manage.fill_online()
    with e2.connect() as c:
        n = lambda t: c.execute(select(func.count()).select_from(t)).scalar()
        assert n(D.Area) == len(L["villages"]) and n(D.Claim) > 100
        users = dict(c.execute(select(D.User.login_index, D.User.secret_hash)).all())
    assert sec.check_secret(users[sec.index(L["officer"])], L["password"])
    assert not list(config.PRIVATE.glob("tmp*"))  # the file and the logins beside it are gone
    with pytest.raises(SystemExit):
        manage.fill_online()  # no longer empty


def test_two_screens_open_at_once_on_new_data(officer, logins):
    """The first load asks for the map and the list together. Both must work when nothing is measured yet."""
    from sqlalchemy import delete
    from api.db import Reading
    from api.service import write

    for _ in range(3):
        with write() as s:
            s.execute(delete(Reading))
        got = []
        th = [
            threading.Thread(target=lambda u=u: got.append(officer.get(u).status_code))
            for u in ("/api/parcels", "/api/claims", "/api/visits", "/api/report.csv")
        ]
        [t.start() for t in th]
        [t.join() for t in th]
        assert got == [200] * 4
