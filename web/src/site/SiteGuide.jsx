// How to use Dastavez: the whole work, step by step, for the officer, the farmer and the witness.
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, Check, Eye, Landmark, Printer, Sprout } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { hush } from '../lib/voice.js';
import { calm } from '../motion.jsx';
import { Btn, Hear } from '../ui.jsx';
import Site from './Site.jsx';
import { Path, Table, Top } from './SitePage.jsx';
import Shot from './SiteShot.jsx';
import TryIt from './TryIt.jsx';
import { barHeight } from './scroll.js';
import { CALM, OPEN, PATH, PROBLEMS, ROLES, STEPS, STRONG, TITLES } from './guideText.js';

const ICONS = { officer: Landmark, farmer: Sprout, witness: Eye };
const MINE = { officer: [0, 2, 4, 5], farmer: [1], witness: [3] }; // the stops of each reader on the line

function Tips({ list, bad }) {
  const { t, p } = useLang(),
    Icon = bad ? AlertTriangle : Check;
  if (!list) return null;
  return (
    <div className={`s-tip${bad ? ' s-bad' : ''}`}>
      <h4>
        <Icon size={18} strokeWidth={2.6} aria-hidden />
        {bad
          ? t('This weakens the file', 'यामुळे फाइल कमकुवत होते', 'इससे फ़ाइल कमज़ोर होती है')
          : t('For the best result', 'सर्वात चांगल्या निकालासाठी', 'सबसे अच्छे नतीजे के लिए')}
      </h4>
      <ul>
        {list.map((x) => (
          <li key={x.en}>{p(x)}</li>
        ))}
      </ul>
    </div>
  );
}

