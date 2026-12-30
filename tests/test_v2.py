"""Version 2: villages, separate logins, Google, 10-minute links, official photos, three languages."""

import base64
import datetime as dt
import io
import json
import re
import time
from pathlib import Path

import pytest
from conftest import client, ok
from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import select

from api import security as sec
from api.db import Person, User, Witness, now
from api.service import write
from engine import photos, texts, villages
from engine.hindi import HI

DEV = re.compile(r"[\u0900-\u097F]")


def village(logins, i=0):
    v = logins["villages"][i]
    c = client()
    ok(c.post("/api/login", json={"login": v["login"], "secret": v["password"]}))
    return c, v


def new_farmer(mobile, name="Kamal"):
    f = client(farmer=True)
    b = {"name": name, "mobile": mobile, "pin": "482915", "adult": True, "agreed": True, "lang": "hi"}
    ok(f.post("/api/farmer/register", json=b))
    return f


def send(f, area, n, **k):
    par = ok(f.get(f"/api/farmer/village?area={area}")).json()["parcels"]["features"]
    b = {
        "client_id": f"v2-client-{n:04d}",
        "area": area,
        "crop": "tur",
        "parcel_id": par[n]["id"],
        "agreed": True,
        "declared": True,
        "lang": "hi",
    } | k
    return f.post("/api/farmer/claims", json=b), par[n]


# --- villages ---------------------------------------------------------------
def test_every_state_file_and_maharashtra():
    got = {x["id"]: x["villages"] for x in villages.states()}
    assert got["MH"] > 48000 and sum(got.values()) > 230000
    assert len(villages.districts("MH")) >= 33


def test_search_finds_villages_anywhere(officer):
    L = ok(officer.get("/api/villages/search", params={"q": "poph", "st": "MH"})).json()
    assert any(x["name"] == "Pophali" for x in L) and all(x["taluka"]["en"] for x in L)
    assert ok(officer.get("/api/villages/search", params={"q": "ram", "st": "RJ"})).json()
    assert officer.get("/api/villages/search", params={"q": "x", "st": "../etc"}).status_code == 404
    v = ok(officer.get("/api/villages/at", params={"lon": 75.72, "lat": 17.74})).json()
    assert ok(officer.get(f"/api/villages/edge/{v['id']}")).json()["rings"]


def test_twelve_real_villages_come_ready(officer, logins):
    L = ok(officer.get("/api/villages/opened")).json()
    real = [x for x in L if x["code"].startswith("MH-")]
    assert len(real) == 12 and all(x["rings"] and x["login"] for x in real)
    assert len({x["login"] for x in real}) == 12


def test_each_village_login_sees_only_its_village(logins):
    a, va = village(logins, 1)
    b, vb = village(logins, 2)
    assert a.get("/api/me").json()["area"]["code"] != b.get("/api/me").json()["area"]["code"]
    assert a.get("/api/villages/opened").status_code == 403
    code = b.get("/api/me").json()["area"]["code"]
    assert a.post(f"/api/villages/{code}/go").status_code == 403
    assert a.post(f"/api/villages/{code}/login").status_code == 403
    assert a.post("/api/villages/open", json={"village": "MH-1", "disaster": 1}).status_code == 403
    f = new_farmer("0000000701")
    r, _ = send(f, code, 1)
    cid = ok(r).json()["id"]
    assert cid in b.get("/api/claims").text and cid not in a.get("/api/claims").text
    assert a.get(f"/api/claims/{cid}").status_code == 404


def test_new_village_password_stops_the_old_one(officer, logins):
    c, v = village(logins, 3)
    code = c.get("/api/me").json()["area"]["code"]
    n = ok(officer.post(f"/api/villages/{code}/login")).json()
    assert n["login"] == v["login"] and n["password"] != v["password"]
    assert c.get("/api/claims").status_code == 401
    assert client().post("/api/login", json={"login": v["login"], "secret": v["password"]}).status_code == 401
    ok(client().post("/api/login", json={"login": n["login"], "secret": n["password"]}))


