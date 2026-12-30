"""Printable files: claim packet, blank form, receipt, village report, visit sheet. English, Marathi and Hindi."""

from __future__ import annotations

import io
import math
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
import qrcode
import shapely.geometry as sg
from fpdf import FPDF
from fpdf.enums import XPos, YPos

from . import decision as words
from . import texts
from .satellite import scene

FONTS = Path(__file__).resolve().parent.parent / "data" / "fonts"
HEAD = Path(__file__).with_name("pdf_head.png")  # made with tools/make_pdf_head.py
# The same calm teal as the screens. Other colours only show a result.
DEEP, MID, EDGE, NEON, PAPER, INK, SOFT = (
    (18, 63, 75),
    (43, 113, 129),
    (169, 197, 203),
    (200, 245, 60),
    (245, 250, 250),
    (18, 40, 47),
    (75, 99, 107),
)
OK, BAD = (62, 124, 56), (184, 67, 47)
TONE = {"verified": OK, "partial": (176, 113, 0), "conflict": BAD, "missing": (107, 114, 122)}
NEXT = dict(new_x=XPos.LMARGIN, new_y=YPos.NEXT)

L = {
    k: texts.t(*v)
    for k, v in {
        "packet": ("Claim evidence file", "दावा पुरावा फाइल"),
        "claim": ("Claim", "दावा"),
        "farmer": ("Farmer", "शेतकरी"),
        "crop": ("Crop", "पीक"),
        "season": ("Season", "हंगाम"),
        "area": ("Field area", "शेताचे क्षेत्र"),
        "ha": ("ha", "हेक्टर"),
        "disaster": ("Disaster", "आपत्ती", "आपदा"),
        "place": ("Centre of field", "शेताचा मध्यबिंदू"),
        "state": ("Evidence status", "पुराव्याची स्थिती"),
        "complete": ("Evidence items present", "उपलब्ध पुरावे"),
        "of": ("of 8", "/ 8"),
        "questions": ("The four questions", "चार प्रश्न"),
        "list": ("Evidence list", "पुराव्यांची यादी"),
        "no": ("No.", "क्र."),
        "source": ("Source", "स्रोत"),
        "date": ("Date", "तारीख"),
        "says": ("What it shows", "काय दिसते"),
        "gaps": ("What is missing", "काय उपलब्ध नाही"),
        "nogaps": ("Nothing is missing from the eight items.", "आठ गोष्टींपैकी काहीही राहिलेले नाही."),
        "unsure": ("What is uncertain", "कशाबद्दल खात्री नाही"),
        "witness": ("Witness answers", "साक्षीदारांची उत्तरे"),
        "who": ("Who", "कोण"),
        "water": ("Water reached?", "पाणी आले?"),
        "damage": ("Crop damaged?", "नुकसान झाले?"),
        "grower": ("Who grew it?", "पीक कोणाचे?"),
        "when": ("When", "केव्हा"),
        "none": ("No answer yet", "अजून उत्तर नाही"),
        "history": ("Earlier claims in the records", "नोंदींमधील आधीचे दावे"),
        "nohist": (
            "Previous claim history: not available from the records we have.",
            "आधीच्या दाव्यांचा इतिहास: आमच्याकडील नोंदींमध्ये उपलब्ध नाही.",
        ),
        "checks": ("Points for the officer to check", "अधिकाऱ्याने तपासायचे मुद्दे"),
        "nochecks": ("No points raised.", "कोणताही मुद्दा नाही."),
        "seal": ("Seal", "मोहोर"),
        "scan": ("Scan to check that this file has not been changed.", "ही फाइल बदललेली नाही हे तपासण्यासाठी स्कॅन करा."),
        "made": ("Prepared", "तयार केले"),
        "before": ("Before", "आधी"),
        "after": ("After", "नंतर"),
        "water_key": ("Blue: newly under water", "निळा: नव्याने पाण्याखाली"),
        "page": ("Page", "पान"),
        "report": ("Village evidence report", "गाव पुरावा अहवाल"),
        "visits": ("Field visit sheet", "शेत भेट यादी"),
        "strength": ("Strength of evidence", "पुराव्याची ताकद"),
        "officer": ("Officer", "अधिकारी"),
        "receipt": ("Farmer's receipt", "शेतकऱ्याची पावती"),
        "ref": ("Reference number", "संदर्भ क्रमांक"),
        "recorded": ("What was recorded", "काय नोंदवले"),
        "papers": ("Papers given", "दिलेले कागद"),
        "nopapers": ("No papers were given. That is allowed.", "कोणतेही कागद दिले नाहीत. हे चालते."),
        "consent": ("Consent", "संमती"),
        "mobile": ("Mobile", "मोबाईल"),
        "thumb": ("Thumbprint of farmer", "शेतकऱ्याचा अंगठा"),
        "sign": ("Signature", "सही"),
        "thumb_sign": ("Thumbprint or signature", "अंगठा किंवा सही"),
        "village_tal": ("Village and taluka", "गाव आणि तालुका"),
        "f_official": (
            "6. Did a government team take a photo in this field with location?",
            "6. सरकारी पथकाने या शेतात स्थानासह फोटो काढला आहे का?",
        ),
        "f_team": ("If yes, which team, and on which date?", "असल्यास कोणते पथक आणि कोणती तारीख?"),
        "declare": ("Self declaration", "स्वयंघोषणापत्र"),
        "d_note": (
            "This page is about your choice. Someone may read it to you. Ask about anything you do not understand.",
            "हे पान तुमच्या निवडीबद्दल आहे. कोणीही ते तुम्हाला वाचून दाखवू शकते. न समजलेले काहीही विचारा.",
        ),
        "d_ready": (
            "Are you ready to share this information of your own free will?",
            "ही माहिती स्वतःच्या इच्छेने देण्यास तुम्ही तयार आहात का?",
        ),
        "d_yes": ("Yes, I am ready to share it", "हो, मी ती देण्यास तयार आहे"),
        "d_no": ("No, I do not want to share it", "नाही, मला ती द्यायची नाही"),
        "d_if_no": (
            "If you say no, the office keeps nothing from this form and gives the paper back to you.",
            "तुम्ही नाही म्हटल्यास कार्यालय या अर्जातील काहीही जतन करत नाही आणि कागद तुम्हाला परत देते.",
        ),
        "d_reader": ("Name of the person who read this page to me, if any", "हे पान मला वाचून दाखवणाऱ्याचे नाव, असल्यास"),
        "d_date": ("Date", "तारीख"),
        "d_place": ("Place", "ठिकाण"),
        "form": ("Flood claim form", "पूर दावा अर्ज"),
        "formno": ("Form number", "अर्ज क्रमांक"),
        "f_name": ("1. Your full name", "1. तुमचे पूर्ण नाव"),
        "f_mobile": ("2. Your mobile number (or a family member's)", "2. तुमचा मोबाईल नंबर (किंवा घरातील व्यक्तीचा)"),
        "f_crop": ("3. Which crop was in the field?", "3. शेतात कोणते पीक होते?"),
        "f_field": ("4. Mark your field on the map with a cross", "4. नकाशावर तुमच्या शेतावर फुलीची खूण करा"),
        "f_paper": (
            "5. Which papers do you have? It is okay if you have none.",
            "5. तुमच्याकडे कोणते कागद आहेत? काही नसेल तरी चालेल.",
        ),
        "f_agree": ("I understood this and I agree.", "मला हे समजले आणि मी सहमत आहे."),
        "f_w": ("Witness slip", "साक्षीदार चिठ्ठी"),
        "f_w_note": (
            "Cut along the line. Give each person one slip. Each person answers alone.",
            "रेषेवर कापा. प्रत्येकाला एक चिठ्ठी द्या. प्रत्येकाने स्वतंत्रपणे उत्तर द्यावे.",
        ),
        "f_wconsent": (
            "We save your answers, the time and your role. Only the officer for this area can see them. You can say no.",
            "आम्ही तुमची उत्तरे, वेळ आणि तुमची भूमिका जतन करतो. ती फक्त या भागातील अधिकारी पाहू शकतात. तुम्ही नाही म्हणू शकता.",
        ),
        "w_grower": (
            "Who grew the crop in this field? Write that person's name.",
            "या शेतातील पीक कोणी घेतले? त्या व्यक्तीचे नाव लिहा.",
            "इस खेत की फ़सल किसने उगाई? उस व्यक्ति का नाम लिखें।",
        ),
        "w_where": (
            "Where is the field? (map square, landmark)",
            "शेत कुठे आहे? (नकाशातील चौकोन, खूण)",
            "खेत कहाँ है? (नक्शे का खाना, पहचान)",
        ),
        "w_unknown": (
            "I do not know this field. Ask someone else.",
            "मला हे शेत माहीत नाही. दुसऱ्या कोणाला विचारा.",
            "मैं यह खेत नहीं जानता/जानती। किसी और से पूछें।",
        ),
        "hear": ("Scan to hear this form", "अर्ज ऐकण्यासाठी स्कॅन करा", "फ़ॉर्म सुनने के लिए स्कैन करें"),
        "hear_slip": ("Scan to hear", "ऐकण्यासाठी स्कॅन करा", "सुनने के लिए स्कैन करें"),
        "event": ("Disaster", "आपत्ती", "आपदा"),
        "f_office": ("For the office", "कार्यालयासाठी"),
        "stop": ("Stop", "थांबा"),
        "why": ("Reason for visit", "भेटीचे कारण"),
        "km": ("km from last stop", "मागील थांब्यापासून किमी"),
        "found": ("What I saw", "मी काय पाहिले"),
        "village": ("Village", "गाव"),
        "sum": ("Summary", "सारांश"),
        "claims": ("Claims", "दावे"),
        "decision": ("Decision on the claim", "दाव्यावरील निर्णय", "दावे पर फ़ैसला"),
        "rno": ("Receipt number", "पावती क्रमांक", "रसीद नंबर"),
        "by": ("Decided by", "निर्णय घेणारे", "फ़ैसला लेने वाले"),
        "post": ("Post", "पद", "पद"),
        "at": ("Date and time", "तारीख आणि वेळ", "तारीख और समय"),
        "reason": ("Reason given by the officer", "अधिकाऱ्याने दिलेले कारण", "अधिकारी का दिया कारण"),
        "agreed": (
            "What the officer has agreed to",
            "अधिकाऱ्याने मान्य केलेल्या अटी",
            "अधिकारी ने इन शर्तों को माना है",
        ),
        "nextup": ("What to do now", "आता काय करायचे", "अब क्या करें"),
        "replaced": (
            "This replaces the earlier decision",
            "हा निर्णय आधीच्या निर्णयाच्या जागी आहे",
            "यह पहले के फ़ैसले की जगह है",
        ),
        "scan_d": (
            "Scan this code to see the officer's name and the decision in our record. If they differ from this paper, do not trust the paper.",
            "आमच्या नोंदीतील अधिकाऱ्याचे नाव आणि निर्णय पाहण्यासाठी हा कोड स्कॅन करा. ते या कागदापेक्षा वेगळे असल्यास कागदावर विश्वास ठेवू नका.",
            "हमारे रिकॉर्ड में अधिकारी का नाम और फ़ैसला देखने के लिए यह कोड स्कैन करें। वे इस काग़ज़ से अलग हों तो काग़ज़ पर भरोसा न करें।",
        ),
        "o_sign": ("Signature of the officer", "अधिकाऱ्याची सही", "अधिकारी के हस्ताक्षर"),
        "o_stamp": ("Office stamp", "कार्यालयाचा शिक्का", "दफ़्तर की मुहर"),
        "f_got": ("Received by the farmer", "शेतकऱ्याला मिळाली", "किसान को मिली"),
        "avg": ("Average items present", "सरासरी उपलब्ध पुरावे"),
    }.items()
}
CONSENT = texts.t(
    "We ask about this field to prepare a flood claim file. We save your answers, your mobile number, your field, any photo or paper you give, and the time. Only the officer for this area can see them. To help a witness find the field, the officer may show them its place and a photo of it, without your name. You can say no, and you can withdraw later.",
    "पुराच्या दाव्याची फाइल तयार करण्यासाठी आम्ही या शेताबद्दल विचारत आहोत. आम्ही तुमची उत्तरे, मोबाईल नंबर, शेत, तुम्ही दिलेला फोटो किंवा कागद आणि वेळ जतन करतो. हे फक्त या भागातील अधिकारी पाहू शकतात. साक्षीदाराला शेत ओळखता यावे म्हणून अधिकारी तुमचे नाव न सांगता शेताची जागा आणि शेताचा फोटो दाखवू शकतात. तुम्ही नाही म्हणू शकता आणि नंतर संमती मागेही घेऊ शकता.",
    "बाढ़ के दावे की फ़ाइल बनाने के लिए हम इस खेत के बारे में पूछ रहे हैं। हम आपके जवाब, आपका मोबाइल नंबर, आपका खेत, आपका दिया कोई भी फ़ोटो या कागज़ और समय सेव करते हैं। इन्हें केवल इस क्षेत्र के अधिकारी देख सकते हैं। गवाह खेत पहचान सके, इसके लिए अधिकारी आपका नाम बताए बिना खेत की जगह और उसका फ़ोटो दिखा सकते हैं। आप मना कर सकते हैं, और बाद में सहमति वापस भी ले सकते हैं।",
)
DECLARATION = [
    texts.t(
        "I give this information of my own free will. Nobody forced me, and nobody promised me money for it.",
        "मी ही माहिती स्वतःच्या इच्छेने देत आहे. कोणीही जबरदस्ती केलेली नाही आणि त्यासाठी पैशांचे आश्वासन दिलेले नाही.",
    ),
    texts.t(
        "What I have told is true, as far as I know.",
        "मी सांगितलेली माहिती माझ्या माहितीप्रमाणे खरी आहे.",
    ),
    texts.t(
        "The office may use it only to prepare this flood claim file, and may ask my neighbours and village officials about this field.",
        "कार्यालय ही माहिती फक्त या पूर दाव्याची फाइल तयार करण्यासाठी वापरू शकते आणि या शेताबद्दल माझ्या शेजाऱ्यांना व ग्राम अधिकाऱ्यांना विचारू शकते.",
    ),
    texts.t(
        "I know that this form does not prove who owns the land and does not promise compensation. The officer decides.",
        "या अर्जामुळे जमिनीची मालकी सिद्ध होत नाही आणि भरपाईचे आश्वासन मिळत नाही, हे मला माहीत आहे. निर्णय अधिकारी घेतात.",
    ),
    texts.t(
        "I know that I can see, correct or withdraw this information later at the office.",
        "मला ही माहिती नंतर कार्यालयात पाहता, दुरुस्त करता किंवा मागे घेता येते, हे मला माहीत आहे.",
    ),
]
WITHDRAW = texts.t(
    "To see, correct or withdraw this information, go to the office with this receipt, or log in with your mobile number.",
    "ही माहिती पाहण्यासाठी, दुरुस्त करण्यासाठी किंवा मागे घेण्यासाठी ही पावती घेऊन कार्यालयात या किंवा तुमच्या मोबाईल नंबरने लॉग इन करा.",
)


