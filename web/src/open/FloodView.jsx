// The real village from space, before, during and after the flood. Every picture is a satellite picture.
import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import shore from '../art/shore.json';

const DATES = ['2025-09-07', '2025-09-30', '2025-10-12'];
const W = 1290,
  H = 734;

export default function FloodView() {
  const { t, day } = useLang(),
    [at, setAt] = useState(calm() ? 1 : 0),
    [run, setRun] = useState(!calm());
  useEffect(() => {
    if (!run) return undefined;
    const id = setTimeout(() => setAt((at + 1) % 3), at === 1 ? 6500 : 4200);
    return () => clearTimeout(id);
  }, [run, at]);
  const say = [
    t('Before the flood', 'पुराआधी', 'बाढ़ से पहले'),
    t('The river over the fields', 'शेतांवर आलेली नदी', 'खेतों पर आई नदी'),
    t('After the flood', 'पुरानंतर', 'बाढ़ के बाद'),
  ];
  const img = (f, on) => (
    <image href={`/sat/${f}`} width={W} height={H} preserveAspectRatio="none" className={on ? 'on' : ''} />
  );
  return (
    <section
      className={`floodview at${at}`}
      aria-label={t('The flood from space', 'अवकाशातून दिसणारा पूर', 'अंतरिक्ष से दिखती बाढ़')}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g className="fv-land">
          {img('village_colour_2025-09-07.jpg', true)}
          {img('village_colour_2025-10-12.jpg', at === 2)}
          {img('village_water_2025-09-30.png', at === 1)}
          <g className="fv-rings">
            {shore.rings.map((d, i) => (
              <path key={i} d={d} style={{ '--i': i }} />
            ))}
          </g>
          <path className="fv-shore" d={shore.shore} pathLength="1" />
        </g>
      </svg>
      <div className="fv-foot">
        <p>
          <b key={at}>{say[at]}</b>
          <span>
            {t('Sina river, Solapur, seen from space', 'सीना नदी, सोलापूर, अवकाशातून', 'सीना नदी, सोलापुर, अंतरिक्ष से')}
          </span>
        </p>
        <div className="fv-dates" role="group" aria-label={t('Date of the picture', 'चित्राची तारीख', 'तस्वीर की तारीख')}>
          <button
            type="button"
            className="fv-play"
            onClick={() => setRun(!run)}
            aria-label={run ? t('Pause', 'थांबवा', 'रोकें') : t('Play', 'चालवा', 'चलाएँ')}
          >
            {run ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
          </button>
          {DATES.map((d, i) => (
            <button
              type="button"
              key={d}
              aria-pressed={i === at}
              onClick={() => {
                setRun(false);
                setAt(i);
              }}
            >
              {day(d, true)}
            </button>
          ))}
        </div>
        <small>Contains modified Copernicus Sentinel data 2025</small>
      </div>
    </section>
  );
}
