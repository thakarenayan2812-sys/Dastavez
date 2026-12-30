"""Records the voice that reads to farmers and witnesses, with ElevenLabs. Runs on your own computer, once. Only fixed sentences are sent, never a name or a claim."""

from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path

import httpx

from . import formread

API = "https://api.elevenlabs.io"
MODEL = "eleven_v4"  # speaks Marathi, Hindi and English
# ElevenLabs' own voices. Free accounts cannot use library voices from a program.
LIKED = ("Sarah", "Jessica", "Laura", "Matilda", "Alice", "Lily")
LINES = Path(__file__).resolve().parent.parent / "data" / "voice_lines.json"


class VoiceError(Exception):
    """Carries one plain line for the person at the keyboard. stop is true when more tries cannot help."""


def todo() -> list[tuple[str, str]]:
    """(language, sentence) in the order they matter: what farmers and witnesses hear comes first."""
    L = [("form", x) for x in formread.lines()]
    L += [(x["who"], x) for x in json.loads(LINES.read_text(encoding="utf-8"))]
    who = ("form", "ask", "notice")
    out, seen = [], set()
    for g in ("mr", "hi", "en"):
        for w in who:
            for k, x in L:
                if k == w and (g, x[g]) not in seen:
                    seen.add((g, x[g]))
                    out.append((g, x[g]))
    return out


def file_name(lang: str, text: str) -> str:
    return hashlib.sha256(f"{lang}|{text}".encode()).hexdigest()[:14]


class Studio:
    def __init__(self, key: str, client: httpx.Client | None = None):
        self.c = client or httpx.Client(timeout=120)
        self.h = {"xi-api-key": key}

    def _ask(self, how, path, **kw):
        for n in range(4):
            try:
                r = self.c.request(how, API + path, headers=self.h, **kw)
            except httpx.HTTPError:
                if n == 3:
                    raise VoiceError("ElevenLabs cannot be reached. Check the internet and run this again.")
                time.sleep(2 * (n + 1))
                continue
            if r.status_code == 429 and n < 3:  # asked to slow down
                time.sleep(4 * (n + 1))
                continue
            return r
        return r

    @staticmethod
    def _why(r) -> str:
        try:
            d = r.json().get("detail")
        except ValueError:
            d = None
        d = d if isinstance(d, dict) else {"message": str(d or r.status_code)}
        w = f"{d.get('status', '')} {d.get('code', '')} {d.get('message', '')}".lower()
        if "quota" in w or "credit" in w:
            return "The credits of this ElevenLabs account are used up."
        if "library" in w or "paid_plan" in w or "payment" in w:
            return "This voice needs a paid ElevenLabs plan. Choose one of the listed voices."
        if "permission" in w:
            return "This key may not do that. In ElevenLabs, give the key: Text to Speech = Access, Voices = Read."
        if r.status_code == 401:
            return "ElevenLabs did not accept this key. Copy it again from ElevenLabs, API Keys."
        return f"ElevenLabs said: {d.get('message', r.status_code)}"

    def voices(self) -> list[dict]:
        r = self._ask("GET", "/v2/voices", params={"voice_type": "default", "page_size": 100})
        if r.status_code != 200:
            raise VoiceError(self._why(r))
        female = lambda v: (v.get("labels") or {}).get("gender", "").lower() == "female"
        L = [v | {"name": v["name"].split(" - ")[0].strip()} for v in r.json()["voices"] if female(v)]
        rank = lambda v: LIKED.index(v["name"]) if v["name"] in LIKED else len(LIKED)
        return sorted(L, key=lambda v: (rank(v), v["name"]))

    def left(self) -> int | None:
        """Credits left this month, when the key may see them."""
        r = self._ask("GET", "/v1/user/subscription")
        if r.status_code != 200:
            return None
        d = r.json()
        return max(0, d.get("character_limit", 0) - d.get("character_count", 0))

    def say(self, voice_id: str, lang: str, text: str) -> bytes:
        r = self._ask(
            "POST",
            f"/v1/text-to-speech/{voice_id}",
            params={"output_format": "mp3_44100_64"},
            json={"text": text, "model_id": MODEL, "language_code": lang},
        )
        if r.status_code != 200 or len(r.content) < 500:
            raise VoiceError(self._why(r))
        return r.content


def save_list(folder: Path) -> dict:
    """The list the app reads: which sentence is in which file. Made from what is really on the disk."""
    L = {"mr": {}, "hi": {}, "en": {}}
    for g, x in todo():
        if (folder / g / f"{file_name(g, x)}.mp3").exists():
            L[g][x] = file_name(g, x)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "list.json").write_text(json.dumps(L, ensure_ascii=False, indent=0), encoding="utf-8")
    return L


def record(studio: Studio, voice_id: str, folder: Path, say=print) -> tuple[int, int, str]:
    """Records every sentence that has no recording yet. Safe to stop and run again. Returns made, still missing, why."""
    jobs = [(g, x) for g, x in todo() if not (folder / g / f"{file_name(g, x)}.mp3").exists()]
    made, why = 0, ""
    for n, (g, x) in enumerate(jobs, 1):
        try:
            data = studio.say(voice_id, g, x)
        except VoiceError as e:
            why = str(e)
            break
        f = folder / g / f"{file_name(g, x)}.mp3"
        f.parent.mkdir(parents=True, exist_ok=True)
        f.with_suffix(".part").write_bytes(data)
        f.with_suffix(".part").replace(f)
        made += 1
        say(f"  {n} of {len(jobs)}  {g}  {x[:60]}")
        if made % 10 == 0:
            save_list(folder)
    save_list(folder)
    return made, len(jobs) - made, why