@lru_cache
def logo_shapes(dark: bool) -> list[tuple[str, list]]:
    """The logo of the app (Logo in web/src/ui.jsx) as plain shapes, on a page of 100 by 124.
    The lines are cut at the edge of the page here, because the PDF maker cannot do that itself."""
    sheet, arcs, bank, river = (
        ("#F5FAFA", "#82ABB4", "#F5FAFA", "#2B7181") if dark else ("#123F4B", "#F5FAFA", "#123F4B", "#82ABB4")
    )
    turn = lambda x, y, r, a, b: [
        (x + r * math.cos(math.radians(k)), y + r * math.sin(math.radians(k))) for k in np.linspace(a, b, 24)
    ]
    page = sg.Polygon(
        turn(12, 12, 12, 180, 270) + [(66, 0), (100, 34)] + turn(88, 112, 12, 0, 90) + turn(12, 112, 12, 90, 180)
    )
    flow = []
    for a, b, c, d in (((-6, 100), (16, 86), (32, 108), (54, 96)), ((54, 96), (76, 84), (86, 78), (108, 88))):
        for k in np.linspace(0, 1, 40):
            q = 1 - k
            flow.append(tuple(q**3 * a[n] + 3 * q * q * k * b[n] + 3 * q * k * k * c[n] + k**3 * d[n] for n in (0, 1)))
    line = lambda pts, w: sg.LineString(pts).buffer(w / 2, cap_style="flat", resolution=24).intersection(page)
    out = [(sheet, page)]
    for q in (8, 17, 26, 35):
        x, y = q * 0.96, q * 1.12
        top = [(50 - x * math.cos(k), 90 - y * math.sin(k)) for k in np.linspace(0, math.pi, 60)]
        out.append((arcs, line([(50 - x, 140)] + top + [(50 + x, 140)], 4.8)))
    out += [(bank, line(flow, 19)), (river, line(flow, 10.5))]
    out.append(("#C8F53C", sg.Polygon([(66, 0), (66, 26)] + turn(74, 26, 8, 180, 90) + [(100, 34)])))
    return [(c, list(g.geoms) if hasattr(g, "geoms") else [g]) for c, g in out]


