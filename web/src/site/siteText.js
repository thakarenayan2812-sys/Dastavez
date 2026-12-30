// The words of How it works, For offices and About, in English, Marathi and Hindi. Every fact is from README.md or the code.
// There is no price, no saved time and no name of a team member here, because the project holds none.
const x = (en, mr, hi) => ({ en, mr, hi });

/** The three people of one claim, in the order in which they act. `pic` is a screen in shots/. */
export const WAY = [
  {
    role: 'farmer',
    pic: 'f2',
    who: x('The farmer', 'शेतकरी', 'किसान'),
    head: x('Tells what happened', 'काय झाले ते सांगतात', 'बताते हैं कि क्या हुआ'),
    say: x(
      'On a paper form from the office, or on a phone. A photo or an old paper helps, but nobody has to bring one. The form can be heard in three languages.',
      'कार्यालयातील कागदी अर्जावर किंवा फोनवर. फोटो किंवा जुना कागद उपयोगी पडतो, पण तो आणलाच पाहिजे असे नाही. अर्ज तीन भाषांत ऐकता येतो.',
      'दफ़्तर के कागज़ी फ़ॉर्म पर या फ़ोन पर। फ़ोटो या पुराना कागज़ काम आता है, पर लाना ज़रूरी नहीं। फ़ॉर्म तीन भाषाओं में सुना जा सकता है।',
    ),
    screen: x('The paper form', 'कागदी अर्ज', 'कागज़ी फ़ॉर्म'),
    more: x('Steps for the farmer', 'शेतकऱ्यांसाठी पायऱ्या', 'किसान के लिए कदम'),
  },
  {
    role: 'witness',
    pic: 'w5',
    who: x('Three witnesses', 'तीन साक्षीदार', 'तीन गवाह'),
    head: x('Answer alone', 'एकट्याने उत्तर देतात', 'अकेले जवाब देते हैं'),
    say: x(
      'Two neighbours and one village official each get a link that lasts 10 minutes. They are not told who claimed. They write the name of the person who grew the crop.',
      'दोन शेजारी आणि एक ग्राम अधिकारी यांना प्रत्येकी 10 मिनिटे चालणारी लिंक मिळते. दावा कोणी केला हे त्यांना सांगितले जात नाही. पीक कोणी घेतले ते नाव ते स्वतः लिहितात.',
      'दो पड़ोसियों और एक ग्राम अधिकारी को 10 मिनट चलने वाली एक-एक लिंक मिलती है। उन्हें नहीं बताया जाता कि दावा किसने किया। फ़सल किसने उगाई, वह नाम वे ख़ुद लिखते हैं।',
    ),
    screen: x("The witness's phone", 'साक्षीदाराचा फोन', 'गवाह का फ़ोन'),
    more: x('Steps for the witness', 'साक्षीदारांसाठी पायऱ्या', 'गवाह के लिए कदम'),
  },
  {
    role: 'officer',
    pic: 'o10',
    who: x('The officer', 'अधिकारी', 'अधिकारी'),
    head: x('Compares and decides', 'तुलना करून निर्णय घेतात', 'मिलाकर देखते हैं और फ़ैसला करते हैं'),
    say: x(
      'Satellite pictures, the photo, the papers and the three answers stand side by side, under four questions. The officer clears up what is open, makes the sealed file and decides.',
      'उपग्रह चित्रे, फोटो, कागद आणि तीन उत्तरे चार प्रश्नांखाली शेजारी शेजारी दिसतात. बाकी गोष्टी स्पष्ट करून अधिकारी मोहोरबंद फाइल बनवतात आणि निर्णय घेतात.',
      'उपग्रह तस्वीरें, फ़ोटो, कागज़ और तीनों जवाब चार सवालों के नीचे साथ-साथ दिखते हैं। जो बाकी है उसे साफ़ करके अधिकारी मुहरबंद फ़ाइल बनाते हैं और फ़ैसला करते हैं।',
    ),
    screen: x('The claim file', 'दावा फाइल', 'दावा फ़ाइल'),
    more: x('Steps for the officer', 'अधिकाऱ्यांसाठी पायऱ्या', 'अधिकारी के लिए कदम'),
  },
];

