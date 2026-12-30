"""Real village names and boundaries. One small read-only file per state, searched without internet.

Data: DataMeet Indian Village Boundaries, Census 2001 villages, Open Database License (ODbL).
"""

from __future__ import annotations

import functools
import math
import sqlite3
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "data" / "villages"
CREDIT = "Village boundaries: DataMeet, Census 2001, ODbL"
STATES = {
    "MH": "Maharashtra",
    "BR": "Bihar",
    "GA": "Goa",
    "GJ": "Gujarat",
    "KA": "Karnataka",
    "KL": "Kerala",
    "OR": "Odisha",
    "RJ": "Rajasthan",
    "SK": "Sikkim",
}
NEW_NAME = {  # districts that have a new official name since the census
    "Osmanabad": "Dharashiv",
    "Aurangabad": "Chhatrapati Sambhajinagar",
    "Ahmadnagar": "Ahilyanagar",
}
# Local spelling of states, Maharashtra districts and the talukas that come ready: (Marathi, Hindi)
LOCAL = {
    "Maharashtra": ("महाराष्ट्र", "महाराष्ट्र"),
    "Bihar": ("बिहार", "बिहार"),
    "Goa": ("गोवा", "गोवा"),
    "Gujarat": ("गुजरात", "गुजरात"),
    "Karnataka": ("कर्नाटक", "कर्नाटक"),
    "Kerala": ("केरळ", "केरल"),
    "Odisha": ("ओडिशा", "ओडिशा"),
    "Rajasthan": ("राजस्थान", "राजस्थान"),
    "Sikkim": ("सिक्कीम", "सिक्किम"),
    "Ahilyanagar": ("अहिल्यानगर", "अहिल्यानगर"),
    "Akola": ("अकोला", "अकोला"),
    "Amravati": ("अमरावती", "अमरावती"),
    "Beed": ("बीड", "बीड"),
    "Bhandara": ("भंडारा", "भंडारा"),
    "Buldana": ("बुलढाणा", "बुलढाणा"),
    "Chandrapur": ("चंद्रपूर", "चंद्रपुर"),
    "Chhatrapati Sambhajinagar": ("छत्रपती संभाजीनगर", "छत्रपति संभाजीनगर"),
    "Dharashiv": ("धाराशिव", "धाराशिव"),
    "Dhule": ("धुळे", "धुले"),
    "Gadchiroli": ("गडचिरोली", "गडचिरोली"),
    "Gondia": ("गोंदिया", "गोंदिया"),
    "Hingoli": ("हिंगोली", "हिंगोली"),
    "Jalgaon": ("जळगाव", "जलगाँव"),
    "Jalna": ("जालना", "जालना"),
    "Kolhapur": ("कोल्हापूर", "कोल्हापुर"),
    "Latur": ("लातूर", "लातूर"),
    "Mumbai": ("मुंबई", "मुंबई"),
    "Nagpur": ("नागपूर", "नागपुर"),
    "Nanded": ("नांदेड", "नांदेड़"),
    "Nandurbar": ("नंदुरबार", "नंदुरबार"),
    "Nasik": ("नाशिक", "नासिक"),
    "Palghar": ("पालघर", "पालघर"),
    "Parbhani": ("परभणी", "परभणी"),
    "Pune": ("पुणे", "पुणे"),
    "Raigad": ("रायगड", "रायगढ़"),
    "Ratnagiri": ("रत्नागिरी", "रत्नागिरि"),
    "Sangali": ("सांगली", "सांगली"),
    "Satara": ("सातारा", "सातारा"),
    "Sindhudurg": ("सिंधुदुर्ग", "सिंधुदुर्ग"),
    "Solapur": ("सोलापूर", "सोलापुर"),
    "Thane": ("ठाणे", "ठाणे"),
    "Wardha": ("वर्धा", "वर्धा"),
    "Washim": ("वाशिम", "वाशिम"),
    "Yavatmal": ("यवतमाळ", "यवतमाल"),
    "Mohol": ("मोहोळ", "मोहोल"),
    "Solapur North": ("उत्तर सोलापूर", "उत्तर सोलापुर"),
}
_local = threading.local()


def local(name: str | None) -> dict | None:
    """A place name in three languages. Unknown names stay in English letters."""
    if not name:
        return None
    mr, hi = LOCAL.get(name, (name, name))
    return {"en": name, "mr": mr, "hi": hi}


def pack(rings) -> bytes:
    """Rings as small whole-number steps of about 1 metre. Small numbers take one byte, so the file stays small."""
    out = bytearray()

    def put(n):
        n = (n << 1) ^ (n >> 63)  # sign goes to the last bit
        while n > 127:
            out.append(n & 127 | 128)
            n >>= 7
        out.append(n)

    put(len(rings))
    for r in rings:
        put(len(r))
        px = py = 0
        for x, y in r:
            qx, qy = round(x * 1e5), round(y * 1e5)
            put(qx - px)
            put(qy - py)
            px, py = qx, qy
    return bytes(out)


