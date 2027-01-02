"""Every sentence the engine writes, in English, Marathi and Hindi. t(en, mr, hi) keeps the three together.

Fixed sentences get their Hindi from hindi.py. Sentences with numbers or names inside carry their own.
"""

from .hindi import HI

LANGS = ("en", "mr", "hi")

MONTH_EN = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
MONTH_MR = "जानेवारी फेब्रुवारी मार्च एप्रिल मे जून जुलै ऑगस्ट सप्टेंबर ऑक्टोबर नोव्हेंबर डिसेंबर".split()
MONTH_HI = "जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर".split()
MONTHS = {"en": MONTH_EN, "mr": MONTH_MR, "hi": MONTH_HI}


def t(en, mr, hi=None):
    return {"en": en, "mr": mr, "hi": hi if hi is not None else HI.get(en, en)}


def same(x) -> dict:
    """A word that is the same in every language, such as a number."""
    return dict.fromkeys(LANGS, x)


def lang(x) -> str:
    return x if x in LANGS else "en"


def day(d: str | None, lang: str, year=False) -> str:
    if not d:
        return "-"
    y, m, dd = d[:10].split("-")
    return f"{int(dd)} {MONTHS[lang][int(m) - 1]}" + (f" {y}" if year else "")


STATUS = {
    "verified": t("Verified", "पडताळले"),
    "partial": t("Partial", "अंशतः"),
    "conflict": t("Conflict", "विसंगती"),
    "missing": t("Missing", "पुरावा नाही"),
}
QUESTIONS = {
    "flood": [
        t("Did flood water reach this field?", "या शेतात पुराचे पाणी आले होते का?"),
        t("Was the crop damaged?", "पिकाचे नुकसान झाले का?"),
        t("Is this the right field?", "हे शेत बरोबर आहे का?"),
        t("Who grew this crop?", "हे पीक कोणी घेतले?"),
    ]
}
CROPS = {
    "soybean": t("Soybean", "सोयाबीन"),
    "sugarcane": t("Sugarcane", "ऊस"),
    "maize": t("Maize", "मका"),
    "tur": t("Tur (pigeon pea)", "तूर"),
    "cotton": t("Cotton", "कापूस"),
    "onion": t("Onion", "कांदा"),
    "jowar": t("Jowar", "ज्वारी"),
    "bajra": t("Bajra", "बाजरी"),
    "vegetables": t("Vegetables", "भाजीपाला"),
    "other": t("Other", "इतर"),
}
SEASONS = {
    "kharif-2025": t("Kharif 2025", "खरीप 2025"),
    "rabi-2024": t("Rabi 2024-25", "रब्बी 2024-25"),
    "kharif-2024": t("Kharif 2024", "खरीप 2024"),
    "kharif-2023": t("Kharif 2023", "खरीप 2023"),
    "kharif-2021": t("Kharif 2021", "खरीप 2021"),
}
ROLES = {
    "neighbour1": t("Neighbour 1", "शेजारी 1"),
    "neighbour2": t("Neighbour 2", "शेजारी 2"),
    "official": t("Village official", "ग्राम अधिकारी"),
}
PEOPLE = {
    "farmer": t("Farmer", "शेतकरी"),
    "gram_sevak": t("Gram Sevak", "ग्रामसेवक"),
    "talathi": t("Talathi", "तलाठी"),
    "sarpanch": t("Sarpanch", "सरपंच"),
    "police_patil": t("Police Patil", "पोलीस पाटील"),
    "krishi_sahayak": t("Agriculture assistant", "कृषी सहायक"),
}
ANSWERS = {
    "yes": t("Yes", "हो"),
    "no": t("No", "नाही"),
    "unsure": t("Not sure", "नक्की माहीत नाही"),
    "named": t("Wrote the farmer's name", "शेतकऱ्याचे नाव लिहिले", "किसान का नाम लिखा"),
    "near": t("Wrote a close name", "जवळपास सारखे नाव लिहिले", "मिलता-जुलता नाम लिखा"),
    "other": t("Wrote a different name", "वेगळे नाव लिहिले", "अलग नाम लिखा"),
}
DOCS = {
    "seed_bill": t("Seed or fertiliser bill", "बियाणे किंवा खताचे बिल"),
    "lease": t("Lease note", "भाडेपट्टा चिठ्ठी"),
    "loan": t("Crop-loan entry", "पीक कर्जाची नोंद"),
    "letter": t("Letter from landowner or Gram Sevak", "जमीनमालक किंवा ग्रामसेवकाचे पत्र"),
    "other": t("Other paper", "इतर कागद"),
}
MARKS = {
    "waiting": t("Waiting for officer check", "अधिकाऱ्याच्या तपासणीची प्रतीक्षा"),
    "checked": t("Checked, real and matches", "तपासले, खरे आणि जुळते"),
    "doubtful": t("Doubtful", "शंकास्पद"),
}
DECISIONS = {"approved": t("Approved", "मंजूर"), "rejected": t("Rejected", "नामंजूर"), "pending": t("Pending", "प्रलंबित")}
LAND_USE = {
    "crop_land": t("Crop land", "पिकाखालील जमीन"),
    "plantation": t("Plantation", "फळबाग"),
    "fallow": t("Fallow land", "पडीक जमीन"),
    "village": t("Village houses", "गावठाण"),
    "river": t("River", "नदी"),
    "scrub": t("Scrub land", "झुडपी जमीन"),
}
ITEMS = [
    ("field", t("Field marked on the map", "नकाशावर शेत दाखवले")),
    ("photo", t("Photo with location", "स्थानासह फोटो")),
    ("radar", t("Radar reading, before and after", "रडार नोंद, आधी आणि नंतर")),
    ("crop", t("Crop reading, before and after", "पिकाची नोंद, आधी आणि नंतर")),
    ("neighbour1", t("First neighbour's answer", "पहिल्या शेजाऱ्याचे उत्तर")),
    ("neighbour2", t("Second neighbour's answer", "दुसऱ्या शेजाऱ्याचे उत्तर")),
    ("official", t("Village official's answer", "ग्राम अधिकाऱ्याचे उत्तर")),
    ("paper", t("Written proof of who grew the crop", "पीक कोणी घेतले याचा लेखी पुरावा")),
]
DISCLAIMER = t(
    "Draft prepared by Dastavez to support an authorised officer. It does not establish ownership and does not approve compensation.",
    "अधिकृत अधिकाऱ्याच्या मदतीसाठी दस्तावेज़ने तयार केलेला मसुदा. हा मालकी सिद्ध करत नाही आणि भरपाई मंजूर करत नाही.",
)
SAMPLE = t("SAMPLE: made-up people and parcels", "नमुना: काल्पनिक व्यक्ती आणि शेते")


