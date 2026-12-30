// The code on a paper form opens this page. It reads the form aloud, one part at a time. No login, nothing is saved.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Camera,
  Fingerprint,
  FileText,
  HandHeart,
  Map as MapIcon,
  Pause,
  PenLine,
  Phone as PhoneIcon,
  Play,
  Receipt,
  SkipBack,
  SkipForward,
  Sprout,
  UsersRound,
} from 'lucide-react';
import { useApi } from '../lib/api.js';
import { keep, useLang } from '../lib/lang.jsx';
import { hush, say } from '../lib/voice.js';
import { Panu } from '../Panu.jsx';
import { Problem, Wait } from '../ui.jsx';
import { Phone } from '../village/parts.jsx';

const ICONS = {
  form: FileText,
  name: PenLine,
  mobile: PhoneIcon,
  crop: Sprout,
  field: MapIcon,
  papers: Receipt,
  photo: Camera,
  thumb: Fingerprint,
  declare: HandHeart,
  witness: UsersRound,
  slip: UsersRound,
  end: Building2,
};

export default function HearForm() {
  const { no } = useParams(),
    [qs] = useSearchParams(),
    { t, p, lang, setLang } = useLang(),
    { data, error } = useApi(`/forms/${encodeURIComponent(no)}/read`),
    [i, setI] = useState(0),
    [line, setLine] = useState(-1),
    [on, setOn] = useState(false),
    [mute, setMute] = useState(false),
    run = useRef(0),
    now = useRef(null);
  const parts = data?.parts || [],
    x = parts[i];
  useEffect(() => {
    if (!data) return;
    const at = data.parts.findIndex((y) => y.id === qs.get('part'));
    if (at > 0) setI(at);
    if (!keep.get('dz-heard')) setLang(data.lang); // the first time, the page speaks the language of the paper
    keep.set('dz-heard', '1');
  }, [data]);
  const stop = useCallback(() => {
    run.current += 1;
    hush();
    setOn(false);
  }, []);
  useEffect(() => stop, [stop]);
  /** Reads from this part and line to the end of the form. */
  const read = async (from, at = 0) => {
    run.current += 1;
    const mine = run.current;
    setOn(true);
    setMute(false);
    for (let k = from; k < parts.length; k += 1) {
      setI(k);
      for (let j = k === from ? at : 0; j < parts[k].say.length; j += 1) {
        setLine(j);
        const began = Date.now();
        await say(p(parts[k].say[j]), lang);
        if (mine !== run.current) return;
        if (Date.now() - began < 200) {
          setMute(true); // no voice on this phone: do not race through the form in silence
          setOn(false);
          return;
        }
        await new Promise((r) => setTimeout(r, 260));
        if (mine !== run.current) return;
      }
      if (parts[k].id === 'witness' && qs.get('part') !== 'slip') k += 1; // the slip has its own code
      if (qs.get('part') === 'slip' && parts[k].id === 'slip') break;
      await new Promise((r) => setTimeout(r, 700));
      if (mine !== run.current) return;
    }
    setOn(false);
    setLine(-1);
  };
  const go = (k) => {
    const n = Math.max(0, Math.min(parts.length - 1, k));
    if (on) read(n);
    else {
      setI(n);
      setLine(-1);
    }
  };
  useEffect(() => {
    // the same line again in the newly chosen language
    if (on) read(i, Math.max(0, line));
    else setMute(false);
  }, [lang]);
  useEffect(() => {
    now.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [line, i]);
  if (error)
    return (
      <Phone>
        <section className="q thanks">
          <Panu size={120} />
          <Problem error={error} />
        </section>
      </Phone>
    );
  if (!data || !x)
    return (
      <Phone>
        <Wait>{t('Opening', 'उघडत आहे')}</Wait>
      </Phone>
    );
  const Icon = ICONS[x.icon] || FileText,
    tail = x.choices ? x.say.length - x.choices.length : x.say.length;
  return (
    <Phone
      step={i + 1}
      of={parts.length}
      sample={data.sample}
      foot={
        <Link to={`/officer/new?form=${data.no}`}>
          {t('Office: enter this form', 'कार्यालय: हा अर्ज भरा', 'दफ़्तर: यह फ़ॉर्म भरें')}
        </Link>
      }
    >
      <section className="q hearform">
        <p className="hear-what">
          {data.no}, {p(data.village)}, {p(data.event)}
        </p>
        <div className={`hear-icon${on ? ' on' : ''}`} aria-hidden>
          <Icon size={58} strokeWidth={1.7} />
        </div>
        <h1>{p(x.title)}</h1>
        {x.page > 0 && <p className="hear-page">{t(`Page ${x.page}`, `पान ${x.page}`, `पन्ना ${x.page}`)}</p>}
        {x.say.slice(0, tail).map((s, j) => (
          <p key={s.en} ref={j === line ? now : null} className={j === line ? 'said now' : 'said'}>
            {p(s)}
          </p>
        ))}
        {x.choices && (
          <ol className="hear-boxes">
            {x.choices.map((s, j) => (
              <li key={s.en} ref={j + tail === line ? now : null} className={j + tail === line ? 'now' : ''}>
                <i aria-hidden />
                {p(s)}
              </li>
            ))}
          </ol>
        )}
        {mute && (
          <p className="problem" role="alert">
            {t(
              'No sound came. Turn up the volume, or try another language above.',
              'आवाज आला नाही. आवाज वाढवा किंवा वरून दुसरी भाषा निवडा.',
              'आवाज़ नहीं आई। आवाज़ बढ़ाएँ या ऊपर से दूसरी भाषा चुनें।',
            )}
          </p>
        )}
      </section>
      <div className="hear-bar">
        <button type="button" onClick={() => go(i - 1)} disabled={!i} aria-label={t('Back', 'मागे')}>
          <SkipBack size={30} />
        </button>
        <button
          type="button"
          className="big"
          onClick={() => (on ? stop() : read(i, Math.max(0, line)))}
          aria-label={on ? t('Pause', 'थांबवा') : t('Listen', 'ऐका')}
        >
          {on ? <Pause size={40} /> : <Play size={40} />}
          <span>{on ? t('Pause', 'थांबवा') : t('Listen', 'ऐका')}</span>
        </button>
        <button type="button" onClick={() => go(i + 1)} disabled={i === parts.length - 1} aria-label={t('Next', 'पुढे')}>
          <SkipForward size={30} />
        </button>
      </div>
    </Phone>
  );
}
