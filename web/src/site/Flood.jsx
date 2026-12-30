// Scene 2. Scrolling moves through the four real radar dates. The edges on those dates are measured; between them the
// water is only drawn, so the share is shown on the dates alone.
import { useEffect, useRef, useState } from 'react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import { useGlide } from './glide.js';
import { cover, smooth, useCanvas } from './canvas.js';
import { pour, waters } from './water.js';
import { barHeight, scrollInto } from './scroll.js';
import sample from './sample.json';

export const DATES = [
  ['2025-09-06', 0],
  ['2025-09-18', 12],
  ['2025-09-30', 28],
  ['2025-10-12', 2],
]; // the shares are the measured results in README.md
const REST = 0.75, // scroll spent standing on a date, against 1 for the way to the next one
  ALL = 4 * REST + 3;
/** From scroll (0 to 1) to a place between the dates (0 to 3). */
const place = (p) => {
  let left = p * ALL;
  for (let i = 0; i < 3; i++) {
    if (left <= REST) return i;
    left -= REST;
    if (left < 1) return i + Math.min(0.999, smooth(left));
    left -= 1;
  }
  return 3;
};
const stop = (i) => (i * (REST + 1) + REST / 2) / ALL;

export default function Flood() {
  const { t } = useLang();
  return (
    <section className="s-flood" id="flood" tabIndex="-1" aria-labelledby="flood-h">
      {calm() ? <Still /> : <Moving />}
      <p className="site-note">
        {t(
          'Water measured by the Sentinel-1 radar satellite on these four days. The movement in between is drawn, not measured.',
          'या चार दिवशी Sentinel-1 रडार उपग्रहाने पाणी मोजले. मधली हालचाल रेखाटलेली आहे, मोजलेली नाही.',
          'इन चार दिनों में Sentinel-1 रडार उपग्रह ने पानी मापा। बीच की हलचल बनाई गई है, मापी नहीं गई।',
        )}
      </p>
    </section>
  );
}

function Title({ gone = true }) {
  const { t } = useLang();
  return (
    <h2 id="flood-h">
      <span>
        {t('For a few days, the field was a river.', 'काही दिवस शेताचीच नदी झाली होती.', 'कुछ दिनों तक खेत ही नदी था।')}
      </span>{' '}
      <span className={gone ? 's-later on' : 's-later'}>
        {t('Then the water was gone.', 'मग पाणी ओसरून गेले.', 'फिर पानी चला गया।')}
      </span>
    </h2>
  );
}
function Share({ n }) {
  const { t } = useLang();
  return n ? (
    <>
      <b>{n}%</b>
      <span>{t('of this area newly under water', 'भाग नव्याने पाण्याखाली', 'इलाका नया पानी में डूबा')}</span>
    </>
  ) : (
    <strong>{t('Before the flood', 'पुराआधी', 'बाढ़ से पहले')}</strong>
  );
}

function Moving() {
  const { t, day } = useLang(),
    track = useRef(null),
    pics = useRef([]),
    mark = useRef(null),
    all = useRef(null),
    now = useRef(0),
    [at, setAt] = useState(0), // the date we stand on; between two dates, a half: 0.5, 1.5, 2.5
    [off] = useState(barHeight);
  const [ref, paint] = useCanvas((ctx, w, h) => {
    const c = cover(w, h);
    if (all.current && now.current > 0.001) pour(ctx, all.current, now.current, c);
    ctx.beginPath();
    sample.map_ring.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](c.x + x * c.k, c.y + y * c.k));
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgb(9 30 37 / 0.6)';
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    const tag = ref.current.nextElementSibling,
      [x, y] = sample.map_ring[1];
    tag.style.transform = `translate(${Math.min(w - tag.offsetWidth - 8, c.x + x * c.k + 8)}px, ${c.y + y * c.k - 14}px)`;
  });
  useGlide(track, off, (p) => {
    const x = place(p);
    if (x === now.current) return;
    now.current = x;
    pics.current.forEach((el, i) => i && (el.style.opacity = Math.min(1, Math.max(0, x - i + 1))));
    mark.current.style.transform = `scaleX(${x / 3})`;
    setAt(Number.isInteger(x) ? x : Math.floor(x) + 0.5);
    paint();
  });
  useEffect(() => {
    // worked out only when the scene comes near
    const eye = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        eye.disconnect();
        waters(DATES.map(([d]) => d))
          .then((w) => {
            all.current = w;
            paint();
          })
          .catch(() => {}); // without internet the pictures and the numbers still tell the story
      },
      { rootMargin: '60% 0px' },
    );
    eye.observe(track.current);
    return () => eye.disconnect();
  }, [paint]);
  const rest = Number.isInteger(at),
    last = Math.floor(at);
  return (
    <div className="s-flood-track" ref={track}>
      <div className="s-flood-stage">
        {DATES.map(([d], i) => (
          <img
            key={d}
            ref={(el) => {
              pics.current[i] = el;
            }}
            src={`/sat/village_radar_${d}.jpg`}
            alt=""
            loading="lazy"
            style={i ? { opacity: 0 } : undefined}
          />
        ))}
        <canvas ref={ref} aria-hidden="true" />
        <span className="s-flood-tag">{t('One sample field', 'एक नमुना शेत', 'एक नमूना खेत')}</span>
        <div className="s-flood-words">
          <Title gone={at >= 2.5} />
          <div className="s-flood-now">
            <p className={rest ? 'on' : ''} aria-hidden={!rest}>
              <Share key={last} n={DATES[last][1]} />
            </p>
            <p className={rest ? '' : 'on'} aria-hidden={rest}>
              {t('Between two passes of the satellite', 'उपग्रहाच्या दोन फेऱ्यांच्या मध्ये', 'उपग्रह के दो चक्करों के बीच')}
            </p>
          </div>
          <div className="s-flood-line">
            <i ref={mark} aria-hidden="true" />
            <ol className="s-flood-dates" aria-label={t('Radar dates', 'रडारच्या तारखा', 'रडार की तारीख़ें')}>
              {DATES.map(([d, n], i) => (
                <li key={d} style={{ left: `${(i / 3) * 100}%` }}>
                  <button
                    type="button"
                    aria-current={at === i ? 'step' : undefined}
                    aria-label={
                      n
                        ? t(
                            `${day(d, true)}: ${n}% newly under water`,
                            `${day(d, true)}: ${n}% भाग नव्याने पाण्याखाली`,
                            `${day(d, true)}: ${n}% इलाका नया पानी में डूबा`,
                          )
                        : t(
                            `${day(d, true)}: before the flood`,
                            `${day(d, true)}: पुराआधी`,
                            `${day(d, true)}: बाढ़ से पहले`,
                          )
                    }
                    className={at >= i ? 'on' : ''}
                    onClick={() => scrollInto(track.current, stop(i), off)}
                  >
                    {day(d)}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Reduced motion: the same four dates side by side. */
function Still() {
  const { day } = useLang();
  return (
    <div className="s-flood-still">
      <Title />
      <ol>
        {DATES.map(([d, n]) => (
          <li key={d}>
            <div>
              <img src={`/sat/village_radar_${d}.jpg`} alt="" loading="lazy" />
              {n > 0 && <img src={`/sat/village_water_${d}.png`} alt="" loading="lazy" />}
            </div>
            <h3>{day(d, true)}</h3>
            <p>
              <Share n={n} />
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