EVENT_KINDS = {
    "flood": t("Flood", "पूर", "बाढ़"),
    "rain": t("Heavy rain", "अतिवृष्टी", "भारी बारिश"),
    "cyclone": t("Cyclone", "चक्रीवादळ", "चक्रवात"),
}


def event_name(kind: str, date: str, name: str = "") -> dict:
    """The officer's own name for a disaster, else its kind and date."""
    k = EVENT_KINDS.get(kind, EVENT_KINDS["flood"])
    return same(name) if name else {g: f"{k[g]}, {day(date, g, True)}" for g in LANGS}


def season_of(date: str) -> str:
    """The farming season a disaster falls in."""
    y, m = int(date[:4]), int(date[5:7])
    if 6 <= m <= 10:
        return f"kharif-{y}"
    if m > 10 or m < 4:
        return f"rabi-{y if m > 10 else y - 1}"
    return f"summer-{y}"


def season_name(key: str) -> dict:
    if key in SEASONS:
        return SEASONS[key]
    k, _, y = key.partition("-")
    if not y.isdigit() or k not in ("kharif", "rabi", "summer"):
        return same(key)
    n = {"kharif": ("Kharif", "खरीप", "खरीफ"), "rabi": ("Rabi", "रब्बी", "रबी"), "summer": ("Summer", "उन्हाळी", "ज़ायद")}[
        k
    ]
    y = f"{y}-{(int(y) + 1) % 100:02d}" if k == "rabi" else y
    return t(*(f"{x} {y}" for x in n))


def _who(n):
    return "1 जणाने" if n == 1 else f"{n} जणांनी"


def _hi(n):
    return "1 व्यक्ति ने" if n == 1 else f"{n} लोगों ने"


