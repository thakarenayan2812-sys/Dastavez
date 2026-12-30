"""Paper reader. Reads printed papers on this computer. A person always confirms what it read.
Tesseract reads Marathi and English. Without it, Windows' own text reader is used, which knows English only."""

import base64
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

DATA = Path(__file__).resolve().parent.parent / "data" / "tessdata"
DIGITS = {0x966 + i: str(i) for i in range(10)}
WIN = r"C:\Program Files\Tesseract-OCR\tesseract.exe"


def _exe():
    return os.environ.get("TESSERACT") or shutil.which("tesseract") or (WIN if os.path.exists(WIN) else None)


def available() -> bool:
    return bool(_exe()) or sys.platform == "win32"


def english_only() -> bool:
    return not _exe()


def _windows(img) -> str:
    """The text reader inside Windows. The picture goes in through a pipe, so no copy is left on the disk."""
    code = Path(__file__).with_name("win_ocr.ps1").read_text(encoding="utf-8")
    r = subprocess.run(
        [
            "powershell.exe",
            "-NoProfile",
            "-NonInteractive",
            "-EncodedCommand",
            base64.b64encode(code.encode("utf-16-le")).decode(),
        ],
        input=base64.b64encode(cv2.imencode(".png", img)[1].tobytes()),
        capture_output=True,
        timeout=40,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    if r.returncode:
        raise RuntimeError("the Windows text reader did not answer")
    return r.stdout.decode("utf-8", "replace").replace("\r", "")


def read(data: bytes) -> dict:
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_GRAYSCALE)
    if img is None:
        raise ValueError("not a picture")
    s = 1800 / max(img.shape)
    if s > 1 or s < 0.6:
        img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC if s > 1 else cv2.INTER_AREA)
    img = cv2.divide(img, cv2.GaussianBlur(img, (0, 0), 35), scale=255)  # evens out shadows
    if english_only():
        try:
            txt = _windows(img)
        except (OSError, subprocess.SubprocessError) as e:
            raise RuntimeError("the Windows text reader did not start") from e
    else:
        import pytesseract

        pytesseract.pytesseract.tesseract_cmd = _exe()
        os.environ["TESSDATA_PREFIX"] = str(DATA)
        txt = pytesseract.image_to_string(img, lang="mar+eng", config="--psm 6", timeout=40)
    return {"text": txt.strip(), "english_only": english_only(), **parse(txt)}


def words(data: bytes) -> str:
    """Words printed near the lower edge of a photo."""
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_GRAYSCALE)
    low = img[int(img.shape[0] * 0.6) :]
    low = cv2.resize(low, None, fx=1800 / low.shape[1], fy=1800 / low.shape[1], interpolation=cv2.INTER_CUBIC)
    if english_only():
        return _windows(low)
    import pytesseract

    pytesseract.pytesseract.tesseract_cmd = _exe()
    os.environ["TESSDATA_PREFIX"] = str(DATA)
    out = []
    for a in (low, 255 - low):  # white letters on dark, or dark on white
        a = cv2.threshold(a, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]
        out.append(pytesseract.image_to_string(a, lang="eng", config="--psm 6", timeout=25))
    return " ".join(out)


def parse(txt: str) -> dict:
    t = txt.translate(DIGITS)
    out = {"name": None, "area_ha": None, "season": None}
    m = re.search(
        r"(?:farmer(?:'s)? name|name of farmer|name|शेतकऱ्याचे\s*नाव|नाव)\s*[:：\-;.]*\s*([^\n:|]{3,60})", t, re.I
    )
    if m:
        out["name"] = re.sub(r"\s{2,}.*", "", m[1]).strip(" .,:;-|") or None
    m = re.search(r"(\d{1,3}(?:[.,]\d{1,2})?)\s*(hectares?|ha\b|हेक्टर|हे\.?|acres?|एकर)", t, re.I)
    if m:
        v = float(m[1].replace(",", "."))
        out["area_ha"] = round(v * 0.4047 if re.match(r"acre|एकर", m[2], re.I) else v, 2)
    m = re.search(r"(kharif|rabi|खरीप|रब्बी)\D{0,12}(20\d\d)", t, re.I)
    if m:
        out["season"] = f"{'kharif' if m[1].lower() in ('kharif', 'खरीप') else 'rabi'}-{m[2]}"
    return out
