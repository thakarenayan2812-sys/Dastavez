"""Makes the share pictures (1200 x 630) of the public pages from our own satellite pictures.
Run: python tools/make_share_pictures.py"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SAT, OUT, FONTS = ROOT / "web/public/sat", ROOT / "web/public/share", ROOT / "data/fonts"
W, H = 1200, 630
WORDS = {
    "home": ("The water leaves.\nThe proof should not.", "Flood evidence in one clear claim file"),
    "guide": ("How to use Dastavez", "For officers, farmers and witnesses, step by step"),
    "evidence": ("The evidence", "What we measure, and what we cannot know"),
    "how": ("How it works", "Three kinds of people, one claim file"),
    "offices": ("For offices", "A careful start, step by step"),
    "business": ("Business case", "Who pays, what it costs, how it could grow"),
    "about": ("About Dastavez", "The data and the technology behind it"),
}


def ground(name: str) -> Image.Image:
    if name == "evidence":  # half radar, half colour
        im = Image.open(SAT / "village_radar_2025-09-30.jpg").convert("RGB")
        right = Image.open(SAT / "village_colour_2025-10-12.jpg").convert("RGB")
        im.paste(right.crop((im.width * 3 // 4, 0, im.width, im.height)), (im.width * 3 // 4, 0))
    else:
        im = Image.open(SAT / "village_colour_2025-10-12.jpg").convert("RGB")
        if name == "home":
            water = Image.open(SAT / "village_water_2025-09-30.png").convert("RGBA")
            im.paste(water, (0, 0), water)
    k = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.Resampling.LANCZOS)
    x, y = (im.width - W) // 2, (im.height - H) // 2
    return im.crop((x, y, x + W, y + H))


def make(name: str) -> Image.Image:
    im, head, small = ground(name), *WORDS[name]
    shade = Image.linear_gradient("L").rotate(90).resize((W, H)).point(lambda v: round(238 - v * 0.75))
    im.paste((9, 30, 37), (0, 0), shade)
    d = ImageDraw.Draw(im)
    rozha = lambda n: ImageFont.truetype(str(FONTS / "RozhaOne-Regular.ttf"), n)
    icon = Image.open(ROOT / "web/public/icon-192.png").convert("RGBA").resize((76, 76), Image.Resampling.LANCZOS)
    im.paste(icon, (70, 62), icon)
    d.text((164, 100), "Dastavez", font=rozha(44), fill="#f5fafa", anchor="lm")
    d.multiline_text((70, 390), head, font=rozha(82), fill="#ffffff", spacing=4, anchor="ld")
    d.rectangle((70, 432, 250, 437), fill="#c8f53c")
    d.text(
        (70, 482), small, font=ImageFont.truetype(str(FONTS / "Mukta-SemiBold.ttf"), 36), fill="#dcecef", anchor="lm"
    )
    d.text(
        (70, 580),
        "Student prototype. Made-up people and parcels.",
        font=ImageFont.truetype(str(FONTS / "Mukta-Regular.ttf"), 24),
        fill="#c3dce1",
        anchor="lm",
    )
    return im


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for n in WORDS:
        make(n).save(OUT / f"{n}.jpg", quality=84, optimize=True)
        print(n, (OUT / f"{n}.jpg").stat().st_size // 1000, "KB")