def _people(yes, no, answered):
    if not answered:
        return t("No witness has answered yet.", "अजून कोणत्याही साक्षीदाराने उत्तर दिलेले नाही.")
    if no and yes:
        return t(
            f"{yes} said yes and {no} said no.",
            f"{_who(yes)} हो आणि {_who(no)} नाही म्हटले.",
            f"{_hi(yes)} हाँ और {_hi(no)} नहीं कहा।",
        )
    if no:
        return t(f"{no} said no.", f"{_who(no)} नाही म्हटले.", f"{_hi(no)} नहीं कहा।")
    if yes:
        return t(
            f"{yes} of {answered} witnesses said yes." if answered > 1 else "One witness said yes.",
            f"{answered} पैकी {_who(yes)} हो म्हटले.",
            f"{answered} में से {_hi(yes)} हाँ कहा।",
        )
    return t("The witnesses were not sure.", "साक्षीदारांना नक्की माहीत नव्हते.")


def far(m: float | None) -> dict:
    """A distance as people say it: metres up to a kilometre, then kilometres."""
    m = m or 0
    if round(m) < 1000:
        return t(f"{round(m)} m", f"{round(m)} मीटर", f"{round(m)} मीटर")
    n = f"{m / 1000:.0f}" if m >= 9950 else f"{m / 1000:.1f}".removesuffix(".0")
    return t(f"{n} km", f"{n} किमी", f"{n} किमी")


def join(*p):
    return {k: " ".join(x[k] for x in p if x) for k in LANGS}


