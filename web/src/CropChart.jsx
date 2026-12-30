// Greenness of one field over time. Months without a picture stay empty: they are a gap, not a guess.
import { useState } from 'react';
import { useLang } from './lib/lang.jsx';

const W = 400,
  H = 218,
  L = 28,
  R = 12,
  T = 28,
  B = 28;
const ms = (d) => Date.parse(`${d}T00:00:00Z`);

export function CropChart(props) {
  const { crop, flood } = props,
    after = crop.findIndex((c) => c.date > flood);
  return after > 0 ? <Chart {...props} /> : <NoChart />;
}
function NoChart() {
  const { t } = useLang();
  return (
    <p className="empty">
      {t(
        'Clouds hid this area near the flood, so there is no clear crop picture.',
        'पुराच्या काळात ढगांमुळे हा भाग दिसला नाही, त्यामुळे पिकाचे स्वच्छ चित्र नाही.',
      )}
    </p>
  );
}

function Chart({ crop, radar, flood }) {
  const { t, day, lang } = useLang(),
    [hot, setHot] = useState(null),
    [table, setTable] = useState(false);
  const a = ms(crop[0].date) - 12 * 864e5,
    z = ms(crop.at(-1).date) + 12 * 864e5,
    Y = (v) => T + (1 - v / 0.9) * (H - T - B);
  const parts = [];
  crop.forEach((c, i) => {
    if (!i || ms(c.date) - ms(crop[i - 1].date) > 80 * 864e5) parts.push([]);
    parts.at(-1).push(c);
  });
  const gap = crop.map((c, i) => [crop[i - 1], c]).find(([p, c]) => p && ms(c.date) - ms(p.date) > 80 * 864e5),
    // a long gap is drawn narrow, so that the weeks around the flood get the room
    g0 = gap ? ms(gap[0].date) + 9 * 864e5 : z,
    g1 = gap ? ms(gap[1].date) - 9 * 864e5 : z,
    G = gap ? 82 : 0,
    one = (W - L - R - G) / (g0 - a + z - g1),
    X = (d) => {
      const m = ms(d);
      return m <= g0
        ? L + (m - a) * one
        : m >= g1
          ? W - R - (z - m) * one
          : L + (g0 - a) * one + ((m - g0) / (g1 - g0)) * G;
    },
    i0 = crop.findIndex((c) => c.date > flood),
    fall = crop[i0 - 1].value - crop[i0].value,
    b = crop[i0 - 1],
    f = crop[i0],
    h = crop[hot];
  return (
    <figure className="chart">
      <figcaption>
        <h3>{t('Crop greenness over time', 'काळानुसार पिकाचा हिरवेपणा')}</h3>
        <button type="button" className="link" onClick={() => setTable(!table)}>
          {table ? t('Show chart', 'आलेख दाखवा') : t('Show numbers', 'आकडे दाखवा')}
        </button>
      </figcaption>
      {table ? (
        <table className="plain">
          <thead>
            <tr>
              <th>{t('Date', 'तारीख')}</th>
              <th>{t('Greenness', 'हिरवेपणा')}</th>
            </tr>
          </thead>
          <tbody>
            {crop.map((c) => (
              <tr key={c.date}>
                <td>{day(c.date, true)}</td>
                <td>{c.value.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="chart-box" onMouseLeave={() => setHot(null)}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={t(
              `Greenness was ${b.value.toFixed(2)} before the flood and ${f.value.toFixed(2)} after`,
              `पुराआधी हिरवेपणा ${b.value.toFixed(2)} आणि नंतर ${f.value.toFixed(2)}`,
              `बाढ़ से पहले हरियाली ${b.value.toFixed(2)} और बाद में ${f.value.toFixed(2)}`,
            )}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect(),
                x = ((e.clientX - r.left) / r.width) * W;
              setHot(crop.reduce((m, c, i) => (Math.abs(X(c.date) - x) < Math.abs(X(crop[m].date) - x) ? i : m), 0));
            }}
          >
            {[0, 0.3, 0.6, 0.9].map((v) => (
              <g key={v}>
                <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} className={v ? 'grid' : 'base'} />
                <text x={L - 7} y={Y(v) + 4} textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            {gap && (
              <g>
                <rect x={L + (g0 - a) * one} y={Y(0.9)} width={G} height={Y(0) - Y(0.9)} className="gap" />
                <text x={L + (g0 - a) * one + G / 2} y={Y(0.45)} textAnchor="middle" className="gaptext">
                  {t('No picture', 'चित्र नाही')}
                </text>
              </g>
            )}
            <line x1={X(flood)} x2={X(flood)} y1={T - 8} y2={Y(0)} className="flood" />
            <text x={X(flood) + 5} y={T - 12} className="floodtext" textAnchor="middle">
              {t('Flood', 'पूर')}, {day(flood)}
            </text>
            {parts.map((p) => (
              <polyline
                key={p[0].date}
                points={p.map((c) => `${X(c.date)},${Y(c.value)}`).join(' ')}
                className="line"
              />
            ))}
            {h && <line x1={X(h.date)} x2={X(h.date)} y1={T} y2={Y(0)} className="cross" />}
            {crop.map((c, i) => (
              <circle
                key={c.date}
                cx={X(c.date)}
                cy={Y(c.value)}
                r={hot === i ? 6 : 4.6}
                className="dot"
                tabIndex="0"
                onFocus={() => setHot(i)}
                onBlur={() => setHot(null)}
                aria-label={`${day(c.date, true)}: ${c.value.toFixed(2)}`}
              />
            ))}
            {[b, f].map((c, i) => (
              <text
                key={c.date}
                x={X(c.date) + (i ? 11 : -5)}
                y={Y(c.value) + (i === (b.value >= f.value ? 1 : 0) ? 21 : -11)}
                textAnchor="middle"
                className="val"
              >
                {c.value.toFixed(2)}
              </text>
            ))}
            {[crop[0], b, f, crop[2], crop.at(-1)]
              .reduce((m, c) => (c && m.every((q) => Math.abs(X(q.date) - X(c.date)) > 58) ? [...m, c] : m), [])
              .map((c) => (
                <text key={c.date} x={X(c.date)} y={H - 8} textAnchor="middle">
                  {day(c.date)
                    .split(' ')[1]
                    .slice(0, lang === 'en' ? 3 : 20)}{' '}
                  {c.date.slice(2, 4)}
                </text>
              ))}
          </svg>
          {h && (
            <div className="tip" style={{ left: `${(X(h.date) / W) * 100}%`, top: `${(Y(h.value) / H) * 100}%` }}>
              <b>{h.value.toFixed(2)}</b>
              {day(h.date, true)}
            </div>
          )}
        </div>
      )}
      <p className="chart-says">
        {fall >= 0.02
          ? t(
              `The greenness of this field was ${b.value.toFixed(2)} before the flood and ${f.value.toFixed(2)} after it.`,
              `या शेताचा हिरवेपणा पुराआधी ${b.value.toFixed(2)} आणि नंतर ${f.value.toFixed(2)} होता.`,
              `इस खेत की हरियाली बाढ़ से पहले ${b.value.toFixed(2)} और बाद में ${f.value.toFixed(2)} थी।`,
            )
          : t(
              `This field did not lose greenness: ${b.value.toFixed(2)} before the flood, ${f.value.toFixed(2)} after it.`,
              `या शेताचा हिरवेपणा कमी झाला नाही: पुराआधी ${b.value.toFixed(2)}, नंतर ${f.value.toFixed(2)}.`,
              `इस खेत की हरियाली कम नहीं हुई: बाढ़ से पहले ${b.value.toFixed(2)}, बाद में ${f.value.toFixed(2)}।`,
            )}{' '}
        {t(
          'About 0.1 is bare soil and 0.8 is a thick green crop.',
          'साधारण 0.1 म्हणजे मोकळी माती आणि 0.8 म्हणजे दाट हिरवे पीक.',
          'लगभग 0.1 यानी ख़ाली मिट्टी और 0.8 यानी घनी हरी फ़सल।',
        )}
        {gap &&
          ` ${t(
            'The shaded part has no saved picture. Nothing is guessed there.',
            'रंगीत भागात जतन केलेले चित्र नाही. तिथे काहीही अंदाजे दाखवलेले नाही.',
            'रंगे हिस्से की कोई सेव तस्वीर नहीं है। वहाँ कुछ भी अंदाज़े से नहीं दिखाया।',
          )}`}
      </p>
      {b.value - f.value >= 0.1 && crop[i0 + 1]?.value - f.value >= 0.1 && (
        <p className="note">
          {t(
            'Greenness came back later. That can be weeds, regrowth or a new sowing. It does not mean the lost crop recovered.',
            'नंतर हिरवेपणा परत आला. ते तण, पुन्हा फुटवा किंवा नवीन पेरणी असू शकते. गेलेले पीक परत आले असे नाही.',
          )}
        </p>
      )}
      <div
        className="waters"
        role="group"
        aria-label={t('Share of the field newly under water', 'नव्याने पाण्याखाली गेलेला भाग')}
      >
        <span>{t('Under water', 'पाण्याखाली')}</span>
        {radar.map((r) => (
          <div key={r.date}>
            <i>
              <em style={{ height: `${r.wet * 100}%` }} />
            </i>
            <b>{Math.round(r.wet * 100)}%</b>
            <small>{day(r.date)}</small>
          </div>
        ))}
      </div>
    </figure>
  );
}
