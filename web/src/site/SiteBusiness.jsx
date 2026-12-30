// Business case: who would pay, a proposed price, the size of the market and what could go wrong. For judges and officers.
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { useSeen } from '../motion.jsx';
import Site from './Site.jsx';
import { Table, Top } from './SitePage.jsx';
import {
  COSTS,
  EXISTS,
  GETS,
  LAYERS,
  PLACES,
  READ_THIS,
  RISKS,
  SOURCES,
  STAGES,
  STATE_NAMES,
  WHO,
} from './businessText.js';
import { amount, DISTRICTS, LICENCE, plan, RANGE, rupees, SETUP, STATES } from './market.js';
import './siteMore.css';
import './siteBusiness.css';

const count = (n) => ({ en: `${n}`, mr: `${n}`, hi: `${n}` });
const priced = (lakh, words) => ({
  en: `${rupees(lakh, 'en')} ${words.en}`,
  mr: `${rupees(lakh, 'mr')} ${words.mr}`,
  hi: `${rupees(lakh, 'hi')} ${words.hi}`,
});

/** A closed line that bends like the contour lines of the site. */
function contour(cx, cy, r, turn) {
  const n = 160,
    at = (i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2,
        q = r * (1 + 0.015 * Math.sin(3 * a + turn) + 0.01 * Math.cos(5 * a - turn));
      return `${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`;
    };
  return `M${Array.from({ length: n }, (_, i) => at(i)).join('L')}Z`;
}
const RINGS = [
    ['tam', contour(280, 270, 256, 0.4)],
    ['sam', contour(280, 322, 194, 1.7)],
    ['som', contour(280, 382, 121, 3)],
  ],
  BETWEEN = [
    contour(280, 288, 236, 0.9),
    contour(280, 305, 215, 1.3),
    contour(280, 341, 170, 2.1),
    contour(280, 361, 146, 2.6),
  ];

