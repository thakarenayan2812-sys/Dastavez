"""Makes the band on top of every PDF: the bar of the app with its contour lines and hills.
Run: python tools/make_pdf_head.py"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
W, H, K = 2100, 204, 3  # 10 pixels for each millimetre of an A4 page; drawn three times larger for smooth edges


def hill(d, points, colour):
    x = np.linspace(0, W, 400)
    y = np.interp(x, [p[0] for p in points], [p[1] for p in points])
    y = np.convolve(np.pad(y, 45, "edge"), np.hanning(91) / np.hanning(91).sum(), "valid")
    d.polygon([(a * K, b * K) for a, b in zip(x, y)] + [(W * K, H * K), (0, H * K)], fill=colour)


def main():
    im = Image.new("RGB", (W * K, H * K), "#123F4B")
    lines = Image.open(ROOT / "web/src/art/lines-mist.webp").convert("RGBA").resize((W * K, W * K * 2 // 3))
    lines = lines.crop((0, 2000, W * K, 2000 + H * K))
    # no lines under the name on the left
    fade = np.clip((np.linspace(0, W, W * K) - 1000) / 350, 0, 1) * 0.42
    a = (np.asarray(lines.getchannel("A")) * fade[None]).astype(np.uint8)
    lines.putalpha(Image.fromarray(a))
    im.paste(lines, (0, 0), lines)
    d = ImageDraw.Draw(im)
    hill(d, [(0, 182), (500, 172), (900, 178), (1300, 146), (1650, 162), (2100, 136)], "#2B7181")
    hill(d, [(0, 184), (600, 184), (1100, 176), (1500, 168), (1800, 176), (2100, 164)], "#63A9AB")
    # below the land the page begins
    hill(d, [(0, 190), (500, 184), (1000, 193), (1500, 182), (2100, 192)], "#FFFFFF")
    im = im.resize((W, H), Image.Resampling.LANCZOS)
    im.quantize(96).save(ROOT / "engine/pdf_head.png", optimize=True)
    print((ROOT / "engine/pdf_head.png").stat().st_size // 1000, "KB")


if __name__ == "__main__":
    main()