def reasons(c: dict, m: dict | None, meta: dict, name: dict) -> list[dict]:
    """One plain reason for each of the four questions."""
    ppl = _people(c["flood_yes"], c["flood_no"], c["answered"]), _people(c["damage_yes"], c["damage_no"], c["answered"])
    if not m:
        s1 = s2 = t("This field has no satellite reading.", "या शेताची उपग्रह नोंद नाही.")
        if meta.get("waiting"):
            s1 = s2 = t(
                "The satellite has not passed over since this disaster, or its picture is not ready. This part fills in by itself.",
                "या आपत्तीनंतर उपग्रह अजून येथून गेलेला नाही, किंवा त्याचे चित्र तयार नाही. हा भाग आपोआप भरला जाईल.",
                "इस आपदा के बाद उपग्रह अभी यहाँ से नहीं गुज़रा, या उसकी तस्वीर तैयार नहीं है। यह हिस्सा अपने आप भर जाएगा।",
            )
    else:
        d1, d2 = meta["radar_after"], (meta.get("crop_before"), meta.get("crop_after"))
        pc = round(m["wet"] * 100)
        if m["pixels"] < 25:
            s1 = s2 = t(
                f"This field is only {m['area_ha']} ha. It is too small for the satellite to judge alone.",
                f"हे शेत फक्त {m['area_ha']} हेक्टर आहे. फक्त उपग्रहावरून ठरवण्यासाठी ते खूप लहान आहे.",
                f"यह खेत केवल {m['area_ha']} हेक्टेयर है। केवल उपग्रह से तय करने के लिए यह बहुत छोटा है।",
            )
        else:
            if m["wet"] <= 0.10:
                s1 = t(
                    f"The satellite saw no standing water here on {day(d1, 'en')}. Water that came and left between passes would not be seen.",
                    f"{day(d1, 'mr')} रोजी उपग्रहाला येथे साचलेले पाणी दिसले नाही. दोन फेऱ्यांच्या मध्ये येऊन गेलेले पाणी दिसत नाही.",
                    f"{day(d1, 'hi')} को उपग्रह को यहाँ ठहरा पानी नहीं दिखा। दो चक्करों के बीच आकर उतर गया पानी नहीं दिखता।",
                )
            else:
                s1 = t(
                    f"Radar saw new water over {pc}% of this field on {day(d1, 'en')}.",
                    f"{day(d1, 'mr')} रोजी रडारला या शेताच्या {pc}% भागावर नवीन पाणी दिसले.",
                    f"{day(d1, 'hi')} को रडार को इस खेत के {pc}% हिस्से पर नया पानी दिखा।",
                )
            b, a = m["before"], m["after"]
            if not d2[1]:
                s2 = t(
                    "There is no clear crop picture from after the disaster yet.",
                    "आपत्तीनंतरचे पिकाचे स्वच्छ चित्र अजून मिळालेले नाही.",
                    "आपदा के बाद की फ़सल की साफ़ तस्वीर अभी नहीं मिली है।",
                )
            elif m["clear"] < 0.8:
                s2 = t(
                    "Clouds covered part of this field, so the crop reading is weak.",
                    "शेताच्या काही भागावर ढग होते, त्यामुळे पिकाची नोंद कमकुवत आहे.",
                )
            elif b - a >= 0.10:
                s2 = t(
                    f"Greenness fell from {b:.2f} to {a:.2f} between {day(d2[0], 'en')} and {day(d2[1], 'en')}.",
                    f"{day(d2[0], 'mr')} ते {day(d2[1], 'mr')} दरम्यान हिरवेपणा {b:.2f} वरून {a:.2f} झाला.",
                    f"{day(d2[0], 'hi')} से {day(d2[1], 'hi')} के बीच हरियाली {b:.2f} से घटकर {a:.2f} हुई।",
                )
            else:
                s2 = t(
                    f"Greenness did not fall: {b:.2f} on {day(d2[0], 'en')} and {a:.2f} on {day(d2[1], 'en')}.",
                    f"हिरवेपणा कमी झाला नाही: {day(d2[0], 'mr')} रोजी {b:.2f} आणि {day(d2[1], 'mr')} रोजी {a:.2f}.",
                    f"हरियाली नहीं घटी: {day(d2[0], 'hi')} को {b:.2f} और {day(d2[1], 'hi')} को {a:.2f}।",
                )
    d = c["photo_metres"]
    if d is None:
        s3 = t("There is no photo with a location yet.", "स्थानासह फोटो अजून नाही.")
    elif d < 1:
        s3 = t("The photo was taken inside the marked field.", "फोटो नकाशावर दाखवलेल्या शेतातच काढला आहे.")
        if c.get("official"):
            s3 = t(
                "An official photo was taken inside the marked field.", "अधिकृत फोटो नकाशावर दाखवलेल्या शेतातच काढला आहे."
            )
    else:
        s3 = t(
            f"The photo was taken {far(d)['en']} from the marked field.",
            f"फोटो दाखवलेल्या शेतापासून {far(d)['mr']}वर काढला आहे.",
            f"फ़ोटो दिखाए गए खेत से {far(d)['hi']} दूर लिया गया है।",
        )
    n, o, k = c["names_claimant"], c["names_other"], c["answered"]
    if o:
        s4 = t(
            f"{o} of {k} witnesses {'names' if o == 1 else 'name'} a different grower. Please check in person.",
            f"{k} पैकी {_who(o)} दुसऱ्या व्यक्तीचे नाव सांगितले. कृपया प्रत्यक्ष तपासा.",
            f"{k} में से {_hi(o)} किसी और का नाम बताया। कृपया खुद जाकर जाँचें।",
        )
    elif not k and not c["paper"]:
        s4 = t(
            "No witness has answered yet, and there is no checked paper.",
            "अजून कोणत्याही साक्षीदाराने उत्तर दिलेले नाही आणि तपासलेला कागद नाही.",
        )
    else:
        s4 = (
            t(
                f"{n} of {k} witnesses wrote {name['en']}'s name when asked who grew this crop.",
                f"हे पीक कोणी घेतले असे विचारल्यावर {k} पैकी {n} साक्षीदारांनी {name['mr']} यांचे नाव लिहिले.",
                f"यह फ़सल किसने उगाई, यह पूछने पर {k} में से {n} गवाहों ने {name['hi']} का नाम लिखा।",
            )
            if k
            else t("No witness has answered yet.", "अजून कोणत्याही साक्षीदाराने उत्तर दिलेले नाही.")
        )
        if c["paper"]:
            s4 = join(s4, t("An officer has checked a written proof.", "अधिकाऱ्याने लेखी पुरावा तपासला आहे."))
        elif c.get("paper_waiting"):
            s4 = join(s4, t("A paper is waiting for an officer's check.", "एक कागद अधिकाऱ्याच्या तपासणीची वाट पाहत आहे."))
        else:
            s4 = join(
                s4,
                t(
                    "No written proof yet. A letter from the Gram Sevak or landowner would complete this.",
                    "अजून लेखी पुरावा नाही. ग्रामसेवक किंवा जमीनमालकाचे पत्र मिळाल्यास हे पूर्ण होईल.",
                ),
            )
    if c.get("near"):
        s4 = join(
            s4,
            t(
                "One written name is close to the farmer's name. Please compare it yourself.",
                "लिहिलेले एक नाव शेतकऱ्याच्या नावाशी जवळपास जुळते. कृपया स्वतः तुलना करा.",
                "लिखा गया एक नाम किसान के नाम से मिलता-जुलता है। कृपया खुद मिलाकर देखें।",
            ),
        )
    return [join(s1, ppl[0]), join(s2, ppl[1]), s3, s4]