function Market() {
  const { t, p, lang } = useLang(),
    box = useRef(null),
    on = useSeen(box),
    [price, setPrice] = useState(LICENCE),
    each = t(
      `${rupees(price, 'en')} per district per year`,
      `प्रति जिल्हा, प्रति वर्ष ${rupees(price, 'mr')}`,
      `प्रति ज़िला, प्रति वर्ष ${rupees(price, 'hi')}`,
    );
  return (
    <div className="s-market">
      <figure className={`s-rings${on ? ' s-drawn' : ''}`} ref={box}>
        <div>
          <svg viewBox="0 0 560 540" aria-hidden="true">
            {RINGS.map(([k, d]) => (
              <path key={k} className={`s-ring-${k}`} d={d} pathLength="1" />
            ))}
            {BETWEEN.map((d) => (
              <path key={d} className="s-between" d={d} pathLength="1" />
            ))}
          </svg>
          <dl>
            {LAYERS.map(([k, name]) => (
              <div key={k} className={`s-on-${k}`}>
                <dt>{name}</dt>
                <dd>
                  <b>{rupees(DISTRICTS[k] * price, lang)}</b>
                  <span>{t(`${DISTRICTS[k]} districts`, `${DISTRICTS[k]} जिल्हे`, `${DISTRICTS[k]} ज़िले`)}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <figcaption>{t('Not to scale.', 'प्रमाणात काढलेले नाही.', 'पैमाने के अनुसार नहीं।')}</figcaption>
      </figure>
      <div className="s-try-price">
        <h3 id="try-h">{t('Try your own assumption', 'तुमचा स्वतःचा अंदाज वापरून पहा', 'अपना अनुमान आज़माएँ')}</h3>
        <label htmlFor="price">
          {t('Yearly price for one district', 'एका जिल्ह्याची वार्षिक किंमत', 'एक ज़िले की सालाना क़ीमत')}
        </label>
        <output htmlFor="price">{rupees(price, lang)}</output>
        <input
          id="price"
          type="range"
          min={RANGE[0]}
          max={RANGE[1]}
          step="1"
          value={price}
          aria-valuetext={each}
          onChange={(e) => setPrice(+e.target.value)}
        />
        <p className="s-ends" aria-hidden="true">
          <span>{rupees(RANGE[0], lang)}</span>
          <span>{rupees(RANGE[1], lang)}</span>
        </p>
        <p className="s-note">
          {t(
            'Districts × yearly price. 100 lakh = 1 crore. The rings change with it, the table below keeps our own price.',
            'जिल्हे × वार्षिक किंमत. 100 लाख = 1 कोटी. वर्तुळांतील आकडे त्याप्रमाणे बदलतात, खालील तक्त्यात आमची किंमत राहते.',
            'ज़िले × सालाना क़ीमत। 100 लाख = 1 करोड़। घेरों के आँकड़े इसके साथ बदलते हैं, नीचे की तालिका में हमारी क़ीमत रहती है।',
          )}
        </p>
        <button type="button" className="btn outline" disabled={price === LICENCE} onClick={() => setPrice(LICENCE)}>
          {t(`Back to ${rupees(LICENCE, 'en')}`, `${rupees(LICENCE, 'mr')} वर परत`, `${rupees(LICENCE, 'hi')} पर वापस`)}
        </button>
        <p className="s-hid" role="status">
          {`${each}. `}
          {LAYERS.map(([k, name]) => `${name} ${rupees(DISTRICTS[k] * price, lang)}`).join(', ')}
        </p>
      </div>
      <p className="s-hid">{LAYERS.map(([, name, say]) => `${name}: ${p(say)}. `)}</p>
    </div>
  );
}

function States() {
  const { t, p } = useLang(),
    top = Math.max(...STATES.map(([, n]) => n));
  return (
    <div>
      <h3>{t('How we counted SAM', 'SAM कसे मोजले', 'SAM कैसे गिना')}</h3>
      <dl className="s-states">
        {STATES.map(([k, n]) => (
          <div key={k}>
            <dt>{p(STATE_NAMES[k])}</dt>
            <dd>
              <i style={{ transform: `scaleX(${n / top})` }} aria-hidden="true" />
              <b>{n}</b>
            </dd>
          </div>
        ))}
        <div className="s-sum">
          <dt>{t('Total', 'एकूण', 'कुल')}</dt>
          <dd>
            <b>{DISTRICTS.sam}</b>
          </dd>
        </div>
      </dl>
      <p className="s-note">
        {t(
          'Districts per state, Central Water Commission.',
          'राज्यनिहाय जिल्हे, केंद्रीय जल आयोग.',
          'राज्यवार ज़िले, केंद्रीय जल आयोग।',
        )}
      </p>
    </div>
  );
}

export default function SiteBusiness() {
  const { t, p, lang } = useLang(),
    who = t('Who pays and who benefits', 'पैसे कोण देते आणि लाभ कोणाला', 'पैसे कौन देता है और लाभ किसे'),
    size = t('Market size', 'बाजाराचा आकार', 'बाज़ार का आकार'),
    years = t('Three year plan', 'तीन वर्षांची योजना', 'तीन साल की योजना'),
    risks = t('Risks and what we do about them', 'जोखीम आणि त्यावर आमचे उत्तर', 'जोखिम और उन पर हमारा जवाब'),
    price = t('Pricing', 'किंमत', 'क़ीमत');
  return (
    <Site
      title={t('Dastavez: business case', 'दस्तावेज़: व्यवसाय योजना', 'दस्तावेज़: व्यवसाय योजना')}
      about={t(
        'Who would pay for Dastavez, a proposed price, the size of the market, a three year plan, the risks and the sources.',
        'दस्तावेज़साठी पैसे कोण देईल, प्रस्तावित किंमत, बाजाराचा आकार, तीन वर्षांची योजना, जोखीम आणि स्रोत.',
        'दस्तावेज़ के लिए पैसे कौन देगा, प्रस्तावित क़ीमत, बाज़ार का आकार, तीन साल की योजना, जोखिम और स्रोत।',
      )}
    >
      <div className="s-more s-business">
        <Top
          land="business"
          title={t('Business case', 'व्यवसाय योजना', 'व्यवसाय योजना')}
          lead={t(
            'Who would pay for Dastavez, what it would cost them, and what could go wrong. Farmers never pay.',
            'दस्तावेज़साठी पैसे कोण देईल, त्यांना किती खर्च येईल आणि काय चुकू शकते. शेतकऱ्यांना कधीच पैसे द्यावे लागत नाहीत.',
            'दस्तावेज़ के लिए पैसे कौन देगा, उन्हें कितना ख़र्च आएगा और क्या ग़लत हो सकता है। किसानों को कभी पैसे नहीं देने पड़ते।',
          )}
        />
        <section className="s-part" aria-labelledby="problem-h">
          <h2 id="problem-h">{t('The problem', 'समस्या', 'समस्या')}</h2>
          <p className="s-say">
            {t(
              "After a disaster, a farmer's claim depends on proof that is often scattered or missing. Officers have to piece it together by hand.",
              'आपत्तीनंतर शेतकऱ्याचा दावा पुराव्यांवर अवलंबून असतो, आणि ते अनेकदा विखुरलेले किंवा हरवलेले असतात. अधिकाऱ्यांना ते हाताने जुळवावे लागतात.',
              'आपदा के बाद किसान का दावा सबूतों पर टिका होता है, जो अक्सर बिखरे या गायब होते हैं। अधिकारियों को उन्हें हाथ से जोड़ना पड़ता है।',
            )}
          </p>
        </section>
        <section className="s-part" aria-labelledby="who-h">
          <h2 id="who-h">{who}</h2>
          <Table caption={who} head={[t('Role', 'भूमिका', 'भूमिका'), t('Who', 'कोण', 'कौन')]} rows={WHO} />
          <p className="s-note">
            {t(
              'Software for public offices (B2G), licensed per district per year.',
              'सार्वजनिक कार्यालयांसाठी सॉफ्टवेअर (B2G), प्रति जिल्हा प्रति वर्ष परवाना.',
              'सार्वजनिक दफ़्तरों के लिए सॉफ़्टवेयर (B2G), प्रति ज़िला प्रति वर्ष लाइसेंस।',
            )}
          </p>
        </section>
        <section className="s-part" aria-labelledby="get-h">
          <h2 id="get-h">{t('What the government gets', 'सरकारला काय मिळते', 'सरकार को क्या मिलता है')}</h2>
          <p className="s-plain">{t('One claim file with:', 'एकच दावा फाइल, ज्यात आहे:', 'एक ही दावा फ़ाइल, जिसमें है:')}</p>
          <ul className="s-gets">
            {GETS.map((g) => (
              <li key={g.en}>{p(g)}</li>
            ))}
          </ul>
          <p className="s-plain">
            <b>{t('The officer still makes the decision.', 'निर्णय अधिकारीच घेतात.', 'फ़ैसला अधिकारी ही लेते हैं।')}</b>{' '}
            {t(
              'The app never approves, rejects or proves ownership.',
              'अ‍ॅप कधीही दावा मंजूर किंवा नामंजूर करत नाही आणि मालकी सिद्ध करत नाही.',
              'ऐप कभी दावा मंज़ूर या नामंज़ूर नहीं करता और मालिकाना हक़ साबित नहीं करता।',
            )}
          </p>
          <Link to="/offices" className="s-in">
            {t(
              'How a district could start, and what it needs',
              'जिल्हा सुरुवात कशी करू शकतो आणि काय लागते',
              'ज़िला शुरुआत कैसे कर सकता है और क्या चाहिए',
            )}
          </Link>
        </section>
        <section className="s-part" aria-labelledby="price-h">
          <h2 id="price-h">{price}</h2>
          <p className="s-plain">
            <b>{t('Proposed, not validated.', 'प्रस्तावित, अजून तपासलेली नाही.', 'प्रस्तावित, अभी परखी नहीं गई।')}</b>{' '}
            {t(
              'These prices have not been tested with any buyer.',
              'या किंमती कोणत्याही खरेदीदारासोबत तपासलेल्या नाहीत.',
              'ये क़ीमतें किसी ख़रीदार के साथ परखी नहीं गई हैं।',
            )}
          </p>
          <Table
            caption={price}
            head={[t('Stage', 'टप्पा', 'चरण'), t('What happens', 'काय होते', 'क्या होता है'), t('Price', 'किंमत', 'क़ीमत')]}
            rows={[
              STAGES.pilot,
              [STAGES.setup[0], STAGES.setup[1], priced(SETUP, STAGES.setup[2])],
              [STAGES.licence[0], STAGES.licence[1], priced(LICENCE, STAGES.licence[2])],
            ]}
          />
          <p className="s-note">
            {t(
              'Why per district and not per claim: disasters are unpredictable, and government budgets prefer a fixed amount.',
              'प्रति दावा नाही तर प्रति जिल्हा का: आपत्ती कधी येईल ते सांगता येत नाही आणि सरकारी अंदाजपत्रकाला ठरावीक रक्कम सोयीची असते.',
              'प्रति दावा नहीं, प्रति ज़िला क्यों: आपदा कब आएगी यह पता नहीं होता, और सरकारी बजट को तय रक़म आसान पड़ती है।',
            )}
          </p>
        </section>
        <section className="s-part" aria-labelledby="size-h">
          <h2 id="size-h">{size}</h2>
          <Market />
          <Table
            caption={size}
            head={[
              t('Layer', 'स्तर', 'स्तर'),
              t('Meaning', 'अर्थ', 'मतलब'),
              t('Districts', 'जिल्हे', 'ज़िले'),
              t('Yearly licence value', 'वार्षिक परवान्याचे मूल्य', 'सालाना लाइसेंस का मूल्य'),
              t('One-time setup value', 'एकदाच्या मांडणीचे मूल्य', 'एक बार की तैयारी का मूल्य'),
            ]}
            rows={LAYERS.map(([k, name, say]) => [
              { en: name, mr: name, hi: name },
              say,
              count(DISTRICTS[k]),
              amount(DISTRICTS[k] * LICENCE),
              amount(DISTRICTS[k] * SETUP),
            ])}
          />
          <div className="s-two s-even">
            <States />
            <div>
              <h3>{t('How we chose SOM', 'SOM कसे ठरवले', 'SOM कैसे चुना')}</h3>
              <p>
                {t(
                  `12 Maharashtra districts, starting with the 8 in Marathwada and adding 4 neighbouring ones. That is ${((DISTRICTS.som / DISTRICTS.sam) * 100).toFixed(1)}% of SAM.`,
                  `महाराष्ट्रातील 12 जिल्हे: सुरुवात मराठवाड्यातील 8 जिल्ह्यांनी आणि मग शेजारचे 4. हे SAM च्या ${((DISTRICTS.som / DISTRICTS.sam) * 100).toFixed(1)}% आहे.`,
                  `महाराष्ट्र के 12 ज़िले: शुरुआत मराठवाड़ा के 8 ज़िलों से, फिर पड़ोस के 4। यह SAM का ${((DISTRICTS.som / DISTRICTS.sam) * 100).toFixed(1)}% है।`,
                )}
              </p>
              <h3>{t('Read the numbers with this', 'आकडे वाचताना हे लक्षात ठेवा', 'आँकड़े पढ़ते समय यह ध्यान रखें')}</h3>
              <ul className="s-dots">
                {READ_THIS.map((r) => (
                  <li key={r.en}>{p(r)}</li>
                ))}
              </ul>
              <h3>{t('Why Maharashtra first', 'आधी महाराष्ट्र का', 'पहले महाराष्ट्र क्यों')}</h3>
              <p>
                {t(
                  'In the 2025 monsoon, floods and heavy rain damaged crops in 29 of 36 districts and 253 of 358 talukas, and the state announced a ₹31,628 crore relief package.',
                  '2025 च्या पावसाळ्यात पूर आणि अतिवृष्टीने 36 पैकी 29 जिल्ह्यांत आणि 358 पैकी 253 तालुक्यांत पिकांचे नुकसान झाले, आणि राज्याने ₹31,628 कोटींचे मदत पॅकेज जाहीर केले.',
                  '2025 के मानसून में बाढ़ और भारी बारिश से 36 में से 29 ज़िलों और 358 में से 253 तालुकों में फ़सलों को नुकसान हुआ, और राज्य ने ₹31,628 करोड़ का राहत पैकेज घोषित किया।',
                )}{' '}
                <b>
                  {t(
                    'It is relief money for people, not our market.',
                    'हे लोकांसाठीचे मदतीचे पैसे आहेत, आमचा बाजार नाही.',
                    'यह लोगों की राहत का पैसा है, हमारा बाज़ार नहीं।',
                  )}
                </b>
              </p>
            </div>
          </div>
        </section>
        <section className="s-part" aria-labelledby="years-h">
          <h2 id="years-h">{years}</h2>
          <p className="s-plain">
            <b>{t('A target, not a forecast.', 'हे उद्दिष्ट आहे, भाकीत नाही.', 'यह लक्ष्य है, पूर्वानुमान नहीं।')}</b>
          </p>
          <Table
            caption={years}
            head={[
              t('Year', 'वर्ष', 'साल'),
              t('Districts', 'जिल्हे', 'ज़िले'),
              t('Setup income', 'मांडणीचे उत्पन्न', 'तैयारी से आय'),
              t('Licence income', 'परवान्याचे उत्पन्न', 'लाइसेंस से आय'),
              t('Total', 'एकूण', 'कुल'),
            ]}
            rows={plan().map((y, i) => [
              { en: `Year ${i + 1}`, mr: `वर्ष ${i + 1}`, hi: `साल ${i + 1}` },
              PLACES[i],
              amount(y.setup),
              amount(y.licence),
              amount(y.total),
            ])}
          />
        </section>
        <section className="s-part" aria-labelledby="else-h">
          <h2 id="else-h">{t('What else exists', 'आधीपासून काय आहे', 'पहले से क्या मौजूद है')}</h2>
          <ul className="s-dots">
            {EXISTS.map((r) => (
              <li key={r.en}>{p(r)}</li>
            ))}
          </ul>
          <p className="s-plain">
            <b>{t('Our place:', 'आमची जागा:', 'हमारी जगह:')}</b>{' '}
            {t(
              'Dastavez rebuilds a claim file when proof is missing or disputed, combining satellite evidence, witnesses, photos and a paper-first route for farmers without smartphones. It is meant to work alongside government systems, not to replace them.',
              'पुरावा नसताना किंवा त्यावर वाद असताना दस्तावेज़ दावा फाइल पुन्हा उभी करतो: उपग्रहाचा पुरावा, साक्षीदार, फोटो आणि स्मार्टफोन नसलेल्या शेतकऱ्यांसाठी आधी कागदाचा मार्ग. तो सरकारी प्रणालींसोबत काम करण्यासाठी आहे, त्यांची जागा घेण्यासाठी नाही.',
              'जब सबूत न हो या उस पर विवाद हो, तब दस्तावेज़ दावा फ़ाइल फिर से खड़ी करता है: उपग्रह का सबूत, गवाह, फ़ोटो और बिना स्मार्टफ़ोन वाले किसानों के लिए पहले कागज़ का रास्ता। यह सरकारी प्रणालियों के साथ काम करने के लिए है, उनकी जगह लेने के लिए नहीं।',
            )}
          </p>
        </section>
        <section className="s-part" aria-labelledby="cost-h">
          <h2 id="cost-h">{t('Costs', 'खर्च', 'ख़र्च')}</h2>
          <ul className="s-gets">
            {COSTS.map((c) => (
              <li key={c.en}>{p(c)}</li>
            ))}
          </ul>
          <p className="s-note">
            {t(
              'We have not worked out figures for these yet. Sentinel satellite images are free.',
              'यांचे आकडे आम्ही अजून काढलेले नाहीत. Sentinel उपग्रह चित्रे मोफत आहेत.',
              'इनके आँकड़े हमने अभी नहीं निकाले हैं। Sentinel उपग्रह की तस्वीरें मुफ़्त हैं।',
            )}
          </p>
        </section>
        <section className="s-part" aria-labelledby="risk-h">
          <h2 id="risk-h">{risks}</h2>
          <Table caption={risks} head={[t('Risk', 'जोखीम', 'जोखिम'), t('Answer', 'उत्तर', 'जवाब')]} rows={RISKS} />
        </section>
        <section className="s-part" aria-labelledby="source-h">
          <h2 id="source-h">{t('Sources and assumptions', 'स्रोत आणि अंदाज', 'स्रोत और अनुमान')}</h2>
          <p className="s-plain">
            <b>
              {t(
                'All prices, the SOM target and the three year plan are our own assumptions and have not been tested with any buyer.',
                'सर्व किंमती, SOM चे उद्दिष्ट आणि तीन वर्षांची योजना हे आमचे स्वतःचे अंदाज आहेत आणि कोणत्याही खरेदीदारासोबत तपासलेले नाहीत.',
                'सभी क़ीमतें, SOM का लक्ष्य और तीन साल की योजना हमारे अपने अनुमान हैं और किसी ख़रीदार के साथ परखे नहीं गए हैं।',
              )}
            </b>
          </p>
          <ol className="s-sources" lang={lang}>
            {SOURCES.map(([say, to]) => (
              <li key={to}>
                <a href={to} target="_blank" rel="noopener noreferrer">
                  <span>{p(say)}</span>
                  <ExternalLink size={16} aria-hidden />
                  <span className="s-hid">{t('opens in a new tab', 'नवीन टॅबमध्ये उघडते', 'नए टैब में खुलता है')}</span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Site>
  );
}
