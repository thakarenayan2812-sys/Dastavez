import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { TopBar, WayIn } from '../Tabs.jsx';

const TEXT = (a) => [
  [
    ['Who we are', 'आम्ही कोण आहोत'],
    [
      'Dastavez is a student project made for the Incursion hackathon. It is not a government service, and it cannot get you compensation.',
      'दस्तावेज़ हा Incursion हॅकेथॉनसाठी बनवलेला विद्यार्थी प्रकल्प आहे. ही सरकारी सेवा नाही आणि यातून भरपाई मिळत नाही.',
    ],
  ],
  [
    ['Please do not enter real details', 'कृपया खरी माहिती भरू नका'],
    [
      'All farmers, witnesses, papers and claims here are made up. Do not type a real name, mobile number or document.',
      'येथील सर्व शेतकरी, साक्षीदार, कागद आणि दावे काल्पनिक आहेत. खरे नाव, मोबाईल नंबर किंवा कागद देऊ नका.',
    ],
  ],
  [
    ['What we save', 'आम्ही काय जतन करतो'],
    [
      'The answers, photos and papers entered in the app, the email and login times of officer accounts, and the internet address of people who log in, to block attacks. If a farmer signs in with Google, we save a scrambled number that Google gives us, not the email. A witness may choose to share a location. We keep only the rough distance from the field, not the place.',
      'अ‍ॅपमध्ये दिलेली उत्तरे, फोटो आणि कागद, अधिकारी खात्यांचे ईमेल आणि लॉग इनच्या वेळा आणि हल्ले रोखण्यासाठी लॉग इन करणाऱ्यांचा इंटरनेट पत्ता. शेतकऱ्याने Google ने साइन इन केल्यास आम्ही Google ने दिलेला क्रमांक गुप्त स्वरूपात जतन करतो, ईमेल नाही. साक्षीदार स्वेच्छेने स्थान देऊ शकतात. आम्ही फक्त शेतापासूनचे अंदाजे अंतर ठेवतो, ठिकाण नाही.',
    ],
  ],
  [
    ['Why', 'कशासाठी'],
    [
      'Only to show how a flood claim file can be prepared, and to keep the site safe. We do not sell data, show adverts or track you on other sites.',
      'फक्त पूर दाव्याची फाइल कशी तयार करता येते हे दाखवण्यासाठी आणि साइट सुरक्षित ठेवण्यासाठी. आम्ही माहिती विकत नाही, जाहिराती दाखवत नाही किंवा इतर साइटवर तुमचा मागोवा घेत नाही.',
    ],
  ],
  [
    ['Who can see it', 'कोण पाहू शकते'],
    [
      "The officer account for that area. Our team can switch accounts on and off but cannot open claims in the app. Anyone who scans a claim file's QR code sees only whether the file was changed.",
      'त्या भागाचे अधिकारी खाते. आमचा संघ खाती चालू किंवा बंद करू शकतो, पण अ‍ॅपमध्ये दावे उघडू शकत नाही. फाइलचा QR कोड स्कॅन करणाऱ्याला फक्त फाइल बदलली आहे का एवढेच दिसते.',
    ],
  ],
  [
    ['Other services', 'इतर सेवा'],
    [
      `${a?.hosting ? `Our hosting company runs the app: ${a.hosting}. ` : 'This copy runs on our own computer. '}${a?.neon ? 'The database is kept by Neon, in Singapore. ' : ''}${a?.ask_on ? 'If an officer uses "Ask the file", the question and the claim evidence go to Google Gemini, after names and mobile numbers are removed. Google may process it outside India and use it to improve its products. ' : '"Ask the file" is not connected to any outside AI service on this server. '}The street map comes from OpenFreeMap. Papers are read on our own server.`,
      `${a?.hosting ? `आमची होस्टिंग कंपनी अ‍ॅप चालवते: ${a.hosting}. ` : 'ही प्रत आमच्या स्वतःच्या संगणकावर चालते. '}${a?.neon ? 'माहितीसाठा Neon कंपनी सिंगापूरमध्ये ठेवते. ' : ''}${a?.ask_on ? 'अधिकाऱ्याने "फाइलला विचारा" वापरल्यास प्रश्न आणि दाव्याचा पुरावा, नावे आणि मोबाईल नंबर काढून, Google Gemini कडे जातो. Google ती माहिती भारताबाहेर वापरू शकते. ' : 'या सर्व्हरवर "फाइलला विचारा" कोणत्याही बाहेरच्या AI सेवेशी जोडलेले नाही. '}रस्त्यांचा नकाशा OpenFreeMap वरून येतो. कागद आमच्याच सर्व्हरवर वाचले जातात.`,
      `${a?.hosting ? `हमारी होस्टिंग कंपनी ऐप चलाती है: ${a.hosting}. ` : 'यह प्रति हमारे अपने कंप्यूटर पर चलती है। '}${a?.neon ? 'जानकारी का भंडार Neon कंपनी सिंगापुर में रखती है। ' : ''}${a?.ask_on ? 'अधिकारी "फ़ाइल से पूछें" इस्तेमाल करे तो सवाल और दावे के सबूत, नाम और मोबाइल नंबर हटाकर, Google Gemini को जाते हैं। Google उन्हें भारत के बाहर इस्तेमाल कर सकता है और अपनी सेवाएँ सुधारने में लगा सकता है। ' : 'इस सर्वर पर "फ़ाइल से पूछें" किसी बाहरी AI सेवा से जुड़ा नहीं है। '}सड़कों का नक्शा OpenFreeMap से आता है। कागज़ हमारे अपने सर्वर पर पढ़े जाते हैं।`,
    ],
  ],
  [
    ['How long', 'किती काळ'],
    [
      'We erase everything within 30 days after the hackathon ends. If you withdraw, your claim closes at once. A real office must keep records for at least a year, so the app shows an erase date.',
      'हॅकेथॉन संपल्यानंतर 30 दिवसांत आम्ही सर्व काही पुसतो. तुम्ही संमती मागे घेतल्यास दावा लगेच बंद होतो. खऱ्या कार्यालयाला नोंदी किमान एक वर्ष ठेवाव्या लागतात, म्हणून अ‍ॅप पुसण्याची तारीख दाखवते.',
    ],
  ],
  [
    ['Your choices', 'तुमचे पर्याय'],
    [
      'You can say no, withdraw consent, see your data, correct it, ask us to erase it, or name someone to act for you. Use the "My data" page or write to us. A PDF that someone already downloaded cannot be called back.',
      'तुम्ही नाही म्हणू शकता, संमती मागे घेऊ शकता, तुमची माहिती पाहू शकता, दुरुस्त करू शकता, पुसण्यास सांगू शकता किंवा तुमच्या वतीने कोणाला नेमू शकता. "माझी माहिती" पान वापरा किंवा आम्हाला लिहा. आधीच डाउनलोड केलेली PDF परत घेता येत नाही.',
    ],
  ],
  [
    ['Children', 'मुले'],
    ['This app is for people aged 18 or older.', 'हे अ‍ॅप 18 वर्षे किंवा त्याहून मोठ्या व्यक्तींसाठी आहे.'],
  ],
  [
    ['Safety', 'सुरक्षितता'],
    [
      'Officers with personal accounts use two-step login. The shared test accounts use a password only and hold made-up data. Names, numbers, photos and papers are stored scrambled. No system is perfectly safe. If something goes wrong, we will tell the people affected.',
      'वैयक्तिक खाते असलेले अधिकारी दोन टप्प्यांचे लॉग इन वापरतात. चाचणी खाती फक्त पासवर्डने उघडतात आणि त्यात काल्पनिक माहिती असते. नावे, नंबर, फोटो आणि कागद कूटबद्ध ठेवले जातात. कोणतीही यंत्रणा पूर्ण सुरक्षित नसते. काही चुकल्यास संबंधित लोकांना आम्ही कळवू.',
    ],
  ],
  [
    ['Contact', 'संपर्क'],
    [
      `${a?.contact_name || 'The Dastavez student team'}${a?.contact_email ? `, ${a.contact_email}. We reply within 7 days.` : '.'} In India you can also complain to the Data Protection Board of India, once its complaint process applies.`,
      `${a?.contact_name || 'दस्तावेज़चा विद्यार्थी संघ'}${a?.contact_email ? `, ${a.contact_email}. आम्ही 7 दिवसांत उत्तर देतो.` : '.'} तक्रार प्रक्रिया लागू झाल्यावर भारतीय माहिती संरक्षण मंडळाकडेही तक्रार करता येते.`,
      `${a?.contact_name || 'दस्तावेज़ की छात्र टीम'}${a?.contact_email ? `, ${a.contact_email}. हम 7 दिनों में जवाब देते हैं।` : '.'} शिकायत की प्रक्रिया लागू होने पर भारतीय डेटा संरक्षण बोर्ड से भी शिकायत की जा सकती है।`,
    ],
  ],
];
export default function Privacy() {
  const { t } = useLang(),
    { data } = useApi('/about');
  return (
    <div className="open-page">
      <TopBar>
        <WayIn />
      </TopBar>
      <main className="page narrow prose">
        <Link
          to="/"
          className="back"
          onClick={(e) => {
            if (history.length < 2) return;
            e.preventDefault();
            history.back();
          }}
        >
          <ArrowLeft size={18} aria-hidden />
          {t('Back', 'मागे')}
        </Link>
        <h1>{t('Dastavez privacy policy', 'दस्तावेज़ गोपनीयता धोरण')}</h1>
        <p className="note">
          {t(
            'Last updated: 30 December 2026. Designed with DPDP principles in mind.',
            'शेवटचा बदल: 30 डिसेंबर 2026. DPDP कायद्याची तत्त्वे लक्षात घेऊन बनवले.',
          )}
        </p>
        {TEXT(data).map(([h, b]) => (
          <section key={h[0]}>
            <h2>{t(...h)}</h2>
            <p>{t(...b)}</p>
          </section>
        ))}
      </main>
    </div>
  );
}
