"""Version 3: recent disasters, a written name for the grower, a form that can be heard, the map that stayed blank."""

import datetime as dt
import json
import re
import shutil
import time
from pathlib import Path

import pytest
from sqlalchemy import select
from test_engine import V, fake
from test_v2 import new_farmer

from api import config
from api import service as sv
from api.db import Attestation, Claim, Cover, Disaster, Witness, link_disasters
from api.routes import disasters
from api.service import write
from conftest import client, link, ok
from engine import formread, names, places, texts

ROOT = Path(__file__).resolve().parent.parent
TODAY = dt.date.fromisoformat(sv.today())


def send(f, area, parcel, **kw):
    b = {
        "client_id": f"v3-{area}-{parcel}-{time.monotonic_ns()}",
        "area": area,
        "crop": "tur",
        "parcel_id": parcel,
        "agreed": True,
        "declared": True,
        "lang": "mr",
    }
    return f.post("/api/farmer/claims", json=b | kw)


@pytest.fixture()
def sky(monkeypatch):
    """Stands in for the satellite library. sky["until"] is the newest picture it has."""
    state = {"until": "2025-09-29"}
    real = places.run

    def run(box, date, *a, **k):
        have = {n: i for n, i in V.meta["items"].items() if "_20" in n and n[-10:] <= state["until"]}
        k["client"], k["st"] = fake(V.folder, have), None
        return real(box, date, *a, **k)

    monkeypatch.setattr(disasters.places, "run", run)
    monkeypatch.setattr(places, "PAUSE", 0)
    monkeypatch.setattr(disasters.sv, "today", lambda: TODAY.isoformat())
    return state


def settle(n=600):
    for _ in range(n):
        if not disasters._queue:
            return
        time.sleep(0.1)
    raise AssertionError("still looking for pictures")


# --- recent disasters --------------------------------------------------------
def test_claims_start_before_the_satellite_has_passed(officer, sky):
    seen = ok(officer.get("/api/claims")).json()["n"]
    d = ok(
        officer.post(
            "/api/disasters",
            json={"kind": "rain", "date": "2025-09-27", "name": "Sina river flood", "villages": ["SAMPLE1"]},
        )
    ).json()
    me = ok(officer.get("/api/me")).json()["area"]
    assert me["waiting"] and me["event"]["id"] == d["id"] and len(me["events"]) == 2
    assert ok(officer.get("/api/claims")).json()["n"] == 0  # the old claims stay with the old disaster
    f = new_farmer("0000000801")
    v = ok(f.get("/api/farmer/village?area=SAMPLE1")).json()
    assert {e["id"] for e in v["events"]} == {1, d["id"]}
    cid = ok(send(f, "SAMPLE1", 35, event=d["id"])).json()["id"]
    settle()
    c = ok(officer.get(f"/api/claims/{cid}")).json()
    assert c["waiting"] and c["satellite"] is None and c["event_name"]["en"] == "Sina river flood"
    assert c["season"] == "kharif-2025" and c["disaster_date"] == "2025-09-27"
    assert "not passed over" in c["reasons"][0]["text"]["en"] and c["chain_ok"]
    assert all(s["code"] not in ("visit_small", "visit_unsure") for s in c["steps"])
    m = ok(officer.get("/api/me")).json()
    assert m["scene_meta"]["key"].startswith("SAMPLE1-d") and not m["scene_meta"]["radar_after"]
    assert m["area"]["event"]["note"] == "no_radar"
    ok(client().get(f"/api/pictures/{m['scene_meta']['key']}/radar_{m['scene_meta']['radar_before']}.jpg"))
    # every page works while waiting
    for u in ("timeline", "parcels", "visits", "visits.pdf", "report.pdf", "report.csv", "report.geojson"):
        ok(officer.get(f"/api/{u}"))
    ok(officer.post(f"/api/claims/{cid}/packet", json={"lang": "hi"}))
    ok(officer.post(f"/api/claims/{cid}/receipt", json={"lang": "mr"}))

    # nothing new yet: the village keeps what it has
    ok(officer.post(f"/api/disasters/{d['id']}/look"))
    settle()
    assert ok(officer.get("/api/me")).json()["scene_meta"]["key"] == m["scene_meta"]["key"]

    # the satellite passes, but the first clear crop picture comes later
    sky["until"] = "2025-10-01"
    ok(officer.post(f"/api/disasters/{d['id']}/look"))
    settle()
    c = ok(officer.get(f"/api/claims/{cid}")).json()
    assert not c["waiting"] and c["satellite"]["wet"] is not None and c["dates"]["radar_after"] == "2025-09-30"
    assert "no clear crop picture" in c["reasons"][1]["text"]["en"]
    assert "satellite_checked" in [e["type"] for e in c["events"]] and c["chain_ok"]
    sky["until"] = "2026-01-01"
    ok(officer.post(f"/api/disasters/{d['id']}/look"))
    settle()
    c = ok(officer.get(f"/api/claims/{cid}")).json()
    assert c["dates"]["crop_after"] and "Greenness" in c["reasons"][1]["text"]["en"]
    ok(officer.post(f"/api/claims/{cid}/packet", json={"lang": "mr"}))

    # stopping new claims, and going back to the first disaster
    ok(officer.post(f"/api/disasters/{d['id']}/taking", json={"on": False}))
    assert send(f, "SAMPLE1", 36, event=d["id"]).json()["error"] == "disaster_closed"
    ok(officer.post("/api/disasters/1/go"))
    assert ok(officer.get("/api/claims")).json()["n"] >= seen


