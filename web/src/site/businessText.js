// The words of the Business case page, in English, Marathi and Hindi.
// Prices, the target and the plan are our own assumptions. The figures themselves are worked out in market.js.
const x = (en, mr, hi) => ({ en, mr, hi });

export const WHO = [
  [
    x('Buyer', 'खरेदीदार', 'ख़रीदार'),
    x(
      'State Revenue or Relief and Rehabilitation department, through district collectorates',
      'राज्याचा महसूल किंवा मदत व पुनर्वसन विभाग, जिल्हाधिकारी कार्यालयांमार्फत',
      'राज्य का राजस्व या राहत और पुनर्वास विभाग, ज़िलाधिकारी कार्यालयों के ज़रिए',
    ),
  ],
  [
    x('Users', 'वापरणारे', 'इस्तेमाल करने वाले'),
    x('Officers, talathis, witnesses', 'अधिकारी, तलाठी, साक्षीदार', 'अधिकारी, तलाठी, गवाह'),
  ],
  [
    x('Beneficiary', 'लाभ कोणाला', 'लाभ किसे'),
    x('Farmers, who never pay', 'शेतकरी, ज्यांना कधीच पैसे द्यावे लागत नाहीत', 'किसान, जिन्हें कभी पैसे नहीं देने पड़ते'),
  ],
];

export const GETS = [
  x('Satellite evidence', 'उपग्रहाचा पुरावा', 'उपग्रह का सबूत'),
  x('Witness statements', 'साक्षीदारांची उत्तरे', 'गवाहों के बयान'),
  x('A geotagged photo', 'स्थानासह फोटो', 'जगह की जानकारी वाला फ़ोटो'),
  x('A record of every action', 'प्रत्येक कृतीची नोंद', 'हर कार्रवाई का रिकॉर्ड'),
];

export const STAGES = {
  pilot: [
    x('Pilot', 'पायलट', 'पायलट'),
    x('1 taluka, 1 monsoon season', '1 तालुका, 1 पावसाळा', '1 तालुका, 1 मानसून'),
    x('Free', 'मोफत', 'मुफ़्त'),
  ],
  setup: [
    x('Setup', 'सुरुवातीची मांडणी', 'शुरुआती तैयारी'),
    x('Village data, training, onboarding', 'गावांची माहिती, प्रशिक्षण, सुरुवात', 'गाँवों की जानकारी, प्रशिक्षण, शुरुआत'),
    x('per district, once', 'प्रति जिल्हा, एकदाच', 'प्रति ज़िला, एक बार'),
  ],
  licence: [
    x('Licence', 'परवाना', 'लाइसेंस'),
    x('Hosting, updates, support', 'होस्टिंग, सुधारणा, मदत', 'होस्टिंग, अपडेट, मदद'),
    x('per district per year', 'प्रति जिल्हा, प्रति वर्ष', 'प्रति ज़िला, प्रति वर्ष'),
  ],
};

export const LAYERS = [
  ['tam', 'TAM', x('Every district in India', 'भारतातील प्रत्येक जिल्हा', 'भारत का हर ज़िला')],
  [
    'sam',
    'SAM',
    x(
      'Flood-affected districts in states we can serve with Marathi, Hindi and English',
      'मराठी, हिंदी आणि इंग्रजीतून सेवा देता येईल अशा राज्यांतील पूरग्रस्त जिल्हे',
      'उन राज्यों के बाढ़-प्रभावित ज़िले जहाँ मराठी, हिंदी और अंग्रेज़ी में सेवा दी जा सकती है',
    ),
  ],
  ['som', 'SOM', x('What we aim to reach by year 3', 'तिसऱ्या वर्षापर्यंत गाठायचे उद्दिष्ट', 'तीसरे साल तक पहुँचने का लक्ष्य')],
];