def step_text(s: dict) -> dict:
    n = s["n"]
    return {
        "paper": t("Add and check a written proof of who grew the crop", "पीक कोणी घेतले याचा लेखी पुरावा जोडा आणि तपासा"),
        "witness": t(
            f"Collect {n} more witness answer{'s' if n > 1 else ''}, if they agree",
            f"आणखी {n} साक्षीदारांची उत्तरे घ्या, त्यांची संमती असल्यास",
            f"{n} और गवाहों के जवाब लें, अगर वे सहमत हों" if n > 1 else "एक और गवाह का जवाब लें, अगर वे सहमत हों",
        ),
        "photo": t("Take a photo inside the field with location on", "स्थान (लोकेशन) चालू ठेवून शेतात फोटो काढा"),
        "visit_conflict": t("Visit the field: sources disagree", "शेताला भेट द्या: पुराव्यांमध्ये विसंगती आहे"),
        "visit_small": t(
            "A field visit would help: the field is too small for the satellite",
            "शेताला भेट दिल्यास मदत होईल: उपग्रहासाठी शेत खूप लहान आहे",
        ),
        "visit_unsure": t("A field visit would help: the evidence is weak", "शेताला भेट दिल्यास मदत होईल: पुरावा कमकुवत आहे"),
    }[s["code"]]


def uncertainties(c, m, meta, photo_source) -> list[dict]:
    u = []
    if meta.get("waiting"):
        u.append(
            t(
                "No satellite picture from after this disaster has arrived yet.",
                "या आपत्तीनंतरचे उपग्रह चित्र अजून आलेले नाही.",
                "इस आपदा के बाद की उपग्रह तस्वीर अभी नहीं आई है।",
            )
        )
    if c.get("written"):
        u.append(
            t(
                "Written names were compared by spelling. Two people can have the same name.",
                "लिहिलेली नावे अक्षरांवरून जुळवली आहेत. दोन व्यक्तींचे नाव सारखे असू शकते.",
                "लिखे गए नाम अक्षरों से मिलाए गए हैं। दो लोगों का नाम एक जैसा हो सकता है।",
            )
        )
    if m:
        u.append(
            t(
                f"Radar passed only on {', '.join(day(r['date'], 'en') for r in m['radar'])}. A short flood between these days can be missed.",
                f"रडार फक्त {', '.join(day(r['date'], 'mr') for r in m['radar'])} या दिवशी गेले. मधल्या दिवसांतील थोड्या वेळाचा पूर दिसणार नाही.",
                f"रडार केवल {', '.join(day(r['date'], 'hi') for r in m['radar'])} को गुज़रा। बीच के दिनों की थोड़ी देर की बाढ़ छूट सकती है।",
            )
        )
        s = m["sureness"]
        if not s["firm"]:
            u.append(
                t(
                    f"The flood result changes with our settings: {round(s['low'] * 100)}% to {round(s['high'] * 100)}% of the field.",
                    f"सेटिंग बदलल्यास पुराचा निकाल बदलतो: शेताचा {round(s['low'] * 100)}% ते {round(s['high'] * 100)}% भाग.",
                    f"सेटिंग बदलने पर बाढ़ का नतीजा बदलता है: खेत का {round(s['low'] * 100)}% से {round(s['high'] * 100)}% हिस्सा।",
                )
            )
        if meta.get("crop_after") and m["before"] - m["after"] >= 0.10:
            u.append(
                t(
                    "A fall in greenness shows damage or harvest. It does not show the cause.",
                    "हिरवेपणा कमी होणे म्हणजे नुकसान किंवा काढणी. त्यातून कारण कळत नाही.",
                )
            )
        if m["pixels"] < 25:
            u.append(
                t(
                    "Satellite detail is about 10 m, so a very small field is uncertain.",
                    "उपग्रहाची अचूकता सुमारे 10 मीटर आहे, त्यामुळे खूप लहान शेताबाबत खात्री नाही.",
                )
            )
    if photo_source == "photo":
        u.append(
            t(
                "Photo location comes from the photo file. It can be faked.",
                "फोटोचे स्थान फोटो फाइलमधून घेतले आहे. ते बनावट असू शकते.",
            )
        )
    elif photo_source == "stamp":
        u.append(
            t(
                "Photo location was read from the words printed on the photo. Compare it with the photo yourself.",
                "फोटोचे स्थान फोटोवर छापलेल्या अक्षरांतून वाचले आहे. ते फोटोशी स्वतः जुळवून पहा.",
            )
        )
    elif photo_source == "phone":
        u.append(
            t(
                "Photo location comes from the phone, not from the photo. It can be faked.",
                "फोटोचे स्थान फोनवरून घेतले आहे, फोटोमधून नाही. ते बनावट असू शकते.",
            )
        )
    if c["answered"]:
        u.append(
            t(
                "Witnesses answered separately, but they could still have agreed beforehand.",
                "साक्षीदारांनी स्वतंत्रपणे उत्तरे दिली, तरी त्यांनी आधी ठरवले असू शकते.",
            )
        )
    if c.get("unsure"):
        u.append(
            t(
                f"{c['unsure']} answer(s) were 'not sure'.",
                f"{c['unsure']} उत्तरे 'नक्की माहीत नाही' अशी होती.",
                f"{c['unsure']} जवाब 'पक्का पता नहीं' थे।",
            )
        )
    return u


