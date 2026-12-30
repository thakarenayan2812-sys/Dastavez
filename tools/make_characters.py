"""Cuts the DrawKit "Ecology & Environment" illustrations into people, plants and moving parts, in the Dastavez colours.

    python tools/make_characters.py path/to/0088-nature-ecology-illustrations.zip

The zip is only read, never unpacked. Shapes are named by their number in the drawing (0 is the first one).
Every figure becomes one small script file with its parts as SVG text, which Figure.jsx shows as pictures.
Figures of the public website are named site*, so they stay out of the list of files kept on phones."""

import json
import math
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
APP, SITE = ROOT / "web/src/figures", ROOT / "web/src/site/figures"

# the colours of the drawings, and what they become: the teal of the app, and the clay and sand that a river leaves
INK, DEEP, TEAL, LEAF, PALE = "#0c2a33", "#123f4b", "#2b7181", "#63a9ab", "#c3e4e6"
SAND, CLAY, PAPER, BARK, SKIN = "#f1cf9a", "#dd7f45", "#fbf4ea", "#6b3524", "#b06f47"
COLOURS = {
    "#353519": DEEP,
    "#2b3d0a": INK,
    "#666538": TEAL,
    "#bab653": LEAF,
    "#e9cf81": SAND,
    "#e9cc79": SAND,
    "#f98638": CLAY,
    "#f9822b": CLAY,
    "#deb8fc": PALE,
    "#e2b2ff": PALE,
    "#f4ece5": PAPER,
    "#ad4d4d": BARK,
    "#ffaa9f": SKIN,
}
HAIR = "#2e1a17"


# ---- reading the shapes ----


def numbers(text):
    return [float(n) for n in re.findall(r"-?(?:\d+\.\d*|\.\d+|\d+)(?:e-?\d+)?", text)]


def curves(d):
    """The path as absolute steps: ('M', x, y), ('L', x, y), ('C', x1, y1, x2, y2, x, y), ('Z',)."""
    out, x, y, x0, y0, last, was = [], 0, 0, 0, 0, None, ""
    size = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "S": 4, "Q": 4, "T": 2, "A": 7}
    for c, args in re.findall(r"([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)", d):
        C, rel, n = c.upper(), c.islower(), numbers(args)
        if C == "Z":
            out.append(("Z",))
            x, y, was = x0, y0, "Z"
            continue
        if C == "A":
            n = arc_numbers(args)
        for i in range(0, len(n), size[C]):
            a = n[i : i + size[C]]
            bx, by = (x, y) if rel else (0, 0)
            if C == "M":
                x, y = a[0] + bx, a[1] + by
                out.append(("M" if i == 0 else "L", x, y))
                if i == 0:
                    x0, y0 = x, y
            elif C in "LHV":
                x, y = (a[0] + bx if C != "V" else x), (a[-1] + by if C != "H" else y)
                out.append(("L", x, y))
            elif C in "CS":
                if C == "C":
                    x1, y1, a = a[0] + bx, a[1] + by, a[2:]
                else:
                    x1, y1 = (2 * x - last[0], 2 * y - last[1]) if was in ("C", "S") else (x, y)
                last = (a[0] + bx, a[1] + by)
                x, y = a[2] + bx, a[3] + by
                out.append(("C", x1, y1, *last, x, y))
            elif C in "QT":
                if C == "Q":
                    qx, qy, a = a[0] + bx, a[1] + by, a[2:]
                else:
                    qx, qy = (2 * x - last[0], 2 * y - last[1]) if was in ("Q", "T") else (x, y)
                last = (qx, qy)
                ex, ey = a[0] + bx, a[1] + by
                mid = [x + (qx - x) * 2 / 3, y + (qy - y) * 2 / 3, ex + (qx - ex) * 2 / 3, ey + (qy - ey) * 2 / 3]
                out.append(("C", *mid, ex, ey))
                x, y = ex, ey
            elif C == "A":
                ex, ey = a[5] + bx, a[6] + by
                out += arc(x, y, *a[:5], ex, ey)
                x, y = ex, ey
            else:
                raise SystemExit(f"this drawing uses {c}, which the tool does not know")
            was = C
    return out