def unpack(b: bytes) -> list:
    i = 0

    def take():
        nonlocal i
        n = k = 0
        while True:
            c = b[i]
            i += 1
            n |= (c & 127) << k
            if c < 128:
                return (n >> 1) ^ -(n & 1)
            k += 7

    rings = []
    for _ in range(take()):
        x = y = 0
        r = []
        for _ in range(take()):
            x += take()
            y += take()
            r.append([x / 1e5, y / 1e5])
        rings.append(r)
    return rings


def db(st: str):
    st = st.upper()
    if st not in STATES:
        raise KeyError(st)
    pool = _local.__dict__.setdefault("pool", {})
    if st not in pool:
        pool[st] = sqlite3.connect(f"file:{(ROOT / f'{st.lower()}.db').as_posix()}?mode=ro", uri=True)
        pool[st].row_factory = sqlite3.Row
    return pool[st]


def has(st: str) -> bool:
    return (ROOT / f"{st.lower()}.db").exists()


def _row(st, r) -> dict:
    d = r["district"]
    return {
        "id": f"{st}-{r['id']}",
        "name": r["name"],
        "taluka": r["taluka"],
        "district": NEW_NAME.get(d, d) if st == "MH" else d,
        "state": STATES[st],
        "bbox": [r["w"], r["s"], r["e"], r["n"]],
        "km2": r["km2"],
    }


def states() -> list[dict]:
    return [{"id": k, "name": local(n), "villages": count(k)} for k, n in STATES.items() if has(k)]


@functools.lru_cache(maxsize=None)
def count(st: str) -> int:
    return db(st).execute("SELECT COUNT(*) FROM v").fetchone()[0]


@functools.lru_cache(maxsize=None)
def districts(st: str) -> list[dict]:
    out: dict = {}
    for d, t in db(st).execute("SELECT DISTINCT district, taluka FROM v ORDER BY district, taluka"):
        out.setdefault(d, []).append(t)
    show = lambda d: NEW_NAME.get(d, d) if st == "MH" else d
    return sorted(
        ({"id": d, "name": local(show(d)), "talukas": [x for x in t if x]} for d, t in out.items()),
        key=lambda x: x["name"]["en"],
    )


def search(q="", st="MH", district=None, taluka=None, limit=30) -> list[dict]:
    """Villages whose name starts with, then contains, the words typed."""
    w, a = ["1=1"], []
    for col, v in (("district", district), ("taluka", taluka)):
        if v:
            w.append(f"{col}=?")
            a.append(v)
    q = q.strip().replace("%", "").replace("_", "")
    if q:
        w.append("name LIKE ?")
        a.append(f"%{q}%")
    elif not district:
        return []
    r = db(st).execute(
        f"SELECT * FROM v WHERE {' AND '.join(w)} ORDER BY (name LIKE ?) DESC, length(name), name, taluka LIMIT ?",
        (*a, f"{q}%", limit),
    )
    return [_row(st, x) for x in r]


def get(vid: str) -> dict | None:
    st, _, n = vid.partition("-")
    if st not in STATES or not n.isdigit() or not has(st):
        return None
    r = db(st).execute("SELECT * FROM v WHERE id=?", (int(n),)).fetchone()
    return _row(st, r) | {"rings": unpack(r["shape"])} if r else None


def at(lon: float, lat: float) -> dict | None:
    """The village that holds this point."""
    from shapely.geometry import Point, Polygon

    p = Point(lon, lat)
    for st in STATES:
        if not has(st):
            continue
        for r in db(st).execute("SELECT * FROM v WHERE w<=? AND e>=? AND s<=? AND n>=?", (lon, lon, lat, lat)):
            if any(Polygon(x).contains(p) for x in unpack(r["shape"]) if len(x) > 3):
                return _row(st, r)
    return None


def shape_of(v: dict):
    """The village as one shape, biggest part first."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union

    return unary_union([Polygon(r).buffer(0) for r in v["rings"] if len(r) > 3])


def box_of(v: dict, pad=0.03) -> list[float]:
    """The village edge with a little space around it, never thinner than about 1.2 km."""
    w, s, e, n = v["bbox"]
    k = math.cos(math.radians((s + n) / 2))
    x, y = max((e - w) * (1 + 2 * pad), 1.2 / 111.32 / k), max((n - s) * (1 + 2 * pad), 1.2 / 110.6)
    cx, cy = (w + e) / 2, (s + n) / 2
    return [round(v, 5) for v in (cx - x / 2, cy - y / 2, cx + x / 2, cy + y / 2)]
