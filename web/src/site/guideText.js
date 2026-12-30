// The words of the guide, in English, Marathi and Hindi. Every step describes something the app really does.
const x = (en, mr, hi) => ({ en, mr, hi });

export const ROLES = {
  officer: x('I am an officer', 'मी अधिकारी आहे', 'मैं अधिकारी हूँ'),
  farmer: x('I am a farmer', 'मी शेतकरी आहे', 'मैं किसान हूँ'),
  witness: x('I am a witness', 'मी साक्षीदार आहे', 'मैं गवाह हूँ'),
};
export const TITLES = {
  officer: x('Guide for the officer', 'अधिकाऱ्यांसाठी मार्गदर्शक', 'अधिकारी के लिए गाइड'),
  farmer: x('Guide for the farmer', 'शेतकऱ्यांसाठी मार्गदर्शक', 'किसान के लिए गाइड'),
  witness: x('Guide for the witness', 'साक्षीदारांसाठी मार्गदर्शक', 'गवाह के लिए गाइड'),
};

export const PATH = [
  [
    x('Main officer', 'मुख्य अधिकारी', 'मुख्य अधिकारी'),
    x(
      'Adds the disaster and chooses its villages',
      'आपत्ती जोडतात आणि तिची गावे निवडतात',
      'आपदा जोड़ते हैं और उसके गाँव चुनते हैं',
    ),
  ],
  [
    x('Farmer', 'शेतकरी', 'किसान'),
    x(
      'Fills the paper form, or claims on a phone',
      'कागदी अर्ज भरतात किंवा फोनवर दावा करतात',
      'कागज़ी फ़ॉर्म भरते हैं या फ़ोन पर दावा करते हैं',
    ),
  ],
  [
    x('Officer', 'अधिकारी', 'अधिकारी'),
    x(
      'Checks the form with the farmer and marks the field',
      'शेतकऱ्यासोबत अर्ज तपासतात आणि शेत नकाशावर दाखवतात',
      'किसान के साथ फ़ॉर्म जाँचते हैं और खेत नक्शे पर दिखाते हैं',
    ),
  ],
  [
    x('Two neighbours, one village official', 'दोन शेजारी, एक ग्राम अधिकारी', 'दो पड़ोसी, एक ग्राम अधिकारी'),
    x('Each one answers alone', 'प्रत्येक जण एकट्याने उत्तर देतो', 'हर एक अकेले जवाब देता है'),
  ],
  [
    x('Officer', 'अधिकारी', 'अधिकारी'),
    x(
      'Compares everything and clears up what is open',
      'सर्व जुळवून पाहतात आणि बाकी गोष्टी स्पष्ट करतात',
      'सब कुछ मिलाते हैं और जो बाकी है उसे साफ़ करते हैं',
    ),
  ],
  [
    x('Officer', 'अधिकारी', 'अधिकारी'),
    x(
      'Makes the sealed claim file and decides',
      'मोहोरबंद दावा फाइल बनवतात आणि निर्णय घेतात',
      'मुहरबंद दावा फ़ाइल बनाते हैं और फ़ैसला लेते हैं',
    ),
  ],
];
export const STRONG = [
  x(
    'A strong file is not one with more papers.',
    'भक्कम फाइल म्हणजे जास्त कागद असलेली फाइल नव्हे.',
    'मज़बूत फ़ाइल वह नहीं जिसमें ज़्यादा कागज़ हों।',
  ),
  x(
    'It is one where independent sources agree about the same field.',
    'ती अशी फाइल असते जिथे वेगवेगळे स्वतंत्र पुरावे एकाच शेताबद्दल तेच सांगतात.',
    'वह फ़ाइल मज़बूत है जिसमें अलग-अलग स्वतंत्र सबूत एक ही खेत के बारे में एक बात कहते हैं।',
  ),
];