def arc_numbers(text):
    """In an arc the two flags may stand without a space, as in "0,0,1-5,3"."""
    n, out = r"\s*,?\s*(-?(?:\d+\.\d*|\.\d+|\d+))", []
    for m in re.finditer(n * 3 + r"\s*,?\s*([01])\s*,?\s*([01])" + n * 2, text):
        out += [float(g) for g in m.groups()]
    return out


def arc(x, y, rx, ry, turn, large, sweep, ex, ey):
    if not rx or not ry:
        return [("L", ex, ey)]
    p = math.radians(turn)
    c, s = math.cos(p), math.sin(p)
    dx, dy = (x - ex) / 2, (y - ey) / 2
    u, v = c * dx + s * dy, -s * dx + c * dy
    grow = max(1, math.sqrt((u / rx) ** 2 + (v / ry) ** 2))
    rx, ry = rx * grow, ry * grow
    under = (rx * v) ** 2 + (ry * u) ** 2
    k = math.sqrt(max(0, ((rx * ry) ** 2 - under) / under)) * (-1 if large == sweep else 1) if under else 0
    cu, cv = k * rx * v / ry, -k * ry * u / rx
    cx, cy = c * cu - s * cv + (x + ex) / 2, s * cu + c * cv + (y + ey) / 2
    a0 = math.atan2((v - cv) / ry, (u - cu) / rx)
    da = math.atan2((-v - cv) / ry, (-u - cu) / rx) - a0
    da += 2 * math.pi if sweep and da < 0 else -2 * math.pi if not sweep and da > 0 else 0
    n, out = max(1, math.ceil(abs(da) / (math.pi / 2) - 1e-6)), []
    step = da / n
    t = 4 / 3 * math.tan(step / 4)

    def at(a, b, sign):
        px, py = rx * (math.cos(a) - sign * b * math.sin(a)), ry * (math.sin(a) + sign * b * math.cos(a))
        return c * px - s * py + cx, s * px + c * py + cy

    for i in range(n):
        a, b = a0 + i * step, a0 + (i + 1) * step
        out.append(("C", *at(a, t, 1), *at(b, t, -1), *at(b, 0, 1)))
    out[-1] = (*out[-1][:5], ex, ey)
    return out


def box(steps):
    xs, ys, x, y = [], [], 0, 0
    for s in steps:
        if s[0] == "Z":
            continue
        if s[0] == "C":
            for i in range(1, 12):
                t = i / 12
                k = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t**3]
                xs.append(k[0] * x + k[1] * s[1] + k[2] * s[3] + k[3] * s[5])
                ys.append(k[0] * y + k[1] * s[2] + k[2] * s[4] + k[3] * s[6])
        x, y = s[-2:]
        xs.append(x)
        ys.append(y)
    return min(xs), min(ys), max(xs), max(ys)


def write(steps):
    """Short text again: one decimal, each step counted from the rounded end of the one before."""

    def f(v):
        s = (
            f"{v:.1f}".rstrip("0").rstrip(".").replace("0.", ".", 1)
            if abs(v) < 1
            else f"{v:.1f}".rstrip("0").rstrip(".")
        )
        return "0" if s in ("", "-", "-0", ".") else s

    out, x, y, x0, y0 = "", 0.0, 0.0, 0.0, 0.0
    for s in steps:
        if s[0] == "Z":
            out += "z"
            x, y = x0, y0
            continue
        r = [round(v, 1) for v in s[1:]]
        if s[0] == "M":
            out += f"M{f(r[0])} {f(r[1])}"
            x0, y0 = r
        else:
            rel = [f(v - (y if i % 2 else x)) for i, v in enumerate(r)]
            out += s[0].lower() + "".join(v if i == 0 or v[0] == "-" else " " + v for i, v in enumerate(rel))
        x, y = r[-2:]
    return out