export const BY_APP = [
  x(
    'Looks for new satellite pictures every 6 hours after a disaster is added',
    'आपत्ती जोडल्यानंतर दर 6 तासांनी नवीन उपग्रह चित्रे शोधते',
    'आपदा जुड़ने के बाद हर 6 घंटे में नई उपग्रह तस्वीरें खोजता है',
  ),
  x(
    'Measures water and lost greenness inside the marked field',
    'दाखवलेल्या शेतातील पाणी आणि घटलेला हिरवेपणा मोजते',
    'दिखाए गए खेत में पानी और घटी हरियाली मापता है',
  ),
  x(
    'Compares the place of the photo with the field, and the names with each other',
    'फोटोचे ठिकाण शेताशी आणि नावे एकमेकांशी जुळवून पाहते',
    'फ़ोटो की जगह खेत से और नाम आपस में मिलाकर देखता है',
  ),
  x(
    'Shows what agrees, what does not, and what is missing',
    'काय जुळते, काय नाही आणि काय बाकी आहे ते दाखवते',
    'दिखाता है कि क्या मेल खाता है, क्या नहीं और क्या बाकी है',
  ),
];
export const BY_PEOPLE = [
  x('Mark the right field on the map', 'नकाशावर योग्य शेत दाखवणे', 'नक्शे पर सही खेत दिखाना'),
  x('Check whether a paper is genuine', 'कागद खरा आहे का ते तपासणे', 'कागज़ असली है या नहीं, यह जाँचना'),
  x('Choose the witnesses, and visit the field', 'साक्षीदार निवडणे आणि शेताला भेट देणे', 'गवाह चुनना और खेत पर जाना'),
  x('Decide about the claim', 'दाव्यावर निर्णय घेणे', 'दावे पर फ़ैसला करना'),
];

/** Our suggestion for a careful start. The stops stand on the line at the top of the page. */
export const START = [
  [
    x('Look', 'पाहा', 'देखें'),
    x(
      'Try it with the 12 villages that come ready, and made-up claims',
      'तयार असलेली 12 गावे आणि काल्पनिक दावे घेऊन वापरून पाहा',
      'पहले से तैयार 12 गाँवों और काल्पनिक दावों के साथ आज़माएँ',
    ),
  ],
  [
    x('Choose', 'निवडा', 'चुनें'),
    x(
      'The main officer opens a few villages and gives each office its own login',
      'मुख्य अधिकारी काही गावे उघडतात आणि प्रत्येक कार्यालयाला वेगळे लॉग इन देतात',
      'मुख्य अधिकारी कुछ गाँव खोलते हैं और हर दफ़्तर को अलग लॉग इन देते हैं',
    ),
  ],
  [
    x('Compare', 'तुलना करा', 'तुलना करें'),
    x(
      'Prepare the same claims in the present way too, and note the time',
      'तेच दावे सध्याच्या पद्धतीनेही तयार करा आणि वेळ नोंदवा',
      'वही दावे मौजूदा तरीके से भी तैयार करें और समय लिखें',
    ),
  ],
  [
    x('Check', 'तपासा', 'जाँचें'),
    x(
      'Visit some fields, and set limits that fit the district',
      'काही शेतांना भेट द्या आणि जिल्ह्याला योग्य मर्यादा ठरवा',
      'कुछ खेतों पर जाएँ और ज़िले के लिए सही सीमाएँ तय करें',
    ),
  ],
  [
    x('Decide', 'ठरवा', 'तय करें'),
    x(
      'Go on only if it really helps the office',
      'कार्यालयाला खरोखर मदत होत असेल तरच पुढे जा',
      'आगे तभी बढ़ें जब इससे दफ़्तर को सच में मदद मिले',
    ),
  ],
];

