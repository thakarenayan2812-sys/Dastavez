"""What the pictures of any place mean: how much land, which land, which villages, and where to go first.

Two satellites are laid over each other, spot by spot:
  water and crop loss   radar saw new water and the crop lost greenness. The strongest sign of flood damage.
  water only            new water, but the crop is still green or there was no crop.
  crop loss only        the crop lost greenness without new water: harvest, hail, dry spell or a flood that drained early.
ISRO Bhuvan land use then says what kind of land it is. Every number is a measurement, never a decision.
"""

from __future__ import annotations

import cv2
import numpy as np
from shapely.geometry import Polygon, box

from . import villages
from .satellite import Scene
from .texts import t

STANDING, FALL, BIG_FALL = 0.40, 0.25, 0.40  # the same starting points as the claim rules
ACROSS = 12  # squares along the longer side of the box
COLOURS = {"both": (150, 40, 92), "water": (31, 122, 190), "loss": (232, 128, 32), "burnt": (196, 60, 32)}
# Official legend of ISRO Bhuvan, land use 1:50,000, 2015-16
LEGEND = {
    "crop": ((255, 255, 115), (255, 242, 30), (255, 255, 190), (255, 204, 178)),
    "homes": ((255, 0, 0), (168, 0, 0), (199, 133, 69)),
    "forest": ((38, 115, 0), (80, 187, 62), (112, 204, 0), (152, 230, 130), (75, 230, 170), (180, 215, 40)),
    "water": ((0, 61, 222), (99, 153, 255), (0, 168, 132), (0, 255, 190)),
    "waste": ((223, 170, 240), (200, 0, 255), (255, 26, 255), (230, 205, 255), (255, 150, 225), (232, 228, 250)),
}
LAND = {
    "crop": t("Farm land", "शेतजमीन", "खेती की ज़मीन"),
    "homes": t("Houses and roads", "घरे आणि रस्ते", "घर और सड़कें"),
    "forest": t("Forest and grass", "जंगल आणि गवत", "जंगल और घास"),
    "water": t("River, lake, wetland", "नदी, तलाव, पाणथळ", "नदी, तालाब, दलदल"),
    "waste": t("Scrub and bare land", "माळरान आणि पडीक", "झाड़ी और बंजर"),
}
BANDS = (  # greenness, from bare soil to a dense crop
    ("bare", t("Bare soil or water", "मोकळी जमीन किंवा पाणी", "खाली ज़मीन या पानी"), -1, 0.2),
    ("thin", t("Thin", "विरळ", "हल्की"), 0.2, 0.4),
    ("growing", t("Growing", "वाढणारे पीक", "बढ़ती फ़सल"), 0.4, 0.6),
    ("dense", t("Dense crop", "दाट पीक", "घनी फ़सल"), 0.6, 2),
)


def clean(m: np.ndarray, sc: Scene, metres=22) -> np.ndarray:
    """Drops specks smaller than about two satellite pixels."""
    k = np.ones([max(1, round(metres / v)) for v in (sc.my, sc.mx)], np.uint8)
    return cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, k).astype(bool)


def layers(sc: Scene) -> dict[str, np.ndarray]:
    """The yes/no maps behind every number on the page."""
    m = sc.meta
    if m["kind"] == "fire":
        return {"burnt": clean(sc.burnt(), sc)}
    wet = clean(sc.newly_wet(m["radar_after"]), sc) if m.get("radar_after") else np.zeros((sc.h, sc.w), bool)
    out = {"wet": wet}
    if m.get("crop_before") and m.get("crop_after"):
        a, b = sc.ndvi(m["crop_before"]), sc.ndvi(m["crop_after"])
        clear = np.ones_like(wet)
        for d in (m["crop_before"], m["crop_after"]):
            c = sc.clear(d)
            if c is not None:
                clear &= c
        stood = clear & (a >= STANDING)
        out |= {
            "clear": clear,
            "stood": stood,
            "lost": clean(stood & (a - b >= FALL), sc),
            "badly": clean(stood & (a - b >= BIG_FALL), sc),
            "greener": clean(clear & (b - a >= FALL), sc),
        }
    return out


def land_groups(sc: Scene) -> np.ndarray | None:
    """Bhuvan land use as group numbers, 255 where the colour is unknown."""
    p = sc.folder / "landuse_bhuvan.png"
    if not p.exists():
        return None
    img = cv2.cvtColor(cv2.imread(str(p)), cv2.COLOR_BGR2RGB).astype(np.int16)
    best, out = np.full(img.shape[:2], 60, np.int32), np.full(img.shape[:2], 255, np.uint8)
    for i, cs in enumerate(LEGEND.values()):
        for c in cs:
            d = np.abs(img - np.array(c, np.int16)).sum(2)
            hit = d < best
            best[hit], out[hit] = d[hit], i
    return out


