"""Made-up farmers and claims for the sample villages. Every name, plot, paper and answer here is invented.

The satellite readings under them are real: a sample claim on a dry field really is contradicted by the radar.
Run again at any time: it only adds what is missing.
"""

import datetime as dt
import io
import random
import secrets
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import func, select

from . import files
from . import security as sec
from . import service as sv
from .db import Area, Attestation, Claim, Consent, Evidence, Parcel, PastClaim, Person, Request_, Witness, now

ROOT = Path(__file__).resolve().parent.parent / "data"
FARMERS, CLAIMS = 62, (13, 19)
OFFICIALS = ("gram_sevak", "talathi", "sarpanch", "police_patil", "krishi_sahayak")
# Given names only. Nobody here is a real person.
NAMES = """Anil अनिल|Bharat भारत|Chhaya छाया|Dattu दत्तू|Eknath एकनाथ|Ganpat गणपत|Hausabai हौसाबाई|Indubai इंदुबाई
Janardan जनार्दन|Kamal कमल|Laxman लक्ष्मण|Mangal मंगल|Namdev नामदेव|Parubai पारुबाई|Raghunath रघुनाथ|Sakhubai सखुबाई
Tanaji तानाजी|Uttam उत्तम|Vithabai विठाबाई|Yashwant यशवंत|Balu बाळू|Shantabai शांताबाई|Maruti मारुती|Rukmini रुक्मिणी
Santosh संतोष|Vimal विमल|Digambar दिगंबर|Kondiba कोंडीबा|Suman सुमन|Arjun अर्जुन|Appasaheb अप्पासाहेब|Asha आशा
Babasaheb बाबासाहेब|Bhimrao भीमराव|Changdev चांगदेव|Chandrakala चंद्रकला|Dagdu दगडू|Deepak दीपक|Dnyaneshwar ज्ञानेश्वर
Dropadabai द्रौपदाबाई|Fulabai फुलाबाई|Gajanan गजानन|Gangubai गंगूबाई|Gopal गोपाळ|Haribhau हरिभाऊ|Hanmant हणमंत|Jayashri जयश्री
Jijabai जिजाबाई|Kacharu कचरू|Kalpana कल्पना|Kashinath काशिनाथ|Keshav केशव|Lilabai लीलाबाई|Machhindra मच्छिंद्र|Madhukar मधुकर
Mahadev महादेव|Manisha मनीषा|Nagnath नागनाथ|Narayan नारायण|Nirmala निर्मला|Pandurang पांडुरंग|Popat पोपट|Prabhakar प्रभाकर
Prakash प्रकाश|Pushpa पुष्पा|Rajendra राजेंद्र|Ramchandra रामचंद्र|Ranjana रंजना|Ratnabai रत्नाबाई|Sadashiv सदाशिव|Sambhaji संभाजी
Sandipan सांदिपान|Sangita संगीता|Sarubai सरूबाई|Shahaji शहाजी|Shivaji शिवाजी|Shobha शोभा|Shrirang श्रीरंग|Sindhu सिंधू
Sitaram सीताराम|Somnath सोमनाथ|Sopan सोपान|Subhash सुभाष|Sudhakar सुधाकर|Tarabai ताराबाई|Tukaram तुकाराम|Ujwala उज्ज्वला
Umesh उमेश|Vaishali वैशाली|Vasant वसंत|Vijay विजय|Vishwanath विश्वनाथ|Vithoba विठोबा|Waman वामन|Yamunabai यमुनाबाई""".replace(
    "\n", "|"
).split("|")
CROPS = ["soybean"] * 6 + ["sugarcane"] * 4 + ["tur"] * 3 + ["maize", "cotton", "onion", "jowar", "bajra", "vegetables"]
WATER = ["well"] * 5 + ["river"] * 3 + ["canal"] * 2 + ["rain"] * 4
TENURE = ["own"] * 8 + ["leased"] * 2 + ["shared"] * 2
# witness answers (flood, damage, who grew it): n = the farmer, o = somebody else, u = does not know
STORIES = [
    ("paper", ["yyn", "yyn", "yyn"]),
    ("paper", ["yyn", "yyn"]),
    ("waiting", ["yyn", "yyn", "yyn"]),
    ("", ["yyn", "yyn", "yyu"]),
    ("", ["yyn"]),
    ("", []),
    ("paper", ["yyo", "yyn", "yyo"]),
    ("paper", ["yun", "yyn", "yyn"]),
    ("", ["yyn", "uyn"]),
    ("", []),
]
SCHEMES = [("Crop loss relief", "पीक नुकसान मदत"), ("Flood relief", "पूर मदत"), ("Crop insurance", "पीक विमा")]
NOTES = [
    "Called the farmer. The field road is still under mud.",
    "Asked the Talathi office for the crop entry.",
    "Farmer will bring the seed bill on market day.",
]


