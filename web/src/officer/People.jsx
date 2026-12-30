// Who lives here, what happened to their field, and who has not come to the office yet.
import { useMemo, useState } from 'react';
import { Check, CircleHelp, Droplets, FilePlus2, Phone, Search, TriangleAlert, Users, X } from 'lucide-react';
import { useLeave } from '../leave.js';
import { useLang } from '../lib/lang.jsx';
import { CropArt, CROPS } from '../crops.jsx';
import { Btn, Meter, Status } from '../ui.jsx';
import Fold from '../Fold.jsx';

/** Every farmer is in one of four groups. Each has a word, a sign and a colour. */
export const GROUPS = {
  missed: {
    en: 'Flooded, no claim yet',
    mr: 'पूर आला, दावा नाही',
    hi: 'बाढ़ आई, दावा नहीं',
    Icon: TriangleAlert,
    color: '#B0306A',
  },
  claimed: { en: 'Has claimed', mr: 'दावा केला', hi: 'दावा किया', Icon: Check, color: '#1279A0' },
  dry: {
    en: 'Claimed, field looks dry',
    mr: 'दावा केला, शेत कोरडे दिसते',
    hi: 'दावा किया, खेत सूखा दिखता है',
    Icon: CircleHelp,
    color: '#D07F00',
  },
  rest: {
    en: 'Not flooded, no claim',
    mr: 'पूर नाही, दावा नाही',
    hi: 'बाढ़ नहीं, दावा नहीं',
    Icon: null,
    color: '#97A1BF',
  },
};
export const groupOf = (x) => {
  if (x.claim) return x.wet != null && x.wet <= 0.1 ? 'dry' : 'claimed';
  return (x.wet ?? 0) >= 0.5 ? 'missed' : 'rest';
};
const WATER = {
  well: ['well water', 'विहीर', 'कुआँ'],
  river: ['river water', 'नदीचे पाणी', 'नदी का पानी'],
  canal: ['canal water', 'कालवा', 'नहर'],
  rain: ['rain only', 'फक्त पाऊस', 'सिर्फ़ बारिश'],
};
const TENURE = {
  own: ['Own land', 'स्वतःची जमीन', 'अपनी ज़मीन'],
  leased: ['Leased land', 'भाड्याची जमीन', 'पट्टे की ज़मीन'],
  shared: ['Shared crop', 'वाट्याने शेती', 'बटाई पर खेती'],
};

/** How much of the field was under water, drawn as water in a small field. */
export function WetBar({ v }) {
  const { t } = useLang();
  if (v == null) return null;
  const n = Math.round(v * 100);
  return (
    <span className="wetbar">
      <i>
        <em style={{ height: `${n}%` }} />
      </i>
      <span>
        <b>{n}%</b> {t('under water', 'पाण्याखाली', 'पानी के नीचे')}
      </span>
    </span>
  );
}

