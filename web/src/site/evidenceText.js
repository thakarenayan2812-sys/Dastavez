// The words of the evidence page, in English, Marathi and Hindi. Numbers and limits are copied from README.md; a test compares them.
const x = (en, mr, hi) => ({ en, mr, hi });

export const SOURCES = [
  [
    x('Sentinel-1 radar', 'Sentinel-1 रडार', 'Sentinel-1 रडार'),
    x(
      'Water on the ground, also through clouds and at night',
      'जमिनीवरचे पाणी, ढगांतून आणि रात्रीही',
      'ज़मीन पर पानी, बादलों के पार और रात में भी',
    ),
    x(
      'A short flood between two passes. Very small fields stay uncertain',
      'दोन फेऱ्यांच्या मधला छोटा पूर. खूप लहान शेतांबद्दल खात्री नसते',
      'दो चक्करों के बीच की छोटी बाढ़। बहुत छोटे खेतों का पक्का पता नहीं चलता',
    ),
  ],
  [
    x('Sentinel-2 pictures', 'Sentinel-2 चित्रे', 'Sentinel-2 तस्वीरें'),
    x(
      'How green the crop was before and after, in detail of about 10 m',
      'आधी आणि नंतर पीक किती हिरवे होते, सुमारे 10 मीटरच्या बारकाव्याने',
      'पहले और बाद में फ़सल कितनी हरी थी, लगभग 10 मीटर की बारीकी से',
    ),
    x(
      'Anything under clouds, or why the crop is gone: damage and harvest look alike',
      'ढगांखालचे काहीही, किंवा पीक का गेले: नुकसान आणि कापणी सारखीच दिसते',
      'बादलों के नीचे कुछ भी, या फ़सल क्यों गई: नुकसान और कटाई एक जैसे दिखते हैं',
    ),
  ],
  [
    x('ISRO Bhuvan land use', 'ISRO भुवन भू-वापर', 'ISRO भुवन भूमि उपयोग'),
    x(
      'The kind of land, and where the houses and the river are',
      'जमिनीचा प्रकार, आणि घरे व नदी कुठे आहेत',
      'ज़मीन का प्रकार, और घर व नदी कहाँ हैं',
    ),
    x(
      'Changes after 2015-16, the year of the map. It does not say who owns land',
      'नकाशाच्या 2015-16 या वर्षानंतरचे बदल. जमीन कोणाची हे तो सांगत नाही',
      'नक्शे के साल 2015-16 के बाद के बदलाव। ज़मीन किसकी है, यह नहीं बताता',
    ),
  ],
  [
    x('NASA FIRMS', 'NASA FIRMS', 'NASA FIRMS'),
    x(
      'Fire points for a place you choose, when a free key is set',
      'मोफत की जोडल्यास, निवडलेल्या ठिकाणचे आगीचे बिंदू',
      'मुफ़्त की जोड़ने पर, चुनी हुई जगह के आग के बिंदु',
    ),
    x(
      'Floods. It is used on the Any place page only, not for claims',
      'पूर. तो फक्त "कोणतेही ठिकाण" पानावर वापरला जातो, दाव्यांसाठी नाही',
      'बाढ़। यह केवल "कोई भी जगह" पन्ने पर काम आता है, दावों के लिए नहीं',
    ),
  ],
  [
    x('Official photos', 'अधिकृत फोटो', 'सरकारी फ़ोटो'),
    x(
      'Where a government team stood, compared with the marked field',
      'सरकारी पथक कुठे उभे होते, दाखवलेल्या शेताशी जुळवून',
      'सरकारी दल कहाँ खड़ा था, दिखाए गए खेत से मिलाकर',
    ),
    x(
      'Proof by itself. A location in a photo can be faked',
      'एकटाच पुरावा ठरत नाही. फोटोतील स्थान खोटे असू शकते',
      'अकेले सबूत नहीं बनता। फ़ोटो की जगह झूठी हो सकती है',
    ),
  ],
  [
    x('Witnesses', 'साक्षीदार', 'गवाह'),
    x(
      'What people saw on the ground, and who grew the crop',
      'लोकांनी प्रत्यक्ष काय पाहिले, आणि पीक कोणी घेतले',
      'लोगों ने ज़मीन पर क्या देखा, और फ़सल किसने उगाई',
    ),
    x(
      'Whether they agreed beforehand. Separate answers make that harder, not impossible',
      'त्यांनी आधीच ठरवले होते का. वेगळी उत्तरे ते अवघड करतात, अशक्य नाही',
      'क्या उन्होंने पहले से तय किया था। अलग-अलग जवाब इसे कठिन बनाते हैं, असंभव नहीं',
    ),
  ],
  [
    x('Papers', 'कागद', 'कागज़'),
    x('The name, area and season written on them', 'त्यावर लिहिलेले नाव, क्षेत्र आणि हंगाम', 'उन पर लिखा नाम, रकबा और मौसम'),
    x(
      'Whether the paper is genuine. The officer checks that',
      'कागद खरा आहे का. ते अधिकारी तपासतात',
      'कागज़ असली है या नहीं। यह अधिकारी जाँचते हैं',
    ),
  ],
];

