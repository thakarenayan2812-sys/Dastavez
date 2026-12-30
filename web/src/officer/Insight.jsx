// What the pictures of a place mean, in plain words: how bad, which land, which villages, where to go first.
import { useState } from 'react';
import { Check, Copy, Footprints, Grid3x3, House, MapPinned, Sprout, TriangleAlert, Waves } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { toast } from '../feedback.jsx';
import { Btn } from '../ui.jsx';
import Fold from '../Fold.jsx';

export const LEVEL = {
  severe: { en: 'Heavy', mr: 'मोठे', hi: 'भारी', color: '#8E1F4F' },
  clear: { en: 'Clear', mr: 'स्पष्ट', hi: 'साफ़', color: '#D0662F' },
  slight: { en: 'A little', mr: 'थोडे', hi: 'थोड़ा', color: '#E9B43C' },
  calm: { en: 'Almost none', mr: 'जवळजवळ नाही', hi: 'लगभग नहीं', color: '#8FA6C9' },
};
export const CHANGE = {
  both: { en: 'Water and crop loss', mr: 'पाणी आणि पीक नुकसान', hi: 'पानी और फ़सल नुकसान', color: '#96285C' },
  water: { en: 'Water only', mr: 'फक्त पाणी', hi: 'सिर्फ़ पानी', color: '#1F7ABE' },
  loss: { en: 'Crop loss only', mr: 'फक्त पीक नुकसान', hi: 'सिर्फ़ फ़सल नुकसान', color: '#E88020' },
  burnt: { en: 'Burnt land', mr: 'जळालेली जमीन', hi: 'जली ज़मीन', color: '#C43C20' },
};
const BAND = { bare: '#C9B08A', thin: '#D9D27A', growing: '#86B84E', dense: '#2F7D3B' };
const num = (x) => (x >= 10 ? Math.round(x).toLocaleString('en-IN') : x.toFixed(1));

function Bands({ rows, k, label }) {
  const { p } = useLang(),
    all = rows.reduce((s, r) => s + r[k], 0) || 1;
  return (
    <div className="bandrow">
      <span>{label}</span>
      <div>
        {rows.map((r) => (
          <i
            key={r.key}
            style={{ width: `${(r[k] / all) * 100}%`, background: BAND[r.key] }}
            title={`${p(r.name)}: ${num(r[k])} ha`}
          >
            {r[k] / all > 0.13 && `${Math.round((r[k] / all) * 100)}%`}
          </i>
        ))}
      </div>
    </div>
  );
}

