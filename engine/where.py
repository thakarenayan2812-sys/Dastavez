"""Where a field is, in words a villager uses: from the houses, from the river, and from their own field.

Houses and river come from the ISRO Bhuvan land-use picture, so the landmarks are real. Nothing here says whose field it is.
"""

from __future__ import annotations

import functools
import math

import cv2
import numpy as np
import shapely.geometry as sg
from shapely.ops import nearest_points

from . import texts, villages
from .satellite import LAND_USE, scene

t = texts.t
# eight sides, clockwise from north. The sun helps people who do not use the words east and west.
SIDES = [
    t("north", "उत्तरेला", "उत्तर में"),
    t("north-east", "ईशान्येला", "उत्तर-पूर्व में"),
    t("east", "पूर्वेला", "पूर्व में"),
    t("south-east", "आग्नेयेला", "दक्षिण-पूर्व में"),
    t("south", "दक्षिणेला", "दक्षिण में"),
    t("south-west", "नैऋत्येला", "दक्षिण-पश्चिम में"),
    t("west", "पश्चिमेला", "पश्चिम में"),
    t("north-west", "वायव्येला", "उत्तर-पश्चिम में"),
]
SUN = {
    1: t(", on the sunrise side", ", सूर्य उगवतो त्या बाजूला", ", सूरज उगने की तरफ़"),
    2: t(", where the sun rises", ", जिकडे सूर्य उगवतो", ", जिधर सूरज उगता है"),
    3: t(", on the sunrise side", ", सूर्य उगवतो त्या बाजूला", ", सूरज उगने की तरफ़"),
    5: t(", on the sunset side", ", सूर्य मावळतो त्या बाजूला", ", सूरज डूबने की तरफ़"),
    6: t(", where the sun sets", ", जिकडे सूर्य मावळतो", ", जिधर सूरज डूबता है"),
    7: t(", on the sunset side", ", सूर्य मावळतो त्या बाजूला", ", सूरज डूबने की तरफ़"),
}
NEAR_M, RIVER_MOST_M, ACRE = 50, 1500, 2.471


class Ground:
    """Longitude and latitude as metres around one point."""

    def __init__(self, lon, lat):
        self.o, self.kx, self.ky = (lon, lat), 111320 * math.cos(math.radians(lat)), 110600

    def m(self, p):
        return (p[0] - self.o[0]) * self.kx, (p[1] - self.o[1]) * self.ky

    def deg(self, p):
        return [round(p[0] / self.kx + self.o[0], 6), round(p[1] / self.ky + self.o[1], 6)]

    def poly(self, ring):
        return sg.Polygon([self.m(p) for p in ring])


def side(a, b) -> int:
    """Which of the eight sides b lies on, seen from a."""
    return round(math.degrees(math.atan2(b.x - a.x, b.y - a.y)) / 45) % 8


def far(m: float) -> dict:
    if m < 975:
        n = max(10, round(m / 10) * 10 if m < 100 else round(m / 50) * 50)
        return t(f"{n} m", f"{n} मीटर", f"{n} मीटर")
    n = f"{m / 1000:.1f}".removesuffix(".0")
    return t(f"{n} km", f"{n} किलोमीटर", f"{n} किलोमीटर")


@functools.lru_cache(maxsize=64)
def landmarks(key: str) -> dict:
    """Groups of houses and pieces of river in one picture, as outlines in longitude and latitude, biggest first."""
    sc, out = scene(key), {"village": [], "river": []}
    f = sc.folder / "landuse_bhuvan.png"
    if not f.exists():
        return out
    a = cv2.cvtColor(cv2.imread(str(f)), cv2.COLOR_BGR2RGB).astype(int)
    for rgb, name in LAND_USE.items():
        if name not in out:
            continue
        m = (np.abs(a - np.array(rgb)).sum(2) < 60).astype(np.uint8)
        for c in sorted(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea)[::-1]:
            if cv2.contourArea(c) * sc.mx * sc.my < 8000 or len(c) < 3:  # specks under 0.8 ha say nothing
                break
            p = cv2.approxPolyDP(c, 1.5, True)[:, 0]
            if len(p) > 2:
                out[name].append(
                    [
                        [sc.west + x / sc.w * (sc.east - sc.west), sc.north - y / sc.h * (sc.north - sc.south)]
                        for x, y in p
                    ]
                )
    return out


def _biggest(g: Ground, rings, inside=None):
    for r in rings:
        p = g.poly(r).buffer(0)
        if not p.is_empty and (inside is None or p.representative_point().within(inside)):
            return p
    return None