def test_pictures_come_back_on_a_new_server(officer):
    from engine.satellite import scene

    with sv.Db() as s:
        k = next(c.scene for c in s.scalars(select(Cover)) if "-d" in c.scene)
    shutil.rmtree(config.LIVE / k)
    scene.cache_clear()
    assert scene(k).meta["radar_before"]


def test_disaster_rules(officer, logins, sky):
    b = {"kind": "flood", "date": "2025-09-30", "villages": ["SAMPLE1"]}
    assert officer.post("/api/disasters", json=b).status_code == 409
    late = (TODAY + dt.timedelta(days=1)).isoformat()
    assert officer.post("/api/disasters", json=b | {"date": late}).json()["error"] == "place_date"
    assert officer.post("/api/disasters", json=b | {"kind": "fire"}).status_code == 422
    assert officer.post("/api/disasters", json=b | {"date": "2025-08-01", "villages": ["NO"]}).status_code == 404
    x = logins["villages"][1]
    o = client()
    ok(o.post("/api/login", json={"login": x["login"], "secret": x["password"]}))
    assert o.post("/api/disasters", json=b | {"date": "2025-08-01"}).status_code == 403
    assert len(ok(o.get("/api/disasters")).json()) == 1
    assert o.post("/api/disasters/99999/go").status_code == 404


def test_a_real_village_joins_a_recent_disaster(officer, sky, monkeypatch):
    """No internet when it is added: claims still start, with the last picture as a background."""

    def dead(*a, **k):
        raise places.PlaceError("offline")

    monkeypatch.setattr(disasters.places, "run", dead)
    code = next(x["code"] for x in officer.get("/api/villages/opened").json() if x["code"].startswith("MH-"))
    d = ok(officer.post("/api/disasters", json={"kind": "cyclone", "date": "2025-10-20", "villages": [code]})).json()
    settle()
    L = next(x for x in ok(officer.get("/api/disasters")).json() if x["id"] == d["id"])
    assert L["name"]["hi"] == "चक्रवात, 20 अक्टूबर 2025" and L["villages"][0]["note"] == "offline"
    ok(officer.post(f"/api/villages/{code}/go"))
    me = ok(officer.get("/api/me")).json()["area"]
    assert me["waiting"] and me["scene"] == code
    ok(officer.get("/api/timeline"))
    ok(officer.post("/api/villages/SAMPLE1/go"))