const FARMER = [
  {
    pic: 'f1',
    head: x('Come early', 'लवकर या', 'जल्दी आएँ'),
    say: [
      x(
        'Come or send word as soon as you can, even if the water is still there. You can claim before the satellite pictures arrive.',
        'जमेल तितक्या लवकर या किंवा निरोप पाठवा, पाणी अजून असले तरीही. उपग्रह चित्रे येण्याआधीही तुम्ही दावा करू शकता.',
        'जितनी जल्दी हो सके आएँ या ख़बर भेजें, चाहे पानी अभी भी हो। उपग्रह की तस्वीरें आने से पहले भी आप दावा कर सकते हैं।',
      ),
    ],
    good: [
      x(
        'Neighbours still remember, and the field still shows the damage.',
        'शेजाऱ्यांना अजून आठवत असते आणि शेतात नुकसान अजून दिसत असते.',
        'पड़ोसियों को अभी याद है, और खेत में नुकसान अभी दिखता है।',
      ),
    ],
  },
  {
    pic: 'f2',
    head: x('Get the form', 'अर्ज घ्या', 'फ़ॉर्म लें'),
    say: [
      x(
        'The office gives it free, in Marathi, Hindi or English. It has three pages: the claim, your own declaration, and three witness slips.',
        'कार्यालयात तो मोफत मिळतो, मराठी, हिंदी किंवा इंग्रजीत. त्यात तीन पाने आहेत: दावा, तुमचे स्वयंघोषणापत्र आणि साक्षीदारांच्या तीन चिठ्ठ्या.',
        'दफ़्तर इसे मुफ़्त देता है, मराठी, हिंदी या अंग्रेज़ी में। इसमें तीन पन्ने हैं: दावा, आपका स्व-घोषणा पत्र और गवाहों की तीन पर्चियाँ।',
      ),
      x(
        'Reading is hard? Scan the code on the page with a phone and listen.',
        'वाचता येत नाही? पानावरचा कोड फोनने स्कॅन करा आणि ऐका.',
        'पढ़ना मुश्किल है? पन्ने पर बना कोड फ़ोन से स्कैन करें और सुनें।',
      ),
    ],
  },
  {
    pic: 'f3',
    head: x('Fill what you know', 'जे माहीत आहे ते भरा', 'जो पता है वह भरें'),
    say: [
      x(
        'Write your name, mobile number and crop, and mark your field on the map.',
        'तुमचे नाव, मोबाईल नंबर आणि पीक लिहा, आणि नकाशावर तुमच्या शेतावर खूण करा.',
        'अपना नाम, मोबाइल नंबर और फ़सल लिखें, और नक्शे पर अपने खेत पर निशान लगाएँ।',
      ),
    ],
    good: [
      x(
        'Find your field starting from something you know, such as the river, a road or the houses.',
        'नदी, रस्ता किंवा घरे अशा ओळखीच्या ठिकाणापासून सुरुवात करून तुमचे शेत शोधा.',
        'नदी, सड़क या घर जैसी जानी-पहचानी जगह से शुरू करके अपना खेत ढूँढें।',
      ),
    ],
    bad: [
      x(
        'Guessing the field. If you are not sure, leave it empty. The officer finds it with you.',
        'अंदाजाने शेत दाखवणे. खात्री नसेल तर रिकामे सोडा. अधिकारी ते तुमच्यासोबत शोधतील.',
        'अंदाज़े से खेत दिखाना। पक्का न हो तो खाली छोड़ दें। अधिकारी उसे आपके साथ ढूँढेंगे।',
      ),
    ],
  },
  {
    pic: 'f4',
    head: x('Take one photo, if you can', 'जमल्यास एक फोटो काढा', 'हो सके तो एक फ़ोटो लें'),
    say: [
      x(
        'Stand inside your field, turn on location, and take it there. Do it in daylight, with the damaged crop and something fixed in view, such as a tree, a well or a road.',
        'तुमच्या शेताच्या आत उभे राहा, लोकेशन सुरू करा आणि तिथेच फोटो काढा. दिवसा उजेडात काढा. फोटोत नुकसान झालेले पीक आणि झाड, विहीर किंवा रस्ता अशी जागेवरची एखादी गोष्ट दिसू द्या.',
        'अपने खेत के अंदर खड़े हों, लोकेशन चालू करें और वहीं फ़ोटो लें। दिन की रोशनी में लें। फ़ोटो में ख़राब हुई फ़सल और पेड़, कुआँ या सड़क जैसी कोई टिकी हुई चीज़ दिखे।',
      ),
      x(
        'No phone? Skip it. The office can use a photo a government team already took.',
        'फोन नाही? हे सोडून द्या. सरकारी पथकाने आधी काढलेला फोटो कार्यालय वापरू शकते.',
        'फ़ोन नहीं है? इसे छोड़ दें। सरकारी दल का पहले से लिया फ़ोटो दफ़्तर इस्तेमाल कर सकता है।',
      ),
    ],
    good: [
      x('A new photo, from the original camera file.', 'नवीन फोटो, कॅमेऱ्यातील मूळ फाइल.', 'नया फ़ोटो, कैमरे की मूल फ़ाइल।'),
    ],
    bad: [
      x(
        'A photo from home or from the road, an old photo, or a photo forwarded on WhatsApp, which usually loses its location.',
        'घरून किंवा रस्त्यावरून काढलेला फोटो, जुना फोटो, किंवा WhatsApp वर पुढे पाठवलेला फोटो. त्यातून स्थान बहुतेक वेळा निघून जाते.',
        'घर या सड़क से लिया फ़ोटो, पुराना फ़ोटो, या WhatsApp पर आगे भेजा गया फ़ोटो। उसमें से जगह की जानकारी अक्सर निकल जाती है।',
      ),
    ],
  },
  {
    pic: 'f5',
    head: x('Tell us about any paper', 'एखादा कागद असल्यास सांगा', 'कोई कागज़ हो तो बताएँ'),
    say: [
      x(
        'Anything with your name and this crop or field can help. Nothing at hand is also fine. The officer can ask the right office.',
        'तुमचे नाव आणि हे पीक किंवा शेत असलेले काहीही उपयोगी पडू शकते. जवळ काही नसेल तरी चालेल. अधिकारी योग्य कार्यालयाकडे विचारू शकतात.',
        'जिस पर आपका नाम और यह फ़सल या खेत हो, वह कुछ भी काम आ सकता है। पास में कुछ न हो तो भी ठीक है। अधिकारी सही दफ़्तर से पूछ सकते हैं।',
      ),
    ],
  },
  {
    pic: 'f6',
    head: x('Your own choice', 'निर्णय तुमचा', 'फ़ैसला आपका'),
    say: [
      x(
        'Read or listen to the declaration. Sign only if you are ready to share the information. You can say no, and you can withdraw later.',
        'स्वयंघोषणापत्र वाचा किंवा ऐका. माहिती देण्यास तयार असाल तरच सही किंवा अंगठा करा. तुम्ही नाही म्हणू शकता, आणि नंतर संमती मागेही घेऊ शकता.',
        'स्व-घोषणा पत्र पढ़ें या सुनें। जानकारी देने को तैयार हों तभी दस्तख़त या अँगूठा करें। आप मना कर सकते हैं, और बाद में सहमति वापस भी ले सकते हैं।',
      ),
    ],
  },
  {
    pic: 'f7',
    head: x('Your witnesses', 'तुमचे साक्षीदार', 'आपके गवाह'),
    say: [
      x(
        'On each slip, write where the field is, not your name. Let each person answer alone.',
        'प्रत्येक चिठ्ठीवर शेत कुठे आहे ते लिहा, तुमचे नाव लिहू नका. प्रत्येकाला एकट्याने उत्तर देऊ द्या.',
        'हर पर्ची पर लिखें कि खेत कहाँ है, अपना नाम न लिखें। हर व्यक्ति को अकेले जवाब देने दें।',
      ),
    ],
    bad: [
      x(
        'Telling a neighbour what to write, or filling in all the slips yourself.',
        'काय लिहायचे ते शेजाऱ्याला सांगणे, किंवा सर्व चिठ्ठ्या स्वतःच भरणे.',
        'पड़ोसी को बताना कि क्या लिखना है, या सारी पर्चियाँ ख़ुद भर देना।',
      ),
    ],
  },
  {
    pic: 'f8',
    head: x('Keep the receipt', 'पावती जपून ठेवा', 'रसीद संभालकर रखें'),
    say: [
      x(
        'It has your claim number. Ask the office with that number.',
        'त्यावर तुमचा दावा क्रमांक असतो. तो क्रमांक सांगून कार्यालयात विचारा.',
        'उस पर आपका दावा नंबर होता है। वही नंबर बताकर दफ़्तर में पूछें।',
      ),
    ],
  },
];