def test_village_pictures(officer):
    code = next(x["code"] for x in officer.get("/api/villages/opened").json() if x["code"].startswith("MH-"))
    ok(officer.post(f"/api/villages/{code}/go"))
    m = ok(officer.get("/api/me")).json()["scene_meta"]
    assert m["bbox"] and m["key"] == code
    for name in (f"green_{m['crop_after']}.jpg", f"water_{m['radar_after']}.png"):
        r = ok(client().get(f"/api/pictures/{code}/{name}"))
        assert r.headers["content-type"].startswith("image/") and len(r.content) > 1000
    assert client().get(f"/api/pictures/{code}/..%2Fsecret.png").status_code == 404
    ok(officer.post("/api/villages/SAMPLE1/go"))


# --- a farmer's claim must reach the officer --------------------------------
def test_farmer_claim_is_seen_even_in_the_same_browser(logins):
    c = client()  # one browser: the officer first, then a farmer
    ok(c.post("/api/login", json={"login": logins["officer"], "secret": logins["password"]}))
    n = ok(c.get("/api/claims")).json()["n"]
    F = {"X-Side": "farmer"}
    b = {"name": "Same Browser", "mobile": "0000000702", "pin": "482915", "adult": True, "agreed": True, "lang": "mr"}
    ok(c.post("/api/farmer/register", json=b, headers=F))
    body = {
        "client_id": "same-browser-1",
        "area": "SAMPLE1",
        "crop": "tur",
        "parcel_id": 33,
        "agreed": True,
        "declared": True,
        "lang": "mr",
    }
    cid = ok(c.post("/api/farmer/claims", json=body, headers=F)).json()["id"]
    L = ok(c.get("/api/claims")).json()
    assert L["n"] == n + 1 and cid in json.dumps(L)
    assert ok(c.get("/api/me")).json()["role"] == "officer"
    assert ok(c.get("/api/me", headers=F)).json()["role"] == "farmer"


def test_no_claim_without_the_declaration():
    f = new_farmer("0000000703")
    r, _ = send(f, "SAMPLE1", 34, declared=False)
    assert r.status_code == 400 and r.json()["error"] == "declaration_needed"
    assert f.get("/api/farmer/claims").json() == []


# --- the officer chooses who answers; the link lives 10 minutes --------------
def test_officer_chooses_and_link_lives_ten_minutes(officer):
    P = ok(officer.get("/api/claims/DZ-006/people")).json()
    assert {x["kind"] for x in P["officials"]} >= {"gram_sevak", "talathi", "sarpanch"}
    near = [x["metres"] for x in P["farmers"] if x["metres"] is not None]
    assert near == sorted(near)
    u = "/api/claims/DZ-006/witness-link/"
    free = [x for x in P["farmers"] if not x["role"]]
    assert officer.post(u + "neighbour1", json={}).status_code == 422
    assert officer.post(u + "official", json={"person_id": free[0]["id"]}).json()["error"] == "wrong_person"
    r = ok(officer.post(u + "neighbour2", json={"person_id": free[0]["id"]})).json()
    left = dt.datetime.fromisoformat(r["until"].replace("Z", "+00:00")) - dt.datetime.now(dt.timezone.utc)
    assert r["minutes"] == 10 and dt.timedelta(minutes=9) < left <= dt.timedelta(minutes=10)
    assert officer.post(u + "official", json={"person_id": free[0]["id"]}).status_code != 200
    t = r["url"].split("/w/")[1]
    ok(client().get(f"/api/witness/{t}"))
    again = ok(officer.post(u + "neighbour2", json={"person_id": free[1]["id"]})).json()["url"].split("/w/")[1]
    assert client().get(f"/api/witness/{t}").status_code == 410  # a new link stops the old one
    with write() as s:
        w = s.scalars(select(Witness).where(Witness.token_hash == sec.sha(again))).one()
        w.expires_at = now() - dt.timedelta(seconds=1)
    b = {"answer_id": "too-late-1", "flood": "yes", "damage": "yes", "grower_name": "Savita", "agreed": True}
    assert client().post(f"/api/witness/{again}", json=b).status_code == 410


def test_people_of_another_village_cannot_be_asked(officer):
    with write() as s:
        other = s.scalars(select(Person.id).where(Person.area != "SAMPLE1", Person.kind == "farmer")).first()
    r = officer.post("/api/claims/DZ-006/witness-link/neighbour1", json={"person_id": other})
    assert r.json()["error"] == "wrong_person"