def shapes(svg):
    """Every shape in the order it is drawn: its steps, colour, and the shape that cuts it, if any."""
    if "<!DOCTYPE" in svg or "<!ENTITY" in svg:
        raise SystemExit("not a plain drawing")
    top = ElementTree.fromstring(svg)
    tag = lambda e: e.tag.split("}")[-1]  # noqa: E731
    css = "".join(e.text or "" for e in top.iter() if tag(e) == "style")
    fills = dict(re.findall(r"\.(cls-\d+)\{[^}]*?fill:\s*([^;}]+)", css))
    cut = dict(re.findall(r"\.(cls-\d+)\{[^}]*?clip-path:\s*url\(#([^)]+)\)", css))

    def steps(e):
        g = {k: float(v) for k, v in e.attrib.items() if re.fullmatch(r"-?[\d.]+", v)}
        kind = tag(e)
        if kind == "path":
            return curves(e.get("d"))
        if kind == "polygon":
            n = numbers(e.get("points"))
            return [("L" if i else "M", n[i], n[i + 1]) for i in range(0, len(n), 2)] + [("Z",)]
        if kind == "rect":
            x, y, w, h = g.get("x", 0), g.get("y", 0), g["width"], g["height"]
            return [("M", x, y), ("L", x + w, y), ("L", x + w, y + h), ("L", x, y + h), ("Z",)]
        rx, ry = g.get("r") or g["rx"], g.get("r") or g["ry"]
        return curves(f"M{g['cx'] - rx} {g['cy']}a{rx} {ry} 0 1 0 {2 * rx} 0a{rx} {ry} 0 1 0 {-2 * rx} 0z")

    clips, out = {}, []

    def walk(e, by):
        kind = tag(e)
        if kind == "clipPath":
            clips[e.get("id")] = [steps(c) for c in e]
            return
        if kind in ("path", "polygon", "rect", "circle", "ellipse"):
            s = steps(e)
            m = re.fullmatch(r"rotate\((.+)\)", e.get("transform") or "")
            if m:
                a, cx, cy = (*numbers(m[1]), 0, 0)[:3]
                c, n = math.cos(math.radians(a)), math.sin(math.radians(a))
                turn = lambda x, y: (cx + c * (x - cx) - n * (y - cy), cy + n * (x - cx) + c * (y - cy))  # noqa: E731
                s = [(q[0], *(v for i in range(1, len(q), 2) for v in turn(q[i], q[i + 1]))) for q in s]
            elif e.get("transform"):
                s = move(s, e.get("transform"))
            out.append((s, fills.get(e.get("class"), "#000").strip().lower(), by))
            return
        for c in e:
            walk(c, cut.get(e.get("class"), by))

    walk(top, None)
    return out, clips


def move(s, text):
    """`translate(a b) rotate(c)`, the only other placing in these drawings."""
    for name, args in reversed(re.findall(r"(\w+)\(([^)]*)\)", text)):
        n = numbers(args)
        if name == "translate":
            go = lambda x, y: (x + n[0], y + (n[1] if len(n) > 1 else 0))  # noqa: E731,B023
        elif name == "rotate":
            c, k = math.cos(math.radians(n[0])), math.sin(math.radians(n[0]))
            px, py = (n[1], n[2]) if len(n) > 2 else (0, 0)
            go = lambda x, y: (px + c * (x - px) - k * (y - py), py + k * (x - px) + c * (y - py))  # noqa: E731,B023
        elif name == "scale":
            go = lambda x, y: (x * n[0], y * n[-1])  # noqa: E731,B023
        else:
            raise SystemExit(f"this drawing is placed with {name}, which the tool does not know")
        s = [(q[0], *(v for i in range(1, len(q), 2) for v in go(q[i], q[i + 1]))) for q in s]
    return s


# ---- the figures ----


def many(text):
    """'1-3 7' gives [1, 2, 3, 7]."""
    out = []
    for w in text.split():
        a, _, b = w.partition("-")
        out += range(int(a), int(b or a) + 1)
    return out


def circle(x, y, r):
    return curves(f"M{x - r} {y}a{r} {r} 0 1 0 {2 * r} 0a{r} {r} 0 1 0 {-2 * r} 0z")