/** Everything the office knows about one person and one field. */
export function PersonCard({ x, onClose, onOpen, onNew, style, small }) {
  const { t, p } = useLang(),
    g = GROUPS[groupOf(x)],
    h = x.home || {},
    crop = h.crop && t(...(CROPS[h.crop] || CROPS.other));
  const ref = useLeave('right', 200);
  return (
    <aside
      ref={ref}
      className={`pcard${small ? ' small' : ''}`}
      style={{ '--tone': g.color, ...style }}
      aria-live="polite"
    >
      <header>
        <span className="face">{h.crop ? <CropArt id={h.crop} size={34} /> : <Users size={24} aria-hidden />}</span>
        <div>
          <h3>{p(x.name)}</h3>
          <p>
            {g.Icon && <g.Icon size={15} strokeWidth={2.6} aria-hidden />} {p(g)}
          </p>
        </div>
        {onClose && (
          <button type="button" className="icon" onClick={onClose} aria-label={t('Close', 'बंद करा')}>
            <X size={18} />
          </button>
        )}
      </header>
      <dl>
        {x.area_ha != null && (
          <div>
            <dt>{t('Field', 'शेत', 'खेत')}</dt>
            <dd>
              {x.area_ha} {t('ha', 'हेक्टर')}
              {crop && `, ${crop}`}
            </dd>
          </div>
        )}
        {x.wet != null && (
          <div>
            <dt>{t('Radar', 'रडार')}</dt>
            <dd>
              <WetBar v={x.wet} />
            </dd>
          </div>
        )}
        {x.before != null && (
          <div>
            <dt>{t('Greenness', 'हिरवेपणा')}</dt>
            <dd>
              {t(
                `${x.before.toFixed(2)} before, ${x.after.toFixed(2)} after`,
                `आधी ${x.before.toFixed(2)}, नंतर ${x.after.toFixed(2)}`,
                `पहले ${x.before.toFixed(2)}, बाद में ${x.after.toFixed(2)}`,
              )}
            </dd>
          </div>
        )}
      </dl>
      {!small && (h.household || h.tenure || x.mobile) && (
        <Fold name="home" title={t('Home, land and phone', 'घर, जमीन आणि फोन', 'घर, ज़मीन और फ़ोन')}>
          <dl>
            {h.household && (
              <div>
                <dt>{t('Home', 'घर', 'घर')}</dt>
                <dd>
                  {t(`${h.household} people`, `${h.household} माणसे`, `${h.household} लोग`)}
                  {h.animals > 0 && `, ${t(`${h.animals} cattle`, `${h.animals} जनावरे`, `${h.animals} मवेशी`)}`}
                </dd>
              </div>
            )}
            {h.tenure && (
              <div>
                <dt>{t('Land', 'जमीन', 'ज़मीन')}</dt>
                <dd>
                  {t(...TENURE[h.tenure])}, {t(...WATER[h.water])},{' '}
                  {t(`farming since ${h.since}`, `${h.since} पासून शेती`, `${h.since} से खेती`)}
                </dd>
              </div>
            )}
            {x.mobile && (
              <div>
                <dt>
                  <Phone size={15} aria-hidden /> {t('Mobile', 'मोबाइल')}
                </dt>
                <dd>
                  {x.mobile} {x.sample && <small>({t('made up', 'काल्पनिक', 'काल्पनिक')})</small>}
                </dd>
              </div>
            )}
          </dl>
        </Fold>
      )}
      {x.claim && (
        <div className="pclaim">
          <span>
            <b>{x.claim.id}</b> <Status s={x.claim.status} />
          </span>
          <Meter n={x.claim.completeness} />
          {!small && x.claim.todo && <p>{p(x.claim.todo)}</p>}
        </div>
      )}
      {!small && (onOpen || onNew) && (
        <div className="row">
          {x.claim ? (
            <Btn kind="main small" onClick={() => onOpen(x.claim.id)}>
              {t('Open the claim', 'दावा उघडा', 'दावा खोलें')}
            </Btn>
          ) : (
            onNew && (
              <Btn kind="main small" Icon={FilePlus2} onClick={() => onNew(x)}>
                {t('Enter their paper form', 'यांचा कागदी अर्ज भरा', 'इनका कागज़ी फ़ॉर्म भरें')}
              </Btn>
            )
          )}
        </div>
      )}
    </aside>
  );
}

