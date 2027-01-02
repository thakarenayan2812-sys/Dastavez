"""Does the name a witness wrote match the farmer's name? Spelling and script vary, so the match is forgiving.

It never decides alone when it is not sure: a close name goes to the officer. Only names that sound the same match,
because one letter can be another person: Vijay and Vijaya, Sunil and Sunila.
"""

import difflib
import re
import unicodedata

# Devanagari to plain sounds. Hard and soft pairs that people mix up in writing share one letter.
_CON = dict(
    zip(
        "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळऴ",
        "k k g g n c c j j n t t d d n t t d d n p f b b m y r l v s s s h l l".split(),
    )
)
_SIGN = dict(zip("ािीुूृेैोौॅॉ", "a i i u u ru e e o o e o".split()))
_VOWEL = dict(zip("अआइईउऊऋएऐओऔऍऑ", "a a i i u u ru e e o o e o".split()))
_TITLES = {"shri", "sri", "smt", "shrimati", "mr", "mrs", "ms", "kumari", "ku", "श्री", "श्रीमती", "सौ", "कु"}
_ENDS = ("rao", "rav", "bai", "tai", "bhau", "dada", "kaka", "mama", "anna", "saheb", "ji", "appa")


def _latin(w: str) -> str:
    out = []
    for ch in unicodedata.normalize("NFD", w).replace("\u093c", "").replace("ज्ञ", "द्न"):
        if ch in _CON:
            out += [_CON[ch], "a"]
        elif ch in _SIGN:
            out[-1:] = [_SIGN[ch]]
        elif ch == "्":
            out[-1:] = [""]
        elif ch in _VOWEL:
            out.append(_VOWEL[ch])
        elif ch in "ंँ":
            out.append("n")
    s = re.sub(r"n(?=[bpm])", "m", "".join(out))  # कांबळे is Kamble
    silent = s.endswith("a") and not w.endswith("ा") and not re.search("्[रयव]$", w)  # the a of राजेंद्र is spoken
    return s[:-1] if len(s) > 2 and silent else s


def sound(w: str) -> str:
    """One word as plain sounds: Savita, savitaa and सविता become the same."""
    w = _latin(w) if re.search(r"[\u0900-\u097f]", w) else w.lower()
    for a, b in (
        ("x", "ks"), ("sh", "s"), ("ch", "c"), ("ph", "f"), ("ee", "i"), ("oo", "u"), ("ou", "o"), ("au", "o"), ("ai", "e"),
        ("w", "v"), ("z", "j"), ("q", "k"), ("dny", "dn"), ("gy", "dn"),
    ):  # fmt: skip
        w = w.replace(a, b)
    w = re.sub(r"([kgcjtdpb])h", r"\1", w)
    w = re.sub(r"[^a-z]", "", w)
    return re.sub(r"(.)\1+", r"\1", w)


def _words(s: str) -> list[str]:
    raw = [x.strip(".,") for x in re.split(r"[\s/()]+", unicodedata.normalize("NFC", s or "")) if x.strip(".,")]
    out = [sound(x) for x in raw if x.lower().strip(".") not in _TITLES]
    ends = [sound(e) for e in _ENDS]
    clean = []
    for w in out:
        if w in ends:  # Ramesh bhau
            continue
        for e in ends:
            if w.endswith(e) and len(w) - len(e) >= 3:
                w = w[: -len(e)]
                break
        clean.append(w)
    return [w for w in clean if w]


def _like(a: str, b: str) -> float:
    if a == b:
        return 1.0
    if min(len(a), len(b)) < 3:
        return 0.0
    return difflib.SequenceMatcher(None, a, b).ratio() - (0.12 if a[0] != b[0] else 0)


def _indic(s: str) -> bool:
    return bool(re.search(r"[\u0900-\u097f]", s or ""))


def _same(a: str, b: str, across: bool) -> bool:
    """Equal sounds. Across scripts the silent a inside a word does not count: गणपत is ganapat, Ganpat is not."""
    if across:
        a, b = (x[:1] + re.sub(r"a(?=.)", "", x[1:]) for x in (a, b))
    return a == b


def compare(written: str, farmer: dict) -> str:
    """named: the same name. near: could be, a person must look. other: a different name."""
    W, best = _words(written), "other"
    if not W:
        return "near"
    for n in {v for v in farmer.values() if v}:
        C = _words(n)
        if not C:
            continue
        across = _indic(written) != _indic(n)
        first = max(_like(C[0], w) for w in W)
        last = max((_like(C[-1], w) for w in W), default=0) if len(C) > 1 else None
        if any(_same(C[0], w, across) for w in W):
            if last is None or len(W) == 1 or any(_same(C[-1], w, across) for w in W):
                return "named"
            best = "near"  # the same first name with another surname
        elif first >= 0.66 or (last or 0) >= 0.84:
            best = "near"  # a doubtful spelling, or someone of the same family
    return best