const OFFICER = [
  {
    pic: 'o1',
    head: x('Prepare', 'तयारी करा', 'तैयारी करें'),
    say: [
      x(
        'The main officer adds the disaster with its exact date and chooses the villages. Print forms for that disaster in the right language.',
        'मुख्य अधिकारी अचूक तारखेसह आपत्ती जोडतात आणि गावे निवडतात. त्या आपत्तीचे अर्ज योग्य भाषेत छापा.',
        'मुख्य अधिकारी सही तारीख के साथ आपदा जोड़ते हैं और गाँव चुनते हैं। उस आपदा के फ़ॉर्म सही भाषा में छापें।',
      ),
      x(
        'Claims can start at once. Radar often needs 6 to 12 days, and a clear crop picture can take longer.',
        'दावे लगेच सुरू होऊ शकतात. रडारला बहुतेक वेळा 6 ते 12 दिवस लागतात, आणि पिकाचे स्पष्ट चित्र मिळायला आणखी वेळ लागू शकतो.',
        'दावे तुरंत शुरू हो सकते हैं। रडार को अक्सर 6 से 12 दिन लगते हैं, और फ़सल की साफ़ तस्वीर में और समय लग सकता है।',
      ),
    ],
    good: [x('The date is the day the water came.', 'तारीख म्हणजे पाणी आले तो दिवस.', 'तारीख वही हो जिस दिन पानी आया।')],
    bad: [
      x(
        'A wrong date. It compares the wrong pictures.',
        'चुकीची तारीख. त्यामुळे चुकीच्या चित्रांची तुलना होते.',
        'गलत तारीख। इससे गलत तस्वीरों की तुलना होती है।',
      ),
    ],
  },
  {
    pic: 'o2',
    head: x('Check the form while the farmer is there', 'शेतकरी समोर असतानाच अर्ज तपासा', 'किसान के सामने ही फ़ॉर्म जाँचें'),
    say: [
      x(
        'Read back the name, mobile number, crop and season. Correct them together.',
        'नाव, मोबाईल नंबर, पीक आणि हंगाम वाचून दाखवा. चुका एकत्र दुरुस्त करा.',
        'नाम, मोबाइल नंबर, फ़सल और मौसम पढ़कर सुनाएँ। गलतियाँ साथ में ठीक करें।',
      ),
    ],
    bad: [
      x(
        'Typing forms days later, when nobody can ask.',
        'अर्ज काही दिवसांनी भरणे, जेव्हा विचारायला कोणी नसते.',
        'फ़ॉर्म कई दिन बाद भरना, जब पूछने के लिए कोई न हो।',
      ),
    ],
  },
  {
    pic: 'o3',
    head: x('Mark the field together', 'शेत एकत्र दाखवा', 'खेत साथ मिलकर दिखाएँ'),
    say: [
      x(
        'This step matters most, because every satellite reading is taken from this shape.',
        'ही पायरी सर्वात महत्त्वाची आहे, कारण उपग्रहाचे प्रत्येक मोजमाप याच आकारातून घेतले जाते.',
        'यह कदम सबसे ज़रूरी है, क्योंकि उपग्रह का हर माप इसी आकार से लिया जाता है।',
      ),
      x(
        'After saving, the claim page says under Points to check if this field is already in another claim or overlaps one. Ask before the farmer leaves.',
        'जतन केल्यावर हे शेत दुसऱ्या दाव्यात आहे का किंवा त्यावर येते का, हे दावा पानावर "तपासायचे मुद्दे" मध्ये दिसते. शेतकरी जाण्याआधी विचारा.',
        'सेव करने के बाद दावा पन्ना "जाँचने की बातें" में बताता है कि यह खेत किसी और दावे में है या उससे मिलता है। किसान के जाने से पहले पूछें।',
      ),
    ],
    good: [
      x(
        'Start from the houses or the river, then ask who has the fields on each side.',
        'घरे किंवा नदीपासून सुरुवात करा, मग प्रत्येक बाजूला कोणाचे शेत आहे ते विचारा.',
        'घरों या नदी से शुरू करें, फिर पूछें कि हर तरफ़ किसका खेत है।',
      ),
      x(
        'Match the area with what the farmer says.',
        'क्षेत्र शेतकरी सांगतात त्याच्याशी जुळवून पाहा.',
        'रकबा किसान के बताए से मिलाएँ।',
      ),
    ],
  },
  {
    pic: 'o4',
    head: x('Attach the originals', 'मूळ फाइल जोडा', 'मूल फ़ाइलें जोड़ें'),
    say: [
      x(
        'Scan every page. Add the photo as the original file.',
        'प्रत्येक पान स्कॅन करा. फोटो मूळ फाइल म्हणून जोडा.',
        'हर पन्ना स्कैन करें। फ़ोटो मूल फ़ाइल के रूप में जोड़ें।',
      ),
      x(
        'For a photo from a government team, choose the official source. The app says whether it was taken inside the field or how far away.',
        'सरकारी पथकाचा फोटो असेल तर अधिकृत स्रोत निवडा. तो शेताच्या आत काढला की किती लांबून, हे अ‍ॅप सांगते.',
        'सरकारी दल का फ़ोटो हो तो सरकारी स्रोत चुनें। वह खेत के अंदर लिया गया या कितनी दूर से, यह ऐप बताता है।',
      ),
    ],
    bad: [
      x(
        'A screenshot of the photo. It has no location.',
        'फोटोचा स्क्रीनशॉट. त्यात स्थान नसते.',
        'फ़ोटो का स्क्रीनशॉट। उसमें जगह की जानकारी नहीं होती।',
      ),
    ],
  },
  {
    pic: 'o5',
    head: x('Check papers with your own eyes', 'कागद स्वतः तपासा', 'कागज़ ख़ुद जाँचें'),
    say: [
      x(
        'The app reads printed text to save typing. It cannot tell whether a paper is genuine.',
        'टाइप करणे वाचावे म्हणून अ‍ॅप छापील मजकूर वाचते. कागद खरा आहे की नाही हे ते सांगू शकत नाही.',
        'टाइप करना बचाने के लिए ऐप छपा हुआ पाठ पढ़ता है। कागज़ असली है या नहीं, यह वह नहीं बता सकता।',
      ),
      x(
        'Compare name, season and area, then mark it checked.',
        'नाव, हंगाम आणि क्षेत्र जुळवून पाहा, मग तपासले म्हणून नोंदवा.',
        'नाम, मौसम और रकबा मिलाएँ, फिर जाँचा हुआ दर्ज करें।',
      ),
    ],
  },
  {
    pic: 'o6',
    head: x('Choose good witnesses', 'योग्य साक्षीदार निवडा', 'सही गवाह चुनें'),
    say: [
      x(
        'Ask two neighbours whose fields are close, and one village official. Read "What helps them find the field" before sending. If you add a photo, make sure it shows no face, name or number.',
        'जवळ शेत असलेले दोन शेजारी आणि एक ग्राम अधिकारी यांना विचारा. पाठवण्याआधी "शेत ओळखायला काय मदत करेल" हे वाचा. फोटो जोडल्यास त्यात चेहरा, नाव किंवा क्रमांक दिसत नाही ना ते पाहा.',
        'जिनके खेत पास हैं ऐसे दो पड़ोसियों और एक ग्राम अधिकारी से पूछें। भेजने से पहले "खेत पहचानने में क्या मदद करेगा" पढ़ें। फ़ोटो जोड़ें तो देख लें कि उसमें चेहरा, नाम या नंबर न दिखे।',
      ),
      x(
        'Tell them first that the link works for 10 minutes. "I do not know this field" is a good, honest answer. Ask someone else then.',
        'लिंक 10 मिनिटे चालते हे त्यांना आधी सांगा. "मला हे शेत माहीत नाही" हे चांगले, प्रामाणिक उत्तर आहे. तेव्हा दुसऱ्या कोणाला विचारा.',
        'उन्हें पहले बता दें कि लिंक 10 मिनट चलती है। "मैं यह खेत नहीं जानता" एक अच्छा, ईमानदार जवाब है। तब किसी और से पूछें।',
      ),
    ],
    good: [x('Each person on their own phone, alone.', 'प्रत्येक जण स्वतःच्या फोनवर, एकट्याने.', 'हर व्यक्ति अपने फ़ोन पर, अकेले।')],
    bad: [
      x(
        'One phone for everyone, answering together, or telling them who claimed.',
        'सर्वांसाठी एकच फोन, एकत्र उत्तर देणे, किंवा दावा कोणी केला ते सांगणे.',
        'सबके लिए एक ही फ़ोन, साथ बैठकर जवाब देना, या यह बता देना कि दावा किसने किया।',
      ),
    ],
  },
  {
    pic: 'o7',
    head: x('Compare the names', 'नावे जुळवून पाहा', 'नाम मिलाएँ'),
    say: [
      x(
        'The witness writes who grew the crop. When the app says a name is close, look at both and decide whether it is the same person.',
        'पीक कोणी घेतले ते साक्षीदार लिहितात. नाव जवळपास जुळते असे अ‍ॅपने सांगितले तर दोन्ही नावे पाहा आणि ती एकच व्यक्ती आहे का ते ठरवा.',
        'फ़सल किसने उगाई, यह गवाह लिखते हैं। जब ऐप कहे कि नाम मिलता-जुलता है, तो दोनों नाम देखें और तय करें कि क्या वह एक ही व्यक्ति है।',
      ),
    ],
  },
  {
    pic: 'o8',
    head: x(
      'Read the four questions, then the points to check',
      'आधी चार प्रश्न वाचा, मग तपासायचे मुद्दे',
      'पहले चार सवाल पढ़ें, फिर जाँचने की बातें',
    ),
    say: [
      x(
        'Start with what does not agree. Follow "What would complete this claim?".',
        'जे जुळत नाही तिथून सुरुवात करा. "हा दावा कशाने पूर्ण होईल?" त्याप्रमाणे पुढे जा.',
        'जो मेल नहीं खाता वहाँ से शुरू करें। "यह दावा किससे पूरा होगा?" के अनुसार आगे बढ़ें।',
      ),
      x(
        'Partial means something is still open. It is not a bad mark. Conflict means two sources disagree. It is a reason to visit, not an accusation.',
        'अंशतः म्हणजे काहीतरी अजून बाकी आहे. तो वाईट शेरा नाही. विसंगती म्हणजे दोन पुरावे जुळत नाहीत. ते भेट देण्याचे कारण आहे, आरोप नाही.',
        'आंशिक का मतलब है कि कुछ अभी बाकी है। यह बुरा निशान नहीं है। विसंगति का मतलब है कि दो सबूत मेल नहीं खाते। यह खेत पर जाने की वजह है, आरोप नहीं।',
      ),
      x(
        'Strength only sets the reading order. It is not an approval score.',
        'पुराव्याचे बळ फक्त वाचण्याचा क्रम ठरवते. ते मंजुरीचे गुण नाहीत.',
        'सबूत की मज़बूती केवल पढ़ने का क्रम तय करती है। यह मंज़ूरी का अंक नहीं है।',
      ),
    ],
  },
  {
    pic: 'o9',
    head: x('Visit when it can change the answer', 'उत्तर बदलू शकेल तेव्हा भेट द्या', 'जब जवाब बदल सकता हो तब जाएँ'),
    say: [
      x(
        'Go when sources disagree, when the field is very small, or when the satellite is not sure. Use the visit list to plan one round.',
        'पुरावे जुळत नसतील, शेत खूप लहान असेल किंवा उपग्रहाला खात्री नसेल तेव्हा जा. एकाच फेरीचे नियोजन करण्यासाठी शेत भेटींची यादी वापरा.',
        'जब सबूत मेल न खाएँ, खेत बहुत छोटा हो या उपग्रह को पक्का न हो, तब जाएँ। एक ही चक्कर की योजना बनाने के लिए खेत के दौरों की सूची इस्तेमाल करें।',
      ),
    ],
  },
  {
    pic: 'o10',
    head: x('Make the claim file', 'दावा फाइल बनवा', 'दावा फ़ाइल बनाएँ'),
    say: [
      x(
        'Write your note, make the sealed file, and give the farmer the receipt. Then you decide. The app only records your decision.',
        'तुमची नोंद लिहा, मोहोरबंद फाइल बनवा आणि शेतकऱ्याला पावती द्या. मग निर्णय तुम्ही घ्या. अ‍ॅप फक्त तुमचा निर्णय नोंदवते.',
        'अपना नोट लिखें, मुहरबंद फ़ाइल बनाएँ और किसान को रसीद दें। फिर फ़ैसला आप लें। ऐप केवल आपका फ़ैसला दर्ज करता है।',
      ),
    ],
    good: [
      x(
        'If something changes later, make a new file.',
        'नंतर काही बदलले तर नवीन फाइल बनवा.',
        'बाद में कुछ बदले तो नई फ़ाइल बनाएँ।',
      ),
    ],
    bad: [
      x(
        'Editing the PDF. Any change breaks the seal.',
        'PDF मध्ये बदल करणे. कोणताही बदल मोहोर मोडतो.',
        'PDF में बदलाव करना। कोई भी बदलाव मुहर तोड़ देता है।',
      ),
    ],
  },
];