def logo(dark: bool) -> bytes:
    ring = lambda r: "M" + "L".join(f"{x:.2f} {y:.2f}" for x, y in list(r.coords)[:-1]) + "Z"
    body = "".join(
        f'<path fill="{c}" fill-rule="evenodd" d="{"".join(ring(r) for g in gs for r in (g.exterior, *g.interiors))}"/>'
        for c, gs in logo_shapes(dark)
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 124" width="100" height="124">{body}</svg>'.encode()
    )


def qr_png(data: str, box=8, strong=False) -> io.BytesIO:
    level = qrcode.constants.ERROR_CORRECT_H if strong else qrcode.constants.ERROR_CORRECT_M
    q = qrcode.QRCode(border=1, box_size=box, error_correction=level)
    q.add_data(data)
    b = io.BytesIO()
    q.make_image(fill_color="#123F4B", back_color="white").save(b, "PNG")
    b.seek(0)
    return b


class Doc(FPDF):
    def __init__(self, lang, title, foot):
        super().__init__(format="A4")
        self.lang, self.head_title, self.foot = lang, title, foot
        for s, f in (("", "Regular"), ("B", "Bold")):
            self.add_font("Mukta", s, FONTS / f"Mukta-{f}.ttf")
        self.add_font("Rozha", "", FONTS / "RozhaOne-Regular.ttf")
        # an English name at the start of a line must not switch off the Marathi and Hindi letter shapes
        self.set_text_shaping(True, script=None if lang == "en" else "deva")
        self.set_margins(14, 12, 14)
        self.set_auto_page_break(True, 16)
        self.set_title(title)

    def l(self, k):
        return L[k][self.lang]

    def ink(self, c=INK):
        self.set_text_color(*c)

    def f(self, size=9.5, bold=False, c=INK):
        self.set_font("Mukta", "B" if bold else "", size)
        self.ink(c)

    def header(self):
        self.image(HEAD, 0, 0, 210, 20.4)
        self.image(io.BytesIO(logo(True)), 14, 2.8, h=13.4)
        self.set_xy(27.6, 3)
        self.set_font("Rozha", "", 16)
        self.ink((255, 255, 255))
        self.cell(80, 7.5, "Dastavez" if self.lang == "en" else "दस्तावेज़")
        self.set_xy(27.6, 10.2)
        self.f(9, c=(195, 220, 225))
        self.cell(110, 5, self.head_title)
        if self.foot.get("sample"):  # on its own solid box, so the words never lie on the lines
            self.f(8.2, True, DEEP)
            w = self.get_string_width(texts.SAMPLE[self.lang]) + 6
            self.set_fill_color(225, 237, 239)
            self.rect(196 - w, 5.2, w, 6.2, "F", round_corners=True, corner_radius=1.4)
            self.set_xy(196 - w, 5.2)
            self.cell(w, 6.2, texts.SAMPLE[self.lang], align="C")
        self.set_xy(14, 24)

    def footer(self):
        self.set_y(-13)
        self.set_draw_color(207, 223, 226)
        self.set_line_width(0.2)
        self.line(14, self.get_y(), 196, self.get_y())
        self.f(7.4, c=SOFT)
        self.set_y(-12)
        self.cell(158, 4, self.foot.get("left", "")[:150])
        self.cell(24, 4, f"{self.l('page')} {self.page_no()} / {{nb}}", align="R")
        if self.foot.get("note"):
            self.set_y(-8.4)
            self.cell(182, 4, self.foot["note"])

    def stamp(self, text, tone, cx, cy, size=15):
        """The tilted stamp of the claim page."""
        self.f(size, True, tone)
        w, h = self.get_string_width(text) + 11, size * 0.76
        with self.rotation(4, cx, cy):
            self.set_draw_color(*tone)
            self.set_line_width(0.9)
            self.rect(cx - w / 2, cy - h / 2, w, h, round_corners=True, corner_radius=1.6)
            self.set_line_width(0.25)
            self.rect(cx - w / 2 + 1.1, cy - h / 2 + 1.1, w - 2.2, h - 2.2, round_corners=True, corner_radius=1)
            self.set_xy(cx - w / 2, cy - h / 2)
            self.cell(w, h, text, align="C")

    def sign(self, status, x, y):
        """The small sign beside a status word, as on the screens, so it can be read without colour."""
        tone = TONE[status]
        self.set_draw_color(*tone)
        self.set_line_width(0.45)
        if status == "verified":
            self.line(x, y + 1.5, x + 1, y + 2.5)
            self.line(x + 1, y + 2.5, x + 2.9, y + 0.5)
        elif status == "conflict":
            self.polygon([(x + 1.5, y + 0.1), (x + 3, y + 2.8), (x, y + 2.8)])
        else:
            self.set_dash_pattern(*((0.8, 0.6) if status == "partial" else (0, 0)))
            self.ellipse(x + 0.2, y + 0.3, 2.6, 2.6)
            self.set_dash_pattern()

    def fit(self, text, w):
        """Long names stay inside their box."""
        text = str(text)
        if self.get_string_width(text) <= w:
            return text
        while text and self.get_string_width(text + "...") > w:
            text = text[:-1]
        return text.rstrip(", ") + "..."

    def head(self, text, gap=2.4, keep=262):
        self.ln(gap)
        if self.get_y() > keep:
            self.add_page()
        self.set_font("Rozha", "", 12.5)
        self.ink(DEEP)
        self.cell(0, 6.5, text, **NEXT)

    def p(self, text, size=9.2, c=INK, bold=False, w=0, lh=4.6):
        self.f(size, bold, c)
        self.multi_cell(w, lh, text, align="L", **NEXT)

    def dots(self, rows, size=9, c=INK):
        for r in rows:
            y = self.get_y()
            if y > 274:
                self.add_page()
                y = self.get_y()
            self.set_fill_color(*MID)
            self.rect(15, y + 1.6, 1.5, 1.5, "F")
            self.set_x(19)
            self.f(size, c=c)
            self.multi_cell(177, 4.5, r, align="L", **NEXT)

    def tab(self, heads, rows, widths, size=8.4, tone_col=None, lh=4.3):
        need = (len(rows) + 1) * (lh + 1.6)
        if need < 60 and self.get_y() + need > 279:
            self.add_page()
        self.f(size)
        self.set_fill_color(255, 255, 255)
        with self.table(
            col_widths=widths,
            width=182,
            line_height=lh,
            padding=(0.8, 1.4),
            borders_layout="HORIZONTAL_LINES",
            text_align="LEFT",
            first_row_as_headings=bool(heads),
            headings_style=self._head(size),
        ) as t:
            self.set_draw_color(207, 223, 226)
            self.set_line_width(0.2)
            for r in ([heads] if heads else []) + rows:
                row = t.row()
                for x in r:
                    row.cell(str(x))

    def _head(self, size):
        from fpdf.fonts import FontFace

        return FontFace(family="Mukta", emphasis="BOLD", size_pt=size, color=DEEP, fill_color=(225, 237, 239))