# --- official photo with a location -----------------------------------------
def jpeg(lon=None, lat=None, words=None):
    im = Image.new("RGB", (1200, 800), (112, 140, 84))
    d = ImageDraw.Draw(im)
    for i in range(0, 1200, 40):
        d.line([(i, 300), (i + 300, 800)], fill=(90, 110, 60), width=8)
    if words:
        d.rectangle([0, 690, 1200, 800], fill="black")
        d.text((30, 715), words, fill="white", font=ImageFont.truetype("data/fonts/Mukta-Bold.ttf", 46))
    ex = Image.Exif()
    if lon:
        deg = lambda x: (int(x), int(x % 1 * 60), round(x * 60 % 1 * 60, 4))
        ex.get_ifd(0x8825).update({1: "N", 2: deg(lat), 3: "E", 4: deg(lon)})
    b = io.BytesIO()
    im.save(b, "JPEG", exif=ex, quality=92)
    return b.getvalue()


def middle(ring):
    p = ring[:-1]
    return sum(x[0] for x in p) / len(p), sum(x[1] for x in p) / len(p)


def test_official_photo_is_compared_with_the_field(officer):
    par = officer.get("/api/parcels").json()["features"][36]
    lon, lat = middle(par["geometry"]["coordinates"][0])
    check = lambda data, o=officer: ok(
        o.post("/api/photo-check", data={"parcel_id": par["id"]}, files={"file": ("p.jpg", data)})
    ).json()
    a = check(jpeg(lon, lat))
    assert a["inside"] and a["source"] == "photo"
    b = check(jpeg(lon + 0.01, lat))
    assert not b["inside"] and 900 < b["metres"] < 1100
    assert check(jpeg())["source"] == "none"
    f = new_farmer("0000000704")
    assert check(jpeg(lon, lat), f)["inside"]
    r, p = send(f, "SAMPLE1", 36)
    cid = ok(r).json()["id"]
    lon, lat = middle(p["geometry"]["coordinates"][0])
    up = lambda data, **k: ok(
        f.post(
            f"/api/claims/{cid}/evidence",
            data={"kind": "photo", "origin": "official", "office": "Panchnama team"} | k,
            files={"file": ("p.jpg", data)},
        )
    ).json()
    # where the phone stands says nothing about an official photo
    assert up(jpeg(), lon=lon, lat=lat)["source"] == "none"
    up(jpeg(lon + 0.01, lat))
    d = officer.get(f"/api/claims/{cid}").json()
    assert "official_away" in [x["code"] for x in d["checks"]]
    for l in texts.LANGS:
        assert "fraud" not in json.dumps(d["checks"], ensure_ascii=False).lower()


@pytest.mark.parametrize(
    "words",
    [
        "Lat 17.742310 Long 75.721840",
        "GPS Map Camera Lat 17.742310° Long 75.721840° 02/10/25 11:20 AM",
        "17.742310N, 75.721840E Mohol, Solapur",
        "Latitude: 17.742310, Longitude: 75.721840",
    ],
)
def test_words_on_a_photo(words):
    assert photos.printed_place(words) == (75.72184, 17.74231)


def test_reader_finds_the_place_on_the_picture():
    from engine import reader

    if not reader.available():
        pytest.skip("Tesseract is not installed")
    assert photos.read_stamp(jpeg(words="Lat 17.742310  Long 75.721840")) == (75.72184, 17.74231)
    assert photos.printed_place("Invoice 12.500 kg 1,250.00") is None


