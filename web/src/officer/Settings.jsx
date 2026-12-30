// Settings: who the officer is, how the app looks here, and what the app needs to work well.
import { useEffect, useState } from 'react';
import { Check, LoaderCircle, MonitorSmartphone, Moon, Sun, TriangleAlert } from 'lucide-react';
import Fold from '../Fold.jsx';
import Lines from '../Lines.jsx';
import { useMe } from '../App.jsx';
import { toast } from '../feedback.jsx';
import { post, useApi } from '../lib/api.js';
import { keep, LANGS, useLang } from '../lib/lang.jsx';
import { setDark, useDark } from '../lib/theme.js';
import { calm } from '../motion.jsx';
import { panuDo, useGuide } from '../Panu.jsx';
import { Btn, Field, Input, Problem, useAct, Wait } from '../ui.jsx';
import Figure from '../figures/Figure.jsx';
import vine from '../figures/vine.js';

export default function Settings() {
  const { t } = useLang(),
    { data, error } = useApi('/settings');
  useGuide(
    'settings',
    {
      en: 'Write your name and designation here once. They are then ready for every decision and paper.',
      mr: 'तुमचे नाव आणि पद येथे एकदाच लिहा. मग ते प्रत्येक निर्णयासाठी आणि कागदासाठी तयार असेल.',
      hi: 'अपना नाम और पद यहाँ एक बार लिखें। फिर वे हर फ़ैसले और काग़ज़ के लिए तैयार रहेंगे।',
    },
    [],
  );
  return (
    <div className="page narrow settings">
      <header className="page-head">
        <Lines on="rail" />
        <div>
          <h1>{t('Settings', 'सेटिंग्ज', 'सेटिंग')}</h1>
          <p>
            {t(
              'Your details, how the app looks, and what it needs to work well.',
              'तुमची माहिती, ॲप कसे दिसते आणि नीट चालण्यासाठी काय लागते.',
              'आपकी जानकारी, ऐप कैसा दिखता है और ठीक चलने के लिए क्या चाहिए।',
            )}
          </p>
        </div>
        <Figure of={vine} className="head-who" enter="rise" />
      </header>
      <Problem error={error} />
      {!data && !error && <Wait>{t('Opening', 'उघडत आहे')}</Wait>}
      {data && (
        <>
          <Officer posts={data.posts} />
          <Looks />
          <Needs server={data} />
          <Logins />
        </>
      )}
    </div>
  );
}

