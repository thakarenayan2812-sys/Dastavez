// Any place in India: draw a box, choose a date, and the same engine runs on fresh satellite pictures.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Marker } from 'maplibre-gl';
import { openMap } from '../basemap.js';
import { Droplets, Flame, MapPin, Satellite, SquareDashedMousePointer } from 'lucide-react';
import { ApiError, call, post, useApi } from '../lib/api.js';
import { corners } from '../lib/geo.js';
import { useLang } from '../lib/lang.jsx';
import { useGuide } from '../Panu.jsx';
import { calm } from '../motion.jsx';
import { Btn, Field, NoMap, Problem, useAct, Wait } from '../ui.jsx';
import Fold, { Side } from '../Fold.jsx';
import { useMe } from '../App.jsx';
import { toast } from '../feedback.jsx';
import Insight, { CHANGE, LEVEL } from './Insight.jsx';
import VillageFinder from './VillageFinder.jsx';

/** Width and height of a box in km. */
const sizeOf = (b) => [
  Math.abs(b[2] - b[0]) * 111.32 * Math.cos((((b[1] + b[3]) / 2) * Math.PI) / 180),
  Math.abs(b[3] - b[1]) * 110.6,
];

const boxGeo = (b) => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'Polygon', coordinates: [[...corners(b), corners(b)[0]]] },
});
export const SAY = {
  waiting: ['Waiting', 'प्रतीक्षा'],
  search_radar: ['Finding radar pictures', 'रडार चित्रे शोधत आहे'],
  radar: ['Downloading radar', 'रडार चित्रे घेत आहे'],
  search_crop: ['Finding clear crop pictures', 'पिकाची स्वच्छ चित्रे शोधत आहे'],
  crop: ['Downloading crop pictures', 'पिकाची चित्रे घेत आहे'],
  clouds: ['Checking clouds', 'ढग तपासत आहे'],
  colour: ['Downloading colour pictures', 'रंगीत चित्रे घेत आहे'],
  land: ['Asking ISRO Bhuvan for land use', 'इस्रो भुवनकडून जमीन वापर घेत आहे'],
  measure: ['Measuring', 'मोजत आहे'],
  fields: ['Laying out the fields', 'शेते मांडत आहे'],
  done: ['Done', 'झाले'],
};

