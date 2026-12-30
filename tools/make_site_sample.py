"""Makes the samples shown on the public Home page: the four answers about claim DZ-002, measured by the real engine,
the evidence in the file of DZ-005, the seal of a small sample file, and two lines of the form that can be heard.
Run: python tools/make_site_sample.py. A test checks that the page and the engine still say the same."""

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from engine import formread, photos, rules, seal  # noqa: E402
from engine.satellite import Scene  # noqa: E402

CLAIM, SCENE = "DZ-002", "village"
FILE = "DZ-005"  # the claim whose photo, paper, radar picture and three answers fly into one file
OUT = ROOT / "web/src/site"
SIZE = 210  # the part of the picture around the field, in picture points
LAYERS = {
    "after": "colour_2025-10-12.jpg",
    "radar": "radar_2025-09-30.jpg",
    "water": "water_2025-09-30.png",
    "green-before": "green_2025-09-07.jpg",
    "green-after": "green_2025-10-12.jpg",
}


def one_file(claims, fields, sc) -> tuple[dict, tuple]:
    c = next(x for x in claims if x["id"] == FILE)
    px = sc.to_px(next(f for f in fields if f["properties"]["claim"] == FILE)["geometry"]["coordinates"][0])
    n = SIZE // 2
    x0 = min(max(0, px[:, 0].mean() - n / 2), sc.w - n)
    y0 = min(max(0, px[:, 1].mean() - n / 2), sc.h - n)
    return {
        "claim": FILE,
        "name": {"en": c["name"], "mr": c["name_mr"], "hi": c["name_mr"]},
        "ring": [[round(float(x - x0) / n * 100, 1), round(float(y - y0) / n * 100, 1)] for x, y in px[:-1]],
        "answers": [x[0] for x in c["w"]],
        "paper": c["paper"][0],
    }, (x0, y0, x0 + n, y0 + n)


def sample() -> tuple[dict, tuple, tuple]:
    seed = json.loads((ROOT / "data/seed.json").read_text(encoding="utf-8"))
    claim = next(c for c in seed["claims"] if c["id"] == CLAIM)
    fields = json.loads((ROOT / "data/parcels.geojson").read_text(encoding="utf-8"))["features"]
    ring = next(f for f in fields if f["properties"]["claim"] == CLAIM)["geometry"]["coordinates"][0]
    meta = json.loads((ROOT / "data/satellite/scenes.json").read_text(encoding="utf-8"))["scenes"][SCENE]
    sc = Scene(SCENE, meta, ROOT / "data/satellite" / SCENE)
    m = sc.measure(ring)
    px = sc.to_px(ring)
    x0 = min(max(0, px[:, 0].mean() - SIZE / 2), sc.w - SIZE)
    y0 = min(max(0, px[:, 1].mean() - SIZE / 2), sc.h - SIZE)
    pct = lambda x, y: [round((x - x0) / SIZE * 100, 2), round((y - y0) / SIZE * 100, 2)]
    shot = photos.read((ROOT / f"data/samples/photo_{CLAIM}.jpg").read_bytes())
    place = sc.to_px([[shot["lon"], shot["lat"]]])[0]
    from api.service import metres_to

    w = claim["w"]
    facts = {
        "pixels": m["pixels"],
        "wet": m["wet"],
        "clear": m["clear"],
        "before": m["before"],
        "after": m["after"],
        "photo_metres": metres_to(ring, shot["lon"], shot["lat"]),
        "flood_yes": sum(x[0] == "yes" for x in w),
        "flood_no": sum(x[0] == "no" for x in w),
        "damage_yes": sum(x[1] == "yes" for x in w),
        "damage_no": sum(x[1] == "no" for x in w),
        "names_claimant": sum(x[2] == "named" for x in w),
        "names_other": sum(x[2] == "other" for x in w),
        "paper": "paper" in claim,
        "answered": len(w),
    }
    r = rules.evaluate(facts)
    whole, box = one_file(seed["claims"], fields, sc)
    sealed = {"area_ha": m["area_ha"], "claim": CLAIM, "farmer": claim["name"]}
    read = {x["id"]: x["say"] for x in formread.parts()}
    return (
        {
            "claim": CLAIM,
            "name": {"en": claim["name"], "mr": claim["name_mr"], "hi": claim["name_mr"]},
            "area_ha": m["area_ha"],
            "facts": facts,
            "questions": r["questions"],
            "overall": r["overall"],
            "ring": [pct(*p) for p in px[:-1]],
            "photo": pct(*place),
            "metres30": round(30 / sc.mx / SIZE * 100, 2),
            "map_ring": [[round(float(x), 1), round(float(y), 1)] for x, y in px[:-1]],
            "dates": {"radar": meta["radar_after"], "before": meta["crop_before"], "after": meta["crop_after"]},
            "file": whole,
            "seal": {"content": sealed, "hash": seal.content_hash(sealed)},
            "form": [read["start"][0], read["field"][0]],
        },
        (x0, y0, x0 + SIZE, y0 + SIZE),
        box,
    )


if __name__ == "__main__":
    d, box, box2 = sample()
    (OUT / "pictures").mkdir(parents=True, exist_ok=True)
    (OUT / "sample.json").write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for name, f in LAYERS.items():
        im = Image.open(ROOT / "web/public/sat" / f"{SCENE}_{f}")
        im = im.crop(tuple(round(v) for v in box)).resize((720, 720), Image.Resampling.BICUBIC)
        im.save(OUT / "pictures" / f"site-{name}.webp", quality=74, method=6)
    for name, im in {
        "file-radar": Image.open(ROOT / f"web/public/sat/{SCENE}_radar_{d['dates']['radar']}.jpg").crop(
            tuple(round(v) for v in box2)
        ),
        "file-photo": Image.open(ROOT / f"data/samples/photo_{FILE}.jpg"),
        "file-paper": Image.open(ROOT / "data/samples/lease_note_lata.png"),
    }.items():
        im = im.convert("RGB")
        im = im.resize((560, round(im.height * 560 / im.width)), Image.Resampling.BICUBIC)
        im.save(OUT / "pictures" / f"site-{name}.webp", quality=74, method=6)
    print(json.dumps(d, ensure_ascii=False, indent=1))