export default function Insight({ d, onGo, onVillage, near, grid, setGrid }) {
  const { t, p, day } = useLang(),
    [all, setAll] = useState(false),
    ha = t('ha', 'हेक्टर'),
    c = d.crop,
    w = d.water,
    lost = c?.lost_wet_ha ?? 0,
    parts = d.burnt
      ? [['burnt', d.burnt.ha]]
      : [
          ['both', lost],
          ['water', Math.max(0, (w?.ha || 0) - lost)],
          ['loss', c?.lost_dry_ha || 0],
        ],
    L = LEVEL[d.level],
    towns = all ? d.villages : d.villages.slice(0, 5);
  return (
    <div className="insight">
      <div className="verdict2" style={{ '--tone': L.color }}>
        {d.level === 'calm' ? (
          <Check size={26} strokeWidth={2.6} aria-hidden />
        ) : (
          <TriangleAlert size={26} aria-hidden />
        )}
        <div>
          <h3>{p(d.headline)}</h3>
          <p>
            {t(
              `${num(d.hit_ha)} of ${num(d.total_ha)} ha changed`,
              `${num(d.total_ha)} पैकी ${num(d.hit_ha)} हेक्टरमध्ये बदल`,
              `${num(d.total_ha)} में से ${num(d.hit_ha)} हेक्टेयर में बदलाव`,
            )}
          </p>
        </div>
      </div>
      <div
        className="strip"
        role="img"
        aria-label={parts.map(([k, v]) => `${p(CHANGE[k])} ${num(v)} ${ha}`).join(', ')}
      >
        {parts.map(([k, v]) => (
          <i
            key={k}
            style={{ width: `${Math.max(v > 0 ? 1.2 : 0, (v / d.total_ha) * 100)}%`, background: CHANGE[k].color }}
          />
        ))}
      </div>
      <ul className="stripkey">
        {parts.map(([k, v]) => (
          <li key={k}>
            <i style={{ background: CHANGE[k].color }} />
            <span>{p(CHANGE[k])}</span>
            <b>
              {num(v)} {ha}
            </b>
          </li>
        ))}
      </ul>
      <Fold name="in-means" title={t('What this means', 'याचा अर्थ', 'इसका मतलब')} note={d.findings.length} open>
        <ul className="findings">
          {d.findings.map((x) => (
            <li key={x.en}>{p(x)}</li>
          ))}
        </ul>
      </Fold>

      {d.stops.length > 0 && (
        <Fold
          name="in-stops"
          Icon={Footprints}
          title={t('Send the field team here first', 'क्षेत्र पथक आधी येथे पाठवा', 'फ़ील्ड टीम पहले यहाँ भेजें')}
          note={d.stops.length}
          open
        >
          <ol className="stops2">
            {d.stops.map((q, i) => (
              <li key={q.id}>
                <button type="button" className={near === q.id ? 'on' : ''} onClick={() => onGo(q)}>
                  <em>{i + 1}</em>
                  <span>
                    <b>
                      {num(q.hit_ha)} {ha}
                      {q.village && `, ${t(`near ${q.village}`, `${q.village} जवळ`, `${q.village} के पास`)}`}
                    </b>
                    <small>
                      {t(
                        `${Math.round(q.share * 100)}% of this square, at ${q.at[1].toFixed(4)}, ${q.at[0].toFixed(4)}`,
                        `या चौकोनाचा ${Math.round(q.share * 100)}% भाग, ${q.at[1].toFixed(4)}, ${q.at[0].toFixed(4)}`,
                        `इस चौकोर का ${Math.round(q.share * 100)}% हिस्सा, ${q.at[1].toFixed(4)}, ${q.at[0].toFixed(4)}`,
                      )}
                    </small>
                  </span>
                </button>
                <button
                  type="button"
                  className="icon"
                  aria-label={t('Copy the position', 'ठिकाण कॉपी करा', 'जगह कॉपी करें')}
                  onClick={() => {
                    navigator.clipboard?.writeText(`${q.at[1]}, ${q.at[0]}`);
                    toast({ en: 'Position copied.', mr: 'ठिकाण कॉपी झाले.', hi: 'जगह कॉपी हुई।' });
                  }}
                >
                  <Copy size={16} />
                </button>
              </li>
            ))}
          </ol>
          <label className="tick">
            <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} />
            <span>
              <Grid3x3 size={16} aria-hidden />{' '}
              {t(
                `Show the damage in squares of ${d.square_m} m`,
                `${d.square_m} मीटरच्या चौकोनांत नुकसान दाखवा`,
                `${d.square_m} मीटर के चौकोरों में नुकसान दिखाएँ`,
              )}
            </span>
          </label>
        </Fold>
      )}

      {c && c.bands.some((b) => b.before_ha + b.after_ha > 0) && (
        <Fold name="in-bands" Icon={Sprout} title={t('Crop health', 'पिकाची स्थिती', 'फ़सल की हालत')}>
          <Bands rows={c.bands} k="before_ha" label={t('Before', 'आधी')} />
          <Bands rows={c.bands} k="after_ha" label={t('After', 'नंतर')} />
          <ul className="bandkey">
            {c.bands.map((b) => (
              <li key={b.key}>
                <i style={{ background: BAND[b.key] }} />
                {p(b.name)}
              </li>
            ))}
          </ul>
          {c.clear < 0.98 && (
            <small>
              {t(
                `Only the ${Math.round(c.clear * 100)}% of the land without clouds is counted here.`,
                `येथे फक्त ढग नसलेली ${Math.round(c.clear * 100)}% जमीन मोजली आहे.`,
                `यहाँ सिर्फ़ बिना बादल वाली ${Math.round(c.clear * 100)}% ज़मीन गिनी गई है।`,
              )}
            </small>
          )}
        </Fold>
      )}

      {w && (
        <Fold
          name="in-water"
          Icon={Waves}
          title={t('Water on each radar day', 'प्रत्येक रडार दिवशी पाणी', 'हर रडार दिन का पानी')}
          note={`${num(w.ha)} ${ha}`}
        >
          <ul className="wbars">
            {w.over_time.map((x) => (
              <li key={x.date}>
                <span>{day(x.date)}</span>
                <i>
                  <em style={{ width: `${(x.ha / Math.max(1, ...w.over_time.map((y) => y.ha))) * 100}%` }} />
                </i>
                <b>
                  {num(x.ha)} {ha}
                </b>
              </li>
            ))}
          </ul>
          <small>
            {t(
              `Depending on how strictly radar is read, the answer lies between ${num(w.low_ha)} and ${num(w.high_ha)} ha.`,
              `रडार किती काटेकोरपणे वाचतो त्यानुसार उत्तर ${num(w.low_ha)} ते ${num(w.high_ha)} हेक्टर आहे.`,
              `रडार कितनी सख़्ती से पढ़ें, उसके अनुसार जवाब ${num(w.low_ha)} से ${num(w.high_ha)} हेक्टेयर के बीच है।`,
            )}
          </small>
        </Fold>
      )}

      {d.land && (
        <Fold name="in-land" Icon={House} title={t('Which land was hit', 'कोणत्या जमिनीला फटका', 'कौन सी ज़मीन पर असर')}>
          <table className="plain">
            <thead>
              <tr>
                <th>{t('Land', 'जमीन', 'ज़मीन')}</th>
                <th>{t('In the box', 'चौकटीत', 'चौखट में')}</th>
                <th>{t('Hit', 'फटका', 'असर')}</th>
              </tr>
            </thead>
            <tbody>
              {d.land.map((x) => (
                <tr key={x.key}>
                  <td>{p(x.name)}</td>
                  <td>
                    {num(x.ha)} {ha}
                  </td>
                  <td>
                    <b>
                      {num(x.hit_ha)} {ha}
                    </b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            {t(
              'Kind of land from ISRO Bhuvan, 2015-16.',
              'जमिनीचा प्रकार इस्रो भुवनवरून, 2015-16.',
              'ज़मीन का प्रकार इसरो भुवन से, 2015-16।',
            )}
          </small>
        </Fold>
      )}

      {d.villages.length > 0 && (
        <Fold
          name="in-villages"
          Icon={MapPinned}
          title={t('Villages in this box', 'या चौकटीतील गावे', 'इस चौखट के गाँव')}
          note={d.villages.length}
        >
          <ul className="vhit">
            {towns.map((v) => (
              <li key={v.id}>
                <span>
                  <b>{v.name}</b>
                  <small>
                    {t(
                      `${num(v.hit_ha)} of ${num(v.ha)} ha`,
                      `${num(v.ha)} पैकी ${num(v.hit_ha)} हेक्टर`,
                      `${num(v.ha)} में से ${num(v.hit_ha)} हेक्टेयर`,
                    )}
                    {v.seen < 0.95 &&
                      `, ${t(`${Math.round(v.seen * 100)}% of the village is in the box`, `गावाचा ${Math.round(v.seen * 100)}% भाग चौकटीत`, `गाँव का ${Math.round(v.seen * 100)}% हिस्सा चौखट में`)}`}
                  </small>
                </span>
                <i>
                  <em style={{ width: `${Math.max(1, v.share * 100)}%`, background: LEVEL[v.level].color }} />
                </i>
                {onVillage && (
                  <Btn kind="quiet small" onClick={() => onVillage(v)}>
                    {v.opened ? t('Go there', 'तिथे जा', 'वहाँ जाएँ') : t('Open it', 'सुरू करा', 'शुरू करें')}
                  </Btn>
                )}
              </li>
            ))}
          </ul>
          {d.villages.length > 5 && (
            <button type="button" className="link" onClick={() => setAll(!all)}>
              {all
                ? t('Show fewer', 'कमी दाखवा', 'कम दिखाएँ')
                : t(
                    `Show all ${d.villages.length}`,
                    `सर्व ${d.villages.length} दाखवा`,
                    `सभी ${d.villages.length} दिखाएँ`,
                  )}
            </button>
          )}
        </Fold>
      )}
      <small>
        {t(
          'These are measurements, not decisions. A visit on the ground comes first.',
          'ही मोजमापे आहेत, निर्णय नाहीत. प्रत्यक्ष भेट आधी महत्त्वाची.',
          'ये माप हैं, फ़ैसले नहीं। मौके पर जाना पहले आता है।',
        )}
      </small>
    </div>
  );
}
