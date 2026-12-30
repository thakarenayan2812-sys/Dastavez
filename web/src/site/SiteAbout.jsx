// About: what this project is, the data it uses, and every technology it is built with.
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { keep, useLang } from '../lib/lang.jsx';
import { Panu } from '../Panu.jsx';
import Site from './Site.jsx';
import { Table, Top } from './SitePage.jsx';
import { DATA, INCURSION, TOOLS } from './siteText.js';
import './siteMore.css';

export default function SiteAbout() {
  const { t, p } = useLang(),
    data = t('Data we use', 'आम्ही वापरलेला डेटा', 'हमारा इस्तेमाल किया डेटा');
  return (
    <Site
      title={t('About Dastavez', 'दस्तावेज़बद्दल', 'दस्तावेज़ के बारे में')}
      about={t(
        'A student project made for the Incursion hackathon: the data and the technology behind it.',
        'Incursion हॅकेथॉनसाठी बनवलेला विद्यार्थी प्रकल्प: त्यामागचा डेटा आणि तंत्रज्ञान.',
        'Incursion हैकाथॉन के लिए बनी छात्र परियोजना: इसके पीछे का डेटा और तकनीक।',
      )}
    >
      <div className="s-more">
        <Top
          land="about"
          title={t('About Dastavez', 'दस्तावेज़बद्दल', 'दस्तावेज़ के बारे में')}
          lead={t(
            'Floods destroy crops, and often the papers that prove a farmer’s claim. Dastavez, which means “document”, puts the evidence for one field into one sealed file.',
            'पुरात पिके जातात, आणि अनेकदा शेतकऱ्याचा दावा सिद्ध करणारे कागदही. दस्तावेज़ एका शेताचे सर्व पुरावे एका मोहोरबंद फाइलमध्ये ठेवते.',
            'बाढ़ में फ़सलें जाती हैं, और अक्सर किसान का दावा साबित करने वाले कागज़ भी। दस्तावेज़ एक खेत के सारे सबूत एक मुहरबंद फ़ाइल में रखता है।',
          )}
        />
        <section className="s-part" aria-labelledby="made-h">
          <div className="s-made">
            <div>
              <h2 id="made-h">{t('A student project', 'विद्यार्थी प्रकल्प', 'छात्र परियोजना')}</h2>
              <p>
                {t(
                  'Dastavez is a student project. It is made for the Incursion hackathon.',
                  'दस्तावेज़ हा विद्यार्थी प्रकल्प आहे. तो Incursion हॅकेथॉनसाठी बनवला आहे.',
                  'दस्तावेज़ एक छात्र परियोजना है। इसे Incursion हैकाथॉन के लिए बनाया गया है।',
                )}
              </p>
              <a className="btn outline" href={INCURSION} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={18} aria-hidden />
                <span>incursion.tech</span>
                <span className="s-hid">{t('opens in a new tab', 'नवीन टॅबमध्ये उघडते', 'नए टैब में खुलता है')}</span>
              </a>
            </div>
            {keep.get('dz-panu') !== 'away' && (
              <figure>
                <Panu size={150} />
                <figcaption>
                  {t(
                    'This is Panu. In Marathi, “paan” is both a page and a leaf, so Panu is a page with a leaf.',
                    'हा पानू. “पान” म्हणजे वहीचे पान आणि झाडाचे पानही, म्हणून पानू हे एक पान लावलेले पान आहे.',
                    'यह पानू है। मराठी में “पान” का मतलब पन्ना भी है और पत्ता भी, इसलिए पानू पत्ते वाला पन्ना है।',
                  )}
                </figcaption>
              </figure>
            )}
          </div>
          <p className="s-plain">
            <b>
              {t(
                'This is a student prototype, not an official service, and it cannot get anyone compensation.',
                'हा विद्यार्थी प्रकल्प आहे, अधिकृत सेवा नाही, आणि यातून कोणालाही भरपाई मिळत नाही.',
                'यह छात्र परियोजना है, सरकारी सेवा नहीं, और इससे किसी को मुआवज़ा नहीं मिलता।',
              )}
            </b>{' '}
            {t(
              'The satellite pictures, land use and village edges are real. All people, fields, claims and papers are made up.',
              'उपग्रह चित्रे, भू-वापर आणि गावांच्या हद्दी खऱ्या आहेत. सर्व व्यक्ती, शेते, दावे आणि कागद काल्पनिक आहेत.',
              'उपग्रह तस्वीरें, भूमि उपयोग और गाँवों की हदें असली हैं। सभी लोग, खेत, दावे और कागज़ काल्पनिक हैं।',
            )}
          </p>
        </section>
        <section className="s-part" aria-labelledby="data-h">
          <h2 id="data-h">{data}</h2>
          <Table
            caption={data}
            head={[t('Source', 'स्रोत', 'स्रोत'), t('Used for', 'कशासाठी', 'किसलिए'), t('Credit', 'श्रेय', 'श्रेय')]}
            rows={DATA}
          />
        </section>
        <section className="s-part" aria-labelledby="tools-h">
          <h2 id="tools-h">{t('The technology we used', 'आम्ही वापरलेले तंत्रज्ञान', 'हमारी इस्तेमाल की तकनीक')}</h2>
          <dl className="s-tools">
            {TOOLS.map(([name, list]) => (
              <div key={name.en}>
                <dt>{p(name)}</dt>
                <dd>
                  <ul lang="en">
                    {list.split(', ').map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
          <p className="s-note">
            {t(
              'Neon keeps the data online. Without it, SQLite keeps it on this computer. Google Sign-In, Google Gemini, ElevenLabs and NASA FIRMS work only when their key is set.',
              'Neon डेटा ऑनलाइन ठेवते. ते नसल्यास SQLite तो याच संगणकावर ठेवते. Google Sign-In, Google Gemini, ElevenLabs आणि NASA FIRMS त्यांची की जोडल्यावरच चालतात.',
              'Neon डेटा को ऑनलाइन रखता है। वह न हो तो SQLite उसे इसी कंप्यूटर पर रखता है। Google Sign-In, Google Gemini, ElevenLabs और NASA FIRMS अपनी की जुड़ने पर ही चलते हैं।',
            )}
          </p>
          <p className="s-note">
            {t(
              'Our own code has the MIT license.',
              'आमच्या स्वतःच्या कोडला MIT परवाना आहे.',
              'हमारे अपने कोड पर MIT लाइसेंस है।',
            )}{' '}
            <Link to="/privacy" className="s-in">
              {t('Privacy and contact', 'गोपनीयता आणि संपर्क', 'गोपनीयता और संपर्क')}
            </Link>
          </p>
        </section>
      </div>
    </Site>
  );
}