export const WET = [
  x('Radar is below −14 dB after the flood', 'पुरानंतर रडार −14 dB च्या खाली', 'बाढ़ के बाद रडार −14 dB से नीचे'),
  x('It was above −14 dB before the flood', 'पुराआधी ते −14 dB च्या वर होते', 'बाढ़ से पहले वह −14 dB से ऊपर था'),
  x('The spot became at least 3 dB darker', 'ती जागा किमी 3 dB ने गडद झाली', 'वह जगह कम से कम 3 dB गहरी हुई'),
];

/** Place, then flooded squares and dry squares: percent, how many, of how many. */
export const AGREE = [
  [x('Sample village, September 2025', 'नमुना गाव, सप्टेंबर 2025', 'नमूना गाँव, सितंबर 2025'), [93, 89, 96], [3, 8, 258]],
  [x('Punjab, September 2025', 'पंजाब, सप्टेंबर 2025', 'पंजाब, सितंबर 2025'), [63, 634, 1007], [3, 42, 1390]],
];
export const SHARES = [
  [x('18 September', '18 सप्टेंबर', '18 सितंबर'), 12],
  [x('30 September', '30 सप्टेंबर', '30 सितंबर'), 28],
  [x('12 October', '12 ऑक्टोबर', '12 अक्टूबर'), 2],
];

export const REAL = [
  x('All satellite pictures', 'सर्व उपग्रह चित्रे', 'सभी उपग्रह तस्वीरें'),
  x('Land use, from ISRO Bhuvan', 'भू-वापर, ISRO भुवनकडून', 'भूमि उपयोग, ISRO भुवन से'),
  x(
    'Village edges, from DataMeet and Census 2001',
    'गावांच्या सीमा, DataMeet आणि जनगणना 2001 मधून',
    'गाँवों की सीमाएँ, DataMeet और जनगणना 2001 से',
  ),
];
export const MADE_UP = [
  x('All people and their names', 'सर्व व्यक्ती आणि त्यांची नावे', 'सभी लोग और उनके नाम'),
  x('Field boundaries, claims and earlier claims', 'शेतांच्या हद्दी, दावे आणि आधीचे दावे', 'खेतों की हदें, दावे और पहले के दावे'),
  x('Papers and witness answers', 'कागद आणि साक्षीदारांची उत्तरे', 'कागज़ और गवाहों के जवाब'),
  x(
    'Sample photos. They are drawings, marked as samples',
    'नमुना फोटो. ती चित्रे आहेत आणि तशी नोंद त्यांवर आहे',
    'नमूना फ़ोटो। वे बनाए गए चित्र हैं और उन पर ऐसा लिखा है',
  ),
];