const WITNESS = [
  {
    pic: 'w1',
    head: x(
      'Open the link when you have a quiet minute',
      'निवांत वेळ असेल तेव्हा लिंक उघडा',
      'जब थोड़ा शांत समय हो तब लिंक खोलें',
    ),
    say: [
      x(
        'It lasts 10 minutes. The questions are short, and the page can read them aloud.',
        'ती 10 मिनिटे चालते. प्रश्न छोटे आहेत आणि पान ते मोठ्याने वाचून दाखवू शकते.',
        'यह 10 मिनट चलती है। सवाल छोटे हैं, और पन्ना उन्हें पढ़कर सुना सकता है।',
      ),
    ],
  },
  {
    pic: 'w2',
    head: x('First make sure you know the field', 'आधी शेत ओळखीचे आहे याची खात्री करा', 'पहले पक्का करें कि आप खेत जानते हैं'),
    say: [
      x(
        'Use the directions, the map and your own field. If you do not know it, say so.',
        'दिशा, नकाशा आणि तुमचे स्वतःचे शेत यांची मदत घ्या. शेत माहीत नसेल तर तसे सांगा.',
        'दिशाओं, नक्शे और अपने खेत की मदद लें। खेत नहीं जानते तो वैसा बताएँ।',
      ),
    ],
  },
  {
    pic: 'w3',
    head: x('Answer from what you saw yourself', 'स्वतः पाहिले तेच सांगा', 'जो ख़ुद देखा वही बताएँ'),
    say: [
      x(
        'Not from what you heard. Answer alone, on your own phone.',
        'ऐकलेले सांगू नका. तुमच्याच फोनवर, एकट्याने उत्तर द्या.',
        'सुनी हुई बात न बताएँ। अपने फ़ोन पर, अकेले जवाब दें।',
      ),
    ],
  },
  {
    pic: 'w4',
    head: x('"Not sure" is a good answer', '"नक्की माहीत नाही" हेही चांगले उत्तर आहे', '"पक्का पता नहीं" भी अच्छा जवाब है'),
    say: [
      x(
        'Choose it when it is true. A guess does not help anyone.',
        'ते खरे असेल तेव्हा निवडा. अंदाजाने कोणालाच मदत होत नाही.',
        'जब यही सच हो तब इसे चुनें। अंदाज़े से किसी की मदद नहीं होती।',
      ),
    ],
  },
  {
    pic: 'w5',
    head: x('Write who grew the crop', 'पीक कोणी घेतले ते लिहा', 'फ़सल किसने उगाई, लिखें'),
    say: [
      x(
        'Write the name of the person who grew it. The page will not tell you who claimed.',
        'ज्यांनी पीक घेतले त्यांचे नाव लिहा. दावा कोणी केला हे पान तुम्हाला सांगणार नाही.',
        'जिसने फ़सल उगाई उसका नाम लिखें। दावा किसने किया, यह पन्ना आपको नहीं बताएगा।',
      ),
    ],
  },
];
export const STEPS = { officer: OFFICER, farmer: FARMER, witness: WITNESS };