export const STATE_NAMES = {
  up: x('Uttar Pradesh', 'उत्तर प्रदेश', 'उत्तर प्रदेश'),
  mp: x('Madhya Pradesh', 'मध्य प्रदेश', 'मध्य प्रदेश'),
  br: x('Bihar', 'बिहार', 'बिहार'),
  mh: x('Maharashtra', 'महाराष्ट्र', 'महाराष्ट्र'),
  rj: x('Rajasthan', 'राजस्थान', 'राजस्थान'),
  cg: x('Chhattisgarh', 'छत्तीसगड', 'छत्तीसगढ़'),
  jh: x('Jharkhand', 'झारखंड', 'झारखंड'),
  hr: x('Haryana', 'हरियाणा', 'हरियाणा'),
  uk: x('Uttarakhand', 'उत्तराखंड', 'उत्तराखंड'),
  hp: x('Himachal Pradesh', 'हिमाचल प्रदेश', 'हिमाचल प्रदेश'),
};

export const READ_THIS = [
  x(
    '"Flood-affected" means flooding was recorded at some time between 1986 and 2022. Not every such district floods every year.',
    '"पूरग्रस्त" म्हणजे 1986 ते 2022 दरम्यान कधीतरी पुराची नोंद झाली. असा प्रत्येक जिल्हा दरवर्षी पुरात सापडत नाही.',
    '"बाढ़-प्रभावित" का मतलब है कि 1986 से 2022 के बीच कभी बाढ़ दर्ज हुई। ऐसे हर ज़िले में हर साल बाढ़ नहीं आती।',
  ),
  x(
    'The count leaves out Delhi and other union territories.',
    'या संख्येत दिल्ली आणि इतर केंद्रशासित प्रदेश नाहीत.',
    'इस गिनती में दिल्ली और दूसरे केंद्र शासित प्रदेश नहीं हैं।',
  ),
  x(
    'Crop insurers and other disaster types are possible later. They are not counted in these figures.',
    'पीक विमा कंपन्या आणि इतर आपत्ती नंतर शक्य आहेत. त्या या आकड्यांत धरलेल्या नाहीत.',
    'फ़सल बीमा कंपनियाँ और दूसरी आपदाएँ बाद में संभव हैं। वे इन आँकड़ों में नहीं गिनी गई हैं।',
  ),
];

export const PLACES = [
  x('Pilot in 1 taluka', '1 तालुक्यात पायलट', '1 तालुका में पायलट'),
  x('4 districts', '4 जिल्हे', '4 ज़िले'),
  x('12 districts', '12 जिल्हे', '12 ज़िले'),
];

export const EXISTS = [
  x('Manual panchnama and paper files.', 'हाताने केलेला पंचनामा आणि कागदी फाइली.', 'हाथ से किया पंचनामा और कागज़ी फ़ाइलें।'),
  x(
    "Maharashtra's e-Panchnama system records crop damage digitally, with geotagged photos.",
    'महाराष्ट्राची ई-पंचनामा प्रणाली पिकाचे नुकसान स्थानासह फोटो घेऊन डिजिटल नोंदवते.',
    'महाराष्ट्र की ई-पंचनामा प्रणाली फ़सल का नुकसान जगह की जानकारी वाले फ़ोटो के साथ डिजिटल दर्ज करती है।',
  ),
  x(
    'The state has also announced satellite (NDVI) based crop damage assessment.',
    'राज्याने उपग्रहावर (NDVI) आधारित पीक नुकसान मूल्यांकनाचीही घोषणा केली आहे.',
    'राज्य ने उपग्रह (NDVI) पर आधारित फ़सल नुकसान आकलन की घोषणा भी की है।',
  ),
];

export const COSTS = [
  x('Hosting and database', 'होस्टिंग आणि डेटाबेस', 'होस्टिंग और डेटाबेस'),
  x('Support and training staff', 'मदत आणि प्रशिक्षण देणारे कर्मचारी', 'मदद और प्रशिक्षण देने वाले कर्मचारी'),
  x('Voice service', 'आवाजाची सेवा', 'आवाज़ की सेवा'),
  x('Map services at higher usage', 'वापर वाढल्यावर नकाशा सेवा', 'इस्तेमाल बढ़ने पर नक्शा सेवाएँ'),
];