/** Every limit of the README, in four groups. */
export const LIMITS = [
  [
    x('From space', 'अवकाशातून', 'अंतरिक्ष से'),
    [
      x(
        'After a new disaster the radar satellite may need 6 to 12 days to pass, and a clear crop picture can take longer. Until then those two questions stay open.',
        'नवीन आपत्तीनंतर रडार उपग्रहाला जायला 6 ते 12 दिवस लागू शकतात, आणि पिकाचे स्पष्ट चित्र मिळायला आणखी वेळ लागू शकतो. तोपर्यंत ते दोन प्रश्न खुले राहतात.',
        'नई आपदा के बाद रडार उपग्रह को गुज़रने में 6 से 12 दिन लग सकते हैं, और फ़सल की साफ़ तस्वीर में और समय। तब तक वे दो सवाल खुले रहते हैं।',
      ),
      x(
        'Satellite detail is about 10 m, so very small fields stay uncertain.',
        'उपग्रहाचा बारकावा सुमारे 10 मीटर आहे, म्हणून खूप लहान शेतांबद्दल खात्री नसते.',
        'उपग्रह की बारीकी लगभग 10 मीटर है, इसलिए बहुत छोटे खेतों का पक्का पता नहीं चलता।',
      ),
      x(
        'Radar passed on certain days only. A short flood in between can be missed.',
        'रडार ठराविक दिवशीच गेले. मधला छोटा पूर सुटू शकतो.',
        'रडार तय दिनों पर ही गुज़रा। बीच की छोटी बाढ़ छूट सकती है।',
      ),
      x(
        'A fall in greenness shows damage or harvest, not the cause.',
        'हिरवेपणा घटणे नुकसान किंवा कापणी दाखवते, कारण नाही.',
        'हरियाली घटना नुकसान या कटाई दिखाता है, वजह नहीं।',
      ),
      x(
        'On very wide rivers, wind-ruffled water can still be marked as newly wet in a few places.',
        'खूप रुंद नद्यांवर, वाऱ्याने हललेले पाणी काही ठिकाणी नवीन पाणी म्हणून दिसू शकते.',
        'बहुत चौड़ी नदियों पर, हवा से हिला पानी कुछ जगहों पर नया पानी दिख सकता है।',
      ),
      x(
        'Any place gives measurements, not causes. Crop loss without water can also be harvest. The land-use map is from 2015-16, and Bhuvan gave no land use for the saved fire example.',
        '"कोणतेही ठिकाण" मोजमाप देते, कारणे नाही. पाण्याशिवाय पीक जाणे म्हणजे कापणीही असू शकते. भू-वापर नकाशा 2015-16 चा आहे, आणि जतन केलेल्या आगीच्या उदाहरणासाठी भुवनने भू-वापर दिला नाही.',
        '"कोई भी जगह" माप देता है, वजह नहीं। बिना पानी के फ़सल जाना कटाई भी हो सकती है। भूमि उपयोग नक्शा 2015-16 का है, और सेव किए गए आग के उदाहरण के लिए भुवन ने भूमि उपयोग नहीं दिया।',
      ),
    ],
  ],
  [
    x('People, photos and papers', 'लोक, फोटो आणि कागद', 'लोग, फ़ोटो और कागज़'),
    [
      x(
        "A photo's location can be faked. An official photo helps, but it is not proof by itself.",
        'फोटोचे स्थान खोटे असू शकते. अधिकृत फोटो मदत करतो, पण तो एकटाच पुरावा नाही.',
        'फ़ोटो की जगह झूठी हो सकती है। सरकारी फ़ोटो मदद करता है, पर वह अकेले सबूत नहीं है।',
      ),
      x(
        'Witnesses can agree to lie. Separate answers make it harder, not impossible.',
        'साक्षीदार मिळून खोटे सांगू शकतात. वेगळी उत्तरे ते अवघड करतात, अशक्य नाही.',
        'गवाह मिलकर झूठ बोल सकते हैं। अलग-अलग जवाब इसे कठिन बनाते हैं, असंभव नहीं।',
      ),
      x(
        'Names are compared by spelling. Two people can have the same name, so the officer has the last word.',
        'नावे स्पेलिंगवरून जुळवली जातात. दोन व्यक्तींचे नाव सारखे असू शकते, म्हणून शेवटचा शब्द अधिकाऱ्यांचा.',
        'नाम वर्तनी से मिलाए जाते हैं। दो लोगों का नाम एक हो सकता है, इसलिए आख़िरी बात अधिकारी की।',
      ),
      x(
        'A ground photo is shown to a witness only if the farmer agreed to the notice that says so. The officer must check that it shows no face, name or number.',
        'शेतकऱ्याने तशी सूचना मान्य केली असेल तरच शेताचा फोटो साक्षीदाराला दाखवला जातो. त्यात चेहरा, नाव किंवा क्रमांक दिसत नाही हे अधिकाऱ्यांनी तपासायचे असते.',
        'किसान ने वैसी सूचना मानी हो तभी खेत का फ़ोटो गवाह को दिखाया जाता है। उसमें चेहरा, नाम या नंबर न दिखे, यह अधिकारी को जाँचना होता है।',
      ),
      x(
        'The paper reader works on printed text, not handwriting.',
        'कागद वाचणारे साधन छापील मजकूर वाचते, हस्ताक्षर नाही.',
        'कागज़ पढ़ने वाला साधन छपा हुआ पाठ पढ़ता है, हाथ की लिखावट नहीं।',
      ),
      x(
        'Voice, paper reading and AI can make mistakes, so a person always confirms.',
        'आवाज, कागद वाचणे आणि AI यांच्या चुका होऊ शकतात, म्हणून नेहमी माणूस खात्री करतो.',
        'आवाज़, कागज़ पढ़ने और AI से गलती हो सकती है, इसलिए हमेशा इंसान पुष्टि करता है।',
      ),
    ],
  ],
  [
    x('Maps and villages', 'नकाशे आणि गावे', 'नक्शे और गाँव'),
    [
      x(
        'Directions count the made-up field plots, and houses come from the 2015-16 land-use map. If the map shows no houses inside the village, the middle of the village is used.',
        'दिशा सांगताना काल्पनिक शेते मोजली जातात, आणि घरे 2015-16 च्या भू-वापर नकाशातून येतात. नकाशात गावात घरे नसतील तर गावाचा मध्य घेतला जातो.',
        'दिशा बताते समय काल्पनिक खेत गिने जाते हैं, और घर 2015-16 के भूमि उपयोग नक्शे से आते हैं। नक्शे में गाँव में घर न हों तो गाँव का बीच लिया जाता है।',
      ),
      x(
        '"Flooded, no claim yet" depends on radar and made-up field plots. It is a reason to ask, not a decision.',
        '"पूर आला, दावा नाही" हे रडार आणि काल्पनिक शेतांवर अवलंबून आहे. ते विचारण्याचे कारण आहे, निर्णय नाही.',
        '"बाढ़ आई, दावा नहीं" रडार और काल्पनिक खेतों पर निर्भर है। यह पूछने की वजह है, फ़ैसला नहीं।',
      ),
      x(
        'Village edges and names are from Census 2001. Some villages have changed since.',
        'गावांच्या सीमा आणि नावे जनगणना 2001 मधील आहेत. काही गावे त्यानंतर बदलली आहेत.',
        'गाँवों की सीमाएँ और नाम जनगणना 2001 के हैं। कुछ गाँव उसके बाद बदल गए हैं।',
      ),
      x(
        'Village names in Marathi and Hindi are written for the 12 ready villages only. Others show in English.',
        'मराठी आणि हिंदीतील गावांची नावे फक्त 12 तयार गावांसाठी लिहिली आहेत. बाकीची इंग्रजीत दिसतात.',
        'मराठी और हिंदी में गाँवों के नाम केवल 12 तैयार गाँवों के लिए लिखे हैं। बाकी अंग्रेज़ी में दिखते हैं।',
      ),
    ],
  ],
  [
    x('The app itself', 'स्वतः अ‍ॅप', 'ख़ुद ऐप'),
    [
      x(
        'Not tested with real farmers or officers.',
        'खऱ्या शेतकऱ्यांसोबत किंवा अधिकाऱ्यांसोबत अजून चाचणी झालेली नाही.',
        'असली किसानों या अधिकारियों के साथ अभी परखा नहीं गया है।',
      ),
      x(
        'Claims are taken for disasters that leave water: flood, heavy rain, cyclone. Fire is shown on Any place but fire claims are not taken yet.',
        'पाणी सोडणाऱ्या आपत्तींसाठीच दावे घेतले जातात: पूर, अतिवृष्टी, चक्रीवादळ. आग "कोणतेही ठिकाण" वर दिसते, पण आगीचे दावे अजून घेतले जात नाहीत.',
        'पानी छोड़ने वाली आपदाओं के लिए ही दावे लिए जाते हैं: बाढ़, भारी बारिश, चक्रवात। आग "कोई भी जगह" पर दिखती है, पर आग के दावे अभी नहीं लिए जाते।',
      ),
      x(
        'Hearing a form needs a phone with internet, or the same Wi-Fi as the office computer.',
        'अर्ज ऐकण्यासाठी इंटरनेट असलेला फोन, किंवा कार्यालयाच्या संगणकाचेच Wi-Fi लागते.',
        'फ़ॉर्म सुनने के लिए इंटरनेट वाला फ़ोन, या दफ़्तर के कंप्यूटर वाला ही Wi-Fi चाहिए।',
      ),
      x(
        'Witness links end after 10 minutes, so the witness needs internet in that time.',
        'साक्षीदाराची लिंक 10 मिनिटांनी संपते, म्हणून त्या वेळेत साक्षीदाराकडे इंटरनेट लागते.',
        'गवाह की लिंक 10 मिनट में ख़त्म हो जाती है, इसलिए उतने समय गवाह के पास इंटरनेट चाहिए।',
      ),
      x(
        'The seal shows that something changed. It cannot tell whether the first answer was true.',
        'काहीतरी बदलले हे मोहोर दाखवते. पहिले उत्तर खरे होते का हे ती सांगू शकत नाही.',
        'कुछ बदला है, यह मुहर दिखाती है। पहला जवाब सच था या नहीं, यह वह नहीं बता सकती।',
      ),
      x(
        'Location, the microphone and offline use need HTTPS on phones.',
        'फोनवर लोकेशन, मायक्रोफोन आणि इंटरनेटशिवाय वापर यासाठी HTTPS लागते.',
        'फ़ोन पर लोकेशन, माइक्रोफ़ोन और बिना इंटरनेट इस्तेमाल के लिए HTTPS चाहिए।',
      ),
    ],
  ],
];