def check_text(code: str, **k) -> dict:
    o = k.get("other", "")
    return {
        "photo_reused": t(
            f"The same photo is also used in {o}.", f"हाच फोटो {o} मध्येही वापरला आहे.", f"यही फ़ोटो {o} में भी इस्तेमाल हुआ है।"
        ),
        "photo_old": t(
            f"The photo is dated {day(k.get('date'), 'en', True)}, before the flood.",
            f"फोटोची तारीख {day(k.get('date'), 'mr', True)} आहे, म्हणजे पुराच्या आधीची.",
            f"फ़ोटो की तारीख {day(k.get('date'), 'hi', True)} है, यानी बाढ़ से पहले की।",
        ),
        "photo_no_location": t("The photo has no location.", "फोटोला स्थान नाही."),
        "official_away": t(
            f"The official photo was taken {far(k.get('m'))['en']} outside this field.",
            f"अधिकृत फोटो या शेताच्या {far(k.get('m'))['mr']} बाहेर काढला आहे.",
            f"सरकारी फ़ोटो इस खेत से {far(k.get('m'))['hi']} बाहर लिया गया है।",
        ),
        "photo_far": t(
            f"The photo was taken {far(k.get('m'))['en']} from the field.",
            f"फोटो शेतापासून {far(k.get('m'))['mr']}वर काढला आहे.",
            f"फ़ोटो खेत से {far(k.get('m'))['hi']} दूर लिया गया है।",
        ),
        "same_phone": t(
            "Two witnesses answered from one phone. It could be a shared family phone.",
            "दोन साक्षीदारांनी एकाच फोनवरून उत्तरे दिली. तो कुटुंबाचा एकच फोन असू शकतो.",
        ),
        "witness_far": t(
            f"{k.get('role', {}).get('en')} was about {k.get('km')} km away when answering.",
            f"{k.get('role', {}).get('mr')} उत्तर देताना सुमारे {k.get('km')} किमी दूर होते.",
            f"{k.get('role', {}).get('hi')} जवाब देते समय लगभग {k.get('km')} किमी दूर थे।",
        ),
        "same_parcel": t(f"{o} is on the same field.", f"{o} हा दावा याच शेतावर आहे.", f"{o} इसी खेत पर है।"),
        "overlap": t(
            f"This field overlaps the field in {o}.", f"हे शेत {o} मधील शेतावर येते.", f"यह खेत {o} के खेत से टकराता है।"
        ),
        "paper_name": t(
            f'The name on the paper is "{k.get("seen")}", not the farmer\'s name.',
            f'कागदावरील नाव "{k.get("seen")}" आहे, शेतकऱ्याचे नाव नाही.',
            f'कागज़ पर नाम "{k.get("seen")}" है, किसान का नाम नहीं।',
        ),
        "paper_area": t(
            f"The paper says {k.get('seen')} ha. The marked field is {k.get('have')} ha.",
            f"कागदावर {k.get('seen')} हेक्टर आहे. दाखवलेले शेत {k.get('have')} हेक्टर आहे.",
            f"कागज़ पर {k.get('seen')} हेक्टेयर है। दिखाया गया खेत {k.get('have')} हेक्टेयर है।",
        ),
        "paper_season": t(
            f"The paper is for {k.get('seen')}, a different season.",
            f"कागद {k.get('seen')} या वेगळ्या हंगामाचा आहे.",
            f"कागज़ {k.get('seen')} का है, जो दूसरा मौसम है।",
        ),
        "same_season": t(
            "Another claim is recorded for this field in the same season.", "याच हंगामात या शेतासाठी दुसरा दावा नोंदलेला आहे."
        ),
        "repeat_reason": t(
            f'Earlier claims were rejected {k.get("n")} times with the same recorded reason: "{k.get("why", {}).get("en")}".',
            f'आधीचे दावे {k.get("n")} वेळा याच नोंदलेल्या कारणाने नामंजूर झाले: "{k.get("why", {}).get("mr")}".',
            f'पहले के दावे {k.get("n")} बार इसी दर्ज कारण से नामंज़ूर हुए: "{k.get("why", {}).get("hi")}"।',
        ),
    }[code]