export const RISKS = [
  [
    x(
      'Government buying is slow and may need tenders',
      'सरकारी खरेदी संथ असते आणि निविदा लागू शकते',
      'सरकारी ख़रीद धीमी होती है और टेंडर लग सकता है',
    ),
    x('Start with a free pilot', 'मोफत पायलटने सुरुवात', 'मुफ़्त पायलट से शुरुआत'),
  ],
  [
    x(
      'The state builds this into its own system',
      'राज्य हे स्वतःच्या प्रणालीतच तयार करू शकते',
      'राज्य इसे अपनी ही प्रणाली में बना सकता है',
    ),
    x(
      'Offer it as an add-on that exports claim files',
      'दावा फाइल देणारी जोड-सुविधा म्हणून देणे',
      'दावा फ़ाइल देने वाली जोड़-सुविधा के रूप में देना',
    ),
  ],
  [
    x(
      'Cloud hides the fields in monsoon images',
      'पावसाळ्यातील चित्रांत ढग शेते झाकतात',
      'मानसून की तस्वीरों में बादल खेत ढक लेते हैं',
    ),
    x(
      'Radar images (Sentinel-1) see through cloud',
      'रडार चित्रे (Sentinel-1) ढगांमधूनही पाहतात',
      'रडार तस्वीरें (Sentinel-1) बादलों के पार देखती हैं',
    ),
  ],
  [
    x(
      'Data licences may limit commercial use',
      'डेटाचे परवाने व्यावसायिक वापरावर मर्यादा घालू शकतात',
      'डेटा के लाइसेंस व्यावसायिक इस्तेमाल सीमित कर सकते हैं',
    ),
    x(
      'Check Bhuvan, ElevenLabs and village boundary terms before selling',
      'विक्रीआधी भुवन, ElevenLabs आणि गावाच्या हद्दींच्या अटी तपासणे',
      'बेचने से पहले भुवन, ElevenLabs और गाँव की सीमाओं की शर्तें जाँचना',
    ),
  ],
  [
    x('Personal data', 'वैयक्तिक माहिती', 'निजी जानकारी'),
    x(
      'Designed with DPDP principles in mind. Never sold',
      'DPDP तत्त्वे लक्षात घेऊन रचना. माहिती कधीही विकली जात नाही',
      'DPDP सिद्धांतों को ध्यान में रखकर बनाया गया। जानकारी कभी बेची नहीं जाती',
    ),
  ],
];

/** The only addresses of this page that lead away from it. */
export const SOURCES = [
  [
    x(
      'Flood-affected districts by state, Central Water Commission figures',
      'राज्यनिहाय पूरग्रस्त जिल्हे, केंद्रीय जल आयोगाचे आकडे',
      'राज्यवार बाढ़-प्रभावित ज़िले, केंद्रीय जल आयोग के आँकड़े',
    ),
    'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2024/jul/doc2024725353401.pdf',
  ],
  [
    x(
      '784 districts (FactoData compilation, June 2026; the count changes over time)',
      '784 जिल्हे (FactoData संकलन, जून 2026; ही संख्या काळानुसार बदलते)',
      '784 ज़िले (FactoData संकलन, जून 2026; यह गिनती समय के साथ बदलती है)',
    ),
    'https://factodata.com/total-district-in-india-state-wise-full-list/',
  ],
  [
    x(
      'Maharashtra 2025 flood damage and relief package, Deccan Herald',
      'महाराष्ट्र 2025 पूर नुकसान आणि मदत पॅकेज, Deccan Herald',
      'महाराष्ट्र 2025 बाढ़ नुकसान और राहत पैकेज, Deccan Herald',
    ),
    'https://www.deccanherald.com/india/maharashtra/maharashtra-announces-rs-31628-crore-relief-package-for-flood-hit-farmers-3755715',
  ],
  [
    x('e-Panchnama, eGov magazine', 'ई-पंचनामा, eGov मासिक', 'ई-पंचनामा, eGov पत्रिका'),
    'https://egov.eletsonline.com/2025/03/maharashtra-cutting-through-red-tapism-and-corruption-with-e-panchnama-initiative/',
  ],
  [
    x(
      'Satellite based assessment, Devdiscourse',
      'उपग्रहावर आधारित मूल्यांकन, Devdiscourse',
      'उपग्रह पर आधारित आकलन, Devdiscourse',
    ),
    'https://www.devdiscourse.com/article/headlines/3361153-maharashtra-farmers-to-benefit-from-satellite-imagery-for-crop-damage-assessment',
  ],
];