export const GAINS = [
  [
    x('One file for each claim', 'प्रत्येक दाव्यासाठी एक फाइल', 'हर दावे की एक फ़ाइल'),
    x(
      'Every claim answers the same four questions, with the source beside each answer.',
      'प्रत्येक दावा त्याच चार प्रश्नांची उत्तरे देतो आणि प्रत्येक उत्तराशेजारी त्याचा स्रोत असतो.',
      'हर दावा उन्हीं चार सवालों के जवाब देता है, और हर जवाब के पास उसका स्रोत होता है।',
    ),
  ],
  [
    x('Paper stays welcome', 'कागद चालतोच', 'कागज़ चलता रहेगा'),
    x(
      'Forms, witness slips and receipts are printed in Marathi, Hindi or English. A scan stands beside the typed answers.',
      'अर्ज, साक्षीदारांच्या चिठ्ठ्या आणि पावत्या मराठी, हिंदी किंवा इंग्रजीत छापता येतात. टाइप केलेल्या उत्तरांशेजारी स्कॅन दिसते.',
      'फ़ॉर्म, गवाहों की पर्चियाँ और रसीदें मराठी, हिंदी या अंग्रेज़ी में छपती हैं। टाइप किए जवाबों के पास स्कैन दिखता है।',
    ),
  ],
  [
    x('Visits where they matter', 'गरज असेल तिथेच भेट', 'जहाँ ज़रूरत हो वहीं दौरा'),
    x(
      'A visit list puts fields where sources disagree, or the satellite is not sure, into one round.',
      'जिथे पुरावे जुळत नाहीत किंवा उपग्रहाला खात्री नाही, ती शेते भेटीच्या एका फेरीत येतात.',
      'जहाँ सबूत मेल नहीं खाते या उपग्रह को पक्का पता नहीं, वे खेत एक ही दौरे की सूची में आते हैं।',
    ),
  ],
  [
    x('Who has not claimed yet', 'अजून कोणी दावा केलेला नाही', 'किसने अभी दावा नहीं किया'),
    x(
      'The village page lists fields that were flooded but have no claim yet. It is a reason to ask, not a decision.',
      'पाणी आलेले पण अजून दावा नसलेली शेते गावाच्या पानावर दिसतात. हे विचारण्याचे कारण आहे, निर्णय नाही.',
      'जिन खेतों में पानी आया पर अभी दावा नहीं है, वे गाँव के पन्ने पर दिखते हैं। यह पूछने की वजह है, फ़ैसला नहीं।',
    ),
  ],
  [
    x('A record that shows changes', 'बदल दाखवणारी नोंद', 'बदलाव दिखाने वाला रिकॉर्ड'),
    x(
      'Every claim keeps its history, and the sealed file can be checked by anyone who holds it.',
      'प्रत्येक दाव्याचा इतिहास जपला जातो, आणि मोहोरबंद फाइल ज्याच्याकडे असेल तो ती तपासू शकतो.',
      'हर दावे का इतिहास रहता है, और मुहरबंद फ़ाइल जिसके पास हो वह उसे जाँच सकता है।',
    ),
  ],
  [
    x('Ready for more villages', 'आणखी गावांसाठी तयार', 'और गाँवों के लिए तैयार'),
    x(
      'The main officer can open any of 232,571 villages in 9 states, 48,108 of them in Maharashtra.',
      'मुख्य अधिकारी 9 राज्यांतील 232,571 गावांपैकी कोणतेही उघडू शकतात. त्यांपैकी 48,108 महाराष्ट्रात आहेत.',
      'मुख्य अधिकारी 9 राज्यों के 232,571 गाँवों में से कोई भी खोल सकते हैं। इनमें 48,108 महाराष्ट्र में हैं।',
    ),
  ],
];

