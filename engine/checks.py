"""Things to check. These are questions for the officer. They never change a status and never accuse anyone."""

import difflib
import re
import unicodedata
from collections import Counter

from . import texts


def hamming(a: str | None, b: str | None) -> int:
    return 64 if not a or not b else bin(int(a, 16) ^ int(b, 16)).count("1")


def _norm(s):
    return re.sub(r"[^\w\u0900-\u097F ]", " ", unicodedata.normalize("NFC", s or "")).lower().split()


def same_name(seen: str, names: list[str]) -> bool:
    """Forgiving match: spelling on papers varies."""
    a = _norm(seen)
    if not a:
        return True
    for n in names:
        b = _norm(n)
        if b and any(difflib.SequenceMatcher(None, x, y).ratio() >= 0.8 for x in a for y in b[:1]):
            return True
    return False


def run(ctx: dict) -> list[dict]:
    out = []
    add = lambda code, **k: out.append({"code": code, "text": texts.check_text(code, **k)})
    for p in ctx["photos"]:
        for o in ctx["other_photos"]:
            if hamming(p["phash"], o["phash"]) <= 6:
                add("photo_reused", other=o["claim"])
        if p["taken_at"] and p["taken_at"][:10] < ctx["flood_from"]:
            add("photo_old", date=p["taken_at"])
        if p["distance_m"] is None:
            add("photo_no_location")
        elif p.get("official") and p["distance_m"] >= 1:
            add("official_away", m=round(p["distance_m"]))
        elif p["distance_m"] > 200:
            add("photo_far", m=round(p["distance_m"]))
    if any(n > 1 for d, n in Counter(a["device"] for a in ctx["answers"]).items() if d):
        add("same_phone")
    for a in ctx["answers"]:
        if a["km"] and a["km"] > 10:
            add("witness_far", role=texts.ROLES[a["role"]], km=round(a["km"]))
    for o in ctx["same_parcel"]:
        add("same_parcel", other=o)
    for o in ctx["overlaps"]:
        add("overlap", other=o)
    for r in ctx["papers"]:
        if r.get("name") and not same_name(r["name"], ctx["names"]):
            add("paper_name", seen=r["name"])
        if r.get("area_ha") and abs(r["area_ha"] - ctx["area_ha"]) > max(0.1, ctx["area_ha"] * 0.25):
            add("paper_area", seen=r["area_ha"], have=ctx["area_ha"])
        if r.get("season") and r["season"] != ctx["season"]:
            add("paper_season", seen=texts.SEASONS.get(r["season"], {}).get("en", r["season"]))
    past = ctx["past"]
    if any(p["season"] == ctx["season"] for p in past):
        add("same_season")
    rej = Counter(tuple(p["reason"].items()) for p in past if p["decision"] == "rejected" and p["reason"]["en"])
    for why, n in rej.items():
        if n > 1:
            add("repeat_reason", n=n, why=dict(why))
    seen, uniq = set(), []
    for x in out:
        if x["text"]["en"] not in seen:
            seen.add(x["text"]["en"])
            uniq.append(x)
    return uniq