# --- Google ------------------------------------------------------------------
def test_google_sign_in(monkeypatch, logins):
    from urllib.parse import parse_qs, urlparse

    import api.routes.auth as A

    f = client(farmer=True)
    assert f.get("/api/google/start", follow_redirects=False).status_code != 302  # off until the owner sets it up
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "cid")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "secret")
    asked = {}

    def go(nonce=None, sub="g-100", state=None, aud="cid"):
        sec.limiter.hits.clear()
        r = f.get("/api/google/start", follow_redirects=False)
        q = {k: v[0] for k, v in parse_qs(urlparse(r.headers["location"]).query).items()}
        assert q["scope"] == "openid profile" and q["code_challenge_method"] == "S256"
        c = {
            "iss": "https://accounts.google.com",
            "aud": aud,
            "nonce": nonce or q["nonce"],
            "sub": sub,
            "name": "Vimal T",
            "exp": time.time() + 600,
        }

        class R:
            def json(self):
                p = base64.urlsafe_b64encode(json.dumps(c).encode()).decode().rstrip("=")
                return {"id_token": f"h.{p}.s"}

        def post(url, data=None, timeout=0):
            asked.update(data)
            return R()

        monkeypatch.setattr(A, "http_post", post)
        return f.get(
            "/api/google/back", params={"code": "x", "state": state or q["state"]}, follow_redirects=False
        ).headers["location"]

    assert go(state="wrong") == "/farmer?google=failed"
    assert go(nonce="wrong") == "/farmer?google=failed"
    assert go(aud="another-app") == "/farmer?google=failed"
    assert go() == "/farmer?google=new" and asked["code_verifier"]
    assert f.get("/api/farmer/google").json()["name"] == "Vimal T"
    with write() as s:  # nothing is saved before the farmer agrees
        assert not s.scalars(select(User).where(User.login_index == sec.index("google:g-100"))).first()
    b = {"name": "Vimal", "adult": True, "agreed": False}
    assert f.post("/api/farmer/google", json=b).json()["error"] == "consent_needed"
    ok(f.post("/api/farmer/google", json=b | {"agreed": True}))
    assert f.get("/api/me").json()["role"] == "farmer"
    ok(f.post("/api/logout"))
    assert go() == "/farmer" and f.get("/api/me").json()["name"] == "Vimal"


# --- Hindi -------------------------------------------------------------------
Q = r"""('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")"""
PAIRS = (
    rf"\b(?:t|M|e)\(\s*{Q},\s*{Q},?\s*\)",
    rf"\ben:\s*{Q},\s*mr:\s*{Q},?\s*\}}",
)
plain = lambda x: re.sub(r"\\(.)", r"\1", x.strip("'\""))


def test_every_screen_sentence_has_hindi():
    src = Path("web/src/lib/hindi.js").read_text(encoding="utf-8")
    have = {plain(x) for x in re.findall(rf"^  ({Q}|\w+):", src, re.M) for x in x[:1]}
    seen, missing = 0, set()
    for f in Path("web/src").rglob("*.js*"):
        if f.name == "hindi.js":
            continue
        for p in PAIRS:
            for en, mr in re.findall(p, f.read_text(encoding="utf-8")):
                if DEV.search(mr):
                    seen += 1
                    if plain(en) not in have:
                        missing.add((f.name, plain(en)))
    assert seen > 600 and not missing, missing


def test_every_engine_sentence_has_hindi(officer):
    src = "".join(p.read_text(encoding="utf-8") for d in ("engine", "api") for p in Path(d).rglob("*.py"))
    D = r'"((?:[^"\\]|\\.)*)"'
    L = [json.loads(f'"{en}"') for en, mr in re.findall(rf"\bt\(\s*{D},\s*{D},?\s*\)", src) if DEV.search(mr)]
    assert len(L) > 110 and not [x for x in L if x not in HI]

    def walk(x):
        if isinstance(x, dict):
            if set(x) == set(texts.LANGS):
                yield x
            for v in x.values():
                yield from walk(v)
        elif isinstance(x, list):
            for v in x:
                yield from walk(v)

    n = 0
    for i in range(1, 9):
        for x in walk(officer.get(f"/api/claims/DZ-00{i}").json()):
            if isinstance(x["mr"], str) and DEV.search(x["mr"]):
                n += 1
                assert DEV.search(x["hi"]), x
    assert n > 300


@pytest.mark.parametrize("lang", texts.LANGS)
def test_blank_form_in_three_languages(officer, lang):
    from pypdf import PdfReader

    no = ok(officer.post("/api/paper/forms", json={"count": 1, "lang": lang})).json()["forms"][0]
    pdf = PdfReader(io.BytesIO(ok(officer.get(f"/api/paper/forms/{no}.pdf")).content))
    assert len(pdf.pages) == 3
    first = pdf.pages[0].extract_text() + pdf.pages[1].extract_text()
    assert no in first and (lang != "en" or "free will" in first)
