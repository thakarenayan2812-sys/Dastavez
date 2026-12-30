// Scroll through the flood of one field: the village, the water rising, then the crop that was left.
// Every picture and number is a real satellite reading of this field.
import { useMemo, useRef, useState } from 'react';
import { calm, useScrollDrive } from './motion.jsx';
import { imageOf, sceneOf, topLayer, windowOf } from './lib/geo.js';
import { useLang } from './lib/lang.jsx';

const mix = (a, b, k) => a + (b - a) * k,
  ease = (k) => k * k * (3 - 2 * k),
  part = (k, a, b) => Math.min(1, Math.max(0, (k - a) / (b - a)));

export default function FieldStory({ scene, ring, sat, dates }) {
  const box = useRef(null),
    pic = useRef(null),
    land = useRef(null),
    lines = useRef(null),
    bar = useRef(null),
    [i, setI] = useState(0),
    { t, day } = useLang(),
    sc = sceneOf(scene),
    quiet = calm();
  const far = useMemo(() => windowOf(sc, ring, 0.3, 1.78), [scene, ring]),
    near = useMemo(() => windowOf(sc, ring, 1, 1.78), [scene, ring]);
  const passes = sat.radar.filter((r) => r.date >= dates.radar_before),
    crop = (d) => sat.crop.find((c) => c.date === d),
    a = crop(dates.crop_before),
    b = crop(dates.crop_after);
  const steps = [
    { d: passes[0]?.date, head: t('Before the flood', 'पुराआधी'), pct: passes[0]?.wet },
    ...passes.slice(1).map((r) => ({
      d: r.date,
      pct: r.wet,
      head:
        r.wet > 0.1
          ? t('Water on this field', 'या शेतावर पाणी')
          : t('No standing water seen here', 'येथे साचलेले पाणी दिसले नाही'),
    })),
    ...(a && b ? [{ d: b.date, head: t('The crop afterwards', 'त्यानंतरचे पीक'), crop: [a.value, b.value] }] : []),
  ];
  const n = steps.length,
    s = steps[Math.min(i, n - 1)];
  useScrollDrive(box, 74, (share) => {
    const k = quiet ? 1 : share,
      pos = k * (n - 1),
      z = ease(part(k, 0.08, 0.8)),
      [x, y, w, h] = ['x', 'y', 'w', 'h'].map((q) => mix(far[q], near[q], z)),
      { clientWidth: W, clientHeight: H } = pic.current,
      zoom = Math.max(W / w, H / h);
    land.current.style.transform = `translate(${W / 2 - (x + w / 2) * zoom}px, ${H / 2 - (y + h / 2) * zoom}px) scale(${zoom})`;
    lines.current.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    bar.current.style.setProperty('--at', n > 1 ? pos / (n - 1) : 1);
    for (const el of land.current.children) {
      const at = +el.dataset.at;
      if (el.dataset.kind === 'water') el.style.opacity = Math.max(0, 1 - Math.abs(pos - at) * 1.15);
      if (el.dataset.kind === 'after') el.style.opacity = part(pos, n - 1.7, n - 1.1);
    }
    setI(Math.round(pos)); // React draws only when the day changes
  });
  const img = (layer, kind, at) => (
    <img
      key={layer}
      src={imageOf(scene, layer)}
      width={sc.size[0]}
      height={sc.size[1]}
      alt=""
      decoding="async"
      data-kind={kind}
      data-at={at}
      style={kind ? { opacity: 0 } : undefined}
    />
  );
  return (
    <div className="story" ref={box} style={quiet ? { height: 'auto' } : { height: `calc(${88 + n * 24}vh)` }}>
      <div className="story-stick">
        <div
          className="story-pic"
          ref={pic}
          role="img"
          aria-label={t('Satellite pictures of this field during the flood', 'पुराच्या काळातील या शेताची उपग्रह चित्रे')}
        >
          <div ref={land} style={{ width: sc.size[0], height: sc.size[1] }}>
            {img(topLayer(scene, 'before'))}
            {b && img(topLayer(scene, 'after'), 'after')}
            {passes.slice(1).map((r, j) => img(`water_${r.date}.png`, 'water', j + 1))}
          </div>
          <svg ref={lines} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <polygon points={near.points} stroke="#fff" strokeWidth="6" />
            <polygon points={near.points} stroke="#EFA823" strokeWidth="3.4" />
          </svg>
        </div>
        <ol className="story-dates" aria-hidden="true" ref={bar}>
          {steps.map((x, j) => (
            <li key={x.d + j} className={j <= i ? 'on' : ''}>
              <i />
              {day(x.d)}
            </li>
          ))}
        </ol>
        <div className="story-say" aria-live="polite">
          <div>
            <time>{day(s.d, true)}</time>
            <h3>{s.head}</h3>
          </div>
          {s.crop ? (
            <p>
              <b>{s.crop[1].toFixed(2)}</b>
              {t(
                `greenness, from ${s.crop[0].toFixed(2)} before`,
                `हिरवेपणा, आधी ${s.crop[0].toFixed(2)}`,
                `हरियाली, पहले ${s.crop[0].toFixed(2)}`,
              )}
            </p>
          ) : (
            <p>
              <b>{Math.round((s.pct || 0) * 100)}%</b>
              {t('of the field newly under water', 'शेताचा भाग नव्याने पाण्याखाली')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
