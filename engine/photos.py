"""Reads a photo: where, when, and a fingerprint. Makes a copy without hidden location data."""

import io

import imagehash
from PIL import ExifTags, Image, ImageOps

Image.MAX_IMAGE_PIXELS = 60_000_000


def _deg(v, ref):
    try:
        d = float(v[0]) + float(v[1]) / 60 + float(v[2]) / 3600
    except (TypeError, ValueError, ZeroDivisionError, IndexError):
        return None
    return round(-d if ref in ("S", "W") else d, 6)


def read(data: bytes) -> dict:
    img = Image.open(io.BytesIO(data), formats=("JPEG", "PNG"))
    img.load()
    ex, out = img.getexif(), {"lon": None, "lat": None, "taken_at": None}
    gps = ex.get_ifd(ExifTags.IFD.GPSInfo)
    if gps.get(2) and gps.get(4):
        lat, lon = _deg(gps[2], gps.get(1)), _deg(gps[4], gps.get(3))
        if lat is not None and lon is not None and abs(lat) <= 90 and abs(lon) <= 180 and (lat, lon) != (0, 0):
            out |= {"lat": lat, "lon": lon}
    t = ex.get_ifd(ExifTags.IFD.Exif).get(36867) or ex.get(306)
    if isinstance(t, str) and len(t) >= 16 and t[4] == ":":
        out["taken_at"] = f"{t[:4]}-{t[5:7]}-{t[8:10]}T{t[11:16]}"
    out["phash"] = str(imagehash.phash(ImageOps.exif_transpose(img).convert("RGB")))
    return out


def clean_copy(data: bytes, longest=1600) -> bytes:
    """Re-drawn from pixels only, so no hidden data survives."""
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data), formats=("JPEG", "PNG"))).convert("RGB")
    img.thumbnail((longest, longest))
    b = io.BytesIO()
    Image.frombytes("RGB", img.size, img.tobytes()).save(b, "JPEG", quality=88)
    return b.getvalue()


STAMP = (
    r"lat\w*\s*[:;.\-]?\s*(-?\d{1,2}[.,]\d{3,})\s*°?\s*[ns]?\W{0,4}lon\w*\s*[:;.\-]?\s*(-?\d{1,3}[.,]\d{3,})",
    r"(\d{1,2}[.,]\d{4,})\s*°?\s*n?\s*[,;| ]\s*(\d{2,3}[.,]\d{4,})\s*°?\s*e?",
)


def printed_place(text: str) -> tuple[float, float] | None:
    """Many official camera apps print the position on the photo. Finds it in the words read from the picture."""
    import re

    for p in STAMP:
        m = re.search(p, " ".join(text.lower().split()))
        if m:
            lat, lon = (float(v.replace(",", ".")) for v in m.groups())
            if 6 <= lat <= 38 and 68 <= lon <= 98:
                return lon, lat
    return None


def read_stamp(data: bytes) -> tuple[float, float] | None:
    from . import reader

    if not reader.available():
        return None
    try:
        return printed_place(reader.words(data))
    except Exception:
        return None