export const CALM = {
  farmer: x(
    'This does not promise money and does not prove who owns the land. It makes sure your side is written down properly. The officer decides.',
    'यातून पैशाचे वचन मिळत नाही आणि जमीन कोणाची हे सिद्ध होत नाही. तुमची बाजू नीट नोंदली जाते. निर्णय अधिकारी घेतात.',
    'इससे पैसे का वादा नहीं मिलता और यह साबित नहीं होता कि ज़मीन किसकी है। इससे आपकी बात ठीक से दर्ज होती है। फ़ैसला अधिकारी करते हैं।',
  ),
  witness: x(
    'Only the officer for this area can see your answer. You can say no, and you can withdraw it later.',
    'तुमचे उत्तर फक्त या भागातील अधिकारी पाहू शकतात. तुम्ही नाही म्हणू शकता आणि नंतर संमती मागेही घेऊ शकता.',
    'आपका जवाब केवल इस क्षेत्र के अधिकारी देख सकते हैं। आप मना कर सकते हैं और बाद में सहमति वापस भी ले सकते हैं।',
  ),
};

export const QUESTIONS = [
  x('Did water reach the field?', 'शेतात पाणी आले का?', 'क्या खेत में पानी आया?'),
  x('Was the crop damaged?', 'पिकाचे नुकसान झाले का?', 'क्या फ़सल को नुकसान हुआ?'),
  x('Is this the right field?', 'हे शेत बरोबर आहे का?', 'क्या यह सही खेत है?'),
  x('Who grew the crop?', 'पीक कोणी घेतले?', 'फ़सल किसने उगाई?'),
];
/** Verified, partial, conflict: in the order of QUESTIONS. The numbers are the ones in rules.js. */
export const LIMITS = [
  [
    x(
      'Radar shows water on at least half the field, and two or more witnesses say yes',
      'रडारला किमी अर्ध्या शेतावर पाणी दिसते, आणि दोन किंवा जास्त साक्षीदार हो म्हणतात',
      'रडार को कम से कम आधे खेत पर पानी दिखता है, और दो या ज़्यादा गवाह हाँ कहते हैं',
    ),
    x('Only one side supports it', 'फक्त एकच बाजू दुजोरा देते', 'केवल एक पक्ष इसका समर्थन करता है'),
    x(
      'A witness says no, or radar saw water on 10% of the field or less',
      'एखादा साक्षीदार नाही म्हणतो, किंवा रडारला 10% किंवा कमी शेतावरच पाणी दिसले',
      'कोई गवाह नहीं कहता है, या रडार को 10% या उससे कम खेत पर ही पानी दिखा',
    ),
  ],
  [
    x(
      'Greenness fell by 0.25 or more, and two or more witnesses say yes',
      'हिरवेपणा 0.25 किंवा जास्त घटला, आणि दोन किंवा जास्त साक्षीदार हो म्हणतात',
      'हरियाली 0.25 या ज़्यादा घटी, और दो या ज़्यादा गवाह हाँ कहते हैं',
    ),
    x('Only one side supports it', 'फक्त एकच बाजू दुजोरा देते', 'केवल एक पक्ष इसका समर्थन करता है'),
    x(
      'A witness says no, or greenness fell by less than 0.10',
      'एखादा साक्षीदार नाही म्हणतो, किंवा हिरवेपणा 0.10 पेक्षा कमी घटला',
      'कोई गवाह नहीं कहता है, या हरियाली 0.10 से कम घटी',
    ),
  ],
  [
    x('Photo taken within 30 m', 'फोटो 30 मीटरच्या आत काढला', 'फ़ोटो 30 मीटर के अंदर लिया गया'),
    x('Photo taken within 200 m', 'फोटो 200 मीटरच्या आत काढला', 'फ़ोटो 200 मीटर के अंदर लिया गया'),
    x('Photo taken farther than 200 m away', 'फोटो 200 मीटरपेक्षा लांबून काढला', 'फ़ोटो 200 मीटर से ज़्यादा दूर लिया गया'),
  ],
  [
    x(
      "Two or more witnesses write the farmer's name, and a paper is checked",
      'दोन किंवा जास्त साक्षीदार शेतकऱ्याचे नाव लिहितात, आणि एक कागद तपासला आहे',
      'दो या ज़्यादा गवाह किसान का नाम लिखते हैं, और एक कागज़ जाँचा गया है',
    ),
    x('Only one of these', 'यापैकी एकच', 'इनमें से केवल एक'),
    x('A witness writes a different name', 'एखादा साक्षीदार वेगळे नाव लिहितो', 'कोई गवाह अलग नाम लिखता है'),
  ],
];