/** Each farmer is one square. The whole village fits in one look. */
export function VillageGrid({ people, only, onOnly, onPick, onHover, picked }) {
  const { t, p } = useLang();
  const L = useMemo(
    () =>
      Object.keys(GROUPS).map((k) => [
        k,
        people.filter((x) => groupOf(x) === k).sort((a, b) => (b.wet ?? 0) - (a.wet ?? 0)),
      ]),
    [people],
  );
  return (
    <div className="vgrid">
      {L.map(([k, xs]) => {
        const g = GROUPS[k];
        return (
          <section key={k} style={{ '--tone': g.color }} className={only && only !== k ? 'dim' : ''}>
            <button type="button" aria-pressed={only === k} onClick={() => onOnly(only === k ? null : k)}>
              <b>{xs.length}</b> {p(g)}
            </button>
            <div>
              {xs.map((x) => (
                <button
                  type="button"
                  key={x.id}
                  title={p(x.name)}
                  aria-label={`${p(x.name)}, ${p(g)}`}
                  className={picked === x.id ? 'on' : ''}
                  onMouseEnter={() => onHover?.(x)}
                  onMouseLeave={() => onHover?.(null)}
                  onClick={() => onPick(x)}
                >
                  {g.Icon && <g.Icon size={13} strokeWidth={3} aria-hidden />}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <small>
        {t(
          'One square is one farmer. Tap to see them.',
          'एक चौकोन म्हणजे एक शेतकरी. पाहण्यासाठी टॅप करा.',
          'एक चौकोर यानी एक किसान। देखने के लिए टैप करें।',
        )}
      </small>
    </div>
  );
}

export function PeopleList({ people, only, onOnly, onPick, picked }) {
  const { t, p } = useLang(),
    [q, setQ] = useState('');
  const n = (k) => people.filter((x) => groupOf(x) === k).length;
  const list = people
    .filter(
      (x) =>
        (!only || groupOf(x) === only) &&
        `${x.name.en} ${x.name.mr} ${x.name.hi}`.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Object.keys(GROUPS).indexOf(groupOf(a)) - Object.keys(GROUPS).indexOf(groupOf(b)) ||
        (b.wet ?? 0) - (a.wet ?? 0),
    );
  return (
    <>
      <label className="search">
        <Search size={17} aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('Search a farmer', 'शेतकरी शोधा', 'किसान खोजें')}
          aria-label={t('Search a farmer', 'शेतकरी शोधा', 'किसान खोजें')}
        />
      </label>
      <div className="gchips" role="group" aria-label={t('Show only', 'फक्त दाखवा', 'सिर्फ़ दिखाएँ')}>
        {Object.entries(GROUPS).map(([k, g]) => (
          <button
            key={k}
            type="button"
            aria-pressed={only === k}
            style={{ '--tone': g.color }}
            onClick={() => onOnly(only === k ? null : k)}
          >
            {g.Icon && <g.Icon size={14} strokeWidth={2.6} aria-hidden />}
            {p(g)} <b>{n(k)}</b>
          </button>
        ))}
      </div>
      <ol className="plist">
        {list.map((x) => {
          const g = GROUPS[groupOf(x)];
          return (
            <li key={x.id}>
              <button
                type="button"
                className={picked === x.id ? 'on' : ''}
                style={{ '--tone': g.color }}
                onClick={() => onPick(x)}
              >
                <span className="face">
                  <CropArt id={x.home?.crop} size={28} />
                </span>
                <span>
                  <b>{p(x.name)}</b>
                  <small>
                    {[
                      x.home?.crop && t(...(CROPS[x.home.crop] || CROPS.other)),
                      x.area_ha && `${x.area_ha} ${t('ha', 'हेक्टर')}`,
                      x.home?.household &&
                        t(`${x.home.household} at home`, `घरात ${x.home.household}`, `घर में ${x.home.household}`),
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </small>
                  <small className="g">
                    {g.Icon && <g.Icon size={13} strokeWidth={2.8} aria-hidden />}
                    {p(g)}
                  </small>
                </span>
                {x.wet != null && (
                  <span className="wetbar" title={t('Field under water', 'शेत पाण्याखाली', 'खेत पानी के नीचे')}>
                    <i>
                      <em style={{ height: `${Math.round(x.wet * 100)}%` }} />
                    </i>
                    <b>{Math.round(x.wet * 100)}%</b>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      {!list.length && (
        <p className="empty">
          {t(
            'Nobody matches. Clear the filter or the search.',
            'कोणीही जुळत नाही. निवड किंवा शोध काढून टाका.',
            'कोई नहीं मिला। फ़िल्टर या खोज हटाएँ।',
          )}
        </p>
      )}
    </>
  );
}

export function Overview({ d, onMissed, officials, children }) {
  const { t, p } = useLang(),
    s = d.stats,
    most = Math.max(...d.crops.map((c) => c.ha), 1);
  return (
    <div className="overview">
      {s.missed > 0 && (
        <button type="button" className="callout" onClick={onMissed}>
          <TriangleAlert size={26} aria-hidden />
          <span>
            <b>
              {t(
                `${s.missed} farmers were flooded but have not claimed`,
                `${s.missed} शेतकऱ्यांच्या शेतात पूर आला, पण दावा नाही`,
                `${s.missed} किसानों के खेत डूबे, पर दावा नहीं है`,
              )}
            </b>
            <small>
              {t(
                `${s.missed_members} people live in these homes. Tap to see who they are.`,
                `या घरांत ${s.missed_members} माणसे राहतात. ते कोण आहेत ते पाहण्यासाठी टॅप करा.`,
                `इन घरों में ${s.missed_members} लोग रहते हैं। कौन हैं, देखने के लिए टैप करें।`,
              )}
            </small>
          </span>
        </button>
      )}
      {children}
      <Fold name="numbers" title={t('The village in numbers', 'गाव आकड्यांत', 'गाँव आँकड़ों में')} note={s.farmers}>
        <dl className="facts">
          <div>
            <dt>{t('Farmers on the office list', 'कार्यालयाच्या यादीतील शेतकरी', 'दफ़्तर की सूची में किसान')}</dt>
            <dd>{s.farmers}</dd>
          </div>
          <div>
            <dt>{t('People in their homes', 'त्यांच्या घरांतील माणसे', 'उनके घरों में लोग')}</dt>
            <dd>{s.members}</dd>
          </div>
          <div>
            <dt>{t('Fields on the map', 'नकाशावरील शेते', 'नक्शे पर खेत')}</dt>
            <dd>
              {s.fields}, {s.fields_ha} {t('ha', 'हेक्टर')}
            </dd>
          </div>
          {d.measured && (
            <div>
              <dt>
                <Droplets size={15} aria-hidden />{' '}
                {t('Fields at least half under water', 'किमान अर्धी पाण्याखालील शेते', 'कम से कम आधे डूबे खेत')}
              </dt>
              <dd>{s.flooded_fields}</dd>
            </div>
          )}
          <div>
            <dt>{t('Farmers who claimed', 'दावा केलेले शेतकरी', 'दावा करने वाले किसान')}</dt>
            <dd>
              {s.claimed}, {s.claimed_ha} {t('ha', 'हेक्टर')}
            </dd>
          </div>
          {s.dry_claims > 0 && (
            <div>
              <dt>{t('Claims where the field looks dry', 'शेत कोरडे दिसणारे दावे', 'दावे जहाँ खेत सूखा दिखता है')}</dt>
              <dd>{s.dry_claims}</dd>
            </div>
          )}
        </dl>
      </Fold>
      <Fold
        name="crops"
        title={t('Crops of these farmers', 'या शेतकऱ्यांची पिके', 'इन किसानों की फ़सलें')}
        note={d.crops.length}
      >
        <ul className="cropbars">
          {d.crops.map((c) => (
            <li key={c.key}>
              <CropArt id={c.key} size={26} />
              <span>
                {p(c.name)} <small>{t(`${c.farmers} farmers`, `${c.farmers} शेतकरी`, `${c.farmers} किसान`)}</small>
              </span>
              <i style={{ width: `${(c.ha / most) * 100}%` }}>
                <em style={{ width: `${c.ha ? (c.wet_ha / c.ha) * 100 : 0}%` }} />
              </i>
              <small>
                {d.measured
                  ? t(
                      `${c.wet_ha} of ${c.ha} ha wet`,
                      `${c.ha} पैकी ${c.wet_ha} हेक्टर पाण्यात`,
                      `${c.ha} में से ${c.wet_ha} हेक्टेयर पानी में`,
                    )
                  : `${c.ha} ${t('ha', 'हेक्टर')}`}
              </small>
            </li>
          ))}
        </ul>
      </Fold>
      <Fold
        name="calls"
        title={t('People to call in the village', 'गावातील संपर्क', 'गाँव में संपर्क')}
        note={officials.length}
      >
        <ul className="calls">
          {officials.map((x) => (
            <li key={x.id}>
              <Phone size={16} aria-hidden />
              <span>
                <b>{p(x.name)}</b>
                <small>{p(x.kind_name)}</small>
              </span>
              <span>{x.mobile}</span>
            </li>
          ))}
        </ul>
      </Fold>
      <small>
        {t(
          'All names and numbers here are made up.',
          'येथील सर्व नावे आणि क्रमांक काल्पनिक आहेत.',
          'यहाँ के सभी नाम और नंबर काल्पनिक हैं।',
        )}
      </small>
    </div>
  );
}
