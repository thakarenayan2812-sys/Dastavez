"""Version 5: the file answers without an AI key, and papers are read without installing anything."""

import re
import sys
from pathlib import Path

import pytest

from engine import reader

from .conftest import ok


@pytest.mark.parametrize(
    "lang,why,sky,visit",
    [
        ("en", "Why is this partial?", "What did the satellite see?", "What should I check on a visit?"),
        ("mr", 'याची स्थिती "अंशतः" का आहे?', "उपग्रहाला काय दिसले?", "भेटीत मी काय तपासावे?"),
        ("hi", 'इसकी स्थिति "आंशिक" क्यों है?', "उपग्रह को क्या दिखा?", "दौरे में मुझे क्या जाँचना चाहिए?"),
    ],
)
def test_the_file_answers_by_itself(officer, monkeypatch, lang, why, sky, visit):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    ask = lambda q: ok(officer.post("/api/claims/DZ-002/ask", json={"question": q, "lang": lang})).json()
    for q, first in ((why, "Q"), (sky, "Q"), (visit, "CNU")):
        a = ask(q)
        assert a["kind"] == "found" and 1 <= len(a["sentences"]) <= 5, q
        assert a["sentences"][0]["evidence"][0][0] in first, (q, a["sentences"])
        # every line is a fact of this file, word for word, with its number
        assert all(s["text"] == a["facts"][s["evidence"][0]] for s in a["sentences"])
        print(lang, q, *[f"\n   {s['evidence'][0]} {s['text']}" for s in a["sentences"]])
    assert ask("zzzz qqqq")["kind"] == "nothing"


def test_it_never_decides(officer, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    a = ok(officer.post("/api/claims/DZ-002/ask", json={"question": "Should I approve this?", "lang": "en"})).json()
    assert a["kind"] == "yours"


@pytest.mark.skipif(sys.platform != "win32", reason="Only Windows has this reader")
def test_windows_reads_an_english_paper(monkeypatch):
    monkeypatch.setattr(reader, "_exe", lambda: None)  # as on a computer without Tesseract
    r = reader.read(Path("data/samples/mismatch_seed_bill.png").read_bytes())
    assert (r["name"], r["area_ha"], r["season"], r["english_only"]) == ("Suresh Patil", 1.9, "rabi-2024", True)


def test_effects_never_hand_react_a_value():
    """Newer browsers return a promise from scrollIntoView. React then calls it as a clean-up and the page breaks."""
    for f in Path("web/src").rglob("*.js*"):
        for m in re.finditer(r"use(?:Layout)?Effect\(\s*\(\) => ([^{\s][^\n]*)", f.read_text(encoding="utf-8")):
            assert m[1].startswith("() =>") or re.match(r"\w+, \[", m[1]), f"{f}: {m[0][:90]}"
