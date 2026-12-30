// The evidence: where the answers come from, how they are measured, and what they cannot say.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import Site from './Site.jsx';
import { Path, Table, Top } from './SitePage.jsx';
import { AGREE, LIMITS, MADE_UP, REAL, SEAL, SHARES, SOURCES, WET } from './evidenceText.js';

/** The village on two radar days, one over the other. The slider also works with the arrow keys. */
function Radar() {
  const { t } = useLang(),
    [x, setX] = useState(50),
    [wet, setWet] = useState(false),
    before = t('Before, 6 September 2025', 'आधी, 6 सप्टेंबर 2025', 'पहले, 6 सितंबर 2025'),
    after = t('After, 30 September 2025', 'नंतर, 30 सप्टेंबर 2025', 'बाद में, 30 सितंबर 2025');
  return (
    <figure className="s-radar">
      <div>
        <img src="/sat/village_radar_2025-09-30.jpg" width="1290" height="734" alt={after} loading="lazy" />
        <img
          className={`s-newly${wet ? ' on' : ''}`}
          src="/sat/village_water_2025-09-30.png"
          width="1290"
          height="734"
          alt=""
          loading="lazy"
        />
        <img
          src="/sat/village_radar_2025-09-06.jpg"
          width="1290"
          height="734"
          alt={before}
          loading="lazy"
          style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }}
        />
        <i style={{ left: `${x}%` }} aria-hidden="true" />
        <b>{before}</b>
        <b>{after}</b>
        <input
          type="range"
          min="0"
          max="100"
          value={x}
          onChange={(e) => setX(+e.target.value)}
          aria-label={t('Slide between before and after', 'आधी आणि नंतर यामध्ये सरकवा')}
          aria-valuetext={t(`${x}% before`, `${x}% आधी`, `${x}% पहले`)}
        />
      </div>
      <figcaption>
        <label className="s-switch">
          <input type="checkbox" role="switch" checked={wet} onChange={(e) => setWet(e.target.checked)} />
          <i aria-hidden="true" />
          <span>
            {t('Show what the rule marks as new water', 'नियमानुसार नवीन पाणी दाखवा', 'नियम के अनुसार नया पानी दिखाएँ')}
          </span>
        </label>
        <p>
          {t(
            'Real Sentinel-1 radar of the sample village on the Sina river. Water looks dark. Move the line.',
            'सीना नदीवरील नमुना गावाचे खरे Sentinel-1 रडार चित्र. पाणी गडद दिसते. रेषा सरकवा.',
            'सीना नदी पर नमूना गाँव की असली Sentinel-1 रडार तस्वीर। पानी गहरा दिखता है। रेखा सरकाएँ।',
          )}
        </p>
      </figcaption>
    </figure>
  );
}

function Bar({ label, value, note, dry }) {
  return (
    <li className={dry ? 's-dry' : ''}>
      <span>{label}</span>
      <b>{value}%</b>
      <i aria-hidden="true">
        <i style={{ transform: `scaleX(${value / 100})` }} />
      </i>
      {note && <small>{note}</small>}
    </li>
  );
}

