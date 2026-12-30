"""Draws the extra sample field photos in data/samples/more. They are drawings, marked SAMPLE, with no location inside."""

import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_samples import OUT, field_photo
from PIL import Image


def one(i):
    name = f"field_{i:02d}.jpg"
    field_photo(900 + i * 13, (75.7, 17.7), "2025-10-03T10:00", f"more/{name}")
    p = OUT / "more" / name
    im = Image.open(p).convert("RGB").resize((800, 538), Image.LANCZOS)
    im.save(p, quality=78, optimize=True)


if __name__ == "__main__":
    (OUT / "more").mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(6) as ex:
        list(ex.map(one, range(1, 25)))