export const NEEDS = [
  [
    x('A computer or server', 'संगणक किंवा सर्व्हर', 'कंप्यूटर या सर्वर'),
    x(
      'Runs the app. An office computer is enough to try it',
      'अ‍ॅप चालवतो. वापरून पाहण्यासाठी कार्यालयातील संगणक पुरेसा आहे',
      'ऐप चलाता है। आज़माने के लिए दफ़्तर का कंप्यूटर काफ़ी है',
    ),
  ],
  [
    x('A database', 'माहितीसाठा (डेटाबेस)', 'डेटाबेस'),
    x(
      'PostgreSQL on your own server or online. To try it, a file on the same computer is enough',
      'स्वतःच्या सर्व्हरवर किंवा ऑनलाइन PostgreSQL. वापरून पाहण्यासाठी त्याच संगणकावरील एक फाइल पुरते',
      'अपने सर्वर पर या ऑनलाइन PostgreSQL। आज़माने के लिए उसी कंप्यूटर की एक फ़ाइल काफ़ी है',
    ),
  ],
  [
    x('Internet and a secure address', 'इंटरनेट आणि सुरक्षित पत्ता', 'इंटरनेट और सुरक्षित पता'),
    x(
      'For new satellite pictures and witness links. Location and the microphone on phones work only with HTTPS',
      'नवीन उपग्रह चित्रे आणि साक्षीदारांच्या लिंकसाठी. फोनवरील स्थान आणि मायक्रोफोन फक्त HTTPS वर चालतात',
      'नई उपग्रह तस्वीरों और गवाहों की लिंक के लिए। फ़ोन पर जगह और माइक्रोफ़ोन केवल HTTPS पर चलते हैं',
    ),
  ],
  [
    x('A printer and a scanner', 'प्रिंटर आणि स्कॅनर', 'प्रिंटर और स्कैनर'),
    x(
      'For the forms, the slips and the receipts. A phone photo can replace the scanner',
      'अर्ज, चिठ्ठ्या आणि पावत्यांसाठी. स्कॅनरऐवजी फोनचा फोटोही चालतो',
      'फ़ॉर्म, पर्चियों और रसीदों के लिए। स्कैनर की जगह फ़ोन का फ़ोटो भी चलता है',
    ),
  ],
  [
    x('Satellite pictures', 'उपग्रह चित्रे', 'उपग्रह तस्वीरें'),
    x(
      'The app fetches Sentinel pictures by itself. No key has to be bought for them',
      'अ‍ॅप Sentinel चित्रे स्वतः आणते. त्यासाठी कोणतीही की विकत घ्यावी लागत नाही',
      'ऐप Sentinel तस्वीरें ख़ुद लाता है। उनके लिए कोई की ख़रीदनी नहीं पड़ती',
    ),
  ],
  [
    x('Only if you want them', 'हवे असेल तरच', 'चाहें तो ही'),
    x(
      'Google Gemini for "Ask the file" and ElevenLabs for a recorded voice. The app works without both',
      '"फाइलला विचारा" साठी Google Gemini आणि रेकॉर्ड केलेल्या आवाजासाठी ElevenLabs. दोन्हीशिवाय अ‍ॅप चालते',
      '"फ़ाइल से पूछें" के लिए Google Gemini और रिकॉर्ड की गई आवाज़ के लिए ElevenLabs। दोनों के बिना भी ऐप चलता है',
    ),
  ],
];