def test_old_data_gets_its_disaster(officer):
    from sqlalchemy import update

    with write() as s:
        old = s.scalars(select(Cover).where(Cover.area == "OTHER")).one()
        s.delete(old)
        s.execute(update(Claim).where(Claim.id == "DZ-003").values(event=None))
        s.flush()
        link_disasters(s)
        c = s.scalars(select(Cover).where(Cover.area == "OTHER")).one()
        assert s.get(Disaster, c.disaster_id).date == "2025-09-30" and s.get(Claim, "DZ-003").event


def test_seasons():
    assert [texts.season_of(d) for d in ("2026-07-01", "2026-12-20", "2027-01-05", "2026-04-20")] == [
        "kharif-2026",
        "rabi-2026",
        "rabi-2026",
        "summer-2026",
    ]
    assert texts.season_name("rabi-2026")["en"] == "Rabi 2026-27"


# --- the witness writes a name -----------------------------------------------
@pytest.mark.parametrize(
    "wrote,want",
    [
        ("Savita Pawar", "named"),
        ("सविता", "named"),
        ("savitaa  pavar", "named"),
        ("Savita tai", "named"),
        ("सौ. सविता पवार", "named"),
        ("Sunita Pawar", "near"),
        ("Savita Jadhav", "near"),
        ("Pawar", "near"),
        ("Ramesh Kale", "other"),
        ("लता", "other"),
    ],
)
def test_written_names(wrote, want):
    assert names.compare(wrote, {"en": "Savita Pawar", "mr": "सविता पवार", "hi": "सविता पवार"}) == want


@pytest.mark.parametrize(
    "wrote,name,want",
    [
        ("Vijaya Patil", "Vijay Patil", "near"),  # one letter more can be another person
        ("Sunil Kale", "Sunila Kale", "near"),
        ("Nirmala Kale", "Nirmal Kale", "near"),
        ("विजया पाटील", "Vijay Patil", "near"),
        ("Test Samaru", "Test Samru", "near"),
        ("Savita Pawra", "Savita Pawar", "near"),
        ("Ganesh More", "Test Samru", "other"),
        ("टेस्ट समरू", "Test Samru", "named"),  # the same name in the other script
        ("गणपत कांबळे", "Ganpat Kamble", "named"),
        ("राजेंद्र देशमुख", "Rajendra Deshmukh", "named"),
        ("Lakshman Jadhav", "Laxman Jadhav", "named"),
        ("Sangeeta Pavar", "Sangita Pawar", "named"),
    ],
)
def test_only_the_same_sound_matches(wrote, name, want):
    assert names.compare(wrote, {"en": name}) == want


def test_witness_page_never_says_who_claimed(officer):
    f = new_farmer("0000000802")
    c = ok(send(f, "SAMPLE1", 37, event=1)).json()["id"]
    d = ok(officer.get(f"/api/claims/{c}")).json()
    t = link(officer, c, "neighbour1")
    w = ok(client().get(f"/api/witness/{t}")).json()
    assert d["name"]["en"] not in json.dumps(w) and "farmer" not in w and c not in json.dumps(w)
    b = {"flood": "yes", "damage": "yes", "agreed": True, "lang": "mr"}
    ok(client().post(f"/api/witness/{t}", json=b | {"answer_id": "v3-answer-1", "grower_name": "Ganesh More"}))
    t = link(officer, c, "neighbour2")
    ok(client().post(f"/api/witness/{t}", json=b | {"answer_id": "v3-answer-2", "grower_name": ""}))
    d = ok(officer.get(f"/api/claims/{c}")).json()
    a = d["witnesses"][0]["answer"]
    assert (a["grower"], a["grower_name"]) == ("other", "Ganesh More") and d["questions"][3] == "conflict"
    assert d["witnesses"][1]["answer"]["grower"] == "unsure"
    assert "Ganesh" not in json.dumps(
        [d["ledger"], d["events"], d["reasons"], d["checks"]]
    )  # not sent to AI, not in the log
    with sv.Db() as s:
        rows = s.scalars(select(Attestation).join(Witness).where(Witness.claim_id == c)).all()
        kept = [x.grower_enc for x in rows if x.grower_enc]  # the second witness wrote no name
        assert len(rows) == 2 and len(kept) == 1 and "Ganesh" not in kept[0]
    ok(officer.post(f"/api/claims/{c}/grower/neighbour1", json={"same": True}))
    d = ok(officer.get(f"/api/claims/{c}")).json()
    a = d["witnesses"][0]["answer"]
    assert a["grower"] == "named" and a["grower_by"] and d["questions"][3] == "partial" and d["chain_ok"]
    assert officer.post(f"/api/claims/{c}/grower/neighbour2", json={"same": True}).status_code == 404