def life(rnd: random.Random, area_ha=1.0) -> dict:
    """A made-up household."""
    return {
        "household": rnd.choice([2, 3, 4, 4, 5, 5, 5, 6, 6, 7, 8]),
        "crop": rnd.choice(CROPS),
        "water": rnd.choice(WATER),
        "tenure": rnd.choice(TENURE),
        "since": rnd.randint(1984, 2021),
        "animals": rnd.choice([0, 0, 1, 2, 2, 3, 4, 6]),
    }


def paper(kind: str, name: str, area: float, crop: str, village: str, rnd) -> bytes:
    """A small drawn paper, marked SAMPLE."""
    title = {
        "seed_bill": "SEED AND FERTILISER BILL",
        "lease": "LEASE NOTE",
        "loan": "CROP LOAN ENTRY",
        "letter": "LETTER",
    }
    F = lambda s, b=False: ImageFont.truetype(str(ROOT / "fonts" / f"Mukta-{'Bold' if b else 'Regular'}.ttf"), s)
    tone = rnd.choice([(38, 48, 92), (31, 122, 153), (122, 52, 90), (150, 80, 40)])
    W, H = 900, 640
    im = Image.new("RGB", (W, H), (252, 250, 243))
    d = ImageDraw.Draw(im)
    d.rectangle((26, 26, W - 26, H - 26), outline=tone, width=3)
    d.rectangle((26, 26, W - 26, 104), fill=tone)
    d.text((W / 2, 66), title[kind], font=F(34, True), fill="white", anchor="mm")
    rows = [
        ("Name", name),
        ("Village", village),
        ("Area", f"{area} ha"),
        ("Crop", crop.title()),
        ("Season", "Kharif 2025"),
    ]
    for i, (a, b) in enumerate(rows):
        d.text((66, 138 + i * 62), f"{a}: {b}", font=F(31), fill=(28, 34, 40))
    d.text((66, H - 100), f"No. {rnd.randint(100, 9999)}", font=F(24), fill=(90, 94, 98))
    d.text((W - 60, H - 76), "SAMPLE", font=F(38, True), fill=(184, 67, 47), anchor="rm")
    b = io.BytesIO()
    im.convert("P", palette=Image.ADAPTIVE, colors=16).save(b, "PNG", optimize=True)
    return b.getvalue()


def names_for(a: Area, taken: set) -> list:
    L = [x.split(" ") for x in NAMES if x.split(" ")[0] not in taken]
    random.Random(a.code).shuffle(L)
    return L