export default function Places() {
  const { t, p, day } = useLang(),
    { me, reload } = useMe(),
    nav = useNavigate(),
    saved = useApi('/places'),
    act = useAct(),
    el = useRef(null),
    map = useRef(null),
    [ready, setReady] = useState(false),
    [noMap, setNoMap] = useState(false),
    marks = useRef([]);
  const [open, setOpen] = useState(null),
    [mode, setMode] = useState(null),
    [pts, setPts] = useState([]),
    [box, setBox] = useState(null),
    [f, setF] = useState({ kind: 'flood', date: '' }),
    [job, setJob] = useState(null),
    [side, setSide] = useState('after'),
    [over, setOver] = useState(true),
    [tiles, setTiles] = useState(true),
    [near, setNear] = useState(null);
  const info = useApi(open ? `/places/${open.id}/insight` : null),
    [grid, setGrid] = useState(true),
    [stop, setStop] = useState(null);
  const live = useRef({});
  live.current = { mode, pts };
  useGuide(
    'places',
    {
      en: 'The engine is not made for one village. Open a saved example, or draw a box anywhere in India.',
      mr: 'ही यंत्रणा एका गावापुरती नाही. जतन केलेले उदाहरण उघडा किंवा भारतात कुठेही चौकट काढा.',
    },
    [
      {
        at: '[data-g="saved"]',
        say: {
          en: 'These examples are saved, so they open without internet. One is a flood, one is farm fires.',
          mr: 'ही उदाहरणे जतन आहेत, त्यामुळे इंटरनेटशिवाय उघडतात. एक पूर आणि एक शेतातील आग.',
        },
      },
      {
        at: '[data-g="run"]',
        say: {
          en: 'For a new place, draw a box, choose the disaster date and run. It needs internet and takes a minute or two.',
          mr: 'नवीन ठिकाणासाठी चौकट काढा, आपत्तीची तारीख निवडा आणि चालवा. यासाठी इंटरनेट लागते आणि एक-दोन मिनिटे लागतात.',
        },
      },
    ],
  );

  useEffect(
    () =>
      openMap(el.current, {
        onFail: () => setNoMap(true),
        onTiles: setTiles,
        onLoad: (m) => {
          map.current = m;
          m.addSource('b', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({ id: 'bf', type: 'fill', source: 'b', paint: { 'fill-color': '#EFA823', 'fill-opacity': 0.22 } });
          m.addLayer({ id: 'bl', type: 'line', source: 'b', paint: { 'line-color': '#123F4B', 'line-width': 3 } });
          m.addSource('g', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({
            id: 'gf',
            type: 'fill',
            source: 'g',
            paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['get', 'o'] },
          });
          m.addLayer({
            id: 'gl',
            type: 'line',
            source: 'g',
            paint: { 'line-color': '#FFFFFF', 'line-width': 1, 'line-opacity': 0.55 },
          });
          drawing(m);
          setReady(true);
        },
      }),
    [],
  );
  const drawing = (m) => {
    m.on('click', (e) => {
      const L = live.current;
      if (L.mode !== 'draw') return;
      const c = [e.lngLat.lng, e.lngLat.lat];
      if (!L.pts.length) setPts([c]);
      else {
        const a = L.pts[0];
        setBox(
          [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])].map(
            (v) => +v.toFixed(5),
          ),
        );
        setPts([]);
        setMode(null);
      }
    });
    m.on('mousemove', (e) => {
      const L = live.current;
      m.getCanvas().style.cursor = L.mode === 'draw' ? 'crosshair' : '';
      if (L.pts.length) {
        const a = L.pts[0],
          c = [e.lngLat.lng, e.lngLat.lat];
        m.getSource('b').setData(
          boxGeo([Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])]),
        );
      }
    });
  };

  useEffect(() => {
    if (!ready || !box) return;
    map.current.getSource('b').setData(boxGeo(box));
    map.current.setPaintProperty('bf', 'fill-opacity', 0.22);
  }, [ready, box]);
  useEffect(() => {
    if (ready && open)
      map.current.fitBounds(
        [
          [open.bbox[0], open.bbox[1]],
          [open.bbox[2], open.bbox[3]],
        ],
        { padding: 30, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 },
      );
  }, [ready, open?.id]);
  useEffect(() => {
    if (!ready) return;
    const m = map.current;
    ['ov', 'pic'].forEach((i) => {
      if (m.getLayer(i)) m.removeLayer(i);
      if (m.getSource(i)) m.removeSource(i);
    });
    marks.current.forEach((x) => x.remove());
    marks.current = [];
    if (!open) return;
    const at = corners(open.bbox),
      fire = open.kind === 'fire',
      day2 = side === 'before' ? 'before' : 'after';
    const pic = open.built_in
      ? fire
        ? `/sat/fire_swir_${open[`burn_${day2}`]}.jpg`
        : side === 'radar'
          ? `/sat/${open.id}_radar_${open.radar_after}.jpg`
          : `/sat/${open.id}_colour_${open[`crop_${day2}`]}.jpg`
      : (side === 'radar' || !open.colour) && !fire
        ? `/api/places/${open.id}/radar_${side === 'before' ? open.radar_before : open.radar_after}.png`
        : `/api/places/${open.id}/${open.colour ? `colour_${open.colour[side === 'before' ? 0 : 1]}` : `burn_${side === 'before' ? open.burn_before : open.burn_after}`}.png`;
    m.addSource('pic', { type: 'image', url: pic, coordinates: at });
    m.addLayer({ id: 'pic', type: 'raster', source: 'pic', paint: { 'raster-fade-duration': 0 } }, 'bf');
    if (over && side !== 'before') {
      m.addSource('ov', {
        type: 'image',
        url: `/api/places/${open.id}/change.png`,
        coordinates: at,
      });
      m.addLayer({ id: 'ov', type: 'raster', source: 'ov', paint: { 'raster-fade-duration': 0 } }, 'bf');
    }
    m.getSource('b').setData(boxGeo(open.bbox));
    m.setPaintProperty('bf', 'fill-opacity', 0);
    if (fire)
      [...open.result.spots, ...(open.result.firms?.points || [])].forEach((s) => {
        const d = document.createElement('div');
        d.className = s.size_m2 ? 'firepin' : 'firepin nasa';
        d.setAttribute('role', 'img');
        d.setAttribute('aria-label', t('Active fire', 'चालू आग'));
        marks.current.push(new Marker({ element: d }).setLngLat([s.lon, s.lat]).addTo(m));
      });
  }, [ready, open, side, over]);

  // the damage squares and the numbered places to visit first
  useEffect(() => {
    if (!ready) return undefined;
    const d = open && info.data;
    map.current.getSource('g').setData({
      type: 'FeatureCollection',
      features:
        d && grid && side !== 'before'
          ? d.cells
              .filter((q) => q.level !== 'calm')
              .map((q) => ({
                type: 'Feature',
                properties: {
                  color: LEVEL[q.level].color,
                  o: over ? 0 : { severe: 0.55, clear: 0.42, slight: 0.28 }[q.level],
                },
                geometry: { type: 'Polygon', coordinates: [[...corners(q.box), corners(q.box)[0]]] },
              }))
          : [],
    });
    const pins = (d?.stops || []).map((q, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'stoppin';
      b.textContent = i + 1;
      b.setAttribute('aria-label', `${i + 1}, ${q.hit_ha} ha`);
      b.onclick = () => visit(q);
      return new Marker({ element: b }).setLngLat(q.at).addTo(map.current);
    });
    return () => pins.forEach((x) => x.remove());
  }, [ready, open?.id, info.data, grid, side, over]);
  const visit = (q) => {
    setStop(q.id);
    const b = q.box;
    map.current?.fitBounds(
      [
        [b[0], b[1]],
        [b[2], b[3]],
      ],
      { padding: 140, duration: calm() ? 0 : 1000 },
    );
  };
  const whole = () => {
    setStop(null);
    map.current?.fitBounds(
      [
        [open.bbox[0], open.bbox[1]],
        [open.bbox[2], open.bbox[3]],
      ],
      { padding: 30, duration: calm() ? 0 : 900 },
    );
  };
  const goVillage = async (v) => {
    if (!v.opened) {
      nav(`/officer/villages?open=${v.id}`);
      return;
    }
    await post(`/villages/${v.id}/go`);
    await reload();
    nav('/officer');
  };

  /** A village can be bigger than one run, so the box covers its middle, at most 5.8 km wide. */
  const pickVillage = (v) => {
    const [w, s, e, n] = v.bbox,
      cx = (w + e) / 2,
      cy = (s + n) / 2,
      x = Math.min((e - w) / 2 + 0.002, 2.9 / (111.32 * Math.cos((cy * Math.PI) / 180))),
      y = Math.min((n - s) / 2 + 0.002, 2.9 / 110.6);
    setOpen(null);
    setNear(v);
    const b = [cx - x, cy - y, cx + x, cy + y].map((q) => +q.toFixed(5));
    setBox(b);
    map.current?.fitBounds(
      [
        [b[0], b[1]],
        [b[2], b[3]],
      ],
      { padding: 60, duration: calm() ? 0 : 1100 },
    );
  };
  const run = () =>
    act.run('go', async () => {
      const { job: j } = await post('/analyse', { box, date: f.date, kind: f.kind });
      for (;;) {
        const x = await call(`/analyse/${j}`);
        setJob(x);
        if (x.error) {
          setJob(null);
          throw new ApiError(x.error, 400);
        }
        if (x.result) {
          setOpen(x.result);
          setSide('after');
          setJob(null);
          toast({ en: 'The analysis is ready.', mr: 'विश्लेषण तयार आहे.', hi: 'विश्लेषण तैयार है।' });
          saved.reload();
          return;
        }
        await new Promise((r) => setTimeout(r, 900));
      }
    });
  const size = box && sizeOf(box),
    tooBig = size && Math.max(...size) > 6,
    tooSmall = size && Math.min(...size) < 0.3,
    today = new Date().toISOString().slice(0, 10);
  const R = open?.result,
    fire = open?.kind === 'fire',
    num = (k) => (e) => {
      const b = [...(box || [75.7, 17.7, 75.73, 17.72])];
      b[k] = +e.target.value;
      setBox(b);
    };
  return (
    <div className="split">
      <Side className="places" label={t('Any place', 'कोणतेही ठिकाण')}>
        <header>
          <h1>{t('Any place', 'कोणतेही ठिकाण')}</h1>
          <p>
            {t(
              'The same engine on real pictures from anywhere in India.',
              'भारतातील कोणत्याही ठिकाणच्या खऱ्या चित्रांवर हीच यंत्रणा.',
            )}
          </p>
        </header>
        {open && (
          <div className="result" aria-live="polite">
            <h2>
              {open.title
                ? p(open.title)
                : `${fire ? t('Fire', 'आग') : t('Flood', 'पूर')}, ${day(open.disaster_date, true)}`}
            </h2>
            <p>
              {open.place ? p(open.place) : `${open.bbox[1].toFixed(3)}, ${open.bbox[0].toFixed(3)}`}
              {open.built_in
                ? ` (${t('saved example', 'जतन केलेले उदाहरण')})`
                : open.saved && ` (${t('saved earlier', 'आधी जतन केलेले')})`}
            </p>
            <div className="seg" role="group" aria-label={t('Picture', 'चित्र')}>
              {[
                ['before', t('Before', 'आधी')],
                ['after', t('After', 'नंतर')],
                ...(fire ? [] : [['radar', t('Radar', 'रडार')]]),
              ].map(([k, n]) => (
                <button type="button" key={k} aria-pressed={side === k} onClick={() => setSide(k)}>
                  {n}
                </button>
              ))}
            </div>
            <label className="tick">
              <input type="checkbox" checked={over} onChange={(e) => setOver(e.target.checked)} />
              <span>
                {fire
                  ? t('Show burn change', 'जळलेला भाग दाखवा')
                  : t('Show the change on the map', 'नकाशावर बदल दाखवा', 'नक्शे पर बदलाव दिखाएँ')}
              </span>
            </label>
            {info.error && <Problem error={info.error} />}
            {info.loading && (
              <Wait>{t('Working out what this means', 'याचा अर्थ काढत आहे', 'इसका मतलब निकाल रहे हैं')}</Wait>
            )}
            {info.data && (
              <Insight
                d={info.data}
                near={stop}
                onGo={visit}
                onVillage={me.main ? goVillage : null}
                grid={grid}
                setGrid={setGrid}
              />
            )}
            <Fold name="how" className="how" title={t('How this was measured', 'हे कसे मोजले', 'यह कैसे मापा गया')}>
              {fire ? (
                <>
                  <p className="big-line">
                    <b>{R.spots.length}</b> {t('active fire spots on', 'चालू आगीची ठिकाणे,')} {day(open.burn_after)}
                  </p>
                  <p>
                    {t(
                      `${Math.round(R.burn_share * 100)}% of the area shows a sharp burn change since ${day(open.burn_before)}. Harvest also lowers this number, so it is a hint, not proof of fire.`,
                      `${day(open.burn_before)} पासून ${Math.round(R.burn_share * 100)}% भागात जळण्यासारखा मोठा बदल दिसतो. कापणीमुळेही हा आकडा कमी होतो, त्यामुळे हा संकेत आहे, आगीचा पुरावा नाही.`,
                      `${day(open.burn_before)} से ${Math.round(R.burn_share * 100)}% इलाके में जलने जैसा तेज़ बदलाव दिखता है। कटाई से भी यह आँकड़ा घटता है, इसलिए यह इशारा है, आग का सबूत नहीं।`,
                    )}
                  </p>
                  <p className="note">
                    {R.firms?.state === 'ok'
                      ? t(
                          `NASA FIRMS lists ${R.firms.points.length} fire points here in those 5 days.`,
                          `त्या 5 दिवसांत NASA FIRMS मध्ये येथे ${R.firms.points.length} आगीचे बिंदू आहेत.`,
                          `उन 5 दिनों में NASA FIRMS में यहाँ आग के ${R.firms.points.length} बिंदु हैं।`,
                        )
                      : t(
                          'Fire spots come from Sentinel-2 heat. NASA FIRMS points appear for new places when the free key is set.',
                          'आगीची ठिकाणे Sentinel-2 च्या उष्णतेवरून आहेत. मोफत की दिल्यास नवीन ठिकाणांसाठी NASA FIRMS बिंदूही दिसतात.',
                        )}
                  </p>
                </>
              ) : (
                <>
                  <p className="big-line">
                    <b>{Math.round(R.share * 100)}%</b> {t('newly under water, about', 'नव्याने पाण्याखाली, सुमारे')}{' '}
                    <b>{R.km2}</b> {t('sq km', 'चौ. किमी')}
                  </p>
                  <p>
                    {t(
                      `Radar on ${day(open.radar_after)} compared with ${day(open.radar_before)}.`,
                      `${day(open.radar_after)} च्या रडारची ${day(open.radar_before)} शी तुलना.`,
                      `${day(open.radar_after)} के रडार की ${day(open.radar_before)} से तुलना।`,
                    )}
                  </p>
                  {R.agree?.flooded.squares > 10 && (
                    <p className="note">
                      {t(
                        `Crop check: ${Math.round(R.agree.flooded.share * 100)}% of flooded squares lost greenness, against ${Math.round((R.agree.dry.share || 0) * 100)}% of dry ones.`,
                        `पीक तपासणी: ${Math.round(R.agree.flooded.share * 100)}% बुडालेल्या चौकोनांचा हिरवेपणा कमी झाला, कोरड्यांमध्ये ${Math.round((R.agree.dry.share || 0) * 100)}%.`,
                        `फ़सल जाँच: डूबे चौकोरों में ${Math.round(R.agree.flooded.share * 100)}% की हरियाली घटी, सूखों में ${Math.round((R.agree.dry.share || 0) * 100)}% की।`,
                      )}
                    </p>
                  )}
                </>
              )}
            </Fold>
          </div>
        )}
        <Fold
          name="saved"
          data-g="saved"
          open
          title={t('Saved places', 'जतन केलेली ठिकाणे')}
          note={saved.data?.places.length}
        >
          <Problem error={saved.error} />
          <ul className="placelist">
            {saved.data?.places.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  aria-pressed={open?.id === x.id}
                  onClick={() => {
                    setOpen(x);
                    setSide('after');
                    setBox(null);
                    setStop(null);
                  }}
                >
                  {x.kind === 'fire' ? <Flame size={20} aria-hidden /> : <Droplets size={20} aria-hidden />}
                  <span>
                    <b>{x.title ? p(x.title) : `${x.bbox[1].toFixed(2)}, ${x.bbox[0].toFixed(2)}`}</b>
                    <small>{x.place ? p(x.place) : day(x.disaster_date, true)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Fold>
        <Fold name="newplace" data-g="run" title={t('Check a new place', 'नवीन ठिकाण तपासा', 'नई जगह जाँचें')}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run();
            }}
          >
            <div className="seg" role="group">
              {[
                ['flood', t('Flood', 'पूर')],
                ['fire', t('Farm fire', 'शेतातील आग')],
              ].map(([k, n]) => (
                <button type="button" key={k} aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })}>
                  {n}
                </button>
              ))}
            </div>
            <h3>{t('Find a village', 'गाव शोधा')}</h3>
            <VillageFinder picked={near?.id} onPick={pickVillage} />
            {near && (
              <p className="ok">
                <MapPin size={18} aria-hidden />
                {near.name}, {p(near.taluka)}
              </p>
            )}
            <h3>{t('Or choose any spot', 'किंवा कोणतीही जागा निवडा')}</h3>
            <Btn
              Icon={SquareDashedMousePointer}
              className={mode ? 'on' : ''}
              onClick={() => {
                setMode(mode ? null : 'draw');
                setPts([]);
                setOpen(null);
                setNear(null);
              }}
            >
              {mode
                ? pts.length
                  ? t('Now tap the opposite corner', 'आता समोरच्या कोपऱ्यावर टॅप करा')
                  : t('Tap one corner on the map', 'नकाशावर एका कोपऱ्यावर टॅप करा')
                : box
                  ? t('Draw the box again', 'चौकट पुन्हा काढा')
                  : t('Draw a box on the map', 'नकाशावर चौकट काढा')}
            </Btn>
            <details>
              <summary>{t('Or type the edges', 'किंवा कडा टाइप करा')}</summary>
              <div className="cols">
                {[t('West', 'पश्चिम'), t('South', 'दक्षिण'), t('East', 'पूर्व'), t('North', 'उत्तर')].map((n, k) => (
                  <Field key={n} label={n}>
                    {(id) => <input id={id} type="number" step="0.001" value={box?.[k] ?? ''} onChange={num(k)} />}
                  </Field>
                ))}
              </div>
            </details>
            <Field label={t('Date of the disaster', 'आपत्तीची तारीख')}>
              {(id) => (
                <input
                  id={id}
                  type="date"
                  min="2017-03-01"
                  max={new Date().toISOString().slice(0, 10)}
                  value={f.date}
                  onChange={(e) => setF({ ...f, date: e.target.value })}
                />
              )}
            </Field>
            {size && (
              <p className={tooBig || tooSmall ? 'problem' : 'ok'} role="status">
                {t(
                  `The box is ${size[0].toFixed(1)} by ${size[1].toFixed(1)} km.`,
                  `चौकट ${size[0].toFixed(1)} x ${size[1].toFixed(1)} किमी आहे.`,
                  `चौखट ${size[0].toFixed(1)} x ${size[1].toFixed(1)} किमी है।`,
                )}{' '}
                {tooBig
                  ? t(
                      'Make it smaller, at most 6 km on a side.',
                      'ती लहान करा, प्रत्येक बाजू जास्तीत जास्त 6 किमी.',
                      'इसे छोटा करें, हर तरफ़ ज़्यादा से ज़्यादा 6 किमी।',
                    )
                  : tooSmall
                    ? t(
                        'Make it bigger, at least 300 m on a side.',
                        'ती मोठी करा, प्रत्येक बाजू किमान 300 मीटर.',
                        'इसे बड़ा करें, हर तरफ़ कम से कम 300 मीटर।',
                      )
                    : t('That is a good size.', 'हा आकार योग्य आहे.', 'यह आकार ठीक है।')}
              </p>
            )}
            <Problem error={act.error} />
            {job && (
              <div className="progress" role="status">
                <i style={{ width: `${job.percent}%` }} />
                <span>{t(...(SAY[job.step] || SAY.waiting))}</span>
              </div>
            )}
            <Btn
              type="submit"
              kind="main"
              Icon={Satellite}
              busy={act.busy}
              disabled={!box || !f.date || tooBig || tooSmall || f.date > today}
            >
              {t('Run the engine', 'यंत्रणा चालवा')}
            </Btn>
            <small>{t('Under 6 km on each side. Needs internet.', 'प्रत्येक बाजू 6 किमीपेक्षा कमी. इंटरनेट हवे.')}</small>
          </form>
        </Fold>
      </Side>
      <div className="stage">
        <div className="map" role="region" aria-label={t('Map of India', 'भारताचा नकाशा')}>
          <div ref={el} className="map-gl" />
          {noMap ? <NoMap /> : !ready && <Wait>{t('Opening the map', 'नकाशा उघडत आहे')}</Wait>}
          {open && info.data && over && side !== 'before' && (
            <ul className="changekey">
              {(fire ? ['burnt'] : ['both', 'water', 'loss']).map((k) => (
                <li key={k}>
                  <i style={{ background: CHANGE[k].color }} />
                  {p(CHANGE[k])}
                </li>
              ))}
            </ul>
          )}
          {stop && (
            <button type="button" className="btn main wholebtn" onClick={whole}>
              {t('Back to the whole place', 'पूर्ण ठिकाणाकडे परत', 'पूरी जगह पर वापस')}
            </button>
          )}
          {!tiles && !open && (
            <p className="legend3d">
              {t(
                'Street map is not reachable. Saved examples still open, or type the edges.',
                'रस्त्यांचा नकाशा मिळत नाही. जतन केलेली उदाहरणे उघडतात, किंवा कडा टाइप करा.',
              )}
            </p>
          )}
          <small className="credit">
            OpenFreeMap © OpenMapTiles, Data from OpenStreetMap.{' '}
            {t('Contains modified Copernicus Sentinel data.', 'Copernicus Sentinel माहितीवर आधारित.')}
          </small>
        </div>
      </div>
    </div>
  );
}