# --- the form can be heard ----------------------------------------------------
def test_form_is_read_aloud_in_three_languages(officer):
    no = ok(officer.post("/api/paper/forms", json={"count": 1, "lang": "hi"})).json()["forms"][0]
    r = ok(client().get(f"/api/forms/{no}/read")).json()  # no login
    assert r["lang"] == "hi" and [p["id"] for p in r["parts"]][0] == "start" and len(r["parts"]) == 12
    for p in r["parts"]:
        for x in [p["title"], *p["say"]]:
            assert set(x) == {"en", "mr", "hi"} and all(x.values())
            assert re.search("[\u0900-\u097f]", x["hi"]) and not re.search("[a-z]{4}", x["hi"])
    assert client().get("/api/forms/F-9999/read").status_code == 404


def test_code_on_the_form_opens_the_reader(officer):
    import cv2
    import numpy as np

    pdfium = pytest.importorskip("pypdfium2")
    no = ok(officer.post("/api/paper/forms", json={"count": 1, "lang": "mr"})).json()["forms"][0]
    doc = pdfium.PdfDocument(ok(officer.get(f"/api/paper/forms/{no}.pdf")).content)
    assert len(doc) == 3
    got = []
    for i in range(3):
        img = np.array(doc[i].render(scale=3).to_pil().convert("RGB"))
        got += [x for x in cv2.QRCodeDetector().detectAndDecodeMulti(img)[1] if x]
    assert f"http://localhost:8000/f/{no}" in got
    assert f"http://localhost:8000/f/{no}?part=declare" in got
    assert got.count(f"http://localhost:8000/f/{no}?part=slip") == 3


# --- recordings and the map ---------------------------------------------------
def test_recordings_are_served_before_the_built_in_ones(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "VOICE", tmp_path)
    (tmp_path / "mr").mkdir()
    (tmp_path / "mr" / "a.mp3").write_bytes(b"ID3")
    r = ok(client().get("/audio/mr/a.mp3"))
    assert r.headers["content-type"] == "audio/mpeg"
    assert client().get("/audio/..%2f..%2f.env").status_code == 404


def test_spoken_lines_are_still_on_the_screens():
    src = "".join(p.read_text(encoding="utf-8") for p in (ROOT / "web/src").rglob("*.jsx")).replace("\\'", "'")
    L = json.loads((ROOT / "data/voice_lines.json").read_text(encoding="utf-8"))
    assert len(L) > 15 and not [x["en"] for x in L if x["en"] not in src or not (x["mr"] and x["hi"])]
    assert all(x["mr"] and x["hi"] for x in formread.lines())


def test_every_build_gets_a_new_map_worker():
    """A browser keeps the worker with the security rules it came with. The same name after a change left the map blank."""
    assert "Date.now()" in (ROOT / "web/vite.config.js").read_text()