export default function SiteEvidence() {
  const { t, p } = useLang(),
    num = (n) => n.toLocaleString('en-IN'),
    many = ([, a, b]) =>
      t(`${num(a)} of ${num(b)} squares`, `${num(b)} पैकी ${num(a)} चौकोन`, `${num(b)} में से ${num(a)} चौकोर`);
  const title = t('The evidence', 'पुरावे', 'सबूत');
  return (
    <Site
      title={t('The evidence behind Dastavez', 'दस्तावेज़मागील पुरावे', 'दस्तावेज़ के पीछे के सबूत')}
      about={t(
        'What each source can and cannot see, how flood is measured, the measured results and every known limit.',
        'प्रत्येक स्रोत काय पाहू शकतो आणि काय नाही, पूर कसा मोजला जातो, मोजलेले निकाल आणि सर्व ज्ञात मर्यादा.',
        'हर स्रोत क्या देख सकता है और क्या नहीं, बाढ़ कैसे मापी जाती है, मापे गए नतीजे और सभी ज्ञात सीमाएँ।',
      )}
    >
      <div className="s-evidence">
        <Top
          land="evidence"
          title={title}
          lead={t(
            'Where each answer comes from, how it is measured, and what it cannot tell.',
            'प्रत्येक उत्तर कुठून येते, ते कसे मोजले जाते, आणि ते काय सांगू शकत नाही.',
            'हर जवाब कहाँ से आता है, कैसे मापा जाता है, और क्या नहीं बता सकता।',
          )}
        />
        <section className="s-part" aria-labelledby="sources-h">
          <h2 id="sources-h">
            {t(
              'What each source can and cannot see',
              'प्रत्येक स्रोत काय पाहू शकतो आणि काय नाही',
              'हर स्रोत क्या देख सकता है और क्या नहीं',
            )}
          </h2>
          <Table
            caption={t('Sources', 'स्रोत', 'स्रोत')}
            head={[
              t('Source', 'स्रोत', 'स्रोत'),
              t('Can see', 'पाहू शकतो', 'देख सकता है'),
              t('Cannot see', 'पाहू शकत नाही', 'नहीं देख सकता'),
            ]}
            rows={SOURCES}
          />
        </section>
        <section className="s-part" aria-labelledby="wet-h">
          <h2 id="wet-h">{t('How flood is measured', 'पूर कसा मोजला जातो', 'बाढ़ कैसे मापी जाती है')}</h2>
          <div className="s-two">
            <div>
              <p>
                {t(
                  'Calm water sends little radar back, so it looks dark. A spot counts as newly under water only when all three are true:',
                  'शांत पाणी रडारचा फार कमी भाग परत पाठवते, म्हणून ते गडद दिसते. तिन्ही गोष्टी खऱ्या असतील तरच ती जागा नव्याने पाण्याखाली धरली जाते:',
                  'शांत पानी रडार को बहुत कम लौटाता है, इसलिए गहरा दिखता है। तीनों बातें सही हों तभी वह जगह नए पानी में गिनी जाती है:',
                )}
              </p>
              <ol className="s-three">
                {WET.map((w) => (
                  <li key={w.en}>{p(w)}</li>
                ))}
              </ol>
              <p className="s-note">
                {t(
                  'The second rule keeps the river itself out: it was dark before, too.',
                  'दुसऱ्या नियमामुळे नदी स्वतः मोजली जात नाही: ती आधीही गडदच होती.',
                  'दूसरे नियम से नदी ख़ुद नहीं गिनी जाती: वह पहले भी गहरी थी।',
                )}
              </p>
            </div>
            <Radar />
          </div>
        </section>
        <section className="s-part" aria-labelledby="results-h">
          <h2 id="results-h">{t('Measured results', 'मोजलेले निकाल', 'मापे गए नतीजे')}</h2>
          <p className="s-lead">
            {t(
              'Radar sees water. Another satellite sees the crop. If radar is right, the flooded squares should also be the ones that lost their green.',
              'रडार पाणी पाहते. दुसरा उपग्रह पीक पाहतो. रडार बरोबर असेल तर ज्या चौकोनांत पाणी आले तिथलाच हिरवेपणा गेलेला असायला हवा.',
              'रडार पानी देखता है। दूसरा उपग्रह फ़सल देखता है। रडार सही है तो जिन चौकोरों में पानी आया, हरियाली भी वहीं की जानी चाहिए।',
            )}
          </p>
          <div className="s-results">
            {AGREE.map(([place, wet, dry]) => (
              <div key={place.en}>
                <h3>{p(place)}</h3>
                <p>{t('Squares that lost their green', 'हिरवेपणा गेलेले चौकोन', 'हरियाली खो चुके चौकोर')}</p>
                <ul className="s-bars">
                  <Bar label={t('Flooded', 'पाणी आलेले', 'पानी आया')} value={wet[0]} note={many(wet)} />
                  <Bar dry label={t('Dry', 'कोरडे', 'सूखे')} value={dry[0]} note={many(dry)} />
                </ul>
              </div>
            ))}
            <div>
              <h3>{t('The flood in the sample village', 'नमुना गावातील पूर', 'नमूना गाँव की बाढ़')}</h3>
              <p>
                {t(
                  'Share of the village newly under water, 2025',
                  'नव्याने पाण्याखाली गेलेला गावाचा भाग, 2025',
                  'गाँव का नया पानी में गया हिस्सा, 2025',
                )}
              </p>
              <ul className="s-bars">
                {SHARES.map(([d, n]) => (
                  <Bar key={n} label={p(d)} value={n} />
                ))}
              </ul>
            </div>
          </div>
          <p className="s-plain">
            <b>
              {t(
                'This shows that two satellites agree. It is not accuracy checked on the ground.',
                'यातून दोन उपग्रह एकमेकांशी जुळतात हे दिसते. ही प्रत्यक्ष जमिनीवर तपासलेली अचूकता नाही.',
                'इससे दिखता है कि दो उपग्रह आपस में मेल खाते हैं। यह ज़मीन पर जाँची गई सटीकता नहीं है।',
              )}
            </b>{' '}
            {t(
              'We have also not yet timed the app against work by hand.',
              'हाताने केलेल्या कामाशी अ‍ॅपच्या वेळेची तुलनाही अजून केलेली नाही.',
              'हाथ से किए काम से ऐप के समय की तुलना भी अभी नहीं की गई है।',
            )}
          </p>
        </section>
        <section className="s-part" aria-labelledby="real-h">
          <h2 id="real-h">
            {t('What is real and what is made up', 'खरे काय आणि काल्पनिक काय', 'असली क्या है और काल्पनिक क्या')}
          </h2>
          <div className="s-two s-even">
            <div>
              <h3>{t('Real', 'खरे', 'असली')}</h3>
              <ul className="s-dots">
                {REAL.map((r) => (
                  <li key={r.en}>{p(r)}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>{t('Made up', 'काल्पनिक', 'काल्पनिक')}</h3>
              <ul className="s-dots">
                {MADE_UP.map((r) => (
                  <li key={r.en}>{p(r)}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
        <section className="s-part" aria-labelledby="limits-h">
          <h2 id="limits-h">{t('Limits', 'मर्यादा', 'सीमाएँ')}</h2>
          <div className="s-limits">
            {LIMITS.map(([head, list]) => (
              <div key={head.en}>
                <h3>{p(head)}</h3>
                <ul className="s-dots">
                  {list.map((r) => (
                    <li key={r.en}>{p(r)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
        <section className="s-seal" aria-labelledby="seal-h">
          <h2 id="seal-h">{t('How the file is sealed', 'फाइल मोहोरबंद कशी होते', 'फ़ाइल मुहरबंद कैसे होती है')}</h2>
          <Path stops={SEAL} />
          <p className="s-strong">
            {t(
              'If one word is changed later, the fingerprint no longer fits and the check turns red. The seal cannot stop a change, and it cannot tell whether the first answer was true.',
              'नंतर एक शब्द जरी बदलला तरी ठसा जुळत नाही आणि तपासणी लाल होते. मोहोर बदल थांबवू शकत नाही, आणि पहिले उत्तर खरे होते का हे सांगू शकत नाही.',
              'बाद में एक शब्द भी बदले तो निशान मेल नहीं खाता और जाँच लाल हो जाती है। मुहर बदलाव रोक नहीं सकती, और पहला जवाब सच था या नहीं, यह नहीं बता सकती।',
            )}
          </p>
          <Link to="/verify" className="btn main big">
            <ShieldCheck size={20} aria-hidden />
            {t('Check a claim file', 'दावा फाइल तपासा')}
          </Link>
        </section>
      </div>
    </Site>
  );
}
