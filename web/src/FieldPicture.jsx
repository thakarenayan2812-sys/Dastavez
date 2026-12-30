// One field from above. Light enough for a cheap phone: one picture and one outline.
import { useState } from 'react';
import { imageOf, sceneOf, topLayer, windowOf } from './lib/geo.js';
import { useLang } from './lib/lang.jsx';

export function FieldPicture({ scene, layer = topLayer(scene), ring, zoom = 1, ratio = 1.6, water, label, ...rest }) {
  const sc = sceneOf(scene),
    v = windowOf(sc, ring, zoom, ratio);
  return (
    <svg
      className="fieldpic"
      viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`}
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid slice"
      {...rest}
    >
      <image href={imageOf(scene, layer)} width={sc.size[0]} height={sc.size[1]} preserveAspectRatio="none" />
      {water && (
        <image
          href={imageOf(scene, `water_${water}.png`)}
          width={sc.size[0]}
          height={sc.size[1]}
          preserveAspectRatio="none"
        />
      )}
      <polygon points={v.points} fill="none" stroke="#fff" strokeWidth={v.w / 90} strokeLinejoin="round" />
      <polygon points={v.points} fill="none" stroke="#EFA823" strokeWidth={v.w / 170} strokeLinejoin="round" />
    </svg>
  );
}

/** Drag the handle to compare before and after. Works with the keyboard too. */
export function BeforeAfter({ scene, ring, dates }) {
  const { t, day } = useLang(),
    clear = !!(dates.crop_before && dates.crop_after), // some villages have no clear crop picture
    [x, setX] = useState(50),
    [kind, setKind] = useState(clear ? 'colour' : 'radar');
  const pair = {
    colour: [`colour_${dates.crop_before}.jpg`, `colour_${dates.crop_after}.jpg`],
    green: [`green_${dates.crop_before}.jpg`, `green_${dates.crop_after}.jpg`],
    radar: [`radar_${dates.radar_before}.jpg`, `radar_${dates.radar_after}.jpg`],
  }[kind];
  const when = kind === 'radar' ? [dates.radar_before, dates.radar_after] : [dates.crop_before, dates.crop_after];
  const names = {
    ...(clear && { colour: t('Colour', 'रंगीत'), green: t('Greenness', 'हिरवेपणा') }),
    radar: t('Radar', 'रडार'),
  };
  return (
    <figure className="compare">
      <div className="compare-box">
        <FieldPicture
          scene={scene}
          ring={ring}
          layer={pair[1]}
          label={t(`After, ${day(when[1])}`, `नंतर, ${day(when[1])}`, `बाद में, ${day(when[1])}`)}
        />
        <div style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }}>
          <FieldPicture
            scene={scene}
            ring={ring}
            layer={pair[0]}
            label={t(`Before, ${day(when[0])}`, `आधी, ${day(when[0])}`, `पहले, ${day(when[0])}`)}
          />
        </div>
        <i className="handle" style={{ left: `${x}%` }} />
        <b className="tag l">
          {t('Before', 'आधी')}, {day(when[0])}
        </b>
        <b className="tag r">
          {t('After', 'नंतर')}, {day(when[1])}
        </b>
        <input
          type="range"
          min="0"
          max="100"
          value={x}
          onChange={(e) => setX(+e.target.value)}
          aria-label={t('Slide between before and after', 'आधी आणि नंतर यामध्ये सरकवा')}
        />
      </div>
      <figcaption>
        <div className="seg" role="group" aria-label={t('Picture type', 'चित्राचा प्रकार')}>
          {Object.entries(names).map(([k, n]) => (
            <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {n}
            </button>
          ))}
        </div>
        <span>
          {
            {
              colour: t('As the eye would see it', 'डोळ्यांना दिसेल तसे'),
              green: t('Dark green means a healthy crop', 'गडद हिरवा म्हणजे चांगले पीक'),
              radar: t('Black means calm water', 'काळा रंग म्हणजे साचलेले पाणी'),
            }[kind]
          }
        </span>
      </figcaption>
    </figure>
  );
}
