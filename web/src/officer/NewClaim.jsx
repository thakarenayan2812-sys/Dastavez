// Paper first: the scan stays on the left, the officer types on the right.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  FileCheck2,
  FilePlus2,
  FileText,
  PencilRuler,
  Printer,
  RotateCcw,
  ScanText,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import Lines from '../Lines.jsx';
import { call, post, saveBlob, useApi } from '../lib/api.js';
import { areaHa, topLayer } from '../lib/geo.js';
import { newId } from '../lib/outbox.js';
import { LANGS, useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { useGuide } from '../Panu.jsx';
import { CropArt, CROPS } from '../crops.jsx';
import { Btn, Choice, Field, Input, Problem, Status, Tick, useAct, Wait } from '../ui.jsx';
import Fold from '../Fold.jsx';
import { DOCS, MARKS } from './words.js';
import PhotoCheck, { TEAMS } from '../PhotoCheck.jsx';
import Figure from '../figures/Figure.jsx';
import farmer from '../figures/farmer.js';
import { ANSWER, SEASON } from './Claim.jsx';

const VillageMap = lazy(() => import('../VillageMap.jsx'));
const ROLES = {
  neighbour1: ['Neighbour 1', 'शेजारी 1'],
  neighbour2: ['Neighbour 2', 'शेजारी 2'],
  official: ['Village official', 'ग्राम अधिकारी'],
};
const STEPS = [
  {
    at: '[data-g="forms"]',
    say: {
      en: 'Print blank forms here in Marathi, Hindi or English. Each has its own number and a self declaration page.',
      mr: 'कोरे अर्ज येथे मराठी, हिंदी किंवा इंग्रजीत छापा. प्रत्येकावर वेगळा क्रमांक आणि स्वयंघोषणेचे पान असते.',
    },
  },
  {
    at: '[data-g="scan"]',
    say: {
      en: 'Add a photo of the filled form. It stays beside you while you type, so mistakes are easy to see.',
      mr: 'भरलेल्या अर्जाचा फोटो जोडा. टाइप करताना तो शेजारी राहतो, त्यामुळे चूक लगेच दिसते.',
    },
  },
  {
    at: '[data-g="typed"]',
    say: {
      en: 'Type exactly what the farmer wrote. If something is empty on the paper, leave it empty here.',
      mr: 'शेतकऱ्याने जे लिहिले आहे तेच टाइप करा. कागदावर काही रिकामे असल्यास येथेही रिकामे ठेवा.',
    },
  },
  {
    at: '[data-g="where"]',
    say: {
      en: 'Tap the field on the map. If it is not there, draw its edge.',
      mr: 'नकाशावर शेतावर टॅप करा. ते नसेल तर त्याची कड काढा.',
    },
  },
  {
    at: '[data-g="docs"]',
    say: {
      en: 'Add each paper and say what you found when you checked it. No papers is also fine.',
      mr: 'प्रत्येक कागद जोडा आणि तपासल्यावर काय आढळले ते सांगा. कागद नसले तरी चालते.',
    },
  },
  {
    at: '[data-g="slips"]',
    say: {
      en: 'Enter each witness slip. Leave it empty if that person has not answered.',
      mr: 'प्रत्येक साक्षीदाराची चिठ्ठी भरा. त्या व्यक्तीने उत्तर दिले नसल्यास रिकामे सोडा.',
    },
  },
];

export default function NewClaim() {
  const { t, p, lang } = useLang(),
    { me } = useMe(),
    [qs] = useSearchParams(),
    act = useAct(),
    forms = useApi('/paper/forms'),
    parcels = useApi('/parcels');
  const blank = {
    form_no: qs.get('form') || '',
    name: '',
    name_mr: '',
    mobile: '',
    crop: '',
    season: me.area.event.season,
    agreed: false,
    declared: false,
    thumbprint: false,
  };
  // coming from the village map: this person's name, mobile, crop and field are filled in already
  const asked = qs.get('person'),
    folk = useApi(asked ? '/village/people' : null);
  useEffect(() => {
    const x = folk.data?.people.find((q) => String(q.id) === asked);
    if (!x) return;
    setV((o) => ({
      ...o,
      name: x.name.en,
      name_mr: x.name.mr,
      mobile: x.mobile || '',
      crop: x.home?.crop || '',
    }));
    if (x.parcel) setParcel(x.parcel);
  }, [folk.data, asked]);
  const [v, setV] = useState(blank),
    [scans, setScans] = useState([]),
    [see, setSee] = useState(0),
    [docs, setDocs] = useState([]),
    [photo, setPhoto] = useState(null),
    [gov, setGov] = useState(null),
    [team, setTeam] = useState('panchnama'),
    [paperLang, setPaperLang] = useState(lang),
    [parcel, setParcel] = useState(null),
    [draw, setDraw] = useState(null),
    [wit, setWit] = useState({}),
    [done, setDone] = useState(null),
    [step, setStep] = useState('');
  const t0 = useRef(null),
    touch = () => {
      t0.current ??= Date.now();
    },
    set = (k) => (x) => {
      touch();
      setV((o) => ({ ...o, [k]: x }));
    };
  useGuide(
    'new',
    {
      en: 'A farmer brought a paper form? Let us enter it together. The paper stays the original.',
      mr: 'शेतकरी कागदी अर्ज घेऊन आला? चला एकत्र भरूया. कागद हाच मूळ पुरावा राहतो.',
    },
    STEPS,
  );
  useEffect(() => () => [...scans, ...docs].forEach((s) => URL.revokeObjectURL(s.url)), []);
  const file = (f) => ({ id: newId(), f, url: URL.createObjectURL(f), pdf: f.type === 'application/pdf' });
  const all = [
      ...scans.map((s, i) => ({ ...s, name: t(`Form, page ${i + 1}`, `अर्ज, पान ${i + 1}`, `फ़ॉर्म, पन्ना ${i + 1}`) })),
      ...docs.map((d) => ({ ...d, name: p(DOCS[d.type]) })),
    ],
    now = all[Math.min(see, all.length - 1)];
  const free = (forms.data || []).filter((f) => !f.claim),
    used = v.form_no && forms.data?.find((f) => f.no === v.form_no)?.claim;
  const spot = useMemo(
    () =>
      parcels.data && {
        ...parcels.data,
        features: parcels.data.features.map((f) => ({ ...f, properties: { ...f.properties, status: 'x' } })),
      },
    [parcels.data],
  );
  const needs = [
    [!v.form_no, t('Form number', 'अर्ज क्रमांक')],
    [!v.agreed, t('Consent tick', 'संमतीची खूण')],
    [!v.declared, t('Self declaration', 'स्वयंघोषणापत्र')],
    [v.name.trim().length < 2, t('Name', 'नाव')],
    [v.mobile && !/^\d{10}$/.test(v.mobile), t('Mobile with 10 digits', '10 अंकी मोबाईल')],
    [!v.crop, t('Crop', 'पीक')],
    [!parcel && !(draw?.length > 2), t('Field on the map', 'नकाशावरील शेत')],
    [
      Object.values(wit).some((w) => started(w) && !whole(w)),
      t('Complete each witness slip you started', 'सुरू केलेली प्रत्येक साक्षीदार चिठ्ठी पूर्ण करा'),
    ],
  ]
    .filter(([x]) => x)
    .map(([, n]) => n);

  const print = (n) =>
    act.run('forms', async () => {
      const r = await post('/paper/forms', { count: n, lang: paperLang });
      await forms.reload();
      for (const no of r.forms) saveBlob(await call(`/paper/forms/${no}.pdf`), `${no}.pdf`);
      if (!v.form_no) set('form_no')(r.forms[0]);
    });
  const save = () =>
    act.run('save', async () => {
      const w = Object.fromEntries(
          Object.entries(wit)
            .filter(([, x]) => whole(x) && !x.passed)
            .map(([k, { flood, damage, grower, unsure, agreed }]) => [
              k,
              { flood, damage, agreed, grower_name: unsure ? null : grower.trim() },
            ]),
        ),
        secs = t0.current ? Math.round((Date.now() - t0.current) / 1000) : null;
      let id = done?.id;
      if (!id) {
        setStep(t('Saving the answers', 'उत्तरे जतन करत आहे'));
        id = (
          await post('/paper/claims', {
            ...v,
            name: v.name.trim(),
            lang,
            parcel_id: parcel,
            ring: parcel ? null : draw,
            witnesses: w,
            seconds: secs,
          })
        ).id;
        setDone({ id, partial: true });
      }
      const send = async (f, x) => {
        const b = new FormData();
        Object.entries(x).forEach(([k, y]) => b.append(k, y));
        b.append('file', f);
        await call(`/claims/${id}/evidence`, { form: b });
      };
      for (const s of scans.filter((x) => !x.sent)) {
        setStep(t('Saving the scans', 'प्रती जतन करत आहे'));
        await send(s.f, { kind: 'form', client_id: s.id });
        s.sent = true;
      }
      for (const d of docs.filter((x) => !x.sent)) {
        setStep(t('Saving the papers', 'कागद जतन करत आहे'));
        await send(d.f, { kind: 'paper', doc_type: d.type, mark: d.mark, client_id: d.id });
        d.sent = true;
      }
      if (photo && !photo.sent) {
        setStep(t('Saving the photo', 'फोटो जतन करत आहे'));
        await send(photo.f, { kind: 'photo', client_id: photo.id });
        photo.sent = true;
      }
      if (gov && !gov.sent) {
        setStep(t('Saving the photo', 'फोटो जतन करत आहे'));
        await send(gov.f, { kind: 'photo', origin: 'official', office: TEAMS[team].en, client_id: gov.id });
        gov.sent = true;
      }
      setStep(t('Checking the evidence', 'पुरावा तपासत आहे'));
      setDone({ id, d: await call(`/claims/${id}`), secs });
      window.scrollTo(0, 0);
    });
  const read = (i) =>
    act.run('read', async () => {
      /* saved papers can be read on the claim page */ setSee(scans.length + i);
    });

  if (done?.d)
    return (
      <div className="page narrow finish">
        <Check size={44} aria-hidden />
        <h1>{t(`${done.id} is saved`, `${done.id} जतन झाला`, `${done.id} सेव हो गया`)}</h1>
        <p className="lead">
          {t(
            'The satellite pictures were checked for this field. The evidence status is',
            'या शेतासाठी उपग्रह चित्रे तपासली. पुराव्याची स्थिती',
          )}{' '}
          <Status s={done.d.status} />
        </p>
        {done.secs && (
          <p>
            {t(
              `Typing took ${Math.floor(done.secs / 60)} min ${done.secs % 60} s.`,
              `भरायला ${Math.floor(done.secs / 60)} मिनिटे ${done.secs % 60} सेकंद लागले.`,
              `भरने में ${Math.floor(done.secs / 60)} मिनट ${done.secs % 60} सेकंड लगे।`,
            )}
          </p>
        )}
        <div className="row center">
          <Btn
            kind="main"
            Icon={Printer}
            busy={act.busy === 'rec'}
            onClick={() =>
              act.run('rec', async () =>
                saveBlob(await post(`/claims/${done.id}/receipt`, { lang }), `${done.id}_receipt.pdf`),
              )
            }
          >
            {t("Print the farmer's receipt", 'शेतकऱ्याची पावती छापा')}
          </Btn>
          <Link className="btn quiet" to={`/officer/claims/${done.id}`}>
            <FileText size={18} aria-hidden />
            <span>{t('Open the claim', 'दावा उघडा')}</span>
          </Link>
          <Btn
            Icon={RotateCcw}
            onClick={() => {
              setV({ ...blank, form_no: '' });
              setScans([]);
              setDocs([]);
              setPhoto(null);
              setGov(null);
              setParcel(null);
              setDraw(null);
              setWit({});
              setDone(null);
              t0.current = null;
              forms.reload();
            }}
          >
            {t('Enter another form', 'दुसरा अर्ज भरा')}
          </Btn>
        </div>
        <Problem error={act.error} />
      </div>
    );
  return (
    <div className="page entry">
      <header className="page-head">
        <Lines on="rail" />
        <div>
          <h1>{t('Enter a paper form', 'कागदी अर्ज भरा')}</h1>
          <p>
            {t(
              'The farmer fills the paper. You check it and type it here.',
              'शेतकरी कागद भरतो. तुम्ही तपासून येथे टाइप करता.',
            )}
          </p>
          <p className="from-event">{p(me.area.event.name)}</p>
        </div>
        <Figure of={farmer} className="head-who" enter="rise" />
        <div className="row" data-g="forms">
          <div className="seg" role="group" aria-label={t('Language of the paper', 'कागदाची भाषा')}>
            {LANGS.map(([k, n]) => (
              <button type="button" key={k} lang={k} aria-pressed={paperLang === k} onClick={() => setPaperLang(k)}>
                {n}
              </button>
            ))}
          </div>
          <Btn Icon={Printer} busy={act.busy === 'forms'} onClick={() => print(1)}>
            {t('Print a blank form', 'कोरा अर्ज छापा')}
          </Btn>
          <Btn Icon={FilePlus2} disabled={act.busy === 'forms'} onClick={() => print(5)}>
            {t('Print 5', '5 छापा')}
          </Btn>
        </div>
      </header>
      <div className="entry-grid">
        <section className="scan" data-g="scan" aria-label={t('Paper', 'कागद')}>
          <div className="tabs">
            {all.map((s, i) => (
              <button type="button" key={s.id} aria-pressed={s.id === now?.id} onClick={() => setSee(i)}>
                {s.name}
              </button>
            ))}
          </div>
          {now ? (
            now.pdf ? (
              <iframe src={now.url} title={now.name} />
            ) : (
              <img src={now.url} alt={now.name} />
            )
          ) : (
            <label
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                touch();
                setScans([...scans, ...[...e.dataTransfer.files].map(file)]);
              }}
            >
              <Upload size={34} aria-hidden />
              <b>{t('Add the filled form', 'भरलेला अर्ज जोडा')}</b>
              <span>
                {t('A photo, a scan or a PDF. You can add every page.', 'फोटो, स्कॅन किंवा PDF. सर्व पाने जोडू शकता.')}
              </span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => {
                  touch();
                  setScans([...scans, ...[...e.target.files].map(file)]);
                }}
              />
            </label>
          )}
          {now && (
            <label className="btn quiet">
              <Upload size={18} aria-hidden />
              <span>{t('Add another page', 'आणखी पान जोडा')}</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => setScans([...scans, ...[...e.target.files].map(file)])}
              />
            </label>
          )}
        </section>

        <div className="typed">
          <section data-g="typed">
            <h2>{t('Farmer and consent', 'शेतकरी आणि संमती')}</h2>
            <Field
              label={t('Form number', 'अर्ज क्रमांक')}
              hint={
                used
                  ? t(`Already entered as ${used}`, `आधीच ${used} म्हणून भरला आहे`, `पहले ही ${used} के नाम से भरा है`)
                  : t('Printed at the top of the form', 'अर्जाच्या वर छापलेला असतो')
              }
            >
              {(id) => (
                <>
                  <input
                    id={id}
                    list="forms"
                    value={v.form_no}
                    onChange={(e) => set('form_no')(e.target.value.toUpperCase())}
                    placeholder="F-0002"
                  />
                  <datalist id="forms">
                    {free.map((f) => (
                      <option key={f.no} value={f.no} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
            <Tick checked={v.agreed} onChange={set('agreed')}>
              {t('The consent box on the paper is ticked', 'कागदावर संमतीच्या चौकटीत खूण आहे')}
            </Tick>
            <Tick checked={v.declared} onChange={set('declared')}>
              {t(
                'On the self declaration page, "Yes, I am ready to share it" is ticked',
                'स्वयंघोषणेच्या पानावर "हो, मी ती देण्यास तयार आहे" यावर खूण आहे',
              )}
            </Tick>
            <Tick checked={v.thumbprint} onChange={set('thumbprint')}>
              {t("The farmer's thumbprint is on the paper", 'कागदावर शेतकऱ्याचा अंगठा आहे')}
            </Tick>
            <div className="cols">
              <Input
                label={t('Full name', 'पूर्ण नाव')}
                value={v.name}
                onChange={set('name')}
                maxLength="80"
                autoComplete="off"
              />
              <Input
                label={t('Name in Marathi, if written', 'नाव मराठीत, लिहिले असल्यास')}
                lang="mr"
                value={v.name_mr}
                onChange={set('name_mr')}
                maxLength="80"
                autoComplete="off"
              />
            </div>
            <div className="cols">
              <Input
                label={t('Mobile number', 'मोबाईल नंबर')}
                hint={t('Leave empty if there is none', 'नसेल तर रिकामे ठेवा')}
                value={v.mobile}
                onChange={(x) => set('mobile')(x.replace(/\D/g, '').slice(0, 10))}
                inputMode="numeric"
                autoComplete="off"
              />
              <Field label={t('Season', 'हंगाम')}>
                {(id) => (
                  <select id={id} value={v.season} onChange={(e) => set('season')(e.target.value)}>
                    {Object.entries({ [me.area.event.season]: me.area.event.season_name, ...SEASON }).map(([k, n]) => (
                      <option key={k} value={k}>
                        {p(n)}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
          </section>
          <section>
            <Choice
              className="crops"
              label={t('Which crop was in the field?', 'शेतात कोणते पीक होते?')}
              value={v.crop}
              onChange={set('crop')}
              options={Object.entries(CROPS).map(([k, [en, mr]]) => ({
                value: k,
                label: t(en, mr),
                icon: <CropArt id={k} size={40} />,
              }))}
            />
          </section>
          <Fold
            name="nc-where"
            data-g="where"
            open
            title={t('Field on the map', 'नकाशावरील शेत')}
            note={(parcel || draw?.length > 2) && <Check size={18} aria-label={t('Complete', 'पूर्ण')} />}
          >
            <div className="mini">
              <Suspense fallback={<Wait>{t('Opening the map', 'नकाशा उघडत आहे')}</Wait>}>
                <VillageMap
                  scene={me.area.scene}
                  base={topLayer(me.area.scene)}
                  edge={me.area.edge}
                  plain
                  parcels={spot}
                  selected={parcel}
                  onPick={(f) => {
                    touch();
                    setParcel(f.parcel === parcel ? null : f.parcel);
                    setDraw(null);
                  }}
                  draw={draw}
                  onDraw={(c) => setDraw([...(draw || []), c])}
                  padding={16}
                />
              </Suspense>
            </div>
            <div className="row">
              {parcel ? (
                <p className="ok">
                  <Check size={18} aria-hidden />
                  {t('Field chosen', 'शेत निवडले')}, {spot?.features.find((f) => f.id === parcel)?.properties.area_ha}{' '}
                  {t('ha', 'हेक्टर')}
                </p>
              ) : draw ? (
                <p>
                  {t(
                    `Tap each corner. ${draw.length} so far`,
                    `प्रत्येक कोपऱ्यावर टॅप करा. आतापर्यंत ${draw.length}`,
                    `हर कोने पर टैप करें। अब तक ${draw.length}`,
                  )}
                  {draw.length > 2 && `, ${areaHa(draw).toFixed(2)} ${t('ha', 'हेक्टर')}`}
                </p>
              ) : (
                <p>{t('Tap the field the farmer marked.', 'शेतकऱ्याने खूण केलेल्या शेतावर टॅप करा.')}</p>
              )}
              {draw ? (
                <>
                  <Btn Icon={Undo2} disabled={!draw.length} onClick={() => setDraw(draw.slice(0, -1))}>
                    {t('Undo corner', 'कोपरा काढा')}
                  </Btn>
                  <Btn onClick={() => setDraw(null)}>{t('Stop drawing', 'काढणे थांबवा')}</Btn>
                </>
              ) : (
                <Btn
                  Icon={PencilRuler}
                  onClick={() => {
                    touch();
                    setParcel(null);
                    setDraw([]);
                  }}
                >
                  {t('Draw the edge instead', 'त्याऐवजी कड काढा')}
                </Btn>
              )}
            </div>
          </Fold>
          <Fold
            name="nc-docs"
            data-g="docs"
            title={t('Papers and photos', 'कागद आणि फोटो', 'कागज़ और फ़ोटो')}
            note={docs.length + !!photo + !!gov || t('If there are any', 'असल्यास', 'अगर हों')}
          >
            {docs.map((d, i) => (
              <div className="doc" key={d.id}>
                <button type="button" className="link" onClick={() => read(i)}>
                  <ScanText size={18} aria-hidden />
                  {d.f.name.slice(0, 34)}
                </button>
                <select
                  aria-label={t('Kind of paper', 'कागदाचा प्रकार')}
                  value={d.type}
                  onChange={(e) => setDocs(docs.map((x) => (x === d ? { ...d, type: e.target.value } : x)))}
                >
                  {Object.entries(DOCS).map(([k, n]) => (
                    <option key={k} value={k}>
                      {p(n)}
                    </option>
                  ))}
                </select>
                <select
                  className={`mark ${d.mark}`}
                  aria-label={t('Your check', 'तुमची तपासणी')}
                  value={d.mark}
                  onChange={(e) => setDocs(docs.map((x) => (x === d ? { ...d, mark: e.target.value } : x)))}
                >
                  {Object.entries(MARKS).map(([k, n]) => (
                    <option key={k} value={k}>
                      {p(n)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="icon"
                  aria-label={t('Remove', 'काढा')}
                  onClick={() => setDocs(docs.filter((x) => x !== d))}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
            <label className="btn quiet">
              <Upload size={18} aria-hidden />
              <span>{t('Add a paper', 'कागद जोडा')}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => {
                  touch();
                  if (e.target.files[0]) {
                    setDocs([...docs, { ...file(e.target.files[0]), type: 'seed_bill', mark: 'waiting' }]);
                    setSee(scans.length + docs.length);
                  }
                  e.target.value = '';
                }}
              />
            </label>
            <label className="btn quiet">
              <Upload size={18} aria-hidden />
              <span>{photo ? photo.f.name.slice(0, 24) : t('Add a photo of the field', 'शेताचा फोटो जोडा')}</span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => {
                  touch();
                  if (e.target.files[0]) setPhoto(file(e.target.files[0]));
                }}
              />
            </label>
            {photo && <PhotoCheck file={photo.f} parcel={parcel} ring={draw} />}
            <div className="official">
              <h3>{t('Photo from an official source', 'अधिकृत स्रोताचा फोटो')}</h3>
              <p>
                {t(
                  'A photo with location from a government team. It is compared with the field at once.',
                  'सरकारी पथकाचा स्थानासह फोटो. तो लगेच शेताशी जुळवून पाहिला जातो.',
                )}
              </p>
              <div className="row">
                <select
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  aria-label={t('Who took the official photo', 'अधिकृत फोटो कोणी काढला')}
                >
                  {Object.entries(TEAMS).map(([k, x]) => (
                    <option key={k} value={k}>
                      {p(x)}
                    </option>
                  ))}
                </select>
                <label className="btn quiet">
                  <Upload size={18} aria-hidden />
                  <span>{gov ? gov.f.name.slice(0, 24) : t('Add an official photo', 'अधिकृत फोटो जोडा')}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={(e) => {
                      touch();
                      if (e.target.files[0]) setGov(file(e.target.files[0]));
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {gov && <PhotoCheck file={gov.f} parcel={parcel} ring={draw} />}
            </div>
            {!docs.length && (
              <p className="note">{t('No papers? That is allowed. Just continue.', 'कागद नाहीत? चालते. पुढे जा.')}</p>
            )}
          </Fold>
          <Fold
            name="nc-slips"
            data-g="slips"
            title={t('Witness slips', 'साक्षीदार चिठ्ठ्या')}
            note={Object.values(wit).filter(started).length || t('If there are any', 'असल्यास', 'अगर हों')}
          >
            {Object.entries(ROLES).map(([r, [en, mr]]) => (
              <Slip
                key={r}
                title={t(en, mr)}
                v={wit[r] || {}}
                set={(x) => {
                  touch();
                  setWit({ ...wit, [r]: x });
                }}
              />
            ))}
          </Fold>
          <section className="saver">
            <Problem error={act.error} />
            {act.error && done?.partial && (
              <p>
                {t(
                  `${done.id} is saved, but not all of its files. Press Finish saving, or add them later on the claim page.`,
                  `${done.id} जतन झाला, पण सर्व फाइल जतन झाल्या नाहीत. "जतन पूर्ण करा" दाबा किंवा नंतर दाव्याच्या पानावर जोडा.`,
                  `${done.id} सेव हो गया, पर उसकी सभी फ़ाइलें नहीं। "सेव करना पूरा करें" दबाएँ या बाद में दावे के पन्ने पर जोड़ें।`,
                )}
              </p>
            )}
            {!scans.length && !needs.length && (
              <p>
                {t(
                  'The filled form is not added yet. Add its photo or scan at the top, or later on the claim page.',
                  'भरलेला अर्ज अजून जोडलेला नाही. त्याचा फोटो किंवा प्रत वर जोडा, किंवा नंतर दाव्याच्या पानावर जोडा.',
                  'भरा हुआ फ़ॉर्म अभी जोड़ा नहीं गया है। उसकी फ़ोटो या प्रति ऊपर जोड़ें, या बाद में दावे के पन्ने पर।',
                )}
              </p>
            )}
            {needs.length > 0 && (
              <p>
                {t('Still needed', 'अजून आवश्यक')}: {needs.join(', ')}
              </p>
            )}
            <Btn
              kind="main big"
              Icon={FileCheck2}
              busy={act.busy === 'save'}
              disabled={needs.length > 0 || !!used}
              onClick={save}
            >
              {done?.partial
                ? t('Finish saving', 'जतन पूर्ण करा')
                : t('Save and check the evidence', 'जतन करा आणि पुरावा तपासा')}
            </Btn>
            {act.busy === 'save' && <p role="status">{step}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

const started = (w) => !!(w.flood || w.damage || w.grower || w.unsure || w.agreed || w.passed),
  // a slip ticked "I do not know this field" is finished, but it holds no answers
  whole = (w) => !!(w.passed || (w.flood && w.damage && (w.unsure || w.grower?.trim().length > 1) && w.agreed));
function Slip({ title, v, set }) {
  const { t, p } = useLang(),
    Q = [
      ['flood', t('Did flood water reach this field?', 'या शेतात पुराचे पाणी आले होते का?'), ['yes', 'no', 'unsure']],
      ['damage', t('Was the crop damaged?', 'पिकाचे नुकसान झाले का?'), ['yes', 'no', 'unsure']],
    ];
  const any = started(v);
  return (
    <details className="slip" open={!!any}>
      <summary>
        {title}
        {whole(v) ? (
          <Check size={18} aria-label={t('Complete', 'पूर्ण')} />
        ) : (
          <small>{any ? t('Not complete', 'अपूर्ण') : t('Empty', 'रिकामी')}</small>
        )}
      </summary>
      <Tick checked={!!v.passed} onChange={(x) => set(x ? { passed: true } : {})}>
        {t(
          '"I do not know this field" is ticked',
          '"मला हे शेत माहीत नाही" वर खूण आहे',
          '"मैं यह खेत नहीं जानता/जानती" पर निशान है',
        )}
      </Tick>
      {v.passed ? (
        <p className="note">
          {t(
            'This slip holds no answers. Ask someone else on the claim page.',
            'या चिठ्ठीत उत्तरे नाहीत. दाव्याच्या पानावरून दुसऱ्या कोणाला विचारा.',
            'इस पर्ची में जवाब नहीं हैं। दावे के पन्ने से किसी और से पूछें।',
          )}
        </p>
      ) : (
        <>
          {Q.map(([k, q, o]) => (
            <Choice
              key={k}
              label={`${title}: ${q}`}
              value={v[k]}
              onChange={(x) => set({ ...v, [k]: x })}
              options={o.map((a) => ({ value: a, label: p(ANSWER[a]) }))}
            />
          ))}
          <div className="cols slipname">
            <Input
              label={`${title}: ${t('Name written for who grew the crop', 'पीक घेणाऱ्याचे लिहिलेले नाव', 'फ़सल उगाने वाले का लिखा नाम')}`}
              hint={t(
                'Type it exactly as written, in any script.',
                'जसे लिहिले आहे तसेच टाइप करा, कोणत्याही लिपीत.',
                'जैसा लिखा है वैसा ही टाइप करें, किसी भी लिपि में।',
              )}
              value={v.grower || ''}
              disabled={!!v.unsure}
              maxLength="80"
              autoComplete="off"
              onChange={(x) => set({ ...v, grower: x })}
            />
            <Tick checked={!!v.unsure} onChange={(x) => set({ ...v, unsure: x, grower: x ? '' : v.grower })}>
              {t('"Not sure" is ticked', '"नक्की माहीत नाही" वर खूण आहे', '"पक्का पता नहीं" पर निशान है')}
            </Tick>
          </div>
          <Tick checked={!!v.agreed} onChange={(x) => set({ ...v, agreed: x })}>
            {t('Thumbprint or signature is on the slip', 'चिठ्ठीवर अंगठा किंवा सही आहे')}
          </Tick>
        </>
      )}
      {any && (
        <button type="button" className="link" onClick={() => set({})}>
          {t('Clear this slip', 'ही चिठ्ठी रिकामी करा')}
        </button>
      )}
    </details>
  );
}
