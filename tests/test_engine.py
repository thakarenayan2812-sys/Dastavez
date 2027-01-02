import json
from pathlib import Path

import pytest

from engine import places, reader, rules, seal
from engine.satellite import plots_test, scene

V = scene("village")
FC = json.loads(Path("data/parcels.geojson").read_text())["features"]
RING = {f["properties"]["claim"]: f["geometry"]["coordinates"][0] for f in FC if f["properties"].get("claim")}
NUM = {
    "DZ-001": (0.67, 0.12, 1),
    "DZ-002": (0.63, 0.24, 1),
    "DZ-003": (0.67, 0.16, 1),
    "DZ-004": (0.65, 0.65, 0),
    "DZ-005": (0.59, 0.49, 0.39),
    "DZ-006": (0.68, 0.29, 1),
}
W18 = {"DZ-001": 1, "DZ-002": 0.03, "DZ-003": 0.64, "DZ-004": 0, "DZ-005": 0, "DZ-006": 0}


@pytest.mark.parametrize("c", NUM)
def test_measured_numbers(c):
    m = V.measure(RING[c])
    assert (m["before"], m["after"], m["wet"]) == pytest.approx(NUM[c], abs=0.03)
    assert m["radar"][1]["wet"] == pytest.approx(W18[c], abs=0.03) and m["radar"][3]["wet"] == 0


def test_time_machine():
    assert [V.wet_share(d) for d in V.dates("radar")] == pytest.approx([0, 0.13, 0.28, 0.02], abs=0.01)


def test_sureness():
    for c in NUM:
        s = V.measure(RING[c])["sureness"]
        assert s["runs"] == 15 and s["firm"] == (c != "DZ-005")
    assert (s := V.measure(RING["DZ-005"])["sureness"])["low"] == pytest.approx(0.29, abs=0.02) and s[
        "high"
    ] == pytest.approx(0.48, abs=0.02)


def test_land_use_is_crop_land():
    assert all(V.measure(RING[c])["land_use"] == "crop_land" for c in NUM)


def test_two_satellites_agree_on_two_floods():
    a, b = V.two_satellites(), scene("punjab").two_satellites()
    assert a["flooded"]["share"] > 0.85 and a["dry"]["share"] < 0.05
    assert b["flooded"]["share"] > 0.5 and b["dry"]["share"] < 0.05


def test_speed_is_measured_fresh():
    r = plots_test(scene("district"))
    assert r["plots"] > 30000 and r["area_km2"] > 250 and 0 < r["seconds"] < 10


def test_fire_spots():
    f = scene("fire").fire()
    assert len(f["spots"]) == 2 and f["burn_share"] > 0.05


def test_rule_edges():
    assert (
        rules.satellite_flood(24, 1) == "unsure"
        and rules.right_field(30) == "verified"
        and rules.right_field(31) == "partial"
        and rules.right_field(201) == "conflict"
        and rules.right_field(None) == "missing"
    )
    assert (
        rules.flood_or_damage("supports", 3, 1) == "conflict"
        and rules.who_grew(3, 0, False) == "partial"
        and rules.overall(["missing", "conflict"]) == "conflict"
    )


def test_seal():
    k = __import__("api.config", fromlist=["x"]).need("SIGNING_KEY")
    s = seal.sign(k, "abc")
    p = seal.public_key(k)
    assert seal.signature_ok(p, "abc", s) and not seal.signature_ok(p, "abd", s)


@pytest.mark.skipif(reader.english_only(), reason="Tesseract is not installed")
@pytest.mark.parametrize(
    "f,name,area,season",
    [
        ("seed_bill_baban", "Baban", 0.74, "kharif-2025"),
        ("letter_savita", "सविता", 0.64, "kharif-2025"),
        ("lease_note_lata", "लता", 0.12, "kharif-2025"),
        ("mismatch_seed_bill", "Suresh Patil", 1.9, "rabi-2024"),
    ],
)
def test_paper_reader(f, name, area, season):
    r = reader.read(Path(f"data/samples/{f}.png").read_bytes())
    assert (r["name"], r["area_ha"], r["season"]) == (name, area, season)


# --- any place: the same code path, with our saved pictures standing in for the internet ---
def fake(folder, items):
    import httpx

    def h(req):
        u = str(req.url)
        if "stac" in u:
            k = "sentinel-1-rtc" if "sentinel-1" in u else "S2"
            return httpx.Response(
                200,
                json={
                    "features": [
                        {
                            "id": i,
                            "properties": {
                                "sat:orbit_state": "descending",
                                "sat:relative_orbit": 1,
                                "eo:cloud_cover": 5,
                            },
                        }
                        for n, i in items.items()
                        if n.startswith("radar" if k != "S2" else "crop")
                        and u.split("datetime=")[1][:10]
                        <= places.item_date(i)
                        <= u.split("datetime=")[1].split("/")[1][:10]
                    ]
                },
            )
        kind = "radar" if "sentinel-1" in u else "cloud" if "SCL" in u else "colour" if "visual" in u else "crop"
        d = places.item_date(u.split("item=")[1].split("&")[0])
        p = Path(folder) / f"{kind}_{d}.png"
        import cv2
        import numpy as np

        w, hh = map(int, u.split(".png?")[0].split("/")[-1].split("x"))
        img = cv2.imread(str(p), cv2.IMREAD_UNCHANGED) if p.exists() else np.full((10, 10), 93, np.uint8)
        return httpx.Response(
            200, content=cv2.imencode(".png", cv2.resize(img, (w, hh), interpolation=cv2.INTER_NEAREST))[1].tobytes()
        )

    return httpx.Client(transport=httpx.MockTransport(h))


@pytest.fixture(autouse=True)
def no_pause(monkeypatch):
    monkeypatch.setattr(places, "PAUSE", 0)


def test_library_busy(tmp_path):
    import httpx

    n = []
    with pytest.raises(places.PlaceError, match="busy"):
        places.run(
            V.meta["bbox"],
            "2025-09-30",
            "flood",
            tmp_path,
            client=httpx.Client(transport=httpx.MockTransport(lambda r: n.append(1) or httpx.Response(429))),
        )
    assert len(n) == 2


def test_any_place(tmp_path):
    m = V.meta
    r = places.run(m["bbox"], "2025-09-30", "flood", tmp_path, client=fake(V.folder, m["items"]))
    assert (
        r["result"]["share"] == pytest.approx(0.283, abs=0.02)
        and r["radar_before"] < r["radar_after"] == "2025-09-30"
        and not r["saved"]
    )
    assert places.run(m["bbox"], "2025-09-30", "flood", tmp_path)["saved"]


def test_any_place_limits(tmp_path):
    for b, d, e in (
        ([75, 17, 76, 18], "2025-09-30", "too_big"),
        ([2, 48, 2.03, 48.02], "2025-09-30", "outside"),
        ([75.7, 17.7, 75.72, 17.72], "2010-01-01", "date"),
    ):
        with pytest.raises(places.PlaceError, match=e):
            places.run(b, d, "flood", tmp_path)


def test_distances_read_like_speech():
    from engine import texts

    assert [texts.far(m)["en"] for m in (None, 12.4, 999.4, 999.6, 7367, 324721)] == [
        "0 m",
        "12 m",
        "999 m",
        "1 km",
        "7.4 km",
        "325 km",
    ]
    assert texts.far(7367)["mr"] == "7.4 किमी"
    assert "7.4 km from the field" in texts.check_text("photo_far", m=7367)["en"]