export const SEAL = [
  [
    x('Everything is written down', 'सर्व काही नोंदले जाते', 'सब कुछ दर्ज होता है'),
    x(
      'Each step of a claim gets a line in its history',
      'दाव्याच्या प्रत्येक पायरीची इतिहासात एक ओळ असते',
      'दावे के हर कदम की इतिहास में एक पंक्ति होती है',
    ),
  ],
  [
    x('The lines are chained', 'ओळी साखळीत जोडल्या जातात', 'पंक्तियाँ कड़ी में जुड़ती हैं'),
    x(
      'Each line carries the SHA-256 fingerprint of the one before',
      'प्रत्येक ओळीत आधीच्या ओळीचा SHA-256 ठसा असतो',
      'हर पंक्ति में पिछली पंक्ति का SHA-256 निशान होता है',
    ),
  ],
  [
    x('The file gets a fingerprint', 'फाइलला ठसा मिळतो', 'फ़ाइल को निशान मिलता है'),
    x('Its words and the last line together', 'त्यातील मजकूर आणि शेवटची ओळ मिळून', 'उसका पाठ और आख़िरी पंक्ति मिलाकर'),
  ],
  [
    x('The fingerprint is signed', 'ठशावर सही होते', 'निशान पर दस्तख़त होते हैं'),
    x(
      'With an Ed25519 key that stays on the server',
      'सर्व्हरवरच राहणाऱ्या Ed25519 कीने',
      'सर्वर पर ही रहने वाली Ed25519 की से',
    ),
  ],
  [
    x('Anyone can check it', 'कोणीही तपासू शकतो', 'कोई भी जाँच सकता है'),
    x('With the QR code, or by choosing the PDF', 'QR कोडने, किंवा PDF निवडून', 'QR कोड से, या PDF चुनकर'),
  ],
];