def people(s, a: Area, skip=()) -> int:
    """Officials and farmers. Farmers of flooded fields come first, so the map has something to say."""
    rnd = random.Random(f"{a.code} people")
    have = s.scalars(select(Person).where(Person.area == a.code)).all()
    for p in have:  # people from an older version get a household too
        d = sec.dec(p.name_enc) or {}
        if p.sample and p.kind == "farmer" and "household" not in d:
            p.name_enc = sec.enc(d | life(rnd))
    parcels = s.scalars(select(Parcel).where(Parcel.area == a.code, Parcel.drawn.is_(False)).order_by(Parcel.id)).all()
    claims = s.scalars(select(Claim).where(Claim.area == a.code, Claim.sample.is_(True))).all()
    owner = {p.parcel_id for p in have if p.parcel_id}
    taken = {(sec.dec(p.name_enc) or {}).get("name") for p in have} | set(skip)
    made = 0

    def add(kind, name, p=None):
        nonlocal made
        d = {"name": name[0], "name_mr": name[1], "mobile": f"00001{rnd.randrange(10**5):05d}"}
        s.add(
            Person(
                area=a.code,
                kind=kind,
                name_enc=sec.enc(d | (life(rnd) if kind == "farmer" else {})),
                parcel_id=p.id if p else None,
                sample=True,
            )
        )
        made += 1

    pool = names_for(a, taken | {sv.person(c)["name"]["en"] for c in claims})
    for k in OFFICIALS:
        if not any(p.kind == k for p in have):
            add(k, pool.pop())
    left = FARMERS - sum(p.kind == "farmer" for p in have)
    free = [p for p in parcels if p.id not in owner and p.id not in {c.parcel_id for c in claims}]
    wet = sv.field_facts(s, sv.view(s, a.code), parcels)
    rnd.shuffle(free)
    soaked = [p for p in free if (wet.get(p.id) or {}).get("wet", 0) >= 0.4]
    order = soaked[: max(0, left * 3 // 5)]
    order += [p for p in free if p not in order]
    for p in order[: max(0, left)]:
        if not pool:
            break
        add("farmer", pool.pop(), p)
    s.flush()
    return made


def claims(s, a: Area) -> int:
    """Claims with every kind of evidence: full, half, disputed and just begun."""
    rnd = random.Random(f"{a.code} claims")
    v = sv.view(s, a.code)
    if v.waiting:
        return 0
    want = rnd.randint(*CLAIMS)
    old = s.scalars(select(Claim).where(Claim.area == a.code, Claim.sample.is_(True))).all()
    want -= len(old)
    if want <= 0:
        return 0
    used = {c.parcel_id for c in old}
    folk = [p for p in s.scalars(select(Person).where(Person.area == a.code).order_by(Person.id)) if p.sample]
    farmers = [p for p in folk if p.kind == "farmer" and p.parcel_id]
    officials = [p for p in folk if p.kind != "farmer"]
    P = {p.id: p for p in s.scalars(select(Parcel).where(Parcel.id.in_([f.parcel_id for f in farmers])))}
    wet = sv.field_facts(s, v, list(P.values()))
    w = lambda f: (wet.get(f.parcel_id) or {}).get("wet", 0)
    free = [f for f in farmers if f.parcel_id not in used]
    rnd.shuffle(free)
    soaked, dry = [f for f in free if w(f) >= 0.5], [f for f in free if w(f) <= 0.1]
    some = [f for f in free if 0.1 < w(f) < 0.5]
    # a third of the flooded farmers stay without a claim, so the officer can see who was missed
    pick = soaked[: min(want * 2 // 3, len(soaked) * 2 // 3 or 1)] + some[: max(1, want // 6)]
    # a village the water never reached has few claims, and those come from fields that lost the most greenness
    fell = lambda f: (lambda x: (x.get("after") or 0) - (x.get("before") or 0))(wet.get(f.parcel_id) or {})
    pick = (pick + sorted(dry, key=fell)[: max(3, 7 - len(pick))])[:want]
    photos = sorted((ROOT / "samples" / "more").glob("field_*.jpg"))
    rnd.shuffle(photos)
    for i, f in enumerate(pick):
        who, p = sec.dec(f.name_enc), P[f.parcel_id]
        kind, answers = STORIES[i % len(STORIES)]
        x = sv.new_claim(
            s,
            a,
            {k: who[k] for k in ("name", "name_mr", "mobile")},
            who["crop"],
            p,
            "sample",
            sample=True,
        )
        x.created_at = now() - dt.timedelta(days=3 + i * 1.3, hours=rnd.randint(0, 9))
        for extra in ({}, {"purpose": sv.DECLARATION}):
            s.add(Consent(claim_id=x.id, person="farmer", language="mr", **extra))
        sv.add_event(s, x, "consent_given", "sample", person="farmer", on="phone")
        sv.add_event(s, x, "declaration_given", "sample", on="phone")
        if i % 7 != 5 and photos:  # one in seven has not sent a photo yet
            data = photos[i % len(photos)].read_bytes()
            lon, lat = sv.centre(sv.ring_of(p))
            if i % 9 == 4:
                lon += 0.0016  # taken from the road, outside the field
            from engine import photos as ph

            s.add(
                Evidence(
                    claim_id=x.id,
                    kind="photo",
                    file=files.store(s, data),
                    mime="image/jpeg",
                    sha256=sec.sha(data),
                    phash=ph.read(data)["phash"],
                    lon=lon,
                    lat=lat,
                    taken_at=f"2025-10-{2 + i % 9:02d}T{8 + i % 9:02d}:1{i % 6}",
                    loc_source="phone",
                    distance_m=sv.metres_to(sv.ring_of(p), lon, lat),
                    mark="",
                    by="sample",
                )
            )
            sv.add_event(s, x, "photo_added", "sample", file=sec.sha(data), doc="", mark="", place="phone")
        if kind:
            doc = ("seed_bill", "loan", "letter", "lease")[i % 4]
            data = paper(doc, who["name"], p.area_ha, who["crop"], a.name_en, rnd)
            mark = "checked" if kind == "paper" else "waiting"
            have = {"name": who["name"], "area_ha": p.area_ha, "season": x.season}
            s.add(
                Evidence(
                    claim_id=x.id,
                    kind="paper",
                    doc_type=doc,
                    file=files.store(s, data),
                    mime="image/png",
                    sha256=sec.sha(data),
                    mark=mark,
                    read_enc=sec.enc(have),
                    by="sample",
                )
            )
            sv.add_event(s, x, "paper_added", "sample", file=sec.sha(data), doc=doc, mark=mark, place="")
        near = sorted((q for q in farmers if q.id != f.id), key=lambda q: apart(P[q.parcel_id], p))
        ask = [*near[:2], officials[i % len(officials)]] if officials else near[:3]
        for role, q, ans in zip(("neighbour1", "neighbour2", "official"), ask, answers):
            say = {"y": "yes", "n": "no", "u": "unsure"}
            flood = "no" if w(f) <= 0.1 and role == "official" else say[ans[0]]
            written = {"n": who["name_mr"], "o": "गणेश"}.get(ans[2])
            k = Witness(claim_id=x.id, role=role, person_id=q.id)
            s.add(k)
            s.flush()
            g = sv.grower(x, written)
            s.add(
                Attestation(
                    witness_id=k.id,
                    claim_id=x.id,
                    flood=flood,
                    damage=say[ans[1]],
                    **g,
                    answer_id=secrets.token_hex(12),
                    via="phone",
                )
            )
            s.add(Consent(claim_id=x.id, person=role, language="mr"))
            sv.add_event(
                s,
                x,
                "witness_answered",
                "sample",
                role=role,
                via="phone",
                flood=flood,
                damage=say[ans[1]],
                grower=g["grower"],
            )
        for n in range(rnd.choice([0, 0, 1, 1, 2])):
            en, mr = rnd.choice(SCHEMES)
            no = rnd.random() < 0.3
            s.add(
                PastClaim(
                    parcel_id=p.id,
                    season=("kharif-2024", "kharif-2023")[n],
                    scheme_en=en,
                    scheme_mr=mr,
                    decision="rejected" if no else "approved",
                    reason_en="Form came after the last date" if no else "",
                    reason_mr="अर्ज शेवटच्या तारखेनंतर आला" if no else "",
                )
            )
        if i % 5 == 2:
            text = NOTES[i // 5 % len(NOTES)]
            s.add(Request_(claim_id=x.id, kind="note", text_enc=sec.enc(text), by_name="Sample officer"))
            sv.add_event(s, x, "note_added", "sample", kind="note", text=sv.fingerprint(x, text))
    s.flush()
    return len(pick)


def apart(a: Parcel, b: Parcel) -> float:
    (x, y), (u, v) = sv.ring_of(a)[0], sv.ring_of(b)[0]
    return (x - u) ** 2 + (y - v) ** 2


def fill(s, a: Area, skip=()) -> tuple[int, int]:
    return people(s, a, skip), claims(s, a)


def fill_all() -> list[tuple[str, int, int]]:
    """Every sample village of this database. One village at a time, so a stop in between loses nothing."""
    with sv.Db() as s:
        codes = list(s.scalars(select(Area.code).where(Area.sample.is_(True)).order_by(Area.name_en)))
    out = []
    for code in codes:
        with sv.write() as s:
            a = s.get(Area, code)
            if s.scalar(select(func.count()).select_from(Parcel).where(Parcel.area == code)):
                out.append((a.name_en, *fill(s, a)))
    return out