def describe(ring, key: str, edge=None, own=None, fields=(), real=False, name=None) -> dict:
    """lines: short sentences to show and read aloud. The points are for the picture.

    own: the witness's own field. fields: all plots, to count those in between. name: turns a village into its three names.
    """
    c = sg.Polygon(ring).centroid
    g = Ground(c.x, c.y)
    me, mid = g.poly(ring), sg.Point(0, 0)
    marks = landmarks(key)
    whole = (
        sg.MultiPolygon([p for r in edge if len(r) > 3 and (p := g.poly(r).buffer(0)).geom_type == "Polygon"])
        if edge
        else None
    )
    lines, points = [], {"houses": None, "river": None}
    houses = _biggest(g, marks["village"], whole.buffer(150) if whole else None)
    start = houses.centroid if houses else whole.centroid if whole else None
    if start is not None:
        points["houses"] = g.deg((start.x, start.y))
        k = side(start, mid)
        d = me.distance(houses if houses else start)
        s, sun = SIDES[k], SUN.get(k, texts.same(""))
        a = t("the village houses", "गावातील घरांपासून", "गाँव के घरों से")
        if not houses:
            a = t("the middle of the village", "गावाच्या मध्यापासून", "गाँव के बीच से")
        if houses and d < NEAR_M:
            lines.append(
                t(
                    f"This field is right next to the village houses, to the {s['en']}{sun['en']}.",
                    f"हे शेत गावातील घरांना लागून {s['mr']} आहे{sun['mr']}.",
                    f"यह खेत गाँव के घरों से लगा हुआ {s['hi']} है{sun['hi']}।",
                )
            )
        else:
            n, w = far(d), max(1, round(d / 75))
            lines.append(
                t(
                    f"This field is about {n['en']} {s['en']} of {a['en']}{sun['en']}. On foot, about {w} minute{'' if w == 1 else 's'}.",
                    f"हे शेत {a['mr']} सुमारे {n['mr']} {s['mr']} आहे{sun['mr']}. चालत सुमारे {w} मिनिट{'' if w == 1 else 'े'}.",
                    f"यह खेत {a['hi']} लगभग {n['hi']} {s['hi']} है{sun['hi']}। पैदल लगभग {w} मिनट।",
                )
            )
    river = min((g.poly(r).buffer(0) for r in marks["river"]), key=me.distance, default=None)
    if river is not None and (d := me.distance(river)) <= RIVER_MOST_M:
        q = nearest_points(mid, river)[1]
        points["river"] = g.deg((q.x, q.y))
        s, n = SIDES[side(mid, q)], far(d)
        if d < NEAR_M:
            lines.append(t("The river runs beside it.", "नदी या शेताला लागून आहे.", "नदी इस खेत से लगकर बहती है।"))
        else:
            lines.append(
                t(
                    f"The river is about {n['en']} {s['en']} of it.",
                    f"या शेतापासून नदी सुमारे {n['mr']} {s['mr']} आहे.",
                    f"इस खेत से नदी लगभग {n['hi']} {s['hi']} है।",
                )
            )
    if whole and real and (v := _beyond(g, mid, whole)):
        v = name(v) if name else texts.same(v["name"])
        lines.append(
            t(
                f"It is on the side of {v['en']} village.",
                f"ते {v['mr']} गावाच्या बाजूला आहे.",
                f"यह {v['hi']} गाँव की तरफ़ है।",
            )
        )
    a = f"{me.area / 1e4 * ACRE:.1f}".removesuffix(".0")
    lines.append(t(f"Its size is about {a} acres.", f"त्याचे क्षेत्र सुमारे {a} एकर आहे.", f"इसका आकार लगभग {a} एकड़ है।"))
    mine = None
    if own:
        o = g.poly(own)
        s, d = SIDES[side(o.centroid, mid)], o.distance(me)
        way = sg.LineString([o.centroid, mid])
        between = sum(
            way.intersection(p).length > 8
            for r in fields
            if r != ring and r != own and (p := g.poly(r)).is_valid and p.distance(way) == 0
        )
        n = far(d)
        if d < NEAR_M and not between:
            mine = t(
                f"It is right next to your own field, to the {s['en']}.",
                f"ते तुमच्या स्वतःच्या शेताला लागून {s['mr']} आहे.",
                f"यह आपके अपने खेत से लगा हुआ {s['hi']} है।",
            )
        elif 0 < between <= 6:
            mine = t(
                f"From your own field, go {s['en']}. There {'is 1 field' if between == 1 else f'are {between} fields'} in between, about {n['en']}.",
                f"तुमच्या स्वतःच्या शेतापासून ते {s['mr']} आहे. मध्ये {between} शेत{'' if between == 1 else 'े'} आहे{'' if between == 1 else 'त'}, सुमारे {n['mr']}.",
                f"आपके अपने खेत से यह {s['hi']} है। बीच में {between} खेत {'है' if between == 1 else 'हैं'}, लगभग {n['hi']}।",
            )
        else:
            mine = t(
                f"From your own field, it is about {n['en']} {s['en']}.",
                f"तुमच्या स्वतःच्या शेतापासून ते सुमारे {n['mr']} {s['mr']} आहे.",
                f"आपके अपने खेत से यह लगभग {n['hi']} {s['hi']} है।",
            )
        lines.insert(0, mine)
    return {"lines": lines, "own": own, **points}


def _beyond(g: Ground, mid, whole):
    """The neighbouring village, when the field is close to that side of its own village."""
    q = nearest_points(mid, whole.boundary)[1]
    d = mid.distance(q)
    if d < 1 or d > 0.35 * math.sqrt(whole.area):
        return None
    k = (d + 200) / d
    lon, lat = g.deg((q.x * k, q.y * k))
    return villages.at(lon, lat)