def picture(sc: Scene) -> bytes:
    """One see-through map with the three kinds of change in three colours."""
    L = layers(sc)
    out = np.zeros((sc.h, sc.w, 4), np.uint8)
    if "burnt" in L:
        parts = [("burnt", L["burnt"])]
    else:
        lost = L.get("lost", np.zeros_like(L["wet"]))
        parts = [("water", L["wet"] & ~lost), ("loss", lost & ~L["wet"]), ("both", lost & L["wet"])]
    for k, m in parts:
        out[m] = (*COLOURS[k][::-1], 190)
    return cv2.imencode(".png", out, [cv2.IMWRITE_PNG_COMPRESSION, 9])[1].tobytes()


def patches(m: np.ndarray, ha: float) -> tuple[int, float]:
    n, _, stat, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8))
    big = [float(stat[i, cv2.CC_STAT_AREA]) * ha for i in range(1, n)]
    big = [x for x in big if x >= 0.1]
    return len(big), round(max(big, default=0), 1)


def level(share: float) -> str:
    return "severe" if share >= 0.5 else "clear" if share >= 0.2 else "slight" if share >= 0.05 else "calm"


def squares(sc: Scene, hit: np.ndarray, L: dict, land, ha: float) -> list[dict]:
    """The box cut into squares, so a team knows which part to walk first."""
    step = max(sc.w * sc.mx, sc.h * sc.my) / ACROSS
    nx, ny = max(1, round(sc.w * sc.mx / step)), max(1, round(sc.h * sc.my / step))
    xs, ys = np.linspace(0, sc.w, nx + 1).round().astype(int), np.linspace(0, sc.h, ny + 1).round().astype(int)
    lon = lambda x: round(sc.west + x / sc.w * (sc.east - sc.west), 6)
    lat = lambda y: round(sc.north - y / sc.h * (sc.north - sc.south), 6)
    out = []
    for r in range(ny):
        for c in range(nx):
            s = np.s_[ys[r] : ys[r + 1], xs[c] : xs[c + 1]]
            h, n = hit[s], hit[s].size
            share = float(h.mean())
            q = {
                "id": f"{chr(65 + r)}{c + 1}",
                "row": r,
                "col": c,
                "share": round(share, 3),
                "level": level(share),
                "ha": round(n * ha, 1),
                "hit_ha": round(float(h.sum()) * ha, 1),
                "box": [lon(xs[c]), lat(ys[r + 1]), lon(xs[c + 1]), lat(ys[r])],
            }
            if h.any():  # the middle of the damage, not the middle of the square
                yy, xx = np.nonzero(h)
                q["at"] = [lon(xs[c] + float(np.median(xx))), lat(ys[r] + float(np.median(yy)))]
            for k in ("wet", "lost"):
                if k in L:
                    q[f"{k}_ha"] = round(float(L[k][s].sum()) * ha, 1)
            if land is not None:
                q["homes_ha"] = round(float((h & (land[s] == 1)).sum()) * ha, 2)
            out.append(q)
    return out


def first_stops(cells: list[dict], most=5) -> list[dict]:
    """The worst squares, but not five neighbours of the same patch."""
    out = []
    for q in sorted(cells, key=lambda q: (-q["hit_ha"], q["id"])):
        if len(out) == most or q["level"] == "calm":
            break
        if all(max(abs(q["row"] - o["row"]), abs(q["col"] - o["col"])) > 1 for o in out):
            out.append(q)
    return out


def village_rows(sc: Scene, hit: np.ndarray, L: dict, ha: float, most=12) -> list[dict]:
    """How much of each real village inside the box was hit."""
    b, out = (sc.west, sc.south, sc.east, sc.north), []
    frame = box(*b)
    for st in villages.STATES:
        if not villages.has(st):
            continue
        q = "SELECT id FROM v WHERE w<=? AND e>=? AND s<=? AND n>=?"
        for (i,) in villages.db(st).execute(q, (b[2], b[0], b[3], b[1])).fetchall():
            v = villages.get(f"{st}-{i}")
            shp = villages.shape_of(v)
            inside = shp.intersection(frame).area / shp.area if shp.area else 0
            m = np.zeros((sc.h, sc.w), np.uint8)
            for ring in v["rings"]:
                if len(ring) > 3 and Polygon(ring).is_valid:
                    cv2.fillPoly(m, [np.rint(sc.to_px(ring)).astype(np.int32)], 1)
            m = m.astype(bool)
            seen = float(m.sum()) * ha
            if seen < 5:
                continue
            row = {
                "id": v["id"],
                "name": v["name"],
                "taluka": villages.local(v["taluka"]),
                "seen": round(min(1, inside), 2),
                "ha": round(seen),
                "share": round(float(hit[m].mean()), 3),
                "hit_ha": round(float(hit[m].sum()) * ha, 1),
            }
            row["level"] = level(row["share"])
            for k in ("wet", "lost"):
                if k in L:
                    row[f"{k}_ha"] = round(float(L[k][m].sum()) * ha, 1)
            out.append(row)
    return sorted(out, key=lambda r: (-r["hit_ha"], r["name"]))[:most]


