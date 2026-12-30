import os
import tempfile
from pathlib import Path

T = Path(tempfile.mkdtemp())
os.environ["DASTAVEZ_ENV"] = str(T / ".env")
os.environ["PRIVATE_DIR"] = str(T / "private")
from api import config

config.write_env(os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{T / 'test.db'}")
config.load_env()
import pytest
from fastapi.testclient import TestClient

import manage
from api import security as sec
from api.db import Area, cover_for, engine
from api.main import app


@pytest.fixture(scope="session")
def logins():
    if engine.dialect.name == "postgresql":
        from sqlalchemy import text

        with engine.begin() as c:
            c.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
    manage.tables()
    L = manage.seed()
    from api.service import write

    with write() as s:
        a = Area(
            code="OTHER",
            name_en="Other",
            name_mr="इतर",
            scene="village",
            disaster="flood",
            disaster_date="2025-09-30",
            prefix="OT",
            office=[75.72, 17.74],
            sample=True,
        )
        s.add(a)
        s.flush()
        cover_for(s, a)
    return L


@pytest.fixture(autouse=True)
def fresh_limits():
    sec.limiter.hits.clear()


def client(farmer=False):
    h = {"X-Dastavez": "1"} | ({"X-Side": "farmer"} if farmer else {})
    return TestClient(app, headers=h, base_url="http://localhost:8000")


def ok(r, code=200):
    assert r.status_code == code, (r.status_code, r.text[:300])
    return r


@pytest.fixture()
def officer(logins):
    c = client()
    ok(c.post("/api/login", json={"login": logins["officer"], "secret": logins["password"]}))
    return c


def link(o, claim, role, skip=()):
    """The officer picks a person and gets a 10-minute link."""
    people = ok(o.get(f"/api/claims/{claim}/people")).json()["officials" if role == "official" else "farmers"]
    who = next(p for p in people if not p["role"] and p["id"] not in skip)
    r = ok(o.post(f"/api/claims/{claim}/witness-link/{role}", json={"person_id": who["id"]})).json()
    return r["url"].split("/w/")[1]


@pytest.fixture()
def savita(logins):
    c = client(farmer=True)
    ok(c.post("/api/login", json={"login": logins["farmer"], "secret": logins["pin"]}))
    return c
