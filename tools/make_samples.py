"""Draws the sample photos and papers. They are drawings, marked SAMPLE, not real photos or documents."""

import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, features

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "samples"
F = lambda s, b=False: ImageFont.truetype(
    str(ROOT / "data" / "fonts" / ("Mukta-Bold.ttf" if b else "Mukta-Regular.ttf")),
    s,
    layout_engine=ImageFont.Layout.RAQM if features.check("raqm") else ImageFont.Layout.BASIC,
)


def noise(rng, h, w, octs, seed_scale=1):
    a = np.zeros((h, w), np.float32)
    for o, amp in octs:
        a += amp * cv2.resize(
            rng.random((max(2, h // o), max(2, w // o))).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC
        )
    return a


def field_photo(seed, point, taken, name):
    rng = np.random.default_rng(seed)
    W, H = 1280, 860
    hz = int(H * rng.uniform(0.30, 0.40))
    img = np.zeros((H, W, 3), np.float32)
    t = np.linspace(0, 1, hz)[:, None, None]
    sky = np.array([150, 164, 176]) * (1 - t) + np.array([212, 214, 208]) * t
    img[:hz] = sky + (noise(rng, hz, W, [(160, 40), (60, 18)])[..., None] - 28)
    ridge = hz - 18 - (noise(rng, 2, W, [(90, 46), (33, 16)])[0]).astype(int)
    for x in range(W):
        img[ridge[x] : hz, x] = np.array([70, 92, 66]) + rng.uniform(-6, 6)
    for _ in range(26):
        x, r = int(rng.integers(0, W)), int(rng.integers(12, 40))
        y = hz - int(r * 0.7)
        for _ in range(9):
            cv2.circle(
                img,
                (x + int(rng.integers(-r, r)), y + int(rng.integers(-r // 2, r // 2))),
                int(r * 0.55),
                tuple(float(v) for v in np.array([48, 74, 42]) + rng.uniform(-14, 14)),
                -1,
                cv2.LINE_AA,
            )
    g = np.linspace(0, 1, H - hz)[:, None, None]
    mud = np.array([146, 122, 92]) * (1 - g) + np.array([104, 80, 56]) * g
    rip = noise(rng, H - hz, W, [(9, 12), (28, 18), (90, 26)])[..., None] - 28
    img[hz:] = mud + rip
    glare = noise(rng, H - hz, W, [(14, 1), (50, 1.4)])
    m = (glare > np.quantile(glare, 0.72))[..., None]
    img[hz:] = np.where(m, img[hz:] * 0.55 + np.array([196, 200, 198]) * 0.45, img[hz:])
    vx = W * rng.uniform(0.35, 0.65)
    for k in np.linspace(-2.6, 2.6, 21):
        for d in np.geomspace(0.03, 1, 62):
            y = hz + d * (H - hz)
            x = vx + k * W * 0.55 * d + rng.normal(0, 5 * d + 1)
            s = 5 + 44 * d
            if rng.random() < 0.34 or not -40 < x < W + 40:
                continue
            for _ in range(int(2 + 5 * d)):
                a = rng.uniform(-1.35, 1.35)
                ln = s * rng.uniform(0.5, 1.1)
                c = np.array([112, 106, 54]) if rng.random() < 0.6 else np.array([128, 92, 52])
                c = c + rng.uniform(-22, 22)
                cv2.line(
                    img,
                    (int(x), int(y)),
                    (int(x + ln * np.sin(a)), int(y - ln * abs(np.cos(a)) * 0.55)),
                    tuple(float(v) for v in c),
                    max(1, int(3.4 * d)),
                    cv2.LINE_AA,
                )
    img = cv2.GaussianBlur(img, (0, 0), 0.8) + rng.normal(0, 3.2, img.shape)
    im = Image.fromarray(img.clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im, "RGBA")
    d.rectangle((0, H - 46, W, H), fill=(23, 57, 43, 225))
    d.text(
        (18, H - 42), "SAMPLE DRAWING, not a real photo   नमुना चित्र, खरा फोटो नाही", font=F(25), fill=(251, 247, 236)
    )
    ex = Image.Exif()
    ex[0x0110] = "Dastavez sample"
    dm = lambda v: (int(v), int(v * 60 % 60), round(v * 3600 % 60, 3))
    ex.get_ifd(0x8769)[36867] = taken.replace("-", ":").replace("T", " ") + ":00"
    ex.get_ifd(0x8825).update({1: "N", 2: dm(point[1]), 3: "E", 4: dm(point[0])})
    im.save(OUT / name, quality=88, exif=ex)


def paper(name, title, rows, foot, tone=(23, 57, 43), tilt=0.6):
    W, H = 1240, 1000
    im = Image.new("RGB", (W, H), (252, 250, 243))
    d = ImageDraw.Draw(im)
    d.rectangle((40, 40, W - 40, H - 40), outline=tone, width=4)
    d.rectangle((40, 40, W - 40, 150), fill=tone)
    d.text((W / 2, 94), title, font=F(50, True), fill=(255, 255, 255), anchor="mm")
    y = 200
    for a, b in rows:
        d.text((90, y), f"{a}: {b}", font=F(42), fill=(28, 34, 30))
        y += 82
    d.line((90, y + 10, W - 90, y + 10), fill=(150, 150, 140), width=2)
    d.text((90, y + 26), foot, font=F(33), fill=(80, 84, 80))
    d.text((W - 90, H - 100), "SAMPLE   नमुना", font=F(46, True), fill=(184, 67, 47), anchor="rm")
    im.rotate(tilt, expand=False, fillcolor=(222, 217, 205), resample=Image.BICUBIC).save(OUT / name, optimize=True)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    fc = json.loads((ROOT / "data" / "parcels.geojson").read_text(encoding="utf-8"))["features"]
    for i, f in enumerate(f for f in fc if f["properties"].get("claim")):
        r = np.array(f["geometry"]["coordinates"][0][:-1])
        field_photo(
            40 + i * 7, r.mean(0), f"2025-10-0{2 + i % 5}T{9 + i:02d}:1{i}", f"photo_{f['properties']['claim']}.jpg"
        )
    paper(
        "seed_bill_baban.png",
        "Seed bill   बियाणे बिल",
        [
            ("Farmer name", "Baban"),
            ("Crop", "Soybean seed, 3 bags"),
            ("Area", "0.74 ha"),
            ("Season", "Kharif 2025"),
            ("Date", "14-06-2025"),
        ],
        "Made-up shop. For Dastavez testing only.",
    )
    paper(
        "loan_entry_kisan.png",
        "पीक कर्ज नोंद",
        [("शेतकऱ्याचे नाव", "किसन"), ("पीक", "तूर"), ("क्षेत्र", "0.89 हेक्टर"), ("हंगाम", "खरीप 2025"), ("दिनांक", "02-07-2025")],
        "काल्पनिक नोंद. फक्त चाचणीसाठी.",
        (31, 122, 153),
        -0.5,
    )
    paper(
        "lease_note_lata.png",
        "भाडेपट्टा चिठ्ठी",
        [
            ("शेतकऱ्याचे नाव", "लता"),
            ("पीक", "भाजीपाला"),
            ("क्षेत्र", "0.12 हेक्टर"),
            ("हंगाम", "खरीप 2025"),
            ("दिनांक", "10-06-2025"),
        ],
        "काल्पनिक चिठ्ठी. फक्त चाचणीसाठी.",
        (76, 139, 69),
    )
    paper(
        "letter_savita.png",
        "ग्रामसेवक पत्र",
        [
            ("शेतकऱ्याचे नाव", "सविता"),
            ("पीक", "सोयाबीन"),
            ("क्षेत्र", "0.64 हेक्टर"),
            ("हंगाम", "खरीप 2025"),
            ("दिनांक", "18-10-2025"),
        ],
        "काल्पनिक पत्र. फक्त चाचणीसाठी.",
        (196, 113, 63),
        0.4,
    )
    paper(
        "mismatch_seed_bill.png",
        "Seed bill   बियाणे बिल",
        [
            ("Farmer name", "Suresh Patil"),
            ("Crop", "Gram seed, 2 bags"),
            ("Area", "1.90 ha"),
            ("Season", "Rabi 2024"),
            ("Date", "03-11-2024"),
        ],
        "Made-up shop. Wrong name, area and season on purpose.",
        (110, 70, 60),
    )
