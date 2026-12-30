// The main officer's page: every opened village, its login, and a way to open any other village.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Marker } from 'maplibre-gl';
import { ArrowRight, Check, Copy, KeyRound, Plus, Satellite } from 'lucide-react';
import { openMap } from '../basemap.js';
import { ApiError, call, post, useApi, useLive } from '../lib/api.js';
import { boxOf } from '../lib/geo.js';
import { useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { useGuide } from '../Panu.jsx';
import { calm } from '../motion.jsx';
import { Btn, Dialog, Field, NoMap, Problem, useAct, Wait } from '../ui.jsx';
import { Side } from '../Fold.jsx';
import { SAY } from './Places.jsx';
import VillageFinder from './VillageFinder.jsx';

const STEPS = [
  {
    at: '[data-g="open"]',
    say: {
      en: 'These villages are open. Tap one to see its claims. The number shows how many claims it has.',
      mr: 'ही गावे सुरू आहेत. दावे पाहण्यासाठी एकावर टॅप करा. आकडा दाव्यांची संख्या दाखवतो.',
    },
  },
  {
    at: '[data-g="add"]',
    say: {
      en: 'Open any other village here. I bring its real edge and satellite pictures, and make a login for its office.',
      mr: 'दुसरे कोणतेही गाव येथे सुरू करा. मी त्याची खरी सीमा आणि उपग्रह चित्रे आणते आणि त्याच्या कार्यालयासाठी लॉग इन बनवते.',
    },
  },
];

export default function Villages() {
  const { t, p, day, time } = useLang(),
    { me, reload } = useMe(),
    nav = useNavigate(),
    { data, error, reload: again } = useApi('/villages/opened'),
    act = useAct(),
    el = useRef(null),
    map = useRef(null),
    marks = useRef([]),
    [ready, setReady] = useState(false),
    [noMap, setNoMap] = useState(false),
    [adding, setAdding] = useState(false),
    [pick, setPick] = useState(null),
    events = useApi('/disasters'),
    [ev, setEv] = useState(''),
    [job, setJob] = useState(null),
    [access, setAccess] = useState(null);
  useLive((e) => e.kind === 'claim_started' && again());
  useGuide(
    'villages',
    {
      en: 'Every village has its own office login. You can see all of them from here.',
      mr: 'प्रत्येक गावाचे स्वतःचे कार्यालयीन लॉग इन आहे. तुम्ही सर्व गावे येथून पाहू शकता.',
    },
    STEPS,
  );
  useEffect(
    () =>
      openMap(el.current, {
        onFail: () => setNoMap(true),
        center: [75.75, 17.74],
        zoom: 9.6,
        onLoad: (m) => {
          map.current = m;
          m.addSource('v', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({ id: 'vf', type: 'fill', source: 'v', paint: { 'fill-color': '#EFA823', 'fill-opacity': 0.26 } });
          m.addLayer({ id: 'vl', type: 'line', source: 'v', paint: { 'line-color': '#123F4B', 'line-width': 2.6 } });
          m.addSource('o', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer(
            {
              id: 'of',
              type: 'fill',
              source: 'o',
              paint: { 'fill-color': ['case', ['get', 'has'], '#6B4BB0', '#A79FC8'], 'fill-opacity': 0.34 },
            },
            'vf',
          );
          m.addLayer(
            { id: 'ol', type: 'line', source: 'o', paint: { 'line-color': '#123F4B', 'line-width': 1.4 } },
            'vf',
          );
          setReady(true);
        },
      }),
    [],
  );
  const fly = useCallback((b, pad = 90) => {
    map.current?.fitBounds(
      [
        [b[0], b[1]],
        [b[2], b[3]],
      ],
      { padding: pad, duration: calm() ? 0 : 1100, maxZoom: 13.5 },
    );
  }, []);
  const go = (code) =>
    act.run(code, async () => {
      await post(`/villages/${code}/go`);
      await reload();
      nav('/officer');
    });
  useEffect(() => {
    if (!ready || !data) return;
    marks.current.forEach((x) => x.remove());
    marks.current = data
      .filter((v) => v.bbox)
      .map((v) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `vpin${v.now ? ' now' : ''}`;
        b.textContent = p(v.name);
        if (v.claims) b.append(Object.assign(document.createElement('i'), { textContent: v.claims }));
        b.setAttribute('aria-label', `${p(v.name)}, ${v.claims}`);
        b.onclick = () => go(v.code);
        return new Marker({ element: b, offset: v.rings ? [0, 0] : [0, -30] })
          .setLngLat([(v.bbox[0] + v.bbox[2]) / 2, (v.bbox[1] + v.bbox[3]) / 2])
          .addTo(map.current);
      });
  }, [ready, data, p]);
  const first = useRef(true);
  useEffect(() => {
    if (!ready || !data) return;
    const L = data.filter((v) => v.rings);
    map.current.getSource('o').setData({
      type: 'FeatureCollection',
      features: L.flatMap((v) =>
        v.rings.map((r) => ({
          type: 'Feature',
          properties: { has: v.claims > 0 },
          geometry: { type: 'Polygon', coordinates: [r] },
        })),
      ),
    });
    if (first.current && L.length) fly(boxOf(L.flatMap((v) => v.rings)), 70);
    first.current = false;
  }, [ready, data, fly]);
  useEffect(() => {
    if (!ready) return;
    map.current.getSource('v').setData({
      type: 'FeatureCollection',
      features: (pick?.rings || []).map((r) => ({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [r] },
      })),
    });
    if (pick?.rings) fly(boxOf(pick.rings));
  }, [ready, pick, fly]);
  const choose = (v) =>
    act.run('edge', async () => {
      setPick(await call(`/villages/edge/${v.id}`));
      if (v.opened) go(v.id);
    });
  const [qs, setQs] = useSearchParams(),
    asked = qs.get('open');
  useEffect(() => {
    if (!ready || !asked) return; // a village sent here from the analysis of a place
    setAdding(true);
    choose({ id: asked });
    setQs({}, { replace: true });
  }, [ready, asked]);
  const open = () =>
    act.run('open', async () => {
      const { job: j } = await post('/villages/open', { village: pick.id, disaster: +(ev || events.data[0].id) });
      for (;;) {
        const x = await call(`/analyse/${j}`);
        setJob(x);
        if (x.error || x.result) setJob(null);
        if (x.error) throw new ApiError(x.error, 400);
        if (x.result) {
          setAccess({ ...x.result.access, code: x.result.code, name: x.result.name });
          setAdding(false);
          setPick(null);
          again();
          return;
        }
        await new Promise((r) => setTimeout(r, 900));
      }
    });
  return (
    <div className="split">
      <Side className="places" label={t('Villages', 'गावे')}>
        <header>
          <h1>{t('Villages', 'गावे')}</h1>
          <p>
            {t(
              `${data?.length ?? 0} villages are open. Each has its own login.`,
              `${data?.length ?? 0} गावे सुरू आहेत. प्रत्येकाचे वेगळे लॉग इन आहे.`,
              `${data?.length ?? 0} गाँव शुरू हैं। हर एक का अलग लॉग इन है।`,
            )}
          </p>
        </header>
        <div data-g="add">
          <Btn
            kind={adding ? 'quiet' : 'main'}
            Icon={adding ? undefined : Plus}
            onClick={() => {
              setAdding(!adding);
              setPick(null);
            }}
          >
            {adding ? t('Back to open villages', 'सुरू गावांकडे परत') : t('Open another village', 'दुसरे गाव सुरू करा')}
          </Btn>
        </div>
        <Problem error={error || act.error} />
        {adding ? (
          <>
            {pick && (
              <form
                className="result"
                onSubmit={(e) => {
                  e.preventDefault();
                  open();
                }}
              >
                <h2>{pick.name}</h2>
                <p>
                  {p(pick.taluka)}, {p(pick.district)}. {pick.km2} {t('sq km', 'चौ. किमी')}
                </p>
                <Field label={t('For which disaster?', 'कोणत्या आपत्तीसाठी?', 'किस आपदा के लिए?')}>
                  {(id) => (
                    <select id={id} value={ev || events.data?.[0]?.id || ''} onChange={(e) => setEv(e.target.value)}>
                      {events.data?.map((x) => (
                        <option key={x.id} value={x.id}>
                          {p(x.name)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Link to="/officer/disasters">
                  {t('Add a recent disaster', 'नुकतीच घडलेली आपत्ती जोडा', 'हाल की आपदा जोड़ें')}
                </Link>
                {job && (
                  <div className="progress" role="status">
                    <i style={{ width: `${job.percent}%` }} />
                    <span>{t(...(SAY[job.step] || SAY.waiting))}</span>
                  </div>
                )}
                <Btn type="submit" kind="main" Icon={Satellite} busy={act.busy === 'open'}>
                  {t('Bring its pictures and open it', 'त्याची चित्रे आणा आणि सुरू करा')}
                </Btn>
                <small>
                  {t(
                    'Uses the internet for about a minute. The plots inside are made up, because real land records are private.',
                    'सुमारे एक मिनिट इंटरनेट लागते. आतील शेते काल्पनिक आहेत, कारण खऱ्या जमीन नोंदी खाजगी असतात.',
                  )}
                </small>
              </form>
            )}
            <VillageFinder onPick={choose} picked={pick?.id} />
          </>
        ) : (
          <>
            {!data && !error && <Wait>{t('Reading the villages', 'गावे वाचत आहे')}</Wait>}
            <ul className="vlist" data-g="open">
              {data?.map((v) => (
                <li key={v.code} className={v.now ? 'now' : ''}>
                  <button type="button" className="vgo" disabled={!!act.busy} onClick={() => go(v.code)}>
                    <b>{p(v.name)}</b>
                    <small>
                      {v.taluka ? `${p(v.taluka)}, ${p(v.district)}` : t('Practice village', 'सरावासाठी गाव')}
                      {v.last && `. ${t('Last claim', 'शेवटचा दावा')} ${time(v.last)}`}
                    </small>
                    <span className="vnum">{v.claims}</span>
                    <ArrowRight size={18} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="link"
                    onClick={() => setAccess({ code: v.code, name: v.name, login: v.login })}
                  >
                    <KeyRound size={15} aria-hidden />
                    {t('Login', 'लॉग इन')}: {v.login}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <small className="fine">
          {t(
            'Village edges: DataMeet, Census 2001, open licence. Names may differ from today.',
            'गावांच्या सीमा: DataMeet, जनगणना 2001, खुला परवाना. आजची नावे वेगळी असू शकतात.',
          )}
        </small>
      </Side>
      <div className="stage">
        <div className="map" role="region" aria-label={t('Map of villages', 'गावांचा नकाशा')}>
          <div ref={el} className="map-gl" />
          {noMap ? <NoMap /> : !ready && <Wait>{t('Opening the map', 'नकाशा उघडत आहे')}</Wait>}
          <small className="credit dark">OpenFreeMap © OpenMapTiles, Data from OpenStreetMap</small>
        </div>
      </div>
      {access && (
        <Access
          a={access}
          onNew={(x) => setAccess({ ...access, ...x })}
          onClose={() => setAccess(null)}
          onGo={() => go(access.code)}
          own={me.area?.code === access.code}
          day={day}
        />
      )}
    </div>
  );
}

/** The login of one village office. A password is shown once, right after it is made. */
function Access({ a, onNew, onClose, onGo, own }) {
  const { t, p } = useLang(),
    act = useAct(),
    [copied, setCopied] = useState(false);
  return (
    <Dialog
      title={t(`Login for ${a.name.en}`, `${p(a.name)} साठी लॉग इन`, `${p(a.name)} के लिए लॉग इन`)}
      onClose={onClose}
    >
      <dl className="access">
        <dt>{t('Login ID', 'लॉग इन आयडी')}</dt>
        <dd>{a.login}</dd>
        <dt>{t('Password', 'पासवर्ड')}</dt>
        <dd>{a.password || '••••-••••-••••'}</dd>
      </dl>
      <p>
        {a.password
          ? t(
              'Write it down now. It is not shown again. This login opens only this village.',
              'आत्ताच लिहून ठेवा. तो पुन्हा दिसणार नाही. हे लॉग इन फक्त हेच गाव उघडते.',
            )
          : t(
              'The password is stored scrambled, so nobody can read it. You can make a new one. The old one stops at once.',
              'पासवर्ड गुप्त स्वरूपात आहे, त्यामुळे कोणीही वाचू शकत नाही. तुम्ही नवीन बनवू शकता. जुना लगेच बंद होतो.',
            )}
      </p>
      <Problem error={act.error} />
      <div className="row end">
        {a.password && (
          <Btn
            Icon={copied ? Check : Copy}
            onClick={() => {
              navigator.clipboard?.writeText(`${location.origin}/login\n${a.login}\n${a.password}`);
              setCopied(true);
            }}
          >
            {copied ? t('Copied', 'कॉपी झाले') : t('Copy', 'कॉपी करा')}
          </Btn>
        )}
        {!a.password && (
          <Btn
            Icon={KeyRound}
            busy={act.busy}
            onClick={() => act.run('x', async () => onNew(await post(`/villages/${a.code}/login`)))}
          >
            {t('Make a new password', 'नवीन पासवर्ड बनवा')}
          </Btn>
        )}
        {!own && (
          <Btn kind="main" onClick={onGo}>
            {t('Open this village', 'हे गाव उघडा')}
          </Btn>
        )}
      </div>
    </Dialog>
  );
}
