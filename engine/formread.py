"""The paper form in spoken words. The QR code on the form opens a page that reads this aloud,
so a farmer who cannot read can still fill the form. It holds only what is printed on the empty form."""

from . import pdf, texts

t = texts.t


def _q(k):
    """A printed question without its number."""
    return {g: x.split(". ", 1)[-1] for g, x in pdf.L[k].items()}


def parts() -> list[dict]:
    """Every part in the order of the paper. title is printed there, say is read aloud."""
    P = lambda id_, icon, page, title, *say, **kw: (
        {"id": id_, "icon": icon, "page": page, "title": title, "say": list(say)} | kw
    )
    crops = list(texts.CROPS.values())
    papers = list(texts.DOCS.values())
    return [
        P(
            "start", "form", 1, pdf.L["form"],
            t(
                "This is a flood claim form. I will read it to you, one part at a time.",
                "हा पूर दावा अर्ज आहे. मी तो तुम्हाला एक एक भाग वाचून दाखवते.",
                "यह बाढ़ दावा फ़ॉर्म है। मैं इसे आपको एक-एक हिस्सा पढ़कर सुनाती हूँ।",
            ),
            pdf.CONSENT,
            t(
                "If you agree, put a tick in the first box.",
                "तुम्ही सहमत असाल तर पहिल्या चौकटीत बरोबरची खूण करा.",
                "अगर आप सहमत हैं तो पहले खाने में सही का निशान लगाएँ।",
            ),
        ),
        P(
            "name", "name", 1, _q("f_name"),
            t(
                "Number 1. Your full name. If you cannot write, ask someone you trust to write it for you.",
                "क्रमांक 1. तुमचे पूर्ण नाव. लिहिता येत नसेल तर विश्वासातील व्यक्तीला लिहायला सांगा.",
                "नंबर 1. आपका पूरा नाम। लिखना न आता हो तो किसी भरोसेमंद व्यक्ति से लिखवाएँ।",
            ),
        ),
        P(
            "mobile", "mobile", 1, _q("f_mobile"),
            t(
                "Number 2. Your mobile number, or the number of someone in your family. One digit in each box. If there is none, leave it empty.",
                "क्रमांक 2. तुमचा किंवा घरातील व्यक्तीचा मोबाईल नंबर. प्रत्येक चौकटीत एक अंक. नसेल तर रिकामे सोडा.",
                "नंबर 2. आपका या घर के किसी व्यक्ति का मोबाइल नंबर। हर खाने में एक अंक। न हो तो खाली छोड़ दें।",
            ),
        ),
        P(
            "crop", "crop", 1, _q("f_crop"),
            t(
                "Number 3. Which crop was in the field? Tick one box. The boxes are, in this order:",
                "क्रमांक 3. शेतात कोणते पीक होते? एका चौकटीत खूण करा. चौकटी या क्रमाने आहेत:",
                "नंबर 3. खेत में कौन सी फ़सल थी? एक खाने में निशान लगाएँ। खाने इस क्रम में हैं:",
            ),
            *crops,
            choices=crops,
        ),
        P(
            "field", "field", 1, _q("f_field"),
            t(
                "Number 4. Find your field on the map and put a cross on it. If you are not sure, leave it. The officer will find it with you.",
                "क्रमांक 4. नकाशावर तुमचे शेत शोधा आणि त्यावर फुलीची खूण करा. खात्री नसेल तर सोडून द्या. अधिकारी तुमच्यासोबत ते शोधतील.",
                "नंबर 4. नक्शे पर अपना खेत ढूँढें और उस पर क्रॉस का निशान लगाएँ। पक्का न हो तो छोड़ दें। अधिकारी आपके साथ मिलकर ढूँढेंगे।",
            ),
        ),
        P(
            "papers", "papers", 1, _q("f_paper"),
            t(
                "Number 5. Which papers do you have? Tick the ones you have. It is okay if you have none. The boxes are, in this order:",
                "क्रमांक 5. तुमच्याकडे कोणते कागद आहेत? जे आहेत त्यावर खूण करा. काही नसेल तरी चालेल. चौकटी या क्रमाने आहेत:",
                "नंबर 5. आपके पास कौन से कागज़ हैं? जो हैं उन पर निशान लगाएँ। कुछ न हो तो भी चलेगा। खाने इस क्रम में हैं:",
            ),
            *papers,
            choices=papers,
        ),
        P(
            "official", "photo", 1, _q("f_official"),
            t(
                "Number 6. Did a government team come to your field and take a photo? Tick yes or no. If yes, write which team and the date.",
                "क्रमांक 6. सरकारी पथकाने तुमच्या शेतात येऊन फोटो काढला आहे का? हो किंवा नाही वर खूण करा. हो असल्यास पथक आणि तारीख लिहा.",
                "नंबर 6. क्या सरकारी टीम ने आपके खेत में आकर फ़ोटो ली है? हाँ या नहीं पर निशान लगाएँ। हाँ हो तो टीम और तारीख लिखें।",
            ),
        ),
        P(
            "thumb", "thumb", 1, pdf.L["thumb"],
            t(
                "Put your thumbprint in the big box next to the map.",
                "नकाशाच्या बाजूच्या मोठ्या चौकटीत अंगठा लावा.",
                "नक्शे के बगल वाले बड़े खाने में अँगूठा लगाएँ।",
            ),
        ),
        P(
            "declare", "declare", 2, pdf.L["declare"],
            t(
                "This is the second page. It is about your own choice. These five lines are written on it.",
                "हे दुसरे पान आहे. ते तुमच्या स्वतःच्या निवडीबद्दल आहे. त्यावर या पाच ओळी लिहिल्या आहेत.",
                "यह दूसरा पन्ना है। यह आपकी अपनी मर्ज़ी के बारे में है। इस पर ये पाँच बातें लिखी हैं।",
            ),
            *pdf.DECLARATION,
            pdf.L["d_ready"],
            t(
                "If yes, tick the first box and put your thumbprint or signature. If no, tick the second box.",
                "हो असल्यास पहिल्या चौकटीत खूण करा आणि अंगठा किंवा सही करा. नाही असल्यास दुसऱ्या चौकटीत खूण करा.",
                "हाँ हो तो पहले खाने में निशान लगाएँ और अँगूठा या दस्तख़त करें। नहीं हो तो दूसरे खाने में निशान लगाएँ।",
            ),
            pdf.L["d_if_no"],
        ),
        P(
            "witness", "witness", 3, pdf.L["f_w"],
            t(
                "The third page has three slips. On each one, write where your field is, such as near which well, road or temple. Do not write your name. Give one slip each to two neighbours and one village official. Each person answers alone.",
                "तिसऱ्या पानावर तीन चिठ्ठ्या आहेत. प्रत्येकावर तुमचे शेत कुठे आहे ते लिहा, जसे कोणती विहीर, रस्ता किंवा मंदिर जवळ आहे. तुमचे नाव लिहू नका. दोन शेजाऱ्यांना आणि एका ग्राम अधिकाऱ्याला एक एक चिठ्ठी द्या. प्रत्येकाने स्वतंत्रपणे उत्तर द्यावे.",
                "तीसरे पन्ने पर तीन पर्चियाँ हैं। हर एक पर लिखें कि आपका खेत कहाँ है, जैसे किस कुएँ, सड़क या मंदिर के पास। अपना नाम न लिखें। दो पड़ोसियों और एक ग्राम अधिकारी को एक-एक पर्ची दें। हर व्यक्ति अकेले जवाब दे।",
            ),
        ),
        P(
            "slip", "slip", 3, t("Questions on the witness slip", "साक्षीदार चिठ्ठीवरील प्रश्न", "गवाह पर्ची के सवाल"),
            pdf.L["f_wconsent"],
            t(
                "At the top it says where the field is. If you do not know this field, tick the last box and give the slip back.",
                "वर शेत कुठे आहे ते लिहिले आहे. तुम्हाला हे शेत माहीत नसेल तर शेवटच्या चौकटीत खूण करा आणि चिठ्ठी परत द्या.",
                "ऊपर लिखा है कि खेत कहाँ है। अगर आप यह खेत नहीं जानते तो आखिरी खाने में निशान लगाएँ और पर्ची लौटा दें।",
            ),
            texts.QUESTIONS["flood"][0],
            texts.QUESTIONS["flood"][1],
            pdf.L["w_grower"],
            t(
                "If you do not know, tick not sure. Then put your thumbprint or signature.",
                "माहीत नसेल तर नक्की माहीत नाही यावर खूण करा. नंतर अंगठा किंवा सही करा.",
                "पता न हो तो पक्का पता नहीं पर निशान लगाएँ। फिर अँगूठा या दस्तख़त करें।",
            ),
        ),
        P(
            "end", "end", 0, t("Take it to the office", "कार्यालयात द्या", "दफ़्तर में दें"),
            t(
                "Take the form to the office. The officer checks it, types it in and gives you a receipt. The officer decides about the claim.",
                "अर्ज कार्यालयात द्या. अधिकारी तो तपासून भरतात आणि तुम्हाला पावती देतात. दाव्याचा निर्णय अधिकारी घेतात.",
                "फ़ॉर्म दफ़्तर में दें। अधिकारी उसे जाँचकर भरते हैं और आपको रसीद देते हैं। दावे का फ़ैसला अधिकारी करते हैं।",
            ),
        ),
    ]  # fmt: skip


def lines() -> list[dict]:
    """Every sentence this page can say, once."""
    out, seen = [], set()
    for x in parts():
        for s in x["say"]:
            if s["en"] not in seen:
                seen.add(s["en"])
                out.append(s)
    return out
