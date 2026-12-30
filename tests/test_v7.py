"""Version 7: the settings page, the officer's own name and post, and a guide that never speaks."""

import io
import json
from pathlib import Path

from pypdf import PdfReader
from sqlalchemy import select

from api.db import ReadDb, User

from .conftest import client, ok

ROOT = Path(__file__).resolve().parent.parent


def test_name_and_post_are_saved_and_printed(officer):
    assert ok(officer.get("/api/me")).json()["officer"] is None
    before = PdfReader(io.BytesIO(ok(officer.post("/api/claims/DZ-010/receipt", json={"lang": "en"})).content))
    assert "Asha Patil" not in "".join(p.extract_text() for p in before.pages)
    r = ok(officer.post("/api/me/officer", json={"name": "  Asha   Patil ", "post": "talathi"})).json()
    assert r == {"name": "Asha Patil", "post": "talathi"} == ok(officer.get("/api/me")).json()["officer"]
    after = PdfReader(io.BytesIO(ok(officer.post("/api/claims/DZ-010/receipt", json={"lang": "en"})).content))
    assert "Asha Patil, Talathi" in " ".join("".join(p.extract_text() for p in after.pages).split())
    with ReadDb() as s:  # like every other name, it is scrambled in the database
        x = [u.officer_enc for u in s.scalars(select(User)) if u.officer_enc]
        assert len(x) == 1 and "Asha" not in x[0]
    assert "officer_details" in [a["action"] for a in ok(officer.get("/api/me/logins")).json()["log"]]


def test_wrong_details_are_refused(officer, savita):
    assert officer.post("/api/me/officer", json={"name": " A ", "post": "talathi"}).status_code == 400
    assert officer.post("/api/me/officer", json={"name": "Asha Patil", "post": "minister"}).status_code == 422
    for c in (client(), savita):
        assert c.get("/api/settings").status_code in (401, 403)
        assert c.post("/api/me/officer", json={"name": "Asha Patil", "post": "talathi"}).status_code in (401, 403)


def test_settings_show_states_and_never_a_key(officer):
    from api import config

    d = ok(officer.get("/api/settings")).json()
    assert set(d) == {"posts", "address", "phones", "secure", "google", "papers"}
    assert d["phones"] is False and d["papers"] in ("none", "english", "all") and len(d["posts"]) > 3
    text = json.dumps(d)
    assert not [k for k in ("DATA_KEY", "INDEX_KEY", "SIGNING_KEY") if config.need(k) in text]


def test_panu_is_silent():
    src = (ROOT / "web/src/Panu.jsx").read_text(encoding="utf-8")
    assert "voice" not in src and "Hear" not in src and "Audio" not in src
    for f in (ROOT / "web/src/officer").glob("*.jsx"):
        x = f.read_text(encoding="utf-8")
        assert "voice.js" not in x and "<Hear " not in x, f.name
