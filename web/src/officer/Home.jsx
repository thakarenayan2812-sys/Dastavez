import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  Layers,
  LayoutGrid,
  ListFilter,
  Pause,
  Play,
  Satellite,
  Search,
  Users,
} from 'lucide-react';
import { post, useApi, useLive } from '../lib/api.js';
import { keep, useLang } from '../lib/lang.jsx';
import { sceneOf, topLayer } from '../lib/geo.js';
import { calm, Count } from '../motion.jsx';
import { useMe } from '../App.jsx';
import { useGuide } from '../Panu.jsx';
import { Problem, STATUS, Status, statusOrder, Wait } from '../ui.jsx';
import VillageMap from '../VillageMap.jsx';
import Fold, { Side } from '../Fold.jsx';
import { CropArt, CROPS } from '../crops.jsx';
import { groupOf, GROUPS, Overview, PeopleList, PersonCard, VillageGrid } from './People.jsx';

const CROP_TONE = {
  soybean: '#4F9A3A',
  sugarcane: '#A3C644',
  maize: '#F2C230',
  tur: '#C98A1B',
  cotton: '#8E9BE0',
  onion: '#B0306A',
  jowar: '#D0662F',
  bajra: '#7A5638',
  vegetables: '#0B9A90',
  other: '#8A90A6',
};
const WET = [
  [0, '#F0DFB2'],
  [0.1, '#BFDDE8'],
  [0.5, '#3FA3C4'],
  [0.9, '#17468A'],
];
const wetTone = (w) => (w == null ? '#B7BED0' : WET.reduce((a, [k, c]) => (w >= k ? c : a), WET[0][1]));

const STEPS = [
  {
    at: '[data-g="count"]',
    say: {
      en: 'These are your claims, counted by status. Tap one to see only those claims.',
      mr: 'हे तुमचे दावे, स्थितीनुसार मोजलेले. फक्त तेच दावे पाहण्यासाठी एकावर टॅप करा.',
    },
  },
  {
    at: '[data-g="list"]',
    say: {
      en: 'New claims are on top. Then the strongest evidence comes first. This is only the reading order. It does not say who should get help.',
      mr: 'नवीन दावे सर्वात वर असतात. मग ज्यांचा पुरावा जास्त आहे ते. हा फक्त वाचण्याचा क्रम आहे. मदत कोणाला मिळावी हे यातून ठरत नाही.',
    },
  },
  {
    at: '[data-g="map"]',
    say: {
      en: 'Every field in the village. The colour shows the claim status. Tap a field to open its claim.',
      mr: 'गावातील प्रत्येक शेत. रंग दाव्याची स्थिती दाखवतो. दावा उघडण्यासाठी शेतावर टॅप करा.',
    },
  },
  {
    at: '[data-g="time"]',
    say: {
      en: 'Press play and watch the real flood rise and drain, as the radar satellite saw it.',
      mr: 'प्ले दाबा आणि रडार उपग्रहाने पाहिलेला खरा पूर कसा वाढला आणि ओसरला ते पहा.',
    },
  },
  {
    at: '[data-g="layers"]',
    say: {
      en: 'Change the picture here: before, after, greenness, or ISRO land use. The 3D button lifts each field by its evidence.',
      mr: 'चित्र येथे बदला: आधी, नंतर, हिरवेपणा किंवा इस्रो जमीन वापर. 3D बटण प्रत्येक शेत त्याच्या पुराव्यानुसार उंच करते.',
    },
  },
  {
    at: '.menu-btn',
    say: { en: 'When a farmer brings a paper form, start here.', mr: 'शेतकरी कागदी अर्ज घेऊन आल्यास येथून सुरुवात करा.' },
  },
];