function Officer({ posts }) {
  const { t, p } = useLang(),
    { me, reload } = useMe(),
    act = useAct(),
    now = me.officer,
    [name, setName] = useState(now?.name || ''),
    [job, setJob] = useState(now?.post || ''),
    same = name.trim() === (now?.name || '') && job === (now?.post || '');
  return (
    <section className="panel officer-card">
      <div className="officer-now">
        <b>{now?.name || t('Your name is not set yet', 'तुमचे नाव अजून लिहिलेले नाही', 'आपका नाम अभी नहीं लिखा है')}</b>
        <span>
          {now ? `${p(posts[now.post])}, ${p(me.area?.name)}` : t('Write it below.', 'खाली लिहा.', 'नीचे लिखें।')}
        </span>
        <small>
          {t('Login', 'लॉग इन', 'लॉग इन')}: {me.login}
        </small>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          act.run('x', async () => {
            const r = await post('/me/officer', { name, post: job });
            setName(r.name);
            await reload();
            toast({ en: 'Your details are saved.', mr: 'तुमची माहिती जतन झाली.', hi: 'आपकी जानकारी सेव हो गई।' });
          });
        }}
      >
        <div className="cols">
          <Input
            label={t('Officer’s full name', 'अधिकाऱ्याचे पूर्ण नाव', 'अधिकारी का पूरा नाम')}
            autoComplete="name"
            maxLength="80"
            value={name}
            onChange={setName}
          />
          <Field label={t('Designation', 'पदनाम', 'पदनाम')}>
            {(id) => (
              <select id={id} value={job} onChange={(e) => setJob(e.target.value)}>
                <option value="">{t('Choose', 'निवडा', 'चुनें')}</option>
                {Object.entries(posts).map(([k, n]) => (
                  <option key={k} value={k}>
                    {p(n)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <Problem error={act.error} />
        <div className="row">
          <Btn type="submit" kind="main" Icon={Check} busy={act.busy} disabled={same || name.trim().length < 3 || !job}>
            {t('Save', 'जतन करा', 'सेव करें')}
          </Btn>
          <small>
            {t(
              'Printed on new claim files and receipts, and filled in when you give a decision.',
              'नवीन दावा फाइल आणि पावत्यांवर छापले जाते, आणि निर्णय देताना आधीच भरलेले असते.',
              'नई दावा फ़ाइलों और रसीदों पर छपता है, और फ़ैसला देते समय पहले से भरा रहता है।',
            )}
          </small>
        </div>
      </form>
    </section>
  );
}

/** Two or three choices side by side. The chosen one is pressed in. */
function Pick({ label, value, options, onPick }) {
  return (
    <div className="setrow" role="group" aria-label={label}>
      <b>{label}</b>
      <div className="picks">
        {options.map(([k, n, Icon]) => (
          <button
            type="button"
            key={String(k)}
            aria-pressed={value === k}
            onClick={(e) => value !== k && onPick(k, e.currentTarget)}
          >
            {Icon && <Icon size={17} aria-hidden />}
            <span>{n}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Looks() {
  const { t, lang, setLang } = useLang(),
    dark = useDark(),
    [here, setHere] = useState(keep.get('dz-panu') !== 'away'),
    [moving, setMoving] = useState(keep.get('dz-panu-still') !== '1');
  return (
    <section className="panel">
      <h2>{t('On this computer', 'या संगणकावर', 'इस कंप्यूटर पर')}</h2>
      <Pick label={t('Language', 'भाषा', 'भाषा')} value={lang} options={LANGS} onPick={setLang} />
      <Pick
        label={t('Theme', 'थीम', 'थीम')}
        value={dark}
        options={[
          [false, t('Light', 'उजळ', 'हल्की'), Sun],
          [true, t('Dark', 'गडद', 'गहरी'), Moon],
        ]}
        onPick={setDark}
      />
      <Pick
        label={t('Panu, the guide', 'पानू, मार्गदर्शक', 'पानू, मार्गदर्शक')}
        value={here}
        options={[
          [true, t('Show', 'दाखवा', 'दिखाएँ')],
          [false, t('Hide', 'लपवा', 'छिपाएँ')],
        ]}
        onPick={(v) => {
          setHere(v);
          keep.set('dz-panu', v ? 'here' : 'away');
          dispatchEvent(new Event('dz-panu-home'));
        }}
      />
      <Pick
        label={t('Panu’s movements', 'पानूच्या हालचाली', 'पानू की हरकतें')}
        value={moving}
        options={[
          [true, t('Jump and wave', 'उड्या आणि हात हलवणे', 'उछलना और हाथ हिलाना')],
          [false, t('Stand still', 'शांत उभे', 'शांत खड़े')],
        ]}
        onPick={(v) => {
          setMoving(v);
          keep.set('dz-panu-still', v ? '0' : '1');
          panuDo(v ? 'dance' : 'still');
        }}
      />
    </section>
  );
}

/** The graphics chip draws the maps. Without it the browser draws them slowly by itself. */
function graphics() {
  try {
    const g = document.createElement('canvas').getContext('webgl2');
    if (!g) return 'none';
    const x = g.getExtension('WEBGL_debug_renderer_info'),
      n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER));
    g.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|software|basic render|llvmpipe/i.test(n) ? 'slow' : 'good';
  } catch {
    return 'none';
  }
}

/** What each setting should be, and what it is now. */
function Needs({ server }) {
  const { t } = useLang(),
    { me } = useMe(),
    [, again] = useState(0),
    [chip] = useState(graphics),
    [offline, setOffline] = useState(null);
  useEffect(() => {
    const f = () => again((n) => n + 1);
    const L = ['online', 'offline', 'resize'];
    L.forEach((e) => addEventListener(e, f));
    (navigator.serviceWorker?.getRegistration() || Promise.resolve(null))
      .then((r) => setOffline(!!r?.active))
      .catch(() => setOffline(false));
    return () => L.forEach((e) => removeEventListener(e, f));
  }, []);
  const on = t('On', 'चालू', 'चालू'),
    off = t('Off', 'बंद', 'बंद');
  // [good, name, what it should be, what it is now]
  const computer = [
    [
      navigator.onLine,
      t('Internet', 'इंटरनेट', 'इंटरनेट'),
      t(
        'On, to bring new satellite pictures. Saved villages open without it.',
        'चालू, नवीन उपग्रह चित्रे आणण्यासाठी. जतन केलेली गावे त्याशिवाय उघडतात.',
        'चालू, नई उपग्रह तस्वीरें लाने के लिए। सेव किए गाँव इसके बिना खुलते हैं।',
      ),
      navigator.onLine ? on : off,
    ],
    [
      chip === 'good',
      t('Graphics acceleration', 'ग्राफिक्स ॲक्सलरेशन', 'ग्राफ़िक्स एक्सेलरेशन'),
      t(
        'On in the browser: Settings, System, Use graphics acceleration. The maps need it to be smooth.',
        'ब्राउझरमध्ये चालू: Settings, System, Use graphics acceleration. नकाशे सहज चालण्यासाठी ते लागते.',
        'ब्राउज़र में चालू: Settings, System, Use graphics acceleration। नक्शे सहज चलने के लिए यह चाहिए।',
      ),
      chip === 'good' ? on : off,
    ],
    [
      innerWidth >= 1024,
      t('Window width', 'खिडकीची रुंदी', 'खिड़की की चौड़ाई'),
      t(
        '1024 or more, so the map and the list fit side by side.',
        '1024 किंवा जास्त, म्हणजे नकाशा आणि यादी शेजारी मावतात.',
        '1024 या ज़्यादा, ताकि नक्शा और सूची साथ में आएँ।',
      ),
      String(innerWidth),
    ],
    [
      !calm(),
      t('Animation effects', 'ॲनिमेशन', 'ऐनिमेशन'),
      t(
        'On in Windows: Settings, Accessibility, Visual effects. When off, Panu and the pages hold still.',
        'Windows मध्ये चालू: Settings, Accessibility, Visual effects. बंद असल्यास पानू आणि पाने स्थिर राहतात.',
        'Windows में चालू: Settings, Accessibility, Visual effects। बंद होने पर पानू और पन्ने स्थिर रहते हैं।',
      ),
      calm() ? off : on,
    ],
    [
      offline,
      t('Copy for bad network', 'नेटवर्क नसतानाची प्रत', 'नेटवर्क न होने पर कॉपी'),
      t(
        'Saved. The browser does this by itself after the first visit.',
        'जतन. पहिल्या भेटीनंतर ब्राउझर हे स्वतः करतो.',
        'सेव। पहली बार खोलने के बाद ब्राउज़र यह ख़ुद करता है।',
      ),
      offline ? t('Saved', 'जतन', 'सेव') : t('Not saved', 'जतन नाही', 'सेव नहीं'),
    ],
  ];
  const office = [
    [
      me.two_step,
      t('Two-step login', 'दोन टप्प्यांचे लॉग इन', 'दो चरण का लॉग इन'),
      t(
        'On for real farmers’ data. This needs a personal officer account.',
        'खऱ्या शेतकऱ्यांच्या माहितीसाठी चालू. त्यासाठी वैयक्तिक अधिकारी खाते लागते.',
        'असली किसानों की जानकारी के लिए चालू। इसके लिए निजी अधिकारी खाता चाहिए।',
      ),
      me.two_step ? on : off,
    ],
    [
      server.phones && server.secure,
      t('Address for phones', 'फोनसाठी पत्ता', 'फ़ोन के लिए पता'),
      t(
        'An https address, so that phones can scan the codes and share their location.',
        'https पत्ता, म्हणजे फोन कोड स्कॅन करू शकतात आणि ठिकाण देऊ शकतात.',
        'https पता, ताकि फ़ोन कोड स्कैन कर सकें और जगह बता सकें।',
      ),
      server.address,
    ],
    [
      server.google,
      t('Google sign-in for farmers', 'शेतकऱ्यांसाठी Google लॉग इन', 'किसानों के लिए Google लॉग इन'),
      t(
        'On, if farmers should enter without a PIN. The steps are in README.',
        'शेतकऱ्यांना PIN शिवाय यायचे असल्यास चालू. पायऱ्या README मध्ये आहेत.',
        'अगर किसान बिना PIN के आएँ तो चालू। तरीक़ा README में है।',
      ),
      server.google ? on : off,
    ],
    [
      server.papers === 'all',
      t('Paper reader', 'कागद वाचक', 'काग़ज़ पढ़ने वाला'),
      t(
        'English and Marathi. Marathi needs the free program Tesseract.',
        'इंग्रजी आणि मराठी. मराठीसाठी मोफत Tesseract प्रोग्राम लागतो.',
        'अंग्रेज़ी और मराठी। मराठी के लिए मुफ़्त Tesseract प्रोग्राम चाहिए।',
      ),
      server.papers === 'all'
        ? t('English and Marathi', 'इंग्रजी आणि मराठी', 'अंग्रेज़ी और मराठी')
        : server.papers === 'english'
          ? t('English only', 'फक्त इंग्रजी', 'सिर्फ़ अंग्रेज़ी')
          : off,
    ],
  ];
  const good = [...computer, ...office].filter(([ok]) => ok).length,
    all = computer.length + office.length;
  return (
    <Fold
      name="needs"
      className="panel"
      open
      title={t('What the settings should be', 'सेटिंग्ज कशा असाव्यात', 'सेटिंग कैसी होनी चाहिए')}
      note={t(`${good} of ${all} are right`, `${all} पैकी ${good} बरोबर`, `${all} में से ${good} सही`)}
    >
      <Table title={t('This computer', 'हा संगणक', 'यह कंप्यूटर')} rows={computer} />
      <Table title={t('The office server', 'कार्यालयाचा सर्व्हर', 'दफ़्तर का सर्वर')} rows={office} />
    </Fold>
  );
}
function Table({ title, rows }) {
  const { t } = useLang();
  return (
    <>
      <h3>{title}</h3>
      <ul className="needs">
        {rows.map(([ok, name, should, now]) => (
          <li key={name} className={ok ? 'good' : undefined}>
            {ok ? (
              <Check size={20} strokeWidth={3} aria-label={t('Right', 'बरोबर', 'सही')} />
            ) : ok === null ? (
              <LoaderCircle size={20} className="spin" aria-hidden />
            ) : (
              <TriangleAlert size={20} aria-label={t('Can be better', 'सुधारता येईल', 'बेहतर हो सकता है')} />
            )}
            <span>
              <b>{name}</b>
              {should}
            </span>
            <em>{now}</em>
          </li>
        ))}
      </ul>
    </>
  );
}

const ACT = {
  login: ['Logged in', 'लॉग इन केले'],
  login_wrong: ['Wrong password', 'चुकीचा पासवर्ड'],
  code_wrong: ['Wrong code', 'चुकीचा कोड'],
  claim_opened: ['Opened a claim', 'दावा उघडला'],
  file_asked: ['Asked the file', 'फाइलला विचारले'],
  original_file_opened: ['Opened an original photo or paper', 'मूळ फोटो किंवा कागद उघडला'],
  other_logins_ended: ['Ended other logins', 'इतर लॉग इन बंद केले'],
  village_opened: ['Opened a new village', 'नवीन गाव सुरू केले'],
  village_password: ['Made a new village password', 'गावासाठी नवीन पासवर्ड बनवला'],
  account_opened: ['Account opened', 'खाते उघडले'],
  officer_details: ['Changed name or post', 'नाव किंवा पद बदलले', 'नाम या पद बदला'],
  backup_code_used: ['Used a backup code', 'बॅकअप कोड वापरला'],
};
const device = (s) =>
  (/iPhone|iPad/.test(s)
    ? 'iPhone'
    : /Android/.test(s)
      ? 'Android'
      : /Windows/.test(s)
        ? 'Windows'
        : /Mac/.test(s)
          ? 'Mac'
          : /Linux/.test(s)
            ? 'Linux'
            : '?') +
  (/Edg/.test(s)
    ? ', Edge'
    : /Chrome/.test(s)
      ? ', Chrome'
      : /Firefox/.test(s)
        ? ', Firefox'
        : /Safari/.test(s)
          ? ', Safari'
          : '');

function Logins() {
  const { t, time } = useLang(),
    { data, error, reload } = useApi('/me/logins'),
    act = useAct();
  return (
    <>
      <Problem error={error || act.error} />
      {data && (
        <>
          <section className="panel">
            <h2>{t('Open logins', 'सुरू असलेले लॉग इन')}</h2>
            <ul className="notes">
              {data.sessions.map((s) => (
                <li key={s.id}>
                  <b>
                    <MonitorSmartphone size={17} aria-hidden /> {device(s.device)}
                    {s.this && ` (${t('this one', 'हेच')})`}
                  </b>
                  <small>{time(s.at)}</small>
                </li>
              ))}
            </ul>
            {data.sessions.length > 1 && (
              <Btn
                busy={act.busy}
                onClick={() =>
                  act.run('x', async () => {
                    await post('/me/logins/end');
                    reload();
                  })
                }
              >
                {t('End the other logins', 'इतर लॉग इन बंद करा')}
              </Btn>
            )}
          </section>
          <Fold name="activity" className="panel" title={t('Recent activity', 'अलीकडील नोंदी')} note={data.log.length}>
            <table className="plain">
              <tbody>
                {data.log.map((l, i) => (
                  <tr key={`${l.at}${i}`}>
                    <td>{time(l.at)}</td>
                    <td>{ACT[l.action] ? t(...ACT[l.action]) : l.action}</td>
                    <td>{l.target}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Fold>
        </>
      )}
    </>
  );
}
