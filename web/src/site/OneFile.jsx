// Scene 3. A photo, a paper, a radar picture and three answers lie scattered. Scrolling brings them into one file.
// Everything already stands in its place in the file; the scene only moves it away from there and back.
import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import { useGlide } from './glide.js';
import Figure from '../figures/Figure.jsx';
import juggler from './figures/siteJuggler.js';
import { smooth } from './canvas.js';
import { barHeight } from './scroll.js';
import sample from './sample.json';
import paper from './pictures/site-file-paper.webp';
import photo from './pictures/site-file-photo.webp';
import radar from './pictures/site-file-radar.webp';

// where each piece starts: across and down the stage (0 to 1), and how far it is turned. On wide screens, then on phones.
const WIDE = [
  [0.55, 0.22, -9],
  [0.9, 0.24, 8],
  [0.5, 0.62, 7],
  [0.93, 0.56, -7],
  [0.75, 0.52, 5],
  [0.73, 0.1, -4],
];
const TALL = [
  [0.25, 0.55, -8],
  [0.8, 0.53, 7],
  [0.26, 0.83, 6],
  [0.8, 0.72, -6],
  [0.72, 0.93, 4],
  [0.52, 0.44, -3],
];

export default function OneFile() {
  const { t, p, day, lang } = useLang(),
    f = sample.file,
    still = calm(),
    track = useRef(null),
    stage = useRef(null),
    sheet = useRef(null),
    pieces = useRef([]),
    away = useRef([]),
    now = useRef(0),
    [done, setDone] = useState(still),
    [off] = useState(barHeight);
  const keepPiece = (i) => (el) => {
    pieces.current[i] = el;
  };
  const put = (x) => {
    now.current = x;
    away.current.forEach(([dx, dy, turn], i) => {
      const k = 1 - smooth((x - 0.16 - i * 0.065) / 0.32),
        drift = (0.16 - Math.min(0.16, x)) * (i % 2 ? 190 : -190);
      pieces.current[i].style.transform = k
        ? `translate3d(${dx * k}px, ${(dy + drift) * k}px, 0) rotate(${turn * k}deg) scale(${1 + 0.1 * k})`
        : '';
    });
    const k = smooth((x - 0.2) / 0.4);
    sheet.current.style.opacity = k;
    sheet.current.style.transform = `scale(${0.94 + 0.06 * k})`;
    setDone(x > 0.72);
  };
  useGlide(track, off, (x) => !still && x !== now.current && put(x));
  useEffect(() => {
    if (still) return undefined;
    const measure = () => {
      const s = stage.current,
        w = s.clientWidth,
        h = s.clientHeight,
        from = w > h && w > 760 ? WIDE : TALL,
        box = s.getBoundingClientRect();
      away.current = pieces.current.map((el, i) => {
        el.style.transform = '';
        const b = el.getBoundingClientRect(),
          [x, y, turn] = from[i];
        return [x * w - (b.left - box.left + b.width / 2), y * h - (b.top - box.top + b.height / 2), turn];
      });
      put(now.current);
    };
    const o = new ResizeObserver(() => stage.current && measure()); // not after the page has gone
    o.observe(stage.current);
    o.observe(pieces.current[0].parentElement);
    return () => o.disconnect();
  }, [still, lang]);
  const roles = [
    t('Neighbour 1', 'शेजारी 1'),
    t('Neighbour 2', 'शेजारी 2'),
    t('Village official', 'ग्राम अधिकारी', 'ग्राम अधिकारी'),
  ];
  return (
    <section className={`s-one${still ? ' s-one-still' : ''}`} ref={track} aria-labelledby="one-h">
      <div className="s-one-stage" ref={stage}>
        <div className="s-one-words">
          <h2 id="one-h">
            <span>{t('A photo on a phone.', 'फोनमध्ये एक फोटो.', 'फ़ोन में एक फ़ोटो।')}</span>{' '}
            <span>{t('A paper in a drawer.', 'कपाटात एक कागद.', 'अलमारी में एक कागज़।')}</span>{' '}
            <span>{t("A neighbour's word.", 'शेजाऱ्याचा शब्द.', 'पड़ोसी की बात।')}</span>{' '}
            <span className={`s-later${done ? ' on' : ''}`}>{t('One file.', 'एकच फाइल.', 'एक ही फ़ाइल।')}</span>
          </h2>
          <p>
            {t(
              'Everything about one field, in one place, for the officer to read.',
              'एका शेताबद्दलचे सर्व काही एकाच ठिकाणी, अधिकाऱ्यांना वाचण्यासाठी.',
              'एक खेत के बारे में सब कुछ एक ही जगह, अधिकारी के पढ़ने के लिए।',
            )}
          </p>
          <small>
            {t(
              `Sample claim ${f.claim}. The person, the paper and the photo are made up. The radar picture is real.`,
              `नमुना दावा ${f.claim}. व्यक्ती, कागद आणि फोटो काल्पनिक आहेत. रडार चित्र खरे आहे.`,
              `नमूना दावा ${f.claim}। व्यक्ति, कागज़ और फ़ोटो काल्पनिक हैं। रडार तस्वीर असली है।`,
            )}
          </small>
        </div>
        <div className="s-one-file">
          <div className="s-sheet" ref={sheet} style={still ? undefined : { opacity: 0 }}>
            <p>
              <b>{p(f.name)}</b> {f.claim}
            </p>
          </div>
          <figure className="s-piece" ref={keepPiece(0)}>
            <img
              src={photo}
              width="560"
              height="376"
              alt={t(
                'Sample photo of a field after the flood',
                'पुरानंतरच्या शेताचा नमुना फोटो',
                'बाढ़ के बाद खेत का नमूना फ़ोटो',
              )}
              loading="lazy"
            />
          </figure>
          <figure className="s-piece s-square" ref={keepPiece(1)}>
            <img
              src={radar}
              width="560"
              height="560"
              alt={t(
                `Radar picture of the field, ${day(sample.dates.radar)}`,
                `शेताचे रडार चित्र, ${day(sample.dates.radar)}`,
                `खेत की रडार तस्वीर, ${day(sample.dates.radar)}`,
              )}
              loading="lazy"
            />
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <polygon points={f.ring.map((x) => x.join()).join(' ')} />
            </svg>
          </figure>
          <figure className="s-piece s-paper" ref={keepPiece(2)}>
            <img
              src={paper}
              width="560"
              height="452"
              alt={t('Sample lease note', 'नमुना भाडे चिठ्ठी', 'नमूना किराया चिट्ठी')}
              loading="lazy"
            />
          </figure>
          <ul>
            {f.answers.map((a, i) => (
              <li key={i} className="s-piece s-slip" ref={keepPiece(3 + i)}>
                <Check size={18} strokeWidth={2.8} aria-hidden />
                <span>
                  <small>{roles[i]}</small>
                  {a === 'yes' && t('Yes, water came', 'हो, पाणी आले', 'हाँ, पानी आया')}
                </span>
              </li>
            ))}
          </ul>
          <Figure of={juggler} className="s-one-girl" enter="rise" />
        </div>
      </div>
    </section>
  );
}