/** The steps, and the line beside them that follows the scroll. On phones the line becomes a small bar. */
function Steps({ role }) {
  const { t, p } = useLang(),
    steps = STEPS[role],
    list = useRef(null),
    line = useRef(null),
    [now, setNow] = useState(0);
  useEffect(() => {
    let wait = 0;
    const see = () => {
      wait = 0;
      const mark = innerHeight * 0.42,
        tops = [...list.current.children].map((x) => x.getBoundingClientRect()),
        i = Math.max(0, tops.filter((r) => r.top <= mark).length - 1),
        part = Math.min(1, Math.max(0, (mark - tops[i].top) / tops[i].height));
      setNow(i);
      line.current?.style.setProperty('--done', Math.min(1, (i + part) / (tops.length - 1)));
    };
    const ask = () => {
      if (!wait) wait = requestAnimationFrame(see);
    };
    see();
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(wait);
      removeEventListener('scroll', ask);
      removeEventListener('resize', ask);
    };
  }, [role]);
  const go = (i) => {
    const el = list.current.children[i],
      phone = matchMedia('(max-width: 960px)').matches;
    scrollTo({
      top: scrollY + el.getBoundingClientRect().top - barHeight() - (phone ? 76 : 24),
      behavior: calm() ? 'auto' : 'smooth',
    });
    el.querySelector('h3').focus({ preventScroll: true });
  };
  const words = t('Steps', 'पायऱ्या', 'कदम');
  return (
    <div className="s-walk">
      <nav className="s-line" ref={line} aria-label={words}>
        <ol>
          {steps.map((x, i) => (
            <li key={x.pic} className={i < now ? 's-past' : ''}>
              <button type="button" aria-current={i === now ? 'step' : undefined} onClick={() => go(i)}>
                <i>{i + 1}</i>
                {p(x.head)}
              </button>
            </li>
          ))}
        </ol>
        <label>
          <span>
            {t(
              `Step ${now + 1} of ${steps.length}`,
              `पायरी ${now + 1} / ${steps.length}`,
              `कदम ${now + 1} / ${steps.length}`,
            )}
          </span>
          <select value={now} onChange={(e) => go(+e.target.value)} aria-label={words}>
            {steps.map((x, i) => (
              <option key={x.pic} value={i}>
                {i + 1}. {p(x.head)}
              </option>
            ))}
          </select>
        </label>
      </nav>
      <ol className="s-steps" ref={list}>
        {steps.map((x, i) => (
          <li key={x.pic}>
            <div>
              <h3 tabIndex="-1">
                <i>{i + 1}</i>
                {p(x.head)}
              </h3>
              {x.say.map((s) => (
                <p key={s.en}>{p(s)}</p>
              ))}
              {role !== 'officer' && (
                <Hear text={[x.head, ...x.say, ...(x.good || [])].map(p)} label={t('Listen', 'ऐका')} />
              )}
              <Tips list={x.good} />
              <Tips list={x.bad} bad />
            </div>
            <Shot pic={x.pic} title={p(x.head)} />
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Pictures further down are not loaded yet, so they are fetched before the print window opens. */
async function printGuide() {
  const all = [...document.querySelectorAll('.s-guide img')].map((x) => {
    x.loading = 'eager';
    return x.decode().catch(() => {});
  });
  await Promise.race([Promise.all(all), new Promise((r) => setTimeout(r, 8000))]);
  window.print();
}

export default function SiteGuide() {
  const { t, p, lang } = useLang(),
    { hash } = useLocation(),
    role = STEPS[hash.slice(1)] ? hash.slice(1) : 'officer',
    [busy, setBusy] = useState(false);
  useEffect(() => hush, [role, lang]); // a voice never goes on under another page
  const title = t('How to use Dastavez', 'दस्तावेज़ कसे वापरावे', 'दस्तावेज़ का इस्तेमाल कैसे करें');
  return (
    <Site
      title={`${title}: ${p(TITLES[role])}`}
      about={t(
        'Step by step, with real screens: how officers, farmers and witnesses make a clear flood claim file.',
        'खऱ्या स्क्रीनसह एकेक पायरी: अधिकारी, शेतकरी आणि साक्षीदार मिळून पुराची स्पष्ट दावा फाइल कशी तयार करतात.',
        'असली स्क्रीन के साथ एक-एक कदम: अधिकारी, किसान और गवाह मिलकर बाढ़ की साफ़ दावा फ़ाइल कैसे बनाते हैं।',
      )}
    >
      <div className="s-guide">
        <Top
          title={title}
          lead={t(
            'Choose who you are. The guide shows only your steps.',
            'तुम्ही कोण आहात ते निवडा. फक्त तुमच्याच पायऱ्या दिसतील.',
            'बताएँ कि आप कौन हैं। केवल आपके कदम दिखेंगे।',
          )}
          land={role}
          pick={
            <nav className="s-roles" aria-label={t('Who are you?', 'तुम्ही कोण आहात?', 'आप कौन हैं?')}>
              {Object.keys(ROLES).map((k) => {
                const Icon = ICONS[k];
                return (
                  <Link key={k} to={`#${k}`} replace aria-current={k === role ? 'true' : undefined}>
                    <Icon size={24} aria-hidden />
                    {p(ROLES[k])}
                  </Link>
                );
              })}
            </nav>
          }
        >
          <h2 className="s-path-h">
            {t('The whole path of one claim', 'एका दाव्याचा संपूर्ण प्रवास', 'एक दावे का पूरा सफ़र')}
          </h2>
          <Path stops={PATH} mine={MINE[role]} />
          <p className="s-strong">
            {p(STRONG[0])} <b>{p(STRONG[1])}</b>
          </p>
        </Top>
        <section className="s-part" aria-labelledby="role-h">
          <header className="s-role">
            <h2 id="role-h">{p(TITLES[role])}</h2>
            <Btn
              Icon={Printer}
              busy={busy}
              onClick={async () => {
                setBusy(true);
                await printGuide();
                setBusy(false);
              }}
            >
              {t('Print this guide', 'हे मार्गदर्शक छापा', 'यह गाइड छापें')}
            </Btn>
          </header>
          <p className="s-note">
            {t(
              'The pictures are real screens and papers of the app, with made-up people and fields.',
              'चित्रे अ‍ॅपच्या खऱ्या स्क्रीनची आणि कागदांची आहेत. त्यातील व्यक्ती आणि शेते काल्पनिक आहेत.',
              'तस्वीरें ऐप की असली स्क्रीन और कागज़ों की हैं। उनमें लोग और खेत काल्पनिक हैं।',
            )}
          </p>
          <Steps key={role} role={role} />
          {CALM[role] && (
            <div className="s-calm">
              <p>{p(CALM[role])}</p>
              <Hear text={p(CALM[role])} label={t('Listen', 'ऐका')} />
            </div>
          )}
        </section>
        {role === 'officer' && (
          <>
            <TryIt />
            <section className="s-part" aria-labelledby="problems-h">
              <h2 id="problems-h">{t('Common problems', 'नेहमीच्या अडचणी', 'आम दिक्कतें')}</h2>
              <Table
                caption={t('Common problems', 'नेहमीच्या अडचणी', 'आम दिक्कतें')}
                head={[
                  t('What you see', 'काय दिसते', 'क्या दिखता है'),
                  t('What it usually means', 'याचा बहुतेक वेळा अर्थ', 'इसका अक्सर मतलब'),
                  t('What to do', 'काय करावे', 'क्या करें'),
                ]}
                rows={PROBLEMS}
              />
            </section>
            <section className="s-part" aria-labelledby="open-h">
              <h2 id="open-h">{t('What accuracy cannot fix', 'अचूकतेनेही जे सुटत नाही', 'सटीकता से भी जो हल नहीं होता')}</h2>
              <ul className="s-dots">
                {OPEN.map((x) => (
                  <li key={x.en}>{p(x)}</li>
                ))}
              </ul>
              <p className="s-because">
                {t('This is why a person decides.', 'म्हणूनच निर्णय माणूस घेतो.', 'इसीलिए फ़ैसला इंसान करता है।')}
              </p>
            </section>
          </>
        )}
      </div>
    </Site>
  );
}
