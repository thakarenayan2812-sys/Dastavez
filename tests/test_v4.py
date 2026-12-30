"""Version 4: what a place means, fuller sample villages, and the people on the village map."""

import numpy as np
import pytest

from engine import insight
from engine.satellite import scene

from .conftest import client, ok


def test_a_flood_is_explained():
    d = insight.explain(scene("punjab"))
    c, w = d["crop"], d["water"]
    assert w["low_ha"] <= w["ha"] <= w["high_ha"] and d["level"] == "clear"
    assert c["lost_wet_ha"] + c["lost_dry_ha"] == pytest.approx(c["lost_ha"], abs=0.2)
    assert c["badly_ha"] <= c["lost_ha"] <= c["stood_ha"] <= d["total_ha"]
    assert next(x for x in d["land"] if x["key"] == "crop")["ha"] > 0.8 * d["total_ha"]
    assert len(d["findings"]) >= 3 and all(set(x) == {"en", "mr", "hi"} for x in d["findings"])
    # the squares together are the whole box, and the first stop is the worst of them
    assert sum(q["hit_ha"] for q in d["cells"]) == pytest.approx(d["hit_ha"], rel=0.01)
    assert d["stops"][0]["hit_ha"] == max(q["hit_ha"] for q in d["cells"])
    assert insight.picture(scene("punjab"))[:4] == b"\x89PNG"


def test_real_villages_are_ranked():
    L = insight.explain(scene("sina"))["villages"]
    assert len(L) > 8 and L == sorted(L, key=lambda v: (-v["hit_ha"], v["name"]))
    assert all(0 <= v["share"] <= 1 and v["hit_ha"] <= v["ha"] + 1 for v in L)


def test_a_fire_is_explained():
    d = insight.explain(scene("fire"))
    assert d["burnt"]["patches"] > 5 and "water" not in d and "crop" not in d


def test_a_quiet_place_still_says_something():
    class Dry(type(scene("village"))):
        def newly_wet(self, *a, **k):
            return np.zeros((self.h, self.w), bool)

    v = scene("village")
    d = insight.explain(Dry(v.key, v.meta, v.folder))
    assert d["water"]["ha"] == 0 and len(d["crop"]["bands"]) == 4 and len(d["findings"]) >= 2


def test_place_pages(officer):
    d = ok(officer.get("/api/places/punjab/insight")).json()
    assert d["headline"]["en"] and ok(officer.get("/api/places/punjab/change.png")).content[:4] == b"\x89PNG"
    assert officer.get("/api/places/..%2Fvillage/insight").status_code == 404
    assert officer.get("/api/places/0123456789ab/insight").status_code == 404
    assert client().get("/api/places/punjab/insight").status_code == 401


def test_every_village_has_farmers_and_claims(officer):
    for v in ok(officer.get("/api/villages/opened")).json():
        if v["code"] == "OTHER":
            continue
        ok(officer.post(f"/api/villages/{v['code']}/go"))
        ok(officer.post("/api/disasters/1/go"))  # the flood of the sample; other tests add newer disasters
        d = ok(officer.get("/api/village/people")).json()
        n = d["stats"]
        assert n["farmers"] >= 35 and n["claimed"] >= 6 and n["members"] > n["farmers"], v["code"]
        names = [
            p["name"]["en"] for p in d["people"] if p["name"]["en"] != "Kamal"
        ]  # other tests add her again and again
        assert len(set(names)) >= len(names) - 2
        assert n["missed"] == sum(
            (p["wet"] or 0) >= 0.5 and not p["claim"] for p in d["people"] if p["kind"] == "farmer"
        )
        f = ok(officer.get("/api/parcels")).json()["features"]
        assert sum(bool(x["properties"]["person"]) for x in f) >= 25 and all("wet" in x["properties"] for x in f)


def test_samples_are_added_once(logins):
    from api import sample

    assert all(people == 0 for _, people, _ in sample.fill_all())


def test_farmers_cannot_read_the_village_list(savita):
    assert savita.get("/api/village/people").status_code in (401, 403)