export const LOGINS = [
  [
    x('Main officer', 'मुख्य अधिकारी', 'मुख्य अधिकारी'),
    x(
      'Every village. Opens new villages and gives each its own login',
      'सर्व गावे. नवीन गावे उघडतात आणि प्रत्येकाला वेगळे लॉग इन देतात',
      'सभी गाँव। नए गाँव खोलते हैं और हर एक को अलग लॉग इन देते हैं',
    ),
  ],
  [x('Village office', 'गाव कार्यालय', 'गाँव कार्यालय'), x('Only its own village', 'फक्त स्वतःचे गाव', 'केवल अपना गाँव')],
  [x('Farmer', 'शेतकरी', 'किसान'), x('Only their own claims', 'फक्त स्वतःचे दावे', 'केवल अपने दावे')],
  [
    x('Witness, no account', 'साक्षीदार, खाते नाही', 'गवाह, खाता नहीं'),
    x(
      'One field and three questions, through a link that works once and ends after 10 minutes',
      'एक शेत आणि तीन प्रश्न, एकदाच चालणाऱ्या आणि 10 मिनिटांनी संपणाऱ्या लिंकवर',
      'एक खेत और तीन सवाल, एक बार चलने और 10 मिनट में ख़त्म होने वाली लिंक पर',
    ),
  ],
];
export const SAFE = [
  x(
    'Names, numbers, photos and papers are encrypted before they are saved.',
    'नावे, नंबर, फोटो आणि कागद जतन करण्याआधी कूटबद्ध केले जातात.',
    'नाम, नंबर, फ़ोटो और कागज़ सहेजने से पहले कूटबद्ध किए जाते हैं।',
  ),
  x(
    'Officers with their own account log in with a password and a code from their phone.',
    'स्वतःचे खाते असलेले अधिकारी पासवर्ड आणि फोनवरील कोड वापरून लॉग इन करतात.',
    'अपने खाते वाले अधिकारी पासवर्ड और फ़ोन के कोड से लॉग इन करते हैं।',
  ),
  x(
    'After 5 wrong tries a login is closed for 15 minutes.',
    '5 चुकीच्या प्रयत्नांनंतर लॉग इन 15 मिनिटे बंद होते.',
    '5 गलत कोशिशों के बाद लॉग इन 15 मिनट के लिए बंद हो जाता है।',
  ),
  x(
    'Break-in tests run with the automatic tests of the project.',
    'प्रकल्पाच्या स्वयंचलित चाचण्यांमध्ये घुसखोरीच्या चाचण्याही चालतात.',
    'प्रोजेक्ट की अपने आप चलने वाली जाँचों में सेंधमारी की जाँचें भी चलती हैं।',
  ),
  x(
    'An encrypted copy of everything can be made and brought back.',
    'सर्व माहितीची कूटबद्ध प्रत काढता येते आणि परत आणता येते.',
    'सारी जानकारी की कूटबद्ध कॉपी बनाई और वापस लाई जा सकती है।',
  ),
  x(
    'Farmers can see their data, withdraw, and ask for it to be erased. Designed with DPDP principles in mind.',
    'शेतकरी आपली माहिती पाहू शकतात, संमती मागे घेऊ शकतात आणि माहिती पुसण्यास सांगू शकतात. DPDP तत्त्वे लक्षात घेऊन बनवले आहे.',
    'किसान अपनी जानकारी देख सकते हैं, सहमति वापस ले सकते हैं और उसे मिटाने को कह सकते हैं। DPDP सिद्धांतों को ध्यान में रखकर बनाया गया है।',
  ),
];
export const BEFORE = [
  x(
    'It has not been tested with real farmers or officers.',
    'खऱ्या शेतकऱ्यांसोबत किंवा अधिकाऱ्यांसोबत याची चाचणी झालेली नाही.',
    'असली किसानों या अधिकारियों के साथ इसकी जाँच नहीं हुई है।',
  ),
  x(
    'Time saved has not been measured. The test against work by hand is still to be done.',
    'किती वेळ वाचतो हे मोजलेले नाही. हाताने केलेल्या कामाशी तुलना अजून करायची आहे.',
    'कितना समय बचता है, यह मापा नहीं गया है। हाथ के काम से तुलना अभी बाकी है।',
  ),
  x(
    'The field edges are made up, because real land records are private. An office would have to add its own.',
    'खऱ्या जमिनीच्या नोंदी खाजगी असल्याने शेतांच्या हद्दी काल्पनिक आहेत. कार्यालयाला स्वतःच्या हद्दी जोडाव्या लागतील.',
    'ज़मीन के असली रिकॉर्ड निजी हैं, इसलिए खेतों की हदें काल्पनिक हैं। दफ़्तर को अपनी हदें जोड़नी होंगी।',
  ),
  x(
    'The limits in the rules are our starting points, not official ones.',
    'नियमांतील मर्यादा या आमच्या सुरुवातीच्या मर्यादा आहेत, अधिकृत नाहीत.',
    'नियमों की सीमाएँ हमारी शुरुआती सीमाएँ हैं, सरकारी नहीं।',
  ),
  x(
    'Claims are taken for flood, heavy rain and cyclone. Fire claims are not taken yet.',
    'पूर, अतिवृष्टी आणि चक्रीवादळासाठी दावे घेतले जातात. आगीचे दावे अजून घेतले जात नाहीत.',
    'बाढ़, भारी बारिश और चक्रवात के दावे लिए जाते हैं। आग के दावे अभी नहीं लिए जाते।',
  ),
];

