"""Words for the officer's decision. The officer decides; Dastavez only writes it down and tells the farmer."""

from .texts import t

OUTCOMES = {
    "approved": t("Approved", "मंजूर", "मंज़ूर"),
    "rejected": t("Not approved", "मंजूर नाही", "मंज़ूर नहीं"),
}
POSTS = {
    "talathi": t("Talathi", "तलाठी", "तलाठी (पटवारी)"),
    "krishi_sahayak": t("Agriculture assistant", "कृषी सहायक", "कृषि सहायक"),
    "gram_sevak": t("Gram Sevak", "ग्रामसेवक", "ग्राम सेवक"),
    "circle_officer": t("Circle officer", "मंडळ अधिकारी", "मंडल अधिकारी"),
    "tahsildar": t("Tahsildar", "तहसीलदार", "तहसीलदार"),
    "other": t("Other officer", "इतर अधिकारी", "अन्य अधिकारी"),
}
# Every one must be ticked. The words are printed on the receipt, so the farmer can read them too.
CONDITIONS = {
    "read": t(
        "I have read the whole file: the four questions, the witness answers, and what is missing or uncertain.",
        "मी संपूर्ण फाइल वाचली आहे: चार प्रश्न, साक्षीदारांची उत्तरे आणि काय उपलब्ध नाही किंवा अनिश्चित आहे.",
        "मैंने पूरी फ़ाइल पढ़ी है: चार सवाल, गवाहों के जवाब, और क्या मौजूद नहीं है या पक्का नहीं है।",
    ),
    "true": t(
        "What I write here is true as far as I know. It contains nothing false, and I have hidden nothing.",
        "मी येथे लिहिलेली माहिती माझ्या माहितीप्रमाणे खरी आहे. त्यात काहीही खोटे नाही आणि मी काहीही लपवलेले नाही.",
        "मैं यहाँ जो लिख रहा/रही हूँ वह मेरी जानकारी में सच है। इसमें कुछ भी झूठ नहीं है और मैंने कुछ छिपाया नहीं है।",
    ),
    "power": t(
        "I have the authority to decide this claim. The decision is mine, not the app's.",
        "या दाव्यावर निर्णय घेण्याचा अधिकार मला आहे. हा निर्णय माझा आहे, अ‍ॅपचा नाही.",
        "इस दावे पर फ़ैसला लेने का अधिकार मेरे पास है। यह फ़ैसला मेरा है, ऐप का नहीं।",
    ),
    "answerable": t(
        "I am responsible for this decision, and I will answer for any misconduct found in it.",
        "या निर्णयाची जबाबदारी माझी आहे. त्यात काही गैरवर्तन आढळल्यास मी उत्तरदायी राहीन.",
        "इस फ़ैसले की ज़िम्मेदारी मेरी है। इसमें कोई गड़बड़ी मिली तो मैं जवाबदेह रहूँगा/रहूँगी।",
    ),
    "fair": t(
        "Neither I nor my family gains from this. Nobody paid or pressed me to decide this way.",
        "यातून मला किंवा माझ्या कुटुंबाला कोणताही फायदा नाही. असा निर्णय घेण्यासाठी कोणीही पैसे दिले नाहीत किंवा दबाव आणला नाही.",
        "इससे मुझे या मेरे परिवार को कोई फ़ायदा नहीं है। ऐसा फ़ैसला लेने के लिए किसी ने पैसे नहीं दिए और न दबाव डाला।",
    ),
    "told": t(
        "The farmer will be told this decision with my name, my post and the time. The record stays in the claim's history.",
        "हा निर्णय माझे नाव, पद आणि वेळेसह शेतकऱ्याला कळवला जाईल. त्याची नोंद दाव्याच्या इतिहासात राहील.",
        "यह फ़ैसला मेरे नाम, पद और समय के साथ किसान को बताया जाएगा। इसका रिकॉर्ड दावे के इतिहास में रहेगा।",
    ),
}
NEXT = {
    "approved": [
        t(
            "Keep this receipt. It shows who approved your claim, and when.",
            "ही पावती जपून ठेवा. तुमचा दावा कोणी आणि केव्हा मंजूर केला ते यावर दिसते.",
            "यह रसीद सँभालकर रखें। इस पर दिखता है कि आपका दावा किसने और कब मंज़ूर किया।",
        ),
        t(
            "The office tells you the amount and the payment date separately. This receipt does not fix them.",
            "रक्कम आणि पैसे मिळण्याची तारीख कार्यालय वेगळी कळवते. ती या पावतीवर ठरत नाही.",
            "रकम और भुगतान की तारीख दफ़्तर अलग से बताता है। वे इस रसीद से तय नहीं होतीं।",
        ),
        t(
            "Do not pay anyone for this approval.",
            "या मंजुरीसाठी कोणालाही पैसे देऊ नका.",
            "इस मंज़ूरी के लिए किसी को पैसे न दें।",
        ),
    ],
    "rejected": [
        t(
            "The reason is written above. You can ask the office to explain it.",
            "कारण वर लिहिले आहे. ते समजावून सांगण्यास तुम्ही कार्यालयाला सांगू शकता.",
            "कारण ऊपर लिखा है। आप दफ़्तर से उसे समझाने को कह सकते हैं।",
        ),
        t(
            "If you have more proof, bring it to the office and ask them to look again.",
            "तुमच्याकडे आणखी पुरावा असल्यास तो कार्यालयात आणा आणि पुन्हा तपासण्यास सांगा.",
            "अगर आपके पास और सबूत है तो उसे दफ़्तर लाएँ और दोबारा देखने को कहें।",
        ),
    ],
}
ONLY = t(
    "The officer made this decision. Dastavez only records it and tells the farmer.",
    "हा निर्णय अधिकाऱ्याने घेतला आहे. दस्तावेज़ फक्त त्याची नोंद ठेवते आणि शेतकऱ्याला कळवते.",
    "यह फ़ैसला अधिकारी ने लिया है। दस्तावेज़ सिर्फ़ इसे दर्ज करता है और किसान को बताता है।",
)


def told(c: dict) -> dict:
    """One plain sentence for the farmer, also read aloud."""
    en, mr, hi = (c["post_name"][k] for k in ("en", "mr", "hi"))
    who = c["officer"]
    if c["outcome"] == "approved":
        return t(
            f"{who}, {en}, has approved your claim {c['claim']}.",
            f"{who}, {mr} यांनी तुमचा दावा {c['claim']} मंजूर केला आहे.",
            f"{who}, {hi} ने आपका दावा {c['claim']} मंज़ूर किया है।",
        )
    return t(
        f"{who}, {en}, has not approved your claim {c['claim']}. The reason is written below.",
        f"{who}, {mr} यांनी तुमचा दावा {c['claim']} मंजूर केलेला नाही. कारण खाली लिहिले आहे.",
        f"{who}, {hi} ने आपका दावा {c['claim']} मंज़ूर नहीं किया है। कारण नीचे लिखा है।",
    )