/** This village was hit more than once: choose which disaster to look at. */
function Events() {
  const { t, p } = useLang(),
    { me, reload } = useMe(),
    all = useApi('/disasters');
  useLive((e) => e.kind === 'claim_started' && all.reload());
  const n = (id) => all.data?.find((d) => d.id === id)?.villages.find((v) => v.code === me.area.code)?.claims;
  return (
    <label className="events">
      <span className="sr">{t('Disaster', 'आपत्ती', 'आपदा')}</span>
      <select
        value={me.area.event.id}
        onChange={async (e) => {
          await post(`/disasters/${e.target.value}/go`);
          await reload();
        }}
      >
        {me.area.events.map((x) => (
          <option key={x.id} value={x.id}>
            {p(x.name)}
            {n(x.id) != null && ` (${n(x.id)})`}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Home() {
  const { t, p, day, lang } = useLang(),
    { me } = useMe(),
    nav = useNavigate();
  const parcels = useApi('/parcels'),
    claims = useApi('/claims'),
    line = useApi('/timeline'),
    folk = useApi('/village/people');
  const [only, setOnly] = useState(null),
    [q, setQ] = useState(''),
    [three, setThree] = useState(false),
    [base, setBase] = useState('after'),
    [tab, setTab] = useState('claims'),
    [paint, setPaint] = useState('status'),
    [tallBy, setTallBy] = useState('strength'),
    [group, setGroup] = useState(null),
    [picked, setPicked] = useState(null),
    [over, setOver] = useState(null),
    [at, setAt] = useState(2),
    [play, setPlay] = useState(false),
    [days, setDays] = useState(() => keep.get('dz-days') === '1'),
    code = me.area?.code,
    [seen] = useState(() => new Set(JSON.parse(keep.get('dz-opened') || '[]')));
  useLive((e) => {
    if (e.kind !== 'claim_opened') {
      parcels.reload();
      claims.reload();
      folk.reload();
    }
  });
  useGuide(
    'home',
    {
      en: 'Namaste! I am Panu. This is your village after the flood. I can show you how everything works.',
      mr: 'नमस्कार! मी पानू. हे पुरानंतरचे तुमचे गाव. सर्व काही कसे चालते ते मी दाखवू शकते.',
    },
    STEPS,
  );
  const sc = sceneOf(me.area?.scene),
    dates = line.data || [];
  // the first visit to a village: its edge is drawn, then the water rises once
  useEffect(() => {
    if (!dates.length) return undefined;
    const last = Math.max(
      0,
      dates.findIndex((d) => d.date === sc.radar_after),
    );
    if (calm() || sessionStorage.getItem(`dz-in-${code}`)) {
      setAt(last);
      return undefined;
    }
    sessionStorage.setItem(`dz-in-${code}`, '1');
    setAt(0);
    const w = Array.from({ length: last }, (_, i) => setTimeout(() => setAt(i + 1), 1500 + i * 1100));
    return () => w.forEach(clearTimeout);
  }, [code, dates.length]);
  /** Not opened yet, and made in the last two days. */
  const fresh = (c) => !seen.has(c.id) && Date.now() - Date.parse(c.created_at) < 1728e5 && c.answered === 0;
  const look = (id) => {
    seen.add(id);
    keep.set('dz-opened', JSON.stringify([...seen].slice(-300)));
    nav(`/officer/claims/${id}`);
  };
  useEffect(() => {
    if (!play) return undefined;
    const i = setInterval(
      () =>
        setAt((a) => {
          if (a >= dates.length - 1) {
            setPlay(false);
            return a;
          }
          return a + 1;
        }),
      1700,
    );
    return () => clearInterval(i);
  }, [play, dates.length]);
  const list = useMemo(
    () =>
      (claims.data?.claims || [])
        .filter(
          (c) =>
            (!only || c.status === only) &&
            (!q.trim() ||
              `${c.id} ${c.name.en} ${c.name.mr} ${c.name.hi}`.toLowerCase().includes(q.trim().toLowerCase())),
        )
        .sort((a, b) => fresh(b) - fresh(a) || (fresh(a) && b.created_at.localeCompare(a.created_at)) || 0),
    [claims.data, only, q],
  );
  const farmers = useMemo(() => (folk.data?.people || []).filter((x) => x.kind === 'farmer'), [folk.data]),
    byField = useMemo(() => {
      const m = new Map();
      // a field can have two claims, so the person whose claim is on the map wins
      farmers.forEach((x) => x.parcel && (!m.has(x.parcel) || x.claim) && m.set(x.parcel, x));
      return m;
    }, [farmers]);
  const shown = useMemo(
    () =>
      parcels.data && {
        ...parcels.data,
        features: parcels.data.features.map((f) => {
          const q = { ...f.properties },
            x = byField.get(q.parcel);
          if (only && q.status !== only) Object.assign(q, { claim: null, status: 'none' });
          if (group && (!x || groupOf(x) !== group)) Object.assign(q, { claim: null, status: 'none' });
          const hide = group && (!x || groupOf(x) !== group);
          if (!hide) {
            if (paint === 'water' && q.wet != null) q.color = wetTone(q.wet);
            if (paint === 'people' && x) q.color = GROUPS[groupOf(x)].color;
            if (paint === 'crop' && q.crop) q.color = CROP_TONE[q.crop] || CROP_TONE.other;
          }
          if (tallBy === 'water') q.tall = hide ? 0 : Math.round((q.wet || 0) * 130);
          if (tallBy === 'fall') q.tall = hide || !(q.fall > 0.03) ? 0 : Math.round(q.fall * 260);
          return { ...f, properties: q };
        }),
      },
    [parcels.data, only, paint, tallBy, group, byField],
  );
  /** A tap on a field shows its person. A second tap, or the button, opens the claim. */
  const tapField = (f) => {
    const x = byField.get(f.parcel);
    if (x) setPicked(x);
    else if (f.claim) look(f.claim);
    else setPicked(null);
  };
  const choose = (x) => {
    setPicked(x);
    setOver(null);
  };
  const colour = (k) => {
    setPaint(k);
    if (k !== 'people') setGroup(null);
  };
  const showGroup = (g) => {
    setGroup(g);
    setOnly(null);
    setPicked(null);
    if (g) setPaint('people');
  };
  const waiting = me.area?.waiting;
  const BASE = {
    before: [topLayer(me.area?.scene, 'before'), t('Before', 'आधी')],
    ...(!waiting && { after: [topLayer(me.area?.scene), t('After', 'नंतर')] }),
    ...(!waiting && sc.crop_after && { green: [`green_${sc.crop_after}.jpg`, t('Greenness', 'हिरवेपणा')] }),
    ...(sc.land && { land: ['landuse.png', t('Land use', 'जमीन वापर')] }),
  };
  const now = dates[at];
  return (
    <div className="home">
      <Side label={t('Claims', 'दावे')}>
        <header>
          <h1>{p(me.area?.name)}</h1>
          {me.area?.events?.length > 1 ? <Events /> : <p>{p(me.area?.event?.name)}</p>}
        </header>
        <div className="sidetabs" role="tablist" aria-label={t('What to show', 'काय दाखवायचे', 'क्या दिखाना है')}>
          {[
            ['claims', FileText, t('Claims', 'दावे'), claims.data?.n],
            ['people', Users, t('People', 'माणसे', 'लोग'), folk.data?.stats.farmers],
            ['village', LayoutGrid, t('Village', 'गाव'), null],
          ].map(([k, Icon, n, c]) => (
            <button
              type="button"
              role="tab"
              key={k}
              aria-selected={tab === k}
              onClick={() => {
                setTab(k);
                colour(k === 'claims' ? 'status' : 'people');
                if (k === 'claims') setGroup(null);
                else setOnly(null);
              }}
            >
              <Icon size={17} aria-hidden />
              {n}
              {c != null && <b>{c}</b>}
            </button>
          ))}
        </div>
        {tab !== 'claims' && <Problem error={folk.error} />}
        {tab !== 'claims' && folk.loading && <Wait>{t('Reading the village', 'गाव वाचत आहे', 'गाँव पढ़ रहे हैं')}</Wait>}
        {tab === 'people' && folk.data && (
          <PeopleList people={farmers} only={group} onOnly={showGroup} onPick={choose} picked={picked?.id} />
        )}
        {tab === 'village' && folk.data && (
          <Overview
            d={folk.data}
            officials={folk.data.people.filter((x) => x.kind !== 'farmer')}
            onMissed={() => {
              setTab('people');
              showGroup('missed');
            }}
          >
            <VillageGrid people={farmers} only={group} onOnly={showGroup} onPick={choose} picked={picked?.id} />
          </Overview>
        )}
        {tab === 'claims' && (
          <>
            <div className="counts" data-g="count" role="group" aria-label={t('Filter by status', 'स्थितीनुसार निवडा')}>
              {statusOrder
                .slice()
                .reverse()
                .map((s) => (
                  <button
                    type="button"
                    key={s}
                    className={`is-${s}`}
                    aria-pressed={only === s}
                    onClick={() => setOnly(only === s ? null : s)}
                  >
                    <b>
                      <Count to={claims.data?.count[s] ?? 0} />
                    </b>
                    <span>{p(STATUS[s])}</span>
                  </button>
                ))}
            </div>
            <label className="search">
              <Search size={17} aria-hidden />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('Search by name or number', 'नाव किंवा क्रमांकाने शोधा')}
                aria-label={t('Search claims', 'दावे शोधा')}
              />
            </label>
            <Problem error={claims.error || parcels.error || line.error} />
            {claims.loading && <Wait>{t('Reading claims', 'दावे वाचत आहे')}</Wait>}
            <ol className="claims" data-g="list">
              {list.map((c) => (
                <li key={c.id}>
                  <button type="button" className={fresh(c) ? 'fresh' : ''} onClick={() => look(c.id)}>
                    <span className="l1">
                      <b>
                        {p(c.name)}
                        {fresh(c) && !c.decision && <em>{t('New', 'नवीन')}</em>}
                      </b>
                      <Status s={c.status} />
                    </span>
                    <span className="l2">
                      <span>
                        {c.id}, {p(c.crop_name)}
                      </span>
                      {c.decision && <b className={`done is-${c.decision.outcome}`}>{p(c.decision.outcome_name)}</b>}
                      {!c.decision && c.checks.length > 0 && (
                        <b>
                          {t(`${c.checks.length} to check`, `तपासायचे ${c.checks.length}`, `जाँचने को ${c.checks.length}`)}
                        </b>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            {claims.data?.n === 0 && (
              <div className="none-yet">
                <b>{t('No claims here yet', 'येथे अजून दावे नाहीत')}</b>
                <p>
                  {t(
                    'A farmer can choose this village on a phone, or you can enter a paper form.',
                    'शेतकरी फोनवर हे गाव निवडू शकतो, किंवा तुम्ही कागदी अर्ज भरू शकता.',
                  )}
                </p>
                <button type="button" className="btn main" onClick={() => nav('/officer/new')}>
                  {t('Enter a paper form', 'कागदी अर्ज भरा')}
                </button>
              </div>
            )}
            {claims.data?.n > 0 && !list.length && (
              <p className="empty">
                <ListFilter size={18} aria-hidden />
                {t('No claim matches. Clear the filter or the search.', 'एकही दावा जुळत नाही. निवड किंवा शोध काढून टाका.')}
              </p>
            )}
          </>
        )}
      </Side>
      <div className="stage" data-g="map">
        {!line.data ? (
          <Wait>{t('Opening the map', 'नकाशा उघडत आहे')}</Wait>
        ) : (
          <VillageMap
            scene={me.area?.scene}
            parcels={shown}
            base={(BASE[base] || BASE.after || BASE.before)[0]}
            waterDates={dates.slice(1).map((d) => d.date)}
            water={base === 'land' ? null : now?.date}
            three={three}
            onPick={tapField}
            onHover={(f, at) => setOver(f && at && byField.get(f.parcel) ? { x: byField.get(f.parcel), at } : null)}
            selected={picked?.parcel}
            focus={picked?.centre}
            cover={[75.7252, 17.742]}
            edge={me.area?.edge}
            intro={at === 0}
          >
            <Fold
              name="map"
              className="mappanel"
              data-g="layers"
              Icon={Layers}
              title={t('Map view', 'नकाशा दृश्य', 'नक्शा')}
              note={(BASE[base] || BASE.before)[1]}
            >
              <div className="seg" role="group" aria-label={t('Picture', 'चित्र')}>
                {Object.entries(BASE).map(([k, [, n]]) => (
                  <button type="button" key={k} aria-pressed={base === k} onClick={() => setBase(k)}>
                    {n}
                  </button>
                ))}
              </div>
              <label>
                <span>{t('Colour shows', 'रंग दाखवतो', 'रंग दिखाता है')}</span>
                <select value={paint} onChange={(e) => colour(e.target.value)}>
                  <option value="status">{t('Claim status', 'दाव्याची स्थिती', 'दावे की स्थिति')}</option>
                  <option value="people">{t('Who has claimed', 'कोणी दावा केला', 'किसने दावा किया')}</option>
                  {!me.area?.waiting && (
                    <option value="water">{t('Water on the field', 'शेतातील पाणी', 'खेत में पानी')}</option>
                  )}
                  <option value="crop">{t('Crop', 'पीक')}</option>
                </select>
              </label>
              {three && !me.area?.waiting && (
                <label>
                  <span>{t('Height shows', 'उंची दाखवते', 'ऊँचाई दिखाती है')}</span>
                  <select value={tallBy} onChange={(e) => setTallBy(e.target.value)}>
                    <option value="strength">{t('Strength of evidence', 'पुराव्याची ताकद')}</option>
                    <option value="water">{t('Water on the field', 'शेतातील पाणी', 'खेत में पानी')}</option>
                    <option value="fall">{t('Greenness lost', 'गेलेला हिरवेपणा', 'खोई हरियाली')}</option>
                  </select>
                </label>
              )}
              <ul className="keylist" aria-label={t('What the colours mean', 'रंगांचा अर्थ', 'रंगों का मतलब')}>
                {paint === 'status' &&
                  Object.entries(STATUS).map(([k, x]) => (
                    <li key={k}>
                      <i style={{ background: x.color }}>
                        <x.Icon size={11} strokeWidth={3.4} aria-hidden />
                      </i>
                      {p(x)}
                    </li>
                  ))}
                {paint === 'people' &&
                  Object.entries(GROUPS).map(([k, x]) => (
                    <li key={k}>
                      <i style={{ background: x.color }}>
                        {x.Icon && <x.Icon size={11} strokeWidth={3.4} aria-hidden />}
                      </i>
                      {p(x)}
                    </li>
                  ))}
                {paint === 'water' &&
                  [
                    ['#F0DFB2', t('Dry', 'कोरडे', 'सूखा')],
                    ['#BFDDE8', t('10 to 50%', '10 ते 50%', '10 से 50%')],
                    ['#3FA3C4', t('50 to 90%', '50 ते 90%', '50 से 90%')],
                    ['#17468A', t('Over 90%', '90% पेक्षा जास्त', '90% से ज़्यादा')],
                  ].map(([c, n]) => (
                    <li key={c}>
                      <i style={{ background: c }} />
                      {n}
                    </li>
                  ))}
                {paint === 'crop' &&
                  (folk.data?.crops || []).map((c) => (
                    <li key={c.key}>
                      <i style={{ background: CROP_TONE[c.key] || CROP_TONE.other }} />
                      <CropArt id={c.key} size={18} />
                      {t(...(CROPS[c.key] || CROPS.other))}
                    </li>
                  ))}
              </ul>
              <button type="button" className="threed" aria-pressed={three} onClick={() => setThree(!three)}>
                <Box size={18} aria-hidden />
                3D
              </button>
            </Fold>
            {over && over.x.id !== picked?.id && (
              <PersonCard
                small
                x={over.x}
                style={{
                  left: `min(${Math.round(over.at.x) + 18}px, calc(100% - 290px))`,
                  top: `min(${Math.round(over.at.y) + 14}px, calc(100% - 230px))`,
                }}
              />
            )}
            {picked && (
              <PersonCard
                x={picked}
                onClose={() => setPicked(null)}
                onOpen={look}
                onNew={(x) => nav(`/officer/new?person=${encodeURIComponent(x.id)}`)}
              />
            )}
            {me.area?.waiting && (
              <div className="skywait" role="status">
                <Satellite size={24} aria-hidden />
                <div>
                  <b>{t('Waiting for the satellite', 'उपग्रहाची वाट पाहत आहे', 'उपग्रह का इंतज़ार है')}</b>
                  <p>
                    {t(
                      'This picture is from before the disaster. Claims can be taken now. They are measured by themselves when the new picture comes.',
                      'हे चित्र आपत्तीच्या आधीचे आहे. दावे आता घेता येतात. नवीन चित्र आल्यावर ते आपोआप मोजले जातात.',
                      'यह तस्वीर आपदा से पहले की है। दावे अभी लिए जा सकते हैं। नई तस्वीर आने पर वे अपने आप मापे जाते हैं।',
                    )}
                  </p>
                </div>
              </div>
            )}
            {base === 'land' && (
              <p className="legend3d">
                {t(
                  'ISRO Bhuvan land use, 2015-16: yellow is crop land, blue is river, dark red is houses.',
                  'इस्रो भुवन जमीन वापर, 2015-16: पिवळा पिकाखालील जमीन, निळा नदी, गडद लाल घरे.',
                )}
              </p>
            )}
            {now && base !== 'land' && (
              <div className={days ? 'timebar' : 'timebar shut'} data-g="time">
                <button
                  type="button"
                  className="play"
                  onClick={() => {
                    if (!play && at >= dates.length - 1) setAt(0);
                    setPlay(!play);
                  }}
                  aria-label={play ? t('Pause', 'थांबवा') : t('Play the flood', 'पूर दाखवा')}
                >
                  {play ? <Pause size={20} /> : <Play size={20} />}
                </button>
                <div className="tickbox" inert={!days}>
                  <div className="ticks">
                    {dates.map((d, i) => (
                      <button
                        type="button"
                        key={d.date}
                        aria-pressed={i === at}
                        onClick={() => {
                          setPlay(false);
                          setAt(i);
                        }}
                      >
                        <i />
                        <span>{day(d.date)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <p aria-live="polite">
                  <b>{Math.round(now.wet * 100)}%</b>
                  {!days && <span>{day(now.date)}</span>}
                  {t('newly under water', 'नव्याने पाण्याखाली')}
                </p>
                <button
                  type="button"
                  className="icon"
                  aria-expanded={days}
                  aria-label={
                    days
                      ? t('Hide the dates', 'तारखा लपवा', 'तारीखें छिपाएँ')
                      : t('Show the dates', 'तारखा दाखवा', 'तारीखें दिखाएँ')
                  }
                  onClick={() => {
                    setDays(!days);
                    keep.set('dz-days', days ? '0' : '1');
                  }}
                >
                  {days ? <ChevronsLeft size={20} /> : <ChevronsRight size={20} />}
                </button>
              </div>
            )}
            <small className="credit" lang={lang}>
              {t(
                'Contains modified Copernicus Sentinel data. Made-up parcels.',
                'Copernicus Sentinel माहितीवर आधारित. काल्पनिक शेते.',
              )}
            </small>
          </VillageMap>
        )}
      </div>
    </div>
  );
}