def block(x, y, w, h, r):
    return curves(
        f"M{x + r} {y}h{w - 2 * r}a{r} {r} 0 0 1 {r} {r}v{h - 2 * r}a{r} {r} 0 0 1 {-r} {r}h{2 * r - w}"
        f"a{r} {r} 0 0 1 {-r} {-r}v{2 * r - h}a{r} {r} 0 0 1 {r} {-r}z"
    )


def wheel(x, y, r):
    """The bicycle's wheel, drawn round so that it can turn. The page squeezes it to the oval of the drawing."""
    bar = 5
    ring = circle(x, y, r) + circle(x, y, r - bar)[::1]
    out = [(ring, TEAL)]
    for i in range(4):
        a = math.pi * i / 4 + 0.2
        dx, dy = math.cos(a) * (r - 2), math.sin(a) * (r - 2)
        nx, ny = -math.sin(a) * bar / 2.4, math.cos(a) * bar / 2.4
        out.append(
            (
                [
                    ("M", x + dx + nx, y + dy + ny),
                    ("L", x - dx + nx, y - dy + ny),
                    ("L", x - dx - nx, y - dy - ny),
                    ("L", x + dx - nx, y + dy - ny),
                    ("Z",),
                ],
                TEAL,
            )
        )
    return out + [(circle(x, y, 13), CLAY)]


def drop(x, y, k=1):
    return curves(
        f"M{x} {y}c{4 * k} {8 * k} {9 * k} {14 * k} {9 * k} {20 * k}a{9 * k} {9 * k} 0 0 1 {-18 * k} 0c0 {-6 * k} {5 * k} {-12 * k} {9 * k} {-20 * k}z"
    )