# --- recording the voice -------------------------------------------------------
def studio(credits=10**6, status=None):
    import httpx

    from engine import voice

    got = []

    def h(req):
        u = req.url.path
        assert req.headers["xi-api-key"] == "k"
        if u == "/v2/voices":
            v = [("Sarah - Mature", "female"), ("Adam", "male"), ("Zoe", "female")]
            return httpx.Response(
                200, json={"voices": [{"name": n, "voice_id": n[:3], "labels": {"gender": g}} for n, g in v]}
            )
        if u == "/v1/user/subscription":
            return httpx.Response(401, json={"detail": {"status": "missing_permissions", "message": "no"}})
        b = json.loads(req.content)
        if sum(len(x["text"]) for x in got) + len(b["text"]) > credits:
            return httpx.Response(
                401, json={"detail": {"status": "quota_exceeded", "message": "This exceeds your quota"}}
            )
        got.append(b)
        return httpx.Response(status or 200, content=b"ID3" + bytes(900))

    return voice.Studio("k", httpx.Client(transport=httpx.MockTransport(h))), got


def test_voice_is_recorded_in_order_and_can_continue(tmp_path):
    from engine import voice

    s, got = studio(credits=5000)
    assert [v["name"] for v in s.voices()] == ["Sarah", "Zoe"] and s.left() is None
    made, rest, why = voice.record(s, "Sar", tmp_path, say=lambda *_: None)
    assert made and rest and "used up" in why
    assert {b["language_code"] for b in got} <= {"mr", "hi"} and got[0]["language_code"] == "mr"
    L = json.loads((tmp_path / "list.json").read_text(encoding="utf-8"))
    x, f = next(iter(L["mr"].items()))
    assert (tmp_path / "mr" / f"{f}.mp3").exists() and x in {b["text"] for b in got}
    s2, more = studio()
    m2, rest, why = voice.record(s2, "Sar", tmp_path, say=lambda *_: None)
    assert (m2, rest, why) == (len(voice.todo()) - made, 0, "")
    assert not {b["text"] for b in more if b["language_code"] == "mr"} & {
        b["text"] for b in got if b["language_code"] == "mr"
    }


# --- which field do we mean ------------------------------------------------------
def test_directions_use_real_landmarks_and_the_own_field(officer):
    P = ok(officer.get("/api/claims/DZ-006/people")).json()
    text = " ".join(x["en"] for x in P["where"])
    assert "village houses" in text and "river" in text.lower() and "acres" in text
    assert all(
        re.search("[\u0900-\u097f]", x[g]) and not re.search("[a-z]{4}", x[g]) for x in P["where"] for g in ("mr", "hi")
    )
    who = next(x for x in P["farmers"] if not x["role"] and not x["passed"])
    r = ok(officer.post("/api/claims/DZ-006/witness-link/neighbour1", json={"person_id": who["id"]})).json()
    w = ok(client().get("/api/witness/" + r["url"].split("/w/")[1])).json()
    assert "your own field" in w["where"]["lines"][0]["en"] and len(w["where"]["own"]) > 3 and not w["photo"]
    o = next(x for x in P["officials"] if not x["role"])
    r = ok(officer.post("/api/claims/DZ-006/witness-link/official", json={"person_id": o["id"]})).json()
    w = ok(client().get("/api/witness/" + r["url"].split("/w/")[1])).json()
    assert w["where"]["own"] is None and "own field" not in json.dumps(w["where"]["lines"])


def test_sides_and_distances():
    from engine import where

    sq = lambda x, y, k=0.0004: [[x, y], [x + k, y], [x + k, y + k], [x, y + k], [x, y]]
    a, east, north = sq(75.72, 17.74), sq(75.725, 17.74), sq(75.72, 17.745)
    say = lambda f, own, more=(): where.describe(f, "village", None, own, [f, own, *more])["lines"][0]["en"]
    assert "about 500 m east" in say(east, a) and "west" in say(a, east) and "north" in say(north, a)
    assert "is 1 field in between" in say(east, a, [sq(75.7225, 17.74)])
    assert "right next to your own field, to the east" in say(sq(75.7205, 17.74), a)