def field_pictures(scene_key, ring, dates) -> list[bytes]:
    """Before and after pictures of one field, with water in blue."""
    sc, out = scene(scene_key), []
    p = sc.to_px(ring)
    cx, cy = p.mean(0)
    half = max(np.ptp(p[:, 0]) * 1.25, np.ptp(p[:, 1]) * 2.0, 90)
    x0, y0 = int(np.clip(cx - half, 0, sc.w - 2 * half)), int(np.clip(cy - half * 0.62, 0, sc.h - 1.24 * half))
    W, H = int(2 * half), int(1.24 * half)
    wet = sc.newly_wet(dates["radar_after"])
    for d, water in ((dates["crop_before"], False), (dates["crop_after"], True)):
        f = sc.folder / f"colour_{d}.png"
        img = (cv2.imread(str(f)) if d and f.exists() else sc.backdrop()).astype(np.float32)
        img = 255 * (np.clip(img / 255, 0, 1) ** 0.8)
        if water:
            img[wet] = img[wet] * 0.62 + np.array([170, 128, 32]) * 0.38
        img = cv2.resize(
            img[y0 : y0 + H, x0 : x0 + W].clip(0, 255).astype(np.uint8), (900, 558), interpolation=cv2.INTER_CUBIC
        )
        q = np.rint((p - [x0, y0]) * [900 / W, 558 / H]).astype(np.int32)
        cv2.polylines(img, [q], True, (255, 255, 255), 9, cv2.LINE_AA)
        cv2.polylines(img, [q], True, (35, 168, 239), 5, cv2.LINE_AA)
        out.append(cv2.imencode(".jpg", img, [1, 86])[1].tobytes())
    return out