# name: (drawing, where it goes, parts). A part: shape numbers, how it moves, the point it moves around, then
# changes: hair, skin or a shape in another colour, and shapes of our own that go behind ('under') or in front ('over').
STILL = None
FIGURES = {
    # used by the app itself and by the website
    "farmer": (
        3,
        APP,
        [
            ("36-38 45 56 57 59 64 65 73 74 77-84 58", STILL, STILL, {"hair": "84"}),
            ("60 61 62 63 100-102 66-72", "rock", (352, 598), {}),
        ],
    ),
    "gardener": (
        3,
        APP,
        [
            (
                "35 75 39-44 46-48 53-55 76 49-52 85-87",
                STILL,
                STILL,
                {"hair": "39-41 76", "skin": "#8f5636", "paint": {"42": TEAL, "86 87": INK}},
            ),
            ("88 106 107", "sway", (460, 868), {}),
            ("93 108 109", "sway", (601, 868), {}),
        ],
    ),
    "sun": (3, APP, [("0", "spin", (534.5, 216.5), {}), ("16", STILL, STILL, {})]),
    "tree": (3, APP, [("2-7 28-30 89-92", "sway", (710, 845), {})]),
    "vine": (
        3,
        APP,
        [
            ("1 14 24 25 27 97 103 34 96", STILL, STILL, {}),
            ("98 99", "sway", (268, 345), {}),
            ("31 32", "sway", (212, 560), {}),
        ],
    ),
    "reader": (
        10,
        APP,
        [
            ("82 84-87 89-93", STILL, STILL, {"hair": "93"}),
            ("88 94 95-102", "rock", (650, 640), {}),
        ],
    ),
    # only on the website
    "siteBush": (3, SITE, [("8 10-12", "sway", (790, 860), {})]),
    "looker": (
        10,
        APP,
        [
            ("37-44 46 51-57 67-69", STILL, STILL, {"hair": "37 38 57", "skin": "#9c5f3d"}),
            ("45 47-50", "look", (300, 354), {"skin": "#9c5f3d", "paint": {"45": CLAY}}),
        ],
    ),
    "siteDaisy": (10, SITE, [("21-24", STILL, STILL, {}), ("25 26", "sway", (504, 420), {})]),
    "siteBloom": (10, SITE, [("27-30", STILL, STILL, {}), ("31 32", "sway", (715, 300), {})]),
    "siteMushroom": (10, SITE, [("16-19", "sway", (560, 630), {})]),
    "siteNeighbours": (
        2,
        SITE,
        [
            ("3 4 20 16 26 5 21", STILL, STILL, {}),
            (
                "1 2 18 19 51 54 57 78 79 80-83 53 123 84-87 109",
                STILL,
                STILL,
                {"hair": "18 19 83", "skin": "#a9683f"},
            ),
            ("97 125-127", "sway", (288, 540), {}),
            ("58 56 76 77 59-72 88-93 95 96", STILL, STILL, {"hair": "96", "skin": "#8f5636"}),
            ("37 38 39", "wave", (357, 352), {"under": [(circle(357, 350, 23), SKIN)]}),
            ("0 21 22 23 40 105 27-35 73-75 98-104", STILL, STILL, {"hair": "98 99 101", "out": "21"}),
        ],
    ),
    "siteAunty": (
        2,
        SITE,
        [
            ("37 38 39", "wave", (357, 352), {"under": [(circle(357, 350, 23), SKIN)]}),
            ("0 22 23 40 105 27-35 73-75 98-104", STILL, STILL, {"hair": "98 99 101"}),
        ],
    ),
    "siteGirl": (
        2,
        SITE,
        [
            ("1 2 18 19 51 54 57 78 79 80-83 53 123 84-87 109", STILL, STILL, {"hair": "18 19 83", "skin": "#a9683f"}),
            ("97 125-127", "sway", (288, 540), {}),
        ],
    ),
    "siteCyclist": (
        1,
        SITE,
        [
            ("", "wheel", (333, 765), {"own": wheel(333, 765, 157)}),
            ("", "wheel", (612, 763), {"own": wheel(612, 763, 157)}),
            ("100-109", "spin", (446.5, 172.5), {}),
            (
                "40 23 0 8 29 14 37 41 26 27 30 111 112 51 52 25 31-36 42-50 53-59",
                STILL,
                STILL,
                {"hair": "46", "skin": "#a9683f"},
            ),
        ],
    ),
    "siteWaterer": (
        5,
        SITE,
        [
            (
                "",
                "drip",
                (214, 660),
                {"own": [(drop(212, 662), LEAF), (drop(232, 690, 0.8), PALE), (drop(204, 716, 0.7), LEAF)]},
            ),
            ("63 75 76 78 81 61 64 65 67 69-71 66", STILL, STILL, {"hair": "65 67", "skin": "#a9683f", "out": "66"}),
            ("68 79 80 77 72-74", "pour", (330, 642), {"skin": "#a9683f"}),
            ("82 83", STILL, STILL, {}),
        ],
    ),
    "siteLilac": (
        5,
        SITE,
        [("10-13 16", STILL, STILL, {}), ("14 15", "sway", (240, 470), {}), ("17 18", "sway", (165, 720), {})],
    ),
    "siteMill": (6, SITE, [("10", STILL, STILL, {}), ("25-27 35", "spin", (305.5, 377.5), {})]),
    "siteGlobe": (
        8,
        SITE,
        [
            ("0-3 62-65", "sway", (380, 430), {}),
            ("15-18 66 67 39-44", "sway", (650, 430), {}),
            ("4-8 19-24", "sway", (490, 420), {}),
            ("9-14 25-28 29 30", "sway", (420, 440), {}),
            ("31-35 36-38 50-56 45", "sway", (600, 430), {}),
            ("47-49 53", STILL, STILL, {}),
            ("46 57-61 68-80", STILL, STILL, {}),
            ("81", "drift", (268, 616), {}),
            ("82", "drift", (714, 757), {}),
        ],
    ),
    "siteCloud": (8, SITE, [("81", STILL, STILL, {})]),
    "siteCloudTwo": (8, SITE, [("82", STILL, STILL, {})]),
    "siteJuggler": (
        9,
        SITE,
        [("1-24", STILL, STILL, {"hair": "1", "skin": "#a9683f"})],
    ),
    "siteHome": (
        4,
        SITE,
        [
            ("0-64 67-79", STILL, STILL, {"hair": "1 39", "skin": "#8f5636"}),
            ("65 66", "spin", (486.5, 181.5), {}),
        ],
    ),
}