export const PROBLEMS = [
  [
    x('Photo has no location', 'फोटोत स्थान नाही', 'फ़ोटो में जगह की जानकारी नहीं'),
    x(
      'Sent through a chat app, or location was off',
      'चॅट अ‍ॅपमधून पाठवला, किंवा लोकेशन बंद होते',
      'चैट ऐप से भेजा गया, या लोकेशन बंद थी',
    ),
    x(
      'Ask for the original file, or take a new photo in the field',
      'मूळ फाइल मागा, किंवा शेतात नवीन फोटो काढा',
      'मूल फ़ाइल माँगें, या खेत में नया फ़ोटो लें',
    ),
  ],
  [
    x('Photo is far from the field', 'फोटो शेतापासून लांब आहे', 'फ़ोटो खेत से दूर का है'),
    x(
      'Taken from the road, or the wrong field is marked',
      'रस्त्यावरून काढला, किंवा चुकीचे शेत दाखवले आहे',
      'सड़क से लिया गया, या गलत खेत दिखाया गया है',
    ),
    x('Check the field first, then the photo', 'आधी शेत तपासा, मग फोटो', 'पहले खेत जाँचें, फिर फ़ोटो'),
  ],
  [
    x('Photo is older than the flood', 'फोटो पुराच्या आधीचा आहे', 'फ़ोटो बाढ़ से पहले का है'),
    x('An old picture was chosen', 'जुना फोटो निवडला गेला', 'पुराना फ़ोटो चुना गया'),
    x(
      'Take a new one, or use an official photo',
      'नवीन काढा, किंवा अधिकृत फोटो वापरा',
      'नया लें, या सरकारी फ़ोटो इस्तेमाल करें',
    ),
  ],
  [
    x('Radar is not sure', 'रडारला खात्री नाही', 'रडार को पक्का नहीं'),
    x(
      'Water covered only part of the field, or it came and went between two passes',
      'पाणी शेताच्या काही भागावरच होते, किंवा दोन फेऱ्यांच्या मधे येऊन गेले',
      'पानी खेत के कुछ हिस्से पर ही था, या दो चक्करों के बीच आकर चला गया',
    ),
    x('Rely on witnesses and a visit', 'साक्षीदार आणि भेट यांवर भर द्या', 'गवाहों और खेत के दौरे पर भरोसा करें'),
  ],
  [
    x('Field too small to judge', 'शेत ठरवण्यासाठी खूप लहान', 'खेत तय करने के लिए बहुत छोटा'),
    x('Fewer than 25 satellite squares', 'उपग्रहाचे 25 पेक्षा कमी चौकोन', 'उपग्रह के 25 से कम चौकोर'),
    x('Visit the field', 'शेताला भेट द्या', 'खेत पर जाएँ'),
  ],
  [
    x('Clouds over the crop picture', 'पिकाच्या चित्रावर ढग', 'फ़सल की तस्वीर पर बादल'),
    x('No clear picture near that date', 'त्या तारखेजवळ स्पष्ट चित्र नाही', 'उस तारीख के आसपास साफ़ तस्वीर नहीं'),
    x('Wait for the next clear one', 'पुढच्या स्पष्ट चित्राची वाट पाहा', 'अगली साफ़ तस्वीर का इंतज़ार करें'),
  ],
  [
    x('Waiting for the satellite', 'उपग्रहाची वाट पाहत आहे', 'उपग्रह का इंतज़ार'),
    x('It has not passed since the disaster', 'आपत्तीनंतर तो अजून गेलेला नाही', 'आपदा के बाद वह अभी गुज़रा नहीं है'),
    x('Collect the other evidence now', 'बाकी पुरावे आत्ताच गोळा करा', 'बाकी सबूत अभी जुटाएँ'),
  ],
  [
    x('Two answers from one phone', 'एकाच फोनवरून दोन उत्तरे', 'एक ही फ़ोन से दो जवाब'),
    x('Neighbours shared a phone', 'शेजाऱ्यांनी एकच फोन वापरला', 'पड़ोसियों ने एक ही फ़ोन इस्तेमाल किया'),
    x('Speak with one of them again, separately', 'त्यांच्यापैकी एकाशी पुन्हा, वेगळे बोला', 'उनमें से एक से फिर, अलग से बात करें'),
  ],
  [
    x('A close name', 'जवळपास जुळणारे नाव', 'मिलता-जुलता नाम'),
    x('Different spelling, or a relative', 'लिहिण्याची वेगळी पद्धत, किंवा नातेवाईक', 'लिखने का अलग तरीका, या रिश्तेदार'),
    x('Compare the names yourself', 'नावे स्वतः जुळवून पाहा', 'नाम ख़ुद मिलाएँ'),
  ],
  [
    x('Link has ended', 'लिंक संपली आहे', 'लिंक ख़त्म हो गई'),
    x('10 minutes passed', '10 मिनिटे झाली', '10 मिनट बीत गए'),
    x('Make a new link', 'नवीन लिंक बनवा', 'नई लिंक बनाएँ'),
  ],
];

export const OPEN = [
  x('A location in a photo can be faked.', 'फोटोतील स्थान खोटे असू शकते.', 'फ़ोटो में दर्ज जगह झूठी हो सकती है।'),
  x(
    'Neighbours can agree with each other on what to say.',
    'काय सांगायचे हे शेजारी आपसात ठरवू शकतात.',
    'क्या कहना है, यह पड़ोसी आपस में तय कर सकते हैं।',
  ),
  x('Radar passes only on certain days.', 'रडार ठराविक दिवशीच जाते.', 'रडार तय दिनों पर ही गुज़रता है।'),
  x(
    'A fall in greenness can be harvest instead of damage.',
    'हिरवेपणा घटणे म्हणजे नुकसान नसून कापणीही असू शकते.',
    'हरियाली घटना नुकसान की जगह कटाई भी हो सकती है।',
  ),
];