def packet(content: dict, verify_url: str, seal: dict) -> bytes:
    g, c = content["lang"], content
    d = Doc(
        g,
        L["packet"][g],
        {"sample": c["sample"], "left": texts.DISCLAIMER[g], "note": f"{c['packet']}   {seal['hash'][:32]}"},
    )
    d.add_page()
    top = d.get_y()
    d.set_font("Rozha", "", 25)
    d.ink(DEEP)
    d.cell(126, 11, d.fit(c["farmer"], 124), **NEXT)
    d.f(10.5, c=SOFT)
    d.cell(126, 5.4, f"{d.l('claim')} {c['claim']}", **NEXT)
    d.stamp(texts.STATUS[c["status"]][g], TONE[c["status"]], 172, top + 8.6)
    d.set_xy(14, top + 19)
    rows = [
        (d.l("crop"), f"{c['crop']}, {c['season']}"),
        (d.l("area"), f"{c['area_ha']} {d.l('ha')}"),
        (d.l("disaster"), c.get("disaster") or texts.day(c["disaster_date"], g, True)),
        (d.l("place"), f"{c['centre'][1]:.5f}, {c['centre'][0]:.5f}"),
        (d.l("complete"), f"{c['completeness']} {d.l('of')}"),
    ]
    y = d.get_y()
    for i, (a, b) in enumerate(rows):
        x = 14 + (i % 3) * 61
        yy = y + (i // 3) * 9.6
        d.set_xy(x, yy)
        d.f(7.8, c=SOFT)
        d.cell(60, 3.8, a)
        d.set_xy(x, yy + 3.6)
        d.f(10, True)
        d.cell(60, 5, b)
    d.set_xy(14, y + 20.5)
    if c.get("_pictures"):
        y = d.get_y()
        for i, (img, k, dt_) in enumerate(
            zip(c["_pictures"], ("before", "after"), (c["dates"]["crop_before"], c["dates"]["crop_after"]))
        ):
            x = 14 + i * 92.5
            d.image(io.BytesIO(img), x, y, 89.5, 48)
            d.set_xy(x, y + 48.4)
            d.f(8, c=SOFT)
            d.cell(
                89,
                4,
                f"{d.l(k)}: {texts.day(dt_, g, True) if dt_ else '-'}"
                + (f". {d.l('water_key')} ({texts.day(c['dates']['radar_after'], g)})" if i else ""),
            )
        d.set_xy(14, y + 52.5)
    d.head(d.l("questions"), 1)
    for a in range(0, len(c["questions"]), 2):
        pair, w = c["questions"][a : a + 2], 88.5
        d.f(8.8)
        high = 0
        for q in pair:
            d.f(9.6, True)
            q_lines = d.multi_cell(w - 27, 4.6, q["q"], align="L", dry_run=True, output="LINES")
            d.f(8.8)
            why = d.multi_cell(w, 4.3, q["why"], align="L", dry_run=True, output="LINES")
            high = max(high, 2.2 + 4.6 * len(q_lines) + 0.6 + 4.3 * len(why))
        if d.get_y() + high > 278:
            d.add_page()
        y = d.get_y() + 0.6
        for i, q in enumerate(pair):
            x, tone = 14 + i * (w + 5), TONE[q["status"]]
            d.set_fill_color(*tone)
            d.rect(x, y, w, 0.7, "F")
            d.f(9, True, tone)
            word = texts.STATUS[q["status"]][g]
            tw = d.get_string_width(word) + 1
            d.sign(q["status"], x + w - tw - 4, y + 2.9)
            d.set_xy(x + w - tw, y + 2)
            d.cell(tw, 4.6, word, align="R")
            d.set_xy(x, y + 2)
            d.f(9.6, True)
            d.multi_cell(w - 27, 4.6, q["q"], align="L", new_x=XPos.LEFT, new_y=YPos.NEXT)
            d.set_xy(x, d.get_y() + 0.4)
            d.f(8.8, c=SOFT)
            d.multi_cell(w, 4.3, q["why"], align="L", **NEXT)
        d.set_xy(14, y + high + 2)
    d.head(d.l("list"))
    d.tab(
        [d.l("no"), d.l("source"), d.l("date"), d.l("says")],
        [[e["id"], e["source"], texts.day(e["date"], g, True) if e["date"] else "-", e["text"]] for e in c["evidence"]],
        (9, 45, 28, 100),
    )
    d.head(d.l("witness"), keep=247)
    d.tab(
        [d.l("who"), d.l("water"), d.l("damage"), d.l("grower"), d.l("when")],
        [
            [w["who"]]
            + ([w["flood"], w["damage"], w["grower"], w["at"]] if w.get("at") else [d.l("none"), "-", "-", "-"])
            for w in c["witnesses"]
        ],
        (34, 34, 34, 42, 38),
    )
    d.head(d.l("gaps"))
    d.dots(c["gaps"] or [d.l("nogaps")])
    d.head(d.l("unsure"))
    d.dots(c["uncertain"])
    d.head(d.l("history"))
    d.dots(
        [
            f"{h['season']}, {h['scheme']}: {h['decision']}" + (f". {h['reason']}" if h["reason"] else "")
            for h in c["history"]
        ]
        or [d.l("nohist")]
    )
    d.head(d.l("checks"))
    d.dots(c["checks"] or [d.l("nochecks")])
    if d.get_y() > 238:
        d.add_page()
    d.ln(3)
    y = d.get_y()
    d.set_fill_color(*PAPER)
    d.set_draw_color(*EDGE)
    d.set_line_width(0.4)
    d.rect(14, y, 182, 35, "DF", round_corners=True, corner_radius=2)
    d.image(qr_png(verify_url), 17, y + 2.5, 30, 30)
    d.set_xy(51, y + 3)
    d.set_font("Rozha", "", 13)
    d.ink(DEEP)
    d.cell(140, 6, d.l("seal"), **NEXT)
    d.set_x(51)
    d.f(9)
    d.cell(140, 4.6, d.l("scan"), **NEXT)
    d.set_x(51)
    d.f(8.2, c=SOFT)
    d.cell(140, 4.4, f"{c['packet']}   {d.l('made')}: {c['made']}   {c['officer']}", **NEXT)
    d.set_x(51)
    d.f(7.6, c=SOFT)
    d.cell(140, 4.2, f"SHA-256  {seal['hash']}", **NEXT)
    d.set_x(51)
    d.multi_cell(142, 3.8, f"Ed25519  {seal['signature']}", align="L", **NEXT)
    d.set_xy(14, y + 37)
    d.p(texts.DISCLAIMER[g], 9, DEEP, True)
    return bytes(d.output())


SPEAKER = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#ffffff"/><path d="M5 9.5h3.2L12.5 6v12l-4.3-3.5H5z" fill="#123F4B"/><path d="M15 9a4 4 0 0 1 0 6M17.2 7a7 7 0 0 1 0 10" stroke="#123F4B" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>"""
ICON = {
    "water": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 5C17 15 13 20 13 27a11 11 0 0 0 22 0C35 20 31 15 24 5Z" fill="#2B7181"/><path d="M5 43q5-5 10 0t10 0t10 0t9 0" fill="none" stroke="#2B7181" stroke-width="3"/></svg>',
    "crop": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 44V20" stroke="#123F4B" stroke-width="3" fill="none"/><path d="M24 30C12 30 8 22 8 15C18 15 24 20 24 30Z" fill="#2B7181"/><path d="M24 24C36 24 40 15 40 8C30 8 24 14 24 24Z" fill="#2B7181"/><path d="M8 44H40" stroke="#82ABB4" stroke-width="3"/></svg>',
    "person": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="17" r="8" fill="#82ABB4"/><path d="M14 13Q24 1 34 13Q24 9 14 13Z" fill="#123F4B"/><path d="M8 44Q9 28 24 28Q39 28 40 44Z" fill="#123F4B"/></svg>',
}


def _boxes(d, opts, w=None, size=10):
    y = d.get_y()
    w = w or 178 / len(opts)
    for i, o in enumerate(opts):
        x = d.l_margin + 4 + i * w
        d.set_draw_color(*DEEP)
        d.set_line_width(0.45)
        d.rect(x, y + 0.6, 5.4, 5.4)
        d.set_xy(x + 7, y)
        d.f(size)
        d.cell(w - 8, 6.6, o)
    d.set_xy(d.l_margin, y + 8)


def line_box(d, label, w=176, h=9):
    d.f(10.5, True, DEEP)
    d.cell(0, 6, label, **NEXT)
    y = d.get_y()
    d.set_draw_color(123, 154, 162)
    d.set_line_width(0.25)
    d.rect(18, y + 0.5, w, h)
    d.set_y(y + h + 2)


def hear_code(d, link, x, y, size, key="hear", w=None, icon=True):
    """A QR code that opens the form read aloud, with a loudspeaker so nobody needs to read what it is for."""
    w = w or size + 12
    d.image(qr_png(link, strong=icon), x, y, size, size)
    m = size * 0.22  # small enough for the code to stay readable
    if icon:
        d.image(io.BytesIO(SPEAKER.encode()), x + (size - m) / 2, y + (size - m) / 2, m, m)
    d.set_xy(x + size / 2 - w / 2, y + size + 0.3)
    d.f(7.6, True, DEEP)
    d.multi_cell(w, 3.3, d.l(key), align="C", **NEXT)


def declaration_page(d, form_no, area_name, qr):
    """One full page for the farmer's own choice. Large words, one tick, one thumbprint."""
    g = d.lang
    d.add_page()
    hear_code(d, f"{qr}?part=declare", 172, 21.5, 20)
    d.set_xy(14, 24)
    d.set_font("Rozha", "", 20)
    d.ink(DEEP)
    d.cell(150, 9, L["declare"][g], **NEXT)
    d.p(f"{L['formno'][g]}: {form_no}     {area_name}", 10.5, SOFT)
    d.ln(1)
    d.p(L["d_note"][g], 10.5, SOFT, w=150, lh=5.2)
    d.set_y(max(d.get_y(), 47) + 1.5)
    line_box(d, L["f_name"][g].split(". ", 1)[1])
    for i, x in enumerate(DECLARATION, 1):
        y = d.get_y() + 1.6
        d.set_fill_color(*DEEP)
        d.ellipse(16, y, 7, 7, "F")
        d.set_xy(16, y + 0.2)
        d.f(10.5, True, PAPER)
        d.cell(7, 6.6, str(i), align="C")
        d.set_xy(27, y)
        d.f(11.5)
        d.multi_cell(168, 5.8, x[g], align="L", **NEXT)
        d.set_y(max(d.get_y(), y + 7) + 1.2)
    y = d.get_y() + 3
    d.set_fill_color(*PAPER)
    d.set_draw_color(*EDGE)
    d.set_line_width(0.6)
    d.rect(14, y, 182, 31, "DF", round_corners=True, corner_radius=2.5)
    d.set_xy(19, y + 3)
    d.f(12.5, True, DEEP)
    d.multi_cell(172, 6, L["d_ready"][g], align="L", **NEXT)
    d.ln(1.2)
    _boxes(d, [L["d_yes"][g], L["d_no"][g]], size=12)
    d.set_x(18)
    d.f(8.8, c=SOFT)
    d.multi_cell(174, 4.3, L["d_if_no"][g], align="L", **NEXT)
    y = max(y + 36, d.get_y() + 6)
    d.set_draw_color(*DEEP)
    d.set_line_width(0.4)
    d.rect(150, y, 42, 42)
    d.set_xy(146, y + 43)
    d.f(9.5)
    d.cell(50, 5, L["thumb_sign"][g], align="C")
    d.set_draw_color(123, 154, 162)
    d.set_line_width(0.25)
    for i, k in enumerate(("d_date", "d_place", "d_reader")):
        d.set_xy(16, y + i * 16)
        d.f(9.8, c=SOFT)
        d.multi_cell(126, 4.6, L[k][g], align="L", **NEXT)
        d.line(16, y + i * 16 + 13, 140, y + i * 16 + 13)


def blank_form(lang, form_no, link, area_name, scene_key, sample=True, edge=None, event="") -> bytes:
    g = lang
    d = Doc(g, L["form"][g], {"sample": sample, "left": f"{L['formno'][g]}: {form_no}"})
    d.add_page()
    hear_code(d, link, 171, 21, 23)
    d.set_xy(14, 24)
    d.set_font("Rozha", "", 20)
    d.ink(DEEP)
    d.cell(150, 9, L["form"][g], **NEXT)
    d.p(f"{L['formno'][g]}: {form_no}     {area_name}" + (f"     {event}" if event else ""), 10.5, SOFT, w=152)
    d.ln(1.5)
    y = d.get_y()
    d.set_fill_color(*PAPER)
    d.set_draw_color(*EDGE)
    d.set_line_width(0.3)
    d.set_xy(16, y + 1.5)
    d.f(9.2)
    d.multi_cell(150, 4.6, CONSENT[g], align="L", **NEXT)
    d.set_y(max(d.get_y(), 47) + 1)
    _boxes(d, [L["f_agree"][g]])
    for k in ("f_name", "f_mobile"):
        d.f(11, True, DEEP)
        d.cell(0, 6, L[k][g], **NEXT)
        y = d.get_y()
        d.set_draw_color(123, 154, 162)
        d.set_line_width(0.25)
        if k == "f_mobile":
            for i in range(10):
                d.rect(18 + i * 9, y + 0.5, 8, 8)
        else:
            d.rect(18, y + 0.5, 176, 9)
        d.set_y(y + 11)
    d.f(11, True, DEEP)
    d.cell(0, 6.4, L["f_crop"][g], **NEXT)
    cr = [texts.CROPS[k][g] for k in texts.CROPS]
    _boxes(d, cr[:5])
    _boxes(d, cr[5:])
    d.f(11, True, DEEP)
    d.cell(0, 6.4, L["f_field"][g], **NEXT)
    sc = scene(scene_key)
    img = sc.backdrop().astype(np.float32)
    img = (255 * (img / 255) ** 0.55 * 0.75 + 62).clip(0, 255).astype(np.uint8)
    for r in edge or []:
        cv2.polylines(
            img, [np.rint(sc.to_px(r)).astype(np.int32)], True, (35, 168, 239), max(3, sc.w // 260), cv2.LINE_AA
        )
    for i in range(1, 12):
        cv2.line(img, (int(i * sc.w / 12), 0), (int(i * sc.w / 12), sc.h), (255, 255, 255), 1)
    for i in range(1, 7):
        cv2.line(img, (0, int(i * sc.h / 7)), (sc.w, int(i * sc.h / 7)), (255, 255, 255), 1)
    y = d.get_y()
    mw = min(128, 73 * sc.w / sc.h)
    mh = mw * sc.h / sc.w
    d.image(io.BytesIO(cv2.imencode(".jpg", img, [1, 88])[1].tobytes()), 18, y, mw, mh)
    d.f(7.5, c=SOFT)
    for i in range(12):
        d.set_xy(18 + i * mw / 12, y + mh + 0.2)
        d.cell(mw / 12, 3.5, chr(65 + i), align="C")
    for i in range(7):
        d.set_xy(13.6, y + (i + 0.3) * mh / 7)
        d.cell(4, 4, str(i + 1), align="C")
    d.set_draw_color(*DEEP)
    d.set_line_width(0.4)
    d.rect(154, y, 40, 40)
    d.set_xy(152, y + 41)
    d.f(9.5)
    d.cell(44, 5, L["thumb"][g], align="C")
    d.set_y(y + mh + 5)
    d.f(11, True, DEEP)
    d.cell(0, 6.4, L["f_paper"][g], **NEXT)
    dd = [texts.DOCS[k][g] for k in ("seed_bill", "lease", "loan")]
    _boxes(d, dd, 60)
    _boxes(d, [texts.DOCS["letter"][g], texts.DOCS["other"][g]], 90)
    d.f(11, True, DEEP)
    d.cell(0, 6, L["f_official"][g], **NEXT)
    _boxes(d, [texts.ANSWERS["yes"][g], texts.ANSWERS["no"][g]], 24)
    y = d.get_y() - 8
    d.set_xy(68, y + 0.6)
    d.f(8.6, c=SOFT)
    d.cell(64, 6, L["f_team"][g])
    d.set_draw_color(123, 154, 162)
    d.set_line_width(0.25)
    d.line(134, y + 6.4, 194, y + 6.4)
    declaration_page(d, form_no, area_name, link)
    d.add_page()
    d.p(L["f_w_note"][g], 9.6, SOFT)
    for i, r in enumerate(texts.ROLES):
        y = 31 + i * 83
        d.set_xy(14, y)
        d.set_font("Rozha", "", 14)
        d.ink(DEEP)
        d.cell(120, 7, f"{L['f_w'][g]}: {texts.ROLES[r][g]}")
        d.f(10, c=SOFT)
        d.cell(62, 7, form_no, align="R", **NEXT)
        d.f(8.4, c=SOFT)
        d.multi_cell(182, 4.1, L["f_wconsent"][g], align="L", **NEXT)
        d.ln(0.6)
        d.f(9.4, True, DEEP)
        yy = d.get_y() + 0.6
        d.set_xy(15, yy)
        d.cell(d.get_string_width(L["w_where"][g]) + 2, 5.6, L["w_where"][g])
        d.set_draw_color(123, 154, 162)
        d.set_line_width(0.25)
        d.line(d.get_x() + 1, yy + 5, 154, yy + 5)
        d.set_y(yy + 7.4)
        for ic, q, o in (("water", 0, ("yes", "no", "unsure")), ("crop", 1, ("yes", "no", "unsure"))):
            yy = d.get_y()
            d.image(io.BytesIO(ICON[ic].encode()), 15, yy + 1, 13, 13)
            d.set_xy(31, yy)
            d.f(11, True)
            d.cell(120, 6, texts.QUESTIONS["flood"][q][g])
            d.set_xy(31, yy + 6.6)
            for j, a in enumerate(o):
                x = 31 + j * 40
                d.set_draw_color(*DEEP)
                d.set_line_width(0.45)
                d.rect(x, yy + 7.4, 5.4, 5.4)
                d.set_xy(x + 7, yy + 6.8)
                d.f(10)
                d.cell(33, 6.6, texts.ANSWERS[a][g])
            d.set_y(yy + 16.4)
        yy = d.get_y()  # the witness writes a name; the slip never says who made the claim
        d.image(io.BytesIO(ICON["person"].encode()), 15, yy + 1, 13, 13)
        d.set_xy(31, yy)
        d.f(11, True)
        d.multi_cell(122, 5, L["w_grower"][g], align="L", **NEXT)
        d.set_draw_color(123, 154, 162)
        d.set_line_width(0.25)
        d.rect(31, d.get_y() + 1, 82, 9)
        d.set_draw_color(*DEEP)
        d.set_line_width(0.45)
        d.rect(118, d.get_y() + 2.8, 5.4, 5.4)
        d.set_xy(125, d.get_y() + 2.2)
        d.f(10)
        d.cell(33, 6.6, texts.ANSWERS["unsure"][g])
        d.rect(31, y + 71.4, 5.4, 5.4)
        d.set_xy(38, y + 70.8)
        d.f(10)
        d.cell(110, 6.6, L["w_unknown"][g])
        d.set_line_width(0.4)
        d.rect(160, y + 17, 33, 33)
        d.set_xy(152, y + 50.6)
        d.f(8.6)
        d.cell(48, 4, L["thumb_sign"][g], align="C")
        hear_code(d, f"{link}?part=slip", 167.5, y + 55.6, 18, "hear_slip", 44, icon=False)
        if i < 2:
            d.set_draw_color(123, 154, 162)
            d.set_dash_pattern(2, 2)
            d.line(8, y + 79, 202, y + 79)
            d.set_dash_pattern()
    return bytes(d.output())


def receipt(lang, r: dict) -> bytes:
    g = lang
    d = Doc(g, L["receipt"][g], {"sample": r["sample"], "left": f"{r['claim']}  {r['made']}"})
    d.add_page()
    d.set_font("Rozha", "", 20)
    d.ink(DEEP)
    d.cell(0, 9, L["receipt"][g], **NEXT)
    y = d.get_y()
    d.set_fill_color(*PAPER)
    d.set_draw_color(*EDGE)
    d.set_line_width(0.5)
    d.rect(14, y + 1, 182, 18, "DF", round_corners=True, corner_radius=2)
    d.set_xy(20, y + 3)
    d.f(9.5, c=SOFT)
    d.cell(80, 4.6, L["ref"][g], **NEXT)
    d.set_x(20)
    d.f(19, True, DEEP)
    d.cell(80, 9, r["claim"])
    d.set_xy(110, y + 5.5)
    d.f(10)
    d.cell(80, 5, r["made"], align="R", **NEXT)
    d.set_x(110)
    d.cell(80, 5, f"{L['officer'][g]}: {r['officer']}", align="R")
    d.set_xy(14, y + 21)
    d.head(L["recorded"][g])
    d.tab(None, [[a, b] for a, b in r["rows"]], (62, 120), 10.5, lh=5.6)
    d.head(L["papers"][g])
    d.dots(r["papers"] or [L["nopapers"][g]], 10)
    d.head(L["consent"][g])
    d.p(CONSENT[g], 9.6)
    d.p(r["consent"], 9.6, DEEP, True)
    d.ln(1.5)
    d.p(WITHDRAW[g], 10)
    d.ln(2)
    d.p(texts.DISCLAIMER[g], 9, SOFT)
    y = d.get_y() + 6
    d.set_draw_color(*DEEP)
    d.set_line_width(0.4)
    d.rect(18, y, 34, 34)
    d.set_xy(14, y + 35)
    d.f(9)
    d.cell(44, 5, L["thumb"][g], align="C")
    d.line(130, y + 30, 194, y + 30)
    d.set_xy(130, y + 31)
    d.cell(64, 5, f"{L['sign'][g]}, {L['officer'][g]}", align="C")
    return bytes(d.output())


def report(lang, r: dict) -> bytes:
    g = lang
    d = Doc(g, L["report"][g], {"sample": r["sample"], "left": texts.DISCLAIMER[g]})
    d.add_page()
    d.set_font("Rozha", "", 19)
    d.ink(DEEP)
    d.cell(0, 9, r["area"][g], **NEXT)
    d.p(f"{L['made'][g]}: {r['made']}", 9.5, SOFT)
    d.ln(1)
    y = d.get_y()
    boxes = [(L["claims"][g], r["n"], DEEP)] + [(texts.STATUS[k][g], r["count"][k], TONE[k]) for k in TONE]
    for i, (a, b, c) in enumerate(boxes):
        x = 14 + i * 36.6
        d.set_fill_color(234, 242, 243)
        d.rect(x, y, 34.5, 17, "F", round_corners=True, corner_radius=2)
        d.set_fill_color(*c)
        d.rect(x + 1, y + 16.3, 32.5, 0.9, "F")
        d.set_xy(x, y + 1.2)
        d.set_font("Rozha", "", 18)
        d.ink(c)
        d.cell(34.5, 9, str(b), align="C")
        d.set_xy(x, y + 10)
        d.f(9, c=SOFT)
        d.cell(34.5, 5, a, align="C")
    d.set_xy(14, y + 19.5)
    d.p(f"{L['avg'][g]}: {r['average']} {L['of'][g]}", 10, INK, True)
    if r.get("map"):
        h, w = cv2.imdecode(np.frombuffer(r["map"], np.uint8), cv2.IMREAD_REDUCED_GRAYSCALE_4).shape
        mw = min(182, 150 * w / h)
        d.image(io.BytesIO(r["map"]), 14, d.get_y() + 1, mw)
        d.set_y(d.get_y() + mw * h / w + 3)
    d.head(L["claims"][g])
    d.tab(
        [L["claim"][g], L["farmer"][g], L["crop"][g], L["area"][g], L["state"][g], L["complete"][g], L["strength"][g]],
        [
            [
                x["id"],
                x["name"][g],
                x["crop_name"][g],
                f"{x['area_ha']} {L['ha'][g]}",
                texts.STATUS[x["status"]][g],
                f"{x['completeness']} {L['of'][g]}",
                x["strength"],
            ]
            for x in r["claims"]
        ],
        (20, 38, 28, 24, 26, 26, 20),
        8.8,
    )
    d.ln(3)
    d.p(r["credit"], 8, SOFT)
    return bytes(d.output())


def visit_sheet(lang, v: dict) -> bytes:
    g = lang
    d = Doc(g, L["visits"][g], {"sample": v["sample"], "left": f"{v['area'][g]}  {v['made']}"})
    d.add_page()
    d.set_font("Rozha", "", 19)
    d.ink(DEEP)
    d.cell(0, 9, L["visits"][g], **NEXT)
    d.p(f"{v['area'][g]}, {v['made']}. {v['km']} km", 10, SOFT)
    d.ln(1.5)
    for i, s in enumerate(v["stops"], 1):
        if d.get_y() > 225:
            d.add_page()
        y = d.get_y()
        d.set_fill_color(*DEEP)
        d.ellipse(14, y + 1, 9, 9, "F")
        d.set_xy(14, y + 1.6)
        d.f(12, True, PAPER)
        d.cell(9, 8, str(i), align="C")
        d.set_xy(27, y)
        d.f(12, True)
        d.cell(110, 6, f"{s['id']}  {s['name'][g]}, {s['area_ha']} {L['ha'][g]}")
        d.f(9.5, c=SOFT)
        d.cell(59, 6, f"{s['km']} {L['km'][g]}", align="R", **NEXT)
        d.set_x(27)
        d.f(9.5)
        d.multi_cell(168, 4.8, f"{L['why'][g]}: {s['why'][g]}", align="L", **NEXT)
        d.set_x(27)
        d.f(8.8, c=SOFT)
        d.cell(120, 4.8, f"{s['centre'][1]:.5f}, {s['centre'][0]:.5f}", **NEXT)
        d.set_x(27)
        d.cell(60, 5, f"{L['found'][g]}:", **NEXT)
        y = d.get_y()
        d.set_draw_color(169, 197, 203)
        d.set_line_width(0.2)
        for k in range(3):
            d.line(27, y + 6 + k * 7, 196, y + 6 + k * 7)
        d.set_y(y + 27)
    return bytes(d.output())


def decision(c: dict, verify_url: str, seal: dict) -> bytes:
    """The farmer's proof of the officer's decision, on one page."""
    g, good = c["lang"], c["outcome"] == "approved"
    tone = OK if good else BAD
    d = Doc(
        g,
        L["decision"][g],
        {"sample": c["sample"], "left": words.ONLY[g], "note": f"{c['receipt']}   {seal['hash'][:32]}"},
    )
    d.set_auto_page_break(True, 14)
    d.add_page()
    y = 25
    d.set_fill_color(*tone)
    d.rect(14, y, 182, 27, "F", round_corners=True, corner_radius=2.5)
    d.set_fill_color(255, 255, 255)
    d.ellipse(20, y + 5.5, 16, 16, "F")
    d.set_draw_color(*tone)
    d.set_line_width(1.7)
    for a in (
        [(24, 13.8, 27, 16.8), (27, 16.8, 32.2, 10.6)] if good else [(24.6, 10.1, 31.4, 16.9), (31.4, 10.1, 24.6, 16.9)]
    ):
        d.line(a[0], y + a[1], a[2], y + a[3])
    d.set_xy(42, y + 3.6)
    d.set_font("Rozha", "", 25)
    d.ink((255, 255, 255))
    d.cell(100, 12, words.OUTCOMES[c["outcome"]][g])
    d.set_xy(42, y + 16)
    d.f(10.5, True, (255, 255, 255))
    d.cell(100, 6, f"{L['claim'][g]} {c['claim']}   {c['farmer']}")
    d.set_xy(134, y + 5)
    d.f(8.6, c=(255, 255, 255))
    d.cell(57, 4.4, L["rno"][g], align="R")
    d.set_xy(134, y + 9.4)
    d.f(13, True, (255, 255, 255))
    d.cell(57, 6.4, c["receipt"], align="R")
    d.set_xy(134, y + 16.4)
    d.f(9.4, c=(255, 255, 255))
    d.cell(57, 5, c["made"], align="R")
    d.set_xy(14, y + 30)
    d.p(words.told(c)[g], 11.5, DEEP, True, lh=5.6)
    d.ln(1)
    rows = [
        (L["by"][g], c["officer"]),
        (L["post"][g], c["post_name"][g]),
        (L["at"][g], c["made"]),
        (L["farmer"][g], c["farmer"]),
        (L["mobile"][g], c["mobile"] or "-"),
        (L["village"][g], c["village"]),
        (L["disaster"][g], c["disaster"]),
        (L["crop"][g], f"{c['crop']}, {c['season']}"),
        (L["area"][g], f"{c['area_ha']} {L['ha'][g]}"),
        (L["place"][g], f"{c['centre'][1]:.5f}, {c['centre'][0]:.5f}"),
    ]
    y = d.get_y()
    for i, (a, b) in enumerate(rows):
        x, yy = 14 + (i % 2) * 92, y + (i // 2) * 9.4
        d.set_draw_color(207, 223, 226)
        d.set_line_width(0.2)
        d.line(x, yy, x + 89.5, yy)
        d.set_xy(x, yy + 1.7)
        d.f(8.4, c=SOFT)
        d.cell(31, 6, a)
        d.f(9.8, True)
        d.cell(58, 6, d.fit(b, 57))
    d.set_xy(14, y + 9.4 * ((len(rows) + 1) // 2))
    if c["reason"]:
        d.head(L["reason"][g], 1)
        d.p(c["reason"], 10, lh=4.9)
    d.head(L["agreed"][g], 1)
    for k in c["conditions"]:
        y = d.get_y()
        d.set_draw_color(*MID)
        d.set_line_width(0.6)
        d.line(15, y + 2.4, 16.2, y + 3.6)
        d.line(16.2, y + 3.6, 18.4, y + 1)
        d.set_x(21)
        d.f(8.9)
        d.multi_cell(175, 4.3, words.CONDITIONS[k][g], align="L", **NEXT)
    d.head(L["nextup"][g], 1)
    d.dots([x[g] for x in words.NEXT[c["outcome"]]], 9.4)
    if c.get("replaces"):
        d.p(f"{L['replaced'][g]}: {c['replaces']}", 9, SOFT)
    if d.get_y() > 212:
        d.add_page()
    y = max(d.get_y() + 3, 212) if d.page == 1 else d.get_y() + 3
    for i, k in enumerate(("o_sign", "o_stamp", "f_got")):
        x = 14 + i * 61.6
        d.set_draw_color(*EDGE)
        d.set_line_width(0.4)
        d.rect(x, y, 58.8, 20, round_corners=True, corner_radius=1.6)
        d.set_xy(x, y + 20.4)
        d.f(8.4, c=SOFT)
        d.cell(58.8, 4.4, f"{L[k][g]}: {c['officer']}" if i == 0 and len(c["officer"]) < 20 else L[k][g], align="C")
    y += 27
    d.set_fill_color(*PAPER)
    d.set_draw_color(*EDGE)
    d.rect(14, y, 182, 30, "DF", round_corners=True, corner_radius=2)
    d.image(qr_png(verify_url), 16.5, y + 2, 26, 26, link=verify_url)
    d.set_xy(47, y + 2.6)
    d.f(9.4, True, DEEP)
    d.multi_cell(146, 4.5, L["scan_d"][g], align="L", **NEXT)
    d.set_x(47)
    d.f(7.4, c=SOFT)
    d.cell(146, 4, f"SHA-256  {seal['hash']}", **NEXT)
    d.set_x(47)
    d.multi_cell(146, 3.6, f"Ed25519  {seal['signature']}", align="L", **NEXT)
    return bytes(d.output())