def main(path):
    with zipfile.ZipFile(path) as z:
        files = {
            int(m[1]): z.read(i).decode("utf-8")
            for i in z.infolist()
            if (m := re.search(r"SVG/[^/]*\((\d+)\)\.svg$", i.filename)) and i.file_size < 200_000
        }
    known, total = {}, 0
    for name, (drawing, folder, parts) in FIGURES.items():
        if drawing not in known:
            known[drawing] = shapes(files[drawing])
        all_shapes, clips = known[drawing]
        made, bounds = [], []
        for ids, how, at, more in parts:
            hair, out = many(more.get("hair", "")), many(more.get("out", ""))
            paint = {i: c for ids_, c in more.get("paint", {}).items() for i in many(ids_)}
            rows = [(s, c, None) for s, c in more.get("own", []) + more.get("under", [])]
            for i in many(ids):
                if i in out:
                    continue
                s, colour, by = all_shapes[i]
                if colour == "none":
                    continue
                if colour not in COLOURS:
                    continue  # two stray specks of another green
                new = COLOURS[colour]
                if new == SKIN:
                    new = more.get("skin", SKIN)
                new = HAIR if i in hair else paint.get(i, new)
                rows.append((s, new, by))
            b = [box(s) if not by else None for s, _, by in rows]
            b = [q for q in b if q]
            x0, y0, x1, y1 = min(q[0] for q in b), min(q[1] for q in b), max(q[2] for q in b), max(q[3] for q in b)
            b = (math.floor(x0) - 1, math.floor(y0) - 1, math.ceil(x1) + 1, math.ceil(y1) + 1)
            cuts = {by for _, _, by in rows if by}
            defs = "".join(
                f'<clipPath id="{k}">' + "".join(f'<path d="{write(s)}"/>' for s in clips[k]) + "</clipPath>"
                for k in sorted(cuts)
            )
            body, last = "", None
            for s, colour, by in rows:
                key = (colour, by)
                if key != last:
                    body += (
                        ("</g>" if last else "")
                        + f'<g fill="{colour}"'
                        + (f' clip-path="url(#{by})"' if by else "")
                        + ">"
                    )
                    last = key
                rule = ' fill-rule="evenodd"' if more.get("own") and len([q for q in s if q[0] == "M"]) > 1 else ""
                body += f'<path{rule} d="{write(s)}"/>'
            svg = (
                f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{b[0]} {b[1]} {b[2] - b[0]} {b[3] - b[1]}" '
                f'width="{b[2] - b[0]}" height="{b[3] - b[1]}">{defs}{body}</g></svg>'
            )
            made.append((b, how, at, svg))
            bounds.append(b)
        X, Y = min(b[0] for b in bounds), min(b[1] for b in bounds)
        W, H = max(b[2] for b in bounds) - X, max(b[3] for b in bounds) - Y
        data = []
        for b, how, at, svg in made:
            w, h = b[2] - b[0], b[3] - b[1]
            part = {"x": b[0] - X, "y": b[1] - Y, "w": w, "h": h}
            if how:
                part |= {"how": how, "at": [round((at[0] - b[0]) / w * 100, 1), round((at[1] - b[1]) / h * 100, 1)]}
            data.append({**part, "svg": svg})
        folder.mkdir(parents=True, exist_ok=True)
        text = (
            f'// Made by tools/make_characters.py from DrawKit "Ecology & Environment", drawing {drawing}. Do not edit by hand.\n'
            f"export default {{ w: {W}, h: {H}, parts: [\n" + "".join(f"  {json.dumps(d)},\n" for d in data) + "] };\n"
        )
        (folder / f"{name}.js").write_text(text, encoding="utf-8", newline="\n")
        total += len(text)
        print(f"{name:16} {W:4} x {H:4}  {len(data)} parts  {len(text) / 1024:5.1f} KB")
    print(f"{len(FIGURES)} figures, {total / 1024:.0f} KB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