export const DATA = [
  [
    x('Sentinel-1 and Sentinel-2', 'Sentinel-1 आणि Sentinel-2', 'Sentinel-1 और Sentinel-2'),
    x('Flood water and crop greenness', 'पुराचे पाणी आणि पिकाचा हिरवेपणा', 'बाढ़ का पानी और फ़सल की हरियाली'),
    x(
      'Contains modified Copernicus Sentinel data 2024 and 2025, processed by Microsoft Planetary Computer',
      'बदललेला Copernicus Sentinel डेटा 2024 आणि 2025, Microsoft Planetary Computer द्वारे प्रक्रिया केलेला',
      'बदला हुआ Copernicus Sentinel डेटा 2024 और 2025, Microsoft Planetary Computer से तैयार',
    ),
  ],
  [
    x('ISRO Bhuvan', 'ISRO भुवन', 'ISRO भुवन'),
    x('Land use of 2015-16, houses and the river', '2015-16 चा भू-वापर, घरे आणि नदी', '2015-16 का भूमि उपयोग, घर और नदी'),
    x('Land use: ISRO/NRSC Bhuvan', 'भू-वापर: ISRO/NRSC भुवन', 'भूमि उपयोग: ISRO/NRSC भुवन'),
  ],
  [
    x('Village edges, Census 2001', 'गावांच्या हद्दी, जनगणना 2001', 'गाँवों की हदें, जनगणना 2001'),
    x('Names and edges of villages in 9 states', '9 राज्यांतील गावांची नावे आणि हद्दी', '9 राज्यों के गाँवों के नाम और हदें'),
    x(
      'DataMeet community, Open Database License',
      'DataMeet समुदाय, Open Database License',
      'DataMeet समुदाय, Open Database License',
    ),
  ],
  [
    x('NASA FIRMS', 'NASA FIRMS (आग)', 'NASA FIRMS (आग)'),
    x(
      'Fire points on Any place, when a free key is set',
      'मोफत की जोडल्यास "कोणतेही ठिकाण" पानावर आगीचे बिंदू',
      'मुफ़्त की जोड़ने पर "कोई भी जगह" पन्ने पर आग के बिंदु',
    ),
    x('NASA fire data', 'NASA चा आगीचा डेटा', 'NASA का आग का डेटा'),
  ],
  [
    x('Street map', 'रस्त्यांचा नकाशा', 'सड़कों का नक्शा'),
    x('The map behind new places', 'नवीन ठिकाणांमागचा नकाशा', 'नई जगहों के पीछे का नक्शा'),
    x(
      'OpenFreeMap, OpenMapTiles, OpenStreetMap contributors',
      'OpenFreeMap, OpenMapTiles, OpenStreetMap चे योगदानकर्ते',
      'OpenFreeMap, OpenMapTiles, OpenStreetMap के योगदानकर्ता',
    ),
  ],
];
/** The event this project is made for. The only address on the public pages that leads away from them. */
export const INCURSION = 'https://incursion.tech';
/** Every name here is used in the code or by its checks, and stands in the README too. */
export const TOOLS = [
  [x('Database', 'डेटाबेस', 'डेटाबेस'), 'Neon, PostgreSQL, PostGIS, SQLite, SQLAlchemy, Psycopg'],
  [x('Server', 'सर्व्हर', 'सर्वर'), 'Python, FastAPI, Pydantic, Uvicorn, HTTPX'],
  [x('Screens', 'स्क्रीन', 'स्क्रीन'), 'React, React Router, Vite, Node.js, Lucide'],
  [x('Maps', 'नकाशे', 'नक्शे'), 'MapLibre GL, OpenFreeMap'],
  [
    x('Satellite and land data', 'उपग्रह आणि जमिनीचा डेटा', 'उपग्रह और ज़मीन का डेटा'),
    'Microsoft Planetary Computer, ISRO Bhuvan, NASA FIRMS',
  ],
  [
    x('Measuring fields and photos', 'शेते आणि फोटो मोजणे', 'खेत और फ़ोटो मापना'),
    'NumPy, OpenCV, Shapely, Pillow, ImageHash',
  ],
  [x('Reading papers', 'कागद वाचणे', 'कागज़ पढ़ना'), 'Tesseract, Windows OCR'],
  [
    x('Claim files and QR codes', 'दावा फाइल आणि QR कोड', 'दावा फ़ाइल और QR कोड'),
    'fpdf2, HarfBuzz, pypdf, qrcode, qrcode-svg',
  ],
  [x('Safety and logins', 'सुरक्षा आणि लॉग इन', 'सुरक्षा और लॉग इन'), 'Argon2, AES-GCM, Ed25519, PyOTP, Google Sign-In'],
  [x('Voice and questions', 'आवाज आणि प्रश्न', 'आवाज़ और सवाल'), 'ElevenLabs, Web Speech API, Google Gemini'],
  [x('Working without internet', 'इंटरनेटशिवाय काम', 'बिना इंटरनेट काम'), 'Service Worker, IndexedDB'],
  [x('Letters', 'अक्षरे', 'अक्षर'), 'Mukta, Rozha One'],
  [x('People and plants', 'माणसे आणि झाडे', 'लोग और पौधे'), 'DrawKit'],
  [
    x('Running and testing', 'चालवणे आणि चाचणी', 'चलाना और जाँचना'),
    'Docker, GitHub Actions, pytest, Ruff, Prettier, pip-audit',
  ],
];