def n(x: float) -> str:
    return f"{x:,.0f}" if x >= 10 else f"{x:.1f}"


def explain(sc: Scene) -> dict:
    m, L = sc.meta, layers(sc)
    ha = sc.mx * sc.my / 1e4
    H = lambda x: round(float(x.sum()) * ha, 1)
    fire, land = m["kind"] == "fire", land_groups(sc)
    lost = L.get("lost")
    hit = L["burnt"] if fire else L["wet"] | lost if lost is not None else L["wet"]
    total = round(sc.w * sc.h * ha)
    out = {
        "kind": m["kind"],
        "total_ha": total,
        "hit_ha": H(hit),
        "share": round(float(hit.mean()), 3),
        "level": level(float(hit.mean())),
        "square_m": int(round(max(sc.w * sc.mx, sc.h * sc.my) / ACROSS, -1)),
        "land_from": "ISRO Bhuvan 2015-16" if land is not None else None,
    }
    say = []
    if fire:
        k, big = patches(L["burnt"], ha)
        out["burnt"] = {"ha": H(L["burnt"]), "patches": k, "biggest_ha": big}
        say.append(
            t(
                f"About {n(H(hit))} ha changed the way burnt land does, in {k} separate patches. The biggest is {n(big)} ha.",
                f"सुमारे {n(H(hit))} हेक्टर जमीन जळाल्यासारखी बदलली, {k} वेगवेगळ्या तुकड्यांत. सर्वात मोठा तुकडा {n(big)} हेक्टर आहे.",
                f"करीब {n(H(hit))} हेक्टेयर ज़मीन जली हुई जैसी बदली, {k} अलग टुकड़ों में। सबसे बड़ा टुकड़ा {n(big)} हेक्टेयर है।",
            )
        )
    else:
        wet = L["wet"]
        runs = [float(sc.newly_wet(m["radar_after"], a, b).sum()) * ha for a in (-15, -14, -13) for b in (2, 3, 4)]
        k, big = patches(wet, ha)
        out["water"] = {
            "ha": H(wet),
            "low_ha": round(min(runs), 1),
            "high_ha": round(max(runs), 1),
            "patches": k,
            "biggest_ha": big,
            "over_time": [
                {"date": d, "ha": H(clean(sc.newly_wet(d), sc))} for d in sc.dates("radar") if d != m["radar_before"]
            ],
        }
        if H(wet) < 0.01 * total:
            say.append(
                t(
                    "The radar saw almost no new water in this box on that day.",
                    "त्या दिवशी रडारला या चौकटीत जवळजवळ नवीन पाणी दिसले नाही.",
                    "उस दिन रडार को इस चौखट में लगभग कोई नया पानी नहीं दिखा।",
                )
            )
        else:
            say.append(
                t(
                    f"{n(H(wet))} ha were newly under water, in {k} patches. The biggest is {n(big)} ha.",
                    f"{n(H(wet))} हेक्टर नव्याने पाण्याखाली, {k} तुकड्यांत. सर्वात मोठा {n(big)} हेक्टर.",
                    f"{n(H(wet))} हेक्टेयर नए पानी के नीचे, {k} टुकड़ों में। सबसे बड़ा {n(big)} हेक्टेयर।",
                )
            )
        ot = out["water"]["over_time"]
        if len(ot) > 1 and max(x["ha"] for x in ot) >= 0.01 * total:
            top, end = max(ot, key=lambda x: x["ha"]), ot[-1]
            if end["ha"] < 0.7 * top["ha"]:
                pc = round(100 * (1 - end["ha"] / top["ha"]))
                say.append(
                    t(
                        f"By the last radar picture {pc}% of the water had drained away.",
                        f"शेवटच्या रडार चित्रापर्यंत {pc}% पाणी ओसरले होते.",
                        f"आख़िरी रडार तस्वीर तक {pc}% पानी उतर चुका था।",
                    )
                )
        if lost is not None:
            stood, both = H(L["stood"]), H(lost & wet)
            a, b, c = sc.ndvi(m["crop_before"]), sc.ndvi(m["crop_after"]), L["clear"]
            out["crop"] = {
                "clear": round(float(c.mean()), 2),
                "stood_ha": stood,
                "lost_ha": H(lost),
                "badly_ha": H(L["badly"]),
                "lost_wet_ha": both,
                "lost_dry_ha": round(H(lost) - both, 1),
                "wet_green_ha": H(L["stood"] & wet & ~lost),
                "greener_ha": H(L["greener"]),
                "before": round(float(a[c].mean()), 2) if c.any() else None,
                "after": round(float(b[c].mean()), 2) if c.any() else None,
                "bands": [
                    {
                        "key": key,
                        "name": name,
                        "before_ha": H(c & (a >= lo) & (a < hi)),
                        "after_ha": H(c & (b >= lo) & (b < hi)),
                    }
                    for key, name, lo, hi in BANDS
                ],
            }
            if stood:
                if H(lost) < 0.5:
                    say.append(
                        t(
                            f"{n(stood)} ha had a standing crop before, and almost all of it kept its greenness.",
                            f"आधी {n(stood)} हेक्टरवर उभे पीक होते आणि जवळजवळ सर्व हिरवे राहिले.",
                            f"पहले {n(stood)} हेक्टेयर पर खड़ी फ़सल थी और लगभग पूरी हरी रही।",
                        )
                    )
                else:
                    share = round(100 * H(lost) / stood)
                    say.append(
                        t(
                            f"{n(stood)} ha had a standing crop before. {n(H(lost))} ha of it ({share}%) lost its greenness.",
                            f"आधी {n(stood)} हेक्टरवर उभे पीक होते. त्यातील {n(H(lost))} हेक्टरचा ({share}%) हिरवेपणा गेला.",
                            f"पहले {n(stood)} हेक्टेयर पर खड़ी फ़सल थी। उसमें से {n(H(lost))} हेक्टेयर ({share}%) की हरियाली चली गई।",
                        )
                    )
            if H(lost) >= 1:
                pc = round(100 * both / H(lost))
                say.append(
                    t(
                        f"New water covered {pc}% of that loss. The rest may be harvest, hail or water that drained early, so ask on the ground.",
                        f"त्यापैकी {pc}% भागावर नवीन पाणी होते. बाकी कापणी, गारपीट किंवा लवकर ओसरलेले पाणी असू शकते, म्हणून प्रत्यक्ष विचारा.",
                        f"उसमें से {pc}% हिस्से पर नया पानी था। बाकी कटाई, ओले या जल्दी उतरा पानी हो सकता है, इसलिए मौके पर पूछें।",
                    )
                )
            elif out["crop"]["greener_ha"] >= 0.03 * total:
                say.append(
                    t(
                        f"{n(out['crop']['greener_ha'])} ha became greener: crops here were still growing.",
                        f"{n(out['crop']['greener_ha'])} हेक्टर अधिक हिरवे झाले: येथील पीक वाढत होते.",
                        f"{n(out['crop']['greener_ha'])} हेक्टेयर ज़्यादा हरा हुआ: यहाँ फ़सल बढ़ रही थी।",
                    )
                )
    if land is not None:
        out["land"] = [
            {"key": k, "name": LAND[k], "ha": H(land == i), "hit_ha": H(hit & (land == i))}
            for i, k in enumerate(LEGEND)
            if H(land == i) >= 0.5
        ]
        homes = next((x["hit_ha"] for x in out["land"] if x["key"] == "homes"), 0)
        if homes >= 0.5:
            say.append(
                t(
                    f"{n(homes)} ha of houses and roads were touched. Check people before fields.",
                    f"{n(homes)} हेक्टर घरे आणि रस्त्यांना फटका बसला. शेतांआधी लोकांची विचारपूस करा.",
                    f"{n(homes)} हेक्टेयर घर और सड़कें चपेट में आईं। खेतों से पहले लोगों का हाल पूछें।",
                )
            )
    cells = squares(sc, hit, L, land, ha)
    out["villages"] = village_rows(sc, hit, L, ha)
    out["stops"] = [
        q | {"village": (villages.at(*q["at"]) or {}).get("name") if out["villages"] else None}
        for q in first_stops(cells)
    ]
    out["cells"] = cells
    word = {
        "severe": t("Heavy damage signs", "मोठ्या नुकसानीची चिन्हे", "भारी नुकसान के निशान"),
        "clear": t("Clear damage signs", "नुकसानीची स्पष्ट चिन्हे", "नुकसान के साफ़ निशान"),
        "slight": t("Damage in a few spots", "काही ठिकाणी नुकसान", "कुछ जगहों पर नुकसान"),
        "calm": t("Almost no damage signs", "नुकसानीची चिन्हे जवळजवळ नाहीत", "नुकसान के निशान लगभग नहीं"),
    }
    out["headline"], out["findings"] = word[out["level"]], say
    return out