def test_i_do_not_know_this_field(officer):
    f = new_farmer("0000000803")
    c = ok(send(f, "SAMPLE1", 38, event=1)).json()["id"]
    P = ok(officer.get(f"/api/claims/{c}/people")).json()
    a, b = P["farmers"][:2]
    u = f"/api/claims/{c}/witness-link/neighbour1"
    t = ok(officer.post(u, json={"person_id": a["id"]})).json()["url"].split("/w/")[1]
    assert client().post(f"/api/witness/{t}/pass", json={"agreed": False}).status_code == 400
    ok(client().post(f"/api/witness/{t}/pass", json={"agreed": True}))
    assert client().get(f"/api/witness/{t}").status_code == 410
    d = ok(officer.get(f"/api/claims/{c}")).json()
    w = d["witnesses"][0]
    assert [x["id"] for x in w["passed"]] == [a["id"]] and not w["asked"] and d["answered"] == 0 and d["chain_ok"]
    assert "witness_does_not_know" in [e["type"] for e in d["events"]]
    assert officer.post(u, json={"person_id": a["id"]}).json()["error"] == "person_passed"
    assert next(x for x in officer.get(f"/api/claims/{c}/people").json()["farmers"] if x["id"] == a["id"])["passed"]
    ok(officer.post(u, json={"person_id": b["id"]}))


def test_ground_photo_only_when_chosen_and_agreed(officer):
    from io import BytesIO

    from PIL import Image

    from api.db import Consent

    f = new_farmer("0000000804")
    c = ok(send(f, "SAMPLE1", 39, event=1)).json()["id"]
    data = (ROOT / "data/samples/photo_DZ-002.jpg").read_bytes()
    e = ok(
        officer.post(f"/api/claims/{c}/evidence", data={"kind": "photo"}, files={"file": ("a.jpg", data, "image/jpeg")})
    )
    e = e.json()["id"]
    with write() as s:  # a photo far from the field is not offered, so move this one inside
        from api.db import Evidence

        s.get(Evidence, e).distance_m = 0
    P = ok(officer.get(f"/api/claims/{c}/people")).json()
    assert [x["id"] for x in P["photos"]] == [e] and P["may_show"]
    who = P["farmers"][0]["id"]
    u = f"/api/claims/{c}/witness-link/neighbour1"
    t = ok(officer.post(u, json={"person_id": who})).json()["url"].split("/w/")[1]
    assert client().get(f"/api/witness/{t}/photo").status_code == 404  # not chosen
    t = ok(officer.post(u, json={"person_id": who, "photo_id": e})).json()["url"].split("/w/")[1]
    assert ok(client().get(f"/api/witness/{t}")).json()["photo"]
    r = ok(client().get(f"/api/witness/{t}/photo"))
    assert r.headers["cache-control"] == "no-store" and not dict(Image.open(BytesIO(r.content)).getexif())
    other = ok(officer.get("/api/claims/DZ-001")).json()["evidence"][0]["id"]
    assert officer.post(u, json={"person_id": who, "photo_id": other}).status_code == 404
    with write() as s:
        w = s.scalars(select(Witness).where(Witness.claim_id == c, Witness.role == "neighbour1")).one()
        w.expires_at = w.expires_at - dt.timedelta(minutes=11)
    assert client().get(f"/api/witness/{t}/photo").status_code == 410  # ends with the link
    with write() as s:  # this farmer agreed to the older notice, which said nothing about showing photos
        for x in s.scalars(select(Consent).where(Consent.claim_id == c)):
            x.notice_version = "2026-12-30"
    assert officer.post(u, json={"person_id": who, "photo_id": e}).json()["error"] == "photo_private"
    assert not officer.get(f"/api/claims/{c}/people").json()["may_show"]