def farmer_summary(name, have, missing, overall, requests_open) -> dict:
    """What the farmer hears. No status words, no score."""
    done = {
        "field": t("your field on the map", "नकाशावरील तुमचे शेत"),
        "photo": t("your photo", "तुमचा फोटो"),
        "radar": t("the flood picture from space", "पुराचे उपग्रह चित्र"),
        "crop": t("the crop picture from space", "पिकाचे उपग्रह चित्र"),
        "neighbours": t("answers from your neighbours", "तुमच्या शेजाऱ्यांची उत्तरे"),
        "official": t("the village official's answer", "ग्राम अधिकाऱ्याचे उत्तर"),
        "paper": t("your paper", "तुमचा कागद"),
    }
    h = ["neighbours" if x.startswith("neighbour") else x for x in have]
    h = list(dict.fromkeys(h))
    lst = lambda k: ", ".join(done[x][k] for x in h)
    out = [
        t(
            f"{name['en']}, your claim is with the office.",
            f"{name['mr']}, तुमचा दावा कार्यालयात पोहोचला आहे.",
            f"{name['hi']}, आपका दावा कार्यालय पहुँच गया है।",
        )
    ]
    if h:
        out.append(t(f"We have {lst('en')}.", f"आमच्याकडे हे आहे: {lst('mr')}.", f"हमारे पास यह है: {lst('hi')}।"))
    if any(x.startswith("neighbour") or x == "official" for x in missing):
        out.append(
            t(
                "We are waiting for the village people to answer. You do not need to do anything.",
                "गावातील लोकांच्या उत्तरांची आम्ही वाट पाहत आहोत. तुम्हाला काही करण्याची गरज नाही.",
            )
        )
    if "paper" in missing:
        out.append(
            t(
                "If you have any paper with your name and this field, you can add it. If not, that is okay.",
                "तुमचे नाव आणि हे शेत असलेला कोणताही कागद असल्यास तुम्ही जोडू शकता. नसेल तरी चालेल.",
            )
        )
    if overall == "conflict":
        out.append(t("The officer may visit your field to check.", "अधिकारी तपासणीसाठी तुमच्या शेताला भेट देऊ शकतात."))
    if requests_open:
        out.append(t("The officer has sent you a message below.", "अधिकाऱ्यांनी तुम्हाला खाली संदेश पाठवला आहे."))
    out.append(t("The officer will decide. This app does not decide.", "निर्णय अधिकारी घेतील. हे अ‍ॅप निर्णय घेत नाही."))
    return join(*out)
