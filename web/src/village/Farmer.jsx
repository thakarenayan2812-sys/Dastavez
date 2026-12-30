import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Camera,
  Check,
  CircleX,
  FileText,
  LogIn,
  LogOut,
  MapPin,
  PencilRuler,
  Plus,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  Undo2,
  UserPlus,
} from 'lucide-react';
import { call, post, saveBlob } from '../lib/api.js';
import { areaHa, learnScene, topLayer } from '../lib/geo.js';
import { useLang } from '../lib/lang.jsx';
import { drop, getLocal, keepLocal, newId, refused, send } from '../lib/outbox.js';
import { useMe } from '../App.jsx';
import { CropArt, CROPS } from '../crops.jsx';
import { READY } from '../ready.js';
import { KINDS } from '../disasters.js';
import { FieldPicture } from '../FieldPicture.jsx';
import { Panu } from '../Panu.jsx';
import PhotoCheck, { TEAMS } from '../PhotoCheck.jsx';
import { Btn, Dialog, Hear, Input, Problem, Tick, useAct, Wait } from '../ui.jsx';
import { DECLARE, NOTICE, Phone, place } from './parts.jsx';
import Fields from './Fields.jsx';
import MyData from './MyData.jsx';

const VillageMap = lazy(() => import('../VillageMap.jsx'));

export default function Farmer() {
  const { me } = useMe(),
    { t } = useLang(),
    [was, setWas] = useState(undefined);
  useEffect(() => {
    getLocal('farmer').then((x) => setWas(!!x));
  }, []);
  useEffect(() => {
    if (me?.role === 'farmer') keepLocal('farmer', true);
  }, [me]);
  if (me === undefined || was === undefined)
    return (
      <Phone>
        <Wait>{t('Opening', 'उघडत आहे')}</Wait>
      </Phone>
    );
  const inside = me.role === 'farmer' || (was && !navigator.onLine); // stays usable without internet after the first login
  return (
    <Routes>
      <Route index element={inside ? <Mine /> : <Enter />} />
      <Route path="new" element={inside ? <NewClaim /> : <Navigate to="/farmer" replace />} />
      <Route path="data" element={me.role === 'farmer' ? <MyData /> : <Navigate to="/farmer" replace />} />
    </Routes>
  );
}

function Enter() {
  const { t, p, lang } = useLang(),
    { me, reload } = useMe(),
    act = useAct(),
    [qs, setQs] = useSearchParams(),
    [mode, setMode] = useState(qs.get('google') === 'new' ? 'google' : null),
    [v, setV] = useState({ name: '', mobile: '', pin: '', pin2: '', code: '' }),
    [ok, setOk] = useState({ adult: false, agreed: false }),
    [note, setNote] = useState(false);
  useEffect(() => {
    if (qs.get('google') === 'failed') act.setError({ code: 'google_failed' });
    if (qs.get('google') === 'new')
      call('/farmer/google')
        .then((x) => setV((o) => ({ ...o, name: x.name })))
        .catch((e) => {
          setMode(null);
          act.setError(e);
        });
    if (qs.get('google')) setQs({}, { replace: true });
  }, []);
  const F = (k, extra) => ({
      value: v[k],
      onChange: (x) => setV({ ...v, [k]: extra ? x.replace(/\D/g, '').slice(0, extra) : x }),
    }),
    go = (f) => (e) => {
      e.preventDefault();
      act.run('x', f);
    },
    open = (m) => {
      setMode(m);
      act.setError(null);
    };
  const mobile = (
      <Input
        label={t('Mobile number', 'मोबाईल नंबर')}
        inputMode="numeric"
        autoComplete="username"
        required
        pattern="\d{10}"
        {...F('mobile', 10)}
      />
    ),
    pin = (l, k = 'pin', c = 'current-password') => (
      <Input label={l} type="password" inputMode="numeric" autoComplete={c} required pattern="\d{6}" {...F(k, 6)} />
    );
  return (
    <Phone tabs back={mode ? () => open(null) : null} sample>
      {!mode && (
        <section className="q start">
          <Panu mood="point" size={124} />
          <h1>{t('Did the flood damage your crop?', 'पुराने तुमच्या पिकाचे नुकसान झाले का?')}</h1>
          <p>
            {t(
              'Put your field, photo and papers in one file for the officer. It is free.',
              'तुमचे शेत, फोटो आणि कागद अधिकाऱ्यांसाठी एका फाइलमध्ये ठेवा. हे मोफत आहे.',
            )}
          </p>
          {note && (
            <p className="ok" role="status">
              <Check size={18} aria-hidden />
              {t('Your new PIN is ready. Log in with it.', 'तुमचा नवीन PIN तयार आहे. त्याने लॉग इन करा.')}
            </p>
          )}
          <Problem error={act.error} />
          {me?.google && (
            <a className="btn big google" href="/api/google/start">
              <GoogleMark />
              <span>{t('Continue with Google', 'Google ने पुढे जा')}</span>
            </a>
          )}
          <Btn kind="main big" Icon={UserPlus} onClick={() => open('new')}>
            {me?.google
              ? t('Use my mobile number', 'माझा मोबाईल नंबर वापरा')
              : t('Start for the first time', 'पहिल्यांदा सुरू करा')}
          </Btn>
          <Btn kind="outline big" Icon={LogIn} onClick={() => open('in')}>
            {t('I have a PIN', 'माझ्याकडे PIN आहे')}
          </Btn>
          <p className="note">
            {t(
              'No phone skills? The office can fill a paper form for you.',
              'फोन वापरता येत नाही? कार्यालयात कागदी अर्ज भरता येतो.',
            )}
          </p>
          <a href="/guide#farmer">{t('Guide', 'मार्गदर्शक', 'गाइड')}</a>
          <a href="/login">{t('Officer login', 'अधिकारी लॉग इन')}</a>
          <Fields />
        </section>
      )}
      {mode === 'in' && (
        <form
          className="q"
          onSubmit={go(async () => {
            await post('/login', { login: v.mobile, secret: v.pin });
            await reload();
          })}
        >
          <h1>{t('Log in', 'लॉग इन')}</h1>
          {mobile}
          {pin(t('Your 6-digit PIN', 'तुमचा 6 अंकी PIN'))}
          <Problem error={act.error} />
          <Btn type="submit" kind="main big" Icon={LogIn} busy={act.busy}>
            {t('Log in', 'लॉग इन करा')}
          </Btn>
          <button type="button" className="link" onClick={() => open('reset')}>
            {t('I forgot my PIN', 'मी PIN विसरलो')}
          </button>
        </form>
      )}
      {mode === 'reset' && (
        <form
          className="q"
          onSubmit={go(async () => {
            await post('/farmer/new-pin', { mobile: v.mobile, code: v.code, pin: v.pin });
            setNote(true);
            setV({ ...v, pin: '', code: '' });
            setMode(null);
          })}
        >
          <h1>{t('New PIN', 'नवीन PIN')}</h1>
          <p>{t('Ask the officer for a one-time code.', 'अधिकाऱ्यांकडून एकदाच चालणारा कोड घ्या.')}</p>
          {mobile}
          <Input
            label={t('Code from the officer', 'अधिकाऱ्यांनी दिलेला कोड')}
            required
            autoComplete="off"
            {...F('code')}
          />
          {pin(t('Choose a new 6-digit PIN', 'नवीन 6 अंकी PIN निवडा'), 'pin', 'new-password')}
          <Problem error={act.error} />
          <Btn type="submit" kind="main big" busy={act.busy}>
            {t('Save new PIN', 'नवीन PIN जतन करा')}
          </Btn>
        </form>
      )}
      {(mode === 'new' || mode === 'google') && (
        <form
          className="q"
          onSubmit={go(async () => {
            if (mode === 'google') await post('/farmer/google', { name: v.name, mobile: v.mobile, ...ok, lang });
            else await post('/farmer/register', { name: v.name, mobile: v.mobile, pin: v.pin, ...ok, lang });
            await reload();
          })}
        >
          <h1>{t('Before we start', 'सुरू करण्यापूर्वी')}</h1>
          <p>{p(NOTICE.farmer)}</p>
          <Hear text={p(NOTICE.farmer)} label={t('Listen', 'ऐका')} />
          <Tick checked={ok.adult} onChange={(x) => setOk({ ...ok, adult: x })}>
            {t('I am 18 or older', 'माझे वय 18 किंवा त्याहून जास्त आहे')}
          </Tick>
          <Tick checked={ok.agreed} onChange={(x) => setOk({ ...ok, agreed: x })}>
            {t('I understood this and I agree', 'मला हे समजले आणि मी सहमत आहे')}
          </Tick>
          {ok.adult && ok.agreed && (
            <>
              <p className="sampleonly">
                {t(
                  'This is a prototype. Use a made-up name and number.',
                  'हा नमुना प्रकल्प आहे. काल्पनिक नाव आणि नंबर वापरा.',
                )}
              </p>
              <Input label={t('Name', 'नाव')} required minLength="2" autoComplete="off" {...F('name')} />
              {mode === 'google' ? (
                <Input
                  label={t('Mobile number, if you want', 'मोबाईल नंबर, हवा असल्यास')}
                  inputMode="numeric"
                  pattern="\d{10}"
                  {...F('mobile', 10)}
                />
              ) : (
                <>
                  {mobile}
                  {pin(t('Choose a 6-digit PIN', '6 अंकी PIN निवडा'), 'pin', 'new-password')}
                  {pin(t('Same PIN again', 'तोच PIN पुन्हा'), 'pin2', 'new-password')}
                </>
              )}
              {v.pin2.length === 6 && v.pin !== v.pin2 && (
                <p className="problem">{t('The two PINs are different.', 'दोन्ही PIN वेगळे आहेत.')}</p>
              )}
            </>
          )}
          <Problem error={act.error} />
          <div className="same2">
            <Btn type="submit" kind="main big" busy={act.busy} disabled={!ok.adult || !ok.agreed || v.pin !== v.pin2}>
              {t('Continue', 'पुढे जा')}
            </Btn>
            <Btn kind="outline big" onClick={() => open(null)}>
              {t('No, leave', 'नाही, बाहेर पडा')}
            </Btn>
          </div>
        </form>
      )}
    </Phone>
  );
}

const GoogleMark = () => (
  <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M24 9.5c3.5 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"
    />
    <path
      fill="#4285F4"
      d="M47 24.500c0-1.600-.1-3.100-.4-4.500H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.500z"
    />
    <path
      fill="#FBBC05"
      d="M10.500 28.600c-.5-1.500-.8-3-.8-4.600s.3-3.200.8-4.600l-8-6.200C.9 16.500 0 20.100 0 24s.9 7.500 2.600 10.800l7.900-6.200z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"
    />
  </svg>
);

function Mine() {
  const { t, p, time } = useLang(),
    { me, reload } = useMe(),
    nav = useNavigate(),
    act = useAct(),
    [list, setList] = useState(null),
    [bad, setBad] = useState([]),
    [link, setLink] = useState(false),
    [gone, setGone] = useState(null);
  const load = useCallback(async () => {
    try {
      const x = await call('/farmer/claims');
      setList(x);
      keepLocal('mine', x);
    } catch (e) {
      if (e.code === 'offline') {
        const old = (await getLocal('mine')) || [];
        old.forEach((x) => learnScene(x.scene_meta));
        setList(old);
      } else act.setError(e);
    }
    setBad(await refused());
  }, []);
  useEffect(() => {
    load();
    call('/farmer/villages')
      .then((x) => keepLocal('villages', x))
      .catch(() => {});
    call('/farmer/village')
      .then((x) => keepLocal(`village:${x.area}`, x))
      .catch(() => {});
    let k;
    const f = () => {
      clearTimeout(k);
      k = setTimeout(load, 500);
    };
    window.addEventListener('dastavez:outbox', f);
    return () => {
      clearTimeout(k);
      window.removeEventListener('dastavez:outbox', f);
    };
  }, [load]);
  const out = async () => {
    await post('/logout').catch(() => {});
    await keepLocal('farmer', undefined);
    await keepLocal('mine', undefined);
    await reload();
  };
  return (
    <Phone
      tabs
      sample
      foot={
        <>
          <Link to="/farmer/data">{t('My data', 'माझी माहिती')}</Link>
          <button type="button" className="link" onClick={out}>
            <LogOut size={16} aria-hidden />
            {t('Log out', 'बाहेर पडा')}
          </button>
        </>
      }
    >
      <section className="mine">
        <h1>
          {t(
            `Namaste${me.name ? `, ${me.name}` : ''}`,
            `नमस्कार${me.name ? `, ${me.name}` : ''}`,
            `नमस्ते${me.name ? `, ${me.name}` : ''}`,
          )}
        </h1>
        <Problem error={act.error} />
        {bad.map((b) => (
          <p className="problem" key={b.id}>
            {t('One item was not accepted.', 'एक गोष्ट स्वीकारली गेली नाही.')}{' '}
            <button type="button" className="link" onClick={() => drop(b.id)}>
              {t('Remove it', 'काढून टाका')}
            </button>
          </p>
        ))}
        {!list && <Wait>{t('Opening', 'उघडत आहे')}</Wait>}
        {list?.map((c) => (
          <article key={c.id} className="mycard">
            {c.ring && (
              <FieldPicture
                scene={c.scene}
                ring={c.ring}
                ratio={2}
                label={t('Your field from above', 'वरून दिसणारे तुमचे शेत')}
              />
            )}
            <div>
              <h2>
                {c.id}
                <small>
                  {p(c.crop_name)}
                  {c.area_ha && `, ${c.area_ha} ${t('ha', 'हेक्टर')}`}
                </small>
              </h2>
              {c.state === 'closed' ? (
                <p className="problem">
                  {t('You withdrew consent. This claim is closed.', 'तुम्ही संमती मागे घेतली. हा दावा बंद आहे.')}
                </p>
              ) : (
                <>
                  {c.decision ? (
                    <MyDecision x={c.decision} claim={c.id} />
                  ) : (
                    <>
                      <p>{p(c.summary)}</p>
                      <Hear text={p(c.summary)} label={t('Listen', 'ऐका')} />
                    </>
                  )}
                  {c.requests
                    .filter((r) => !r.done_at)
                    .map((r) => (
                      <div className="msg" key={r.id}>
                        <b>{t('Message from the officer', 'अधिकाऱ्यांचा संदेश')}</b>
                        <p>{r.text || p(READY[r.kind])}</p>
                        <small>
                          {r.by}, {time(r.at)}
                        </small>
                        <div className="row">
                          <Hear text={r.text || p(READY[r.kind])} />
                          {['photo', 'paper'].includes(r.kind) && <Snap claim={c.id} kind={r.kind} again={load} />}
                          <Btn
                            onClick={() =>
                              act.run('d', async () => {
                                await post(`/farmer/requests/${r.id}/done`);
                                load();
                              })
                            }
                          >
                            {r.kind === 'paper' ? t('I have none', 'माझ्याकडे नाही') : t('Done', 'झाले')}
                          </Btn>
                        </div>
                      </div>
                    ))}
                  {!c.decision &&
                    !c.requests.some((r) => !r.done_at) &&
                    (!c.have_photo ? (
                      <Snap claim={c.id} kind="photo" again={load} />
                    ) : (
                      !c.have_paper &&
                      gone !== c.id && (
                        <div className="msg soft">
                          <b>
                            {t(
                              'Do you have any paper with your name and this field?',
                              'तुमचे नाव आणि हे शेत असलेला एखादा कागद आहे का?',
                            )}
                          </b>
                          <small>
                            {t(
                              'A seed bill, rent note or bank entry. It is okay if you have none.',
                              'बियाण्याचे बिल, भाडे चिठ्ठी किंवा बँकेची नोंद. नसेल तरी चालेल.',
                            )}
                          </small>
                          <div className="row">
                            <Snap claim={c.id} kind="paper" again={load} />
                            <Btn onClick={() => setGone(c.id)}>{t('No', 'नाही')}</Btn>
                          </div>
                        </div>
                      )
                    ))}
                </>
              )}
            </div>
          </article>
        ))}
        {list && !list.length && <p className="lead">{t('You have no claim yet.', 'तुमचा अजून एकही दावा नाही.')}</p>}
        <Btn kind={list?.length ? 'outline big' : 'main big'} Icon={Plus} onClick={() => nav('/farmer/new')}>
          {t('Start a claim', 'दावा सुरू करा')}
        </Btn>
        <button type="button" className="link" onClick={() => setLink(true)}>
          <QrCode size={18} aria-hidden />
          {t('I have a receipt from the office', 'माझ्याकडे कार्यालयाची पावती आहे')}
        </button>
      </section>
      {link && (
        <Receipt
          onClose={() => setLink(false)}
          done={() => {
            setLink(false);
            load();
          }}
        />
      )}
    </Phone>
  );
}

/** The officer's decision, in the officer's name, with the receipt to keep. */
function MyDecision({ x, claim }) {
  const { t, p, time } = useLang(),
    act = useAct(),
    Icon = x.outcome === 'approved' ? BadgeCheck : CircleX;
  useEffect(() => {
    if (!x.seen_at) post(`/farmer/decisions/${x.id}/seen`).catch(() => {});
  }, [x.id]);
  return (
    <section className={`mydecision is-${x.outcome}`}>
      <header>
        <Icon size={40} aria-hidden />
        <h3>{p(x.outcome_name)}</h3>
      </header>
      <p>
        <b>{p(x.told)}</b>
      </p>
      {x.reason && <blockquote>{x.reason}</blockquote>}
      <ul className="dots">
        {x.next.map((n) => (
          <li key={n.en}>{p(n)}</li>
        ))}
      </ul>
      <small>
        {time(x.at)}, {t('Receipt number', 'पावती क्रमांक', 'रसीद नंबर')} {x.id}
      </small>
      <Problem error={act.error} />
      <div className="row">
        <Btn
          kind="main"
          Icon={FileText}
          busy={act.busy}
          onClick={() =>
            act.run('pdf', async () => saveBlob(await call(`/decisions/${x.id}.pdf`), `${claim}_${x.id}.pdf`))
          }
        >
          {t('Save the receipt', 'पावती जतन करा', 'रसीद सेव करें')}
        </Btn>
        <Hear text={[p(x.told), x.reason, ...x.next.map(p)].filter(Boolean).join(' ')} label={t('Listen', 'ऐका')} />
      </div>
    </section>
  );
}

function Receipt({ onClose, done }) {
  const { t } = useLang(),
    act = useAct(),
    [v, setV] = useState({ claim: '', code: '' });
  return (
    <Dialog title={t('Open a paper claim here', 'कागदी दावा येथे उघडा')} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          act.run('x', async () => {
            await post('/farmer/link', v);
            done();
          });
        }}
      >
        <Input
          label={t('Reference number on the receipt', 'पावतीवरील संदर्भ क्रमांक')}
          placeholder="DZ-001"
          required
          value={v.claim}
          onChange={(x) => setV({ ...v, claim: x.toUpperCase() })}
        />
        <Input
          label={t('Code on the receipt', 'पावतीवरील कोड')}
          required
          value={v.code}
          onChange={(x) => setV({ ...v, code: x.toUpperCase() })}
        />
        <Problem error={act.error} />
        <Btn type="submit" kind="main big" busy={act.busy}>
          {t('Open', 'उघडा')}
        </Btn>
      </form>
    </Dialog>
  );
}

const local = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4);
  return d.toISOString().slice(0, 16);
};
async function pack(file, kind) {
  const at = kind === 'photo' ? await place() : null;
  return { kind, doc_type: 'other', taken_at: kind === 'photo' ? local() : null, ...(at || {}) };
}

/** Takes a photo of the field or of a paper and sends it, or keeps it until there is internet. */
function Snap({ claim, kind, again }) {
  const { t } = useLang(),
    act = useAct(),
    [ok, setOk] = useState(false),
    id = useRef(newId());
  return (
    <>
      <label className="btn main">
        <Camera size={20} aria-hidden />
        <span>
          {act.busy
            ? t('Saving', 'जतन करत आहे')
            : ok
              ? t('Saved', 'जतन झाले')
              : kind === 'photo'
                ? t('Take a photo of the field', 'शेताचा फोटो काढा')
                : t('Yes, take its photo', 'हो, त्याचा फोटो काढा')}
        </span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          disabled={!!act.busy}
          onChange={(e) => {
            const f = e.target.files[0];
            if (f)
              act.run('x', async () => {
                const x = id.current,
                  r = await send({
                    id: x,
                    path: `/claims/${claim}/evidence`,
                    fields: { ...(await pack(f, kind)), client_id: x },
                    file: f,
                  });
                id.current = newId();
                setOk(true);
                if (r === 'sent') again();
              });
          }}
        />
      </label>
      <Problem error={act.error} />
    </>
  );
}

function NewClaim() {
  const { t, p, lang, day } = useLang(),
    nav = useNavigate(),
    act = useAct(),
    [towns, setTowns] = useState(null),
    [q, setQ] = useState(''),
    [vil, setVil] = useState(null),
    [ev, setEv] = useState(null), // the chosen disaster, when a village has more than one
    [step, setStep] = useState(1),
    [parcel, setParcel] = useState(null),
    [draw, setDraw] = useState(null),
    [crop, setCrop] = useState(null),
    [photo, setPhoto] = useState(null),
    [gov, setGov] = useState(null),
    [team, setTeam] = useState('panchnama'),
    [paper, setPaper] = useState(null),
    [declared, setDeclared] = useState(false),
    [end, setEnd] = useState(null),
    ids = useRef({ c: newId(), f: newId(), g: newId(), p: newId() });
  useEffect(() => {
    call('/farmer/villages')
      .then((x) => {
        setTowns(x);
        keepLocal('villages', x);
      })
      .catch(async (e) => {
        const x = await getLocal('villages');
        if (x) setTowns(x);
        else act.setError(e);
      });
  }, []);
  const choose = (code, event) =>
    act.run('v', async () => {
      setEv(event || null);
      setParcel(null);
      setDraw(null);
      setVil(null);
      setStep(2);
      try {
        const x = await call(`/farmer/village?area=${encodeURIComponent(code)}${event ? `&event=${event}` : ''}`);
        setVil(x);
        keepLocal(`village:${code}:${event || ''}`, x);
      } catch (e) {
        const x = await getLocal(`village:${code}:${event || ''}`);
        if (!x) {
          setStep(1);
          throw e;
        }
        learnScene(x.scene_meta);
        setVil(x);
      }
    });
  const go = () =>
    act.run('s', async () => {
      const { c, f, g, p: pp } = ids.current;
      const add = async (id, file, kind, more = {}) =>
        send({
          id,
          claim: c,
          path: '/claims/{claim}/evidence',
          fields: { ...(more.origin ? { kind: 'photo', ...more } : await pack(file, kind)), client_id: id },
          file,
        });
      let r = await send({
        id: c,
        newClaim: c,
        path: '/farmer/claims',
        body: {
          client_id: c,
          area: vil.area,
          event: vil.event,
          crop,
          parcel_id: parcel,
          ring: parcel ? null : draw,
          agreed: true,
          declared,
          lang,
        },
      });
      if (photo) r = await add(f, photo, 'photo');
      if (gov) r = await add(g, gov, 'photo', { origin: 'official', office: TEAMS[team].en });
      if (paper) r = await add(pp, paper, 'paper');
      setEnd(r);
    });
  const chosen = vil?.parcels.features.find((x) => x.id === parcel),
    ring = chosen?.geometry.coordinates[0] || (draw?.length > 2 ? draw : null),
    next = (
      <Btn kind="main big" onClick={() => setStep(step + 1)}>
        {t('Next', 'पुढे')}
      </Btn>
    );
  const pick = (f, set, a, b) => (
    <>
      <label className={`bigbtn cam${f ? ' yes' : ''}`}>
        {f ? <Check size={34} strokeWidth={3} /> : <Camera size={34} />}
        <span>{f ? b : a}</span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => e.target.files[0] && set(e.target.files[0])}
        />
      </label>
      {f && <img className="shot" src={URL.createObjectURL(f)} alt="" />}
    </>
  );
  const found = (towns || []).filter((x) =>
    `${x.name.en} ${x.name.mr} ${x.name.hi} ${p(x.taluka)}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  if (end)
    return (
      <Phone tabs sample>
        <section className="q thanks">
          <Panu mood="happy" hello="hops" size={130} />
          <h1>
            {end === 'sent'
              ? t('Your claim is with the office', 'तुमचा दावा कार्यालयात पोहोचला')
              : t('Saved on your phone', 'तुमच्या फोनमध्ये जतन झाले')}
          </h1>
          <p>
            {end === 'sent'
              ? t(
                  'The officer will ask your neighbours. You do not need to do anything now.',
                  'अधिकारी तुमच्या शेजाऱ्यांना विचारतील. आता तुम्हाला काही करण्याची गरज नाही.',
                )
              : t(
                  'It will be sent when the internet is back. Open this app then.',
                  'इंटरनेट आल्यावर पाठवले जाईल. तेव्हा हे अ‍ॅप उघडा.',
                )}
          </p>
          <Btn kind="main big" onClick={() => nav('/farmer')}>
            {t('See my claim', 'माझा दावा पहा')}
          </Btn>
        </section>
      </Phone>
    );
  return (
    <Phone tabs back={() => (step > 1 ? setStep(step - 1) : nav('/farmer'))} step={step} of={7} sample>
      {step === 1 && (
        <section className="q">
          <h1>{t('Which is your village?', 'तुमचे गाव कोणते?')}</h1>
          <div className="row center">
            <Hear text={t('Which is your village?', 'तुमचे गाव कोणते?')} label={t('Listen', 'ऐका')} />
          </div>
          <Problem error={act.error} />
          {!towns && !act.error && <Wait>{t('Opening', 'उघडत आहे')}</Wait>}
          {towns?.length > 6 && (
            <label className="search">
              <Search size={18} aria-hidden />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('Type the first letters', 'पहिली अक्षरे लिहा')}
                aria-label={t('Find your village', 'तुमचे गाव शोधा')}
              />
            </label>
          )}
          <ul className="towns">
            {found.map((x) => (
              <li key={x.code}>
                <button type="button" aria-pressed={vil?.area === x.code} onClick={() => choose(x.code)}>
                  <MapPin size={24} aria-hidden />
                  <span>
                    <b>{p(x.name)}</b>
                    {x.taluka && (
                      <small>
                        {p(x.taluka)}, {p(x.district)}
                      </small>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {towns && (
            <p className="note">
              {t(
                'Your village is not here? Tell the office. They can add it.',
                'तुमचे गाव येथे नाही? कार्यालयाला सांगा. ते जोडू शकतात.',
              )}
            </p>
          )}
        </section>
      )}
      {step === 2 && vil?.events.length > 1 && !ev && (
        <section className="q">
          <h1>{t('What damaged your crop?', 'तुमच्या पिकाचे नुकसान कशामुळे झाले?', 'आपकी फ़सल का नुकसान किससे हुआ?')}</h1>
          <div className="row center">
            <Hear
              text={t('What damaged your crop?', 'तुमच्या पिकाचे नुकसान कशामुळे झाले?', 'आपकी फ़सल का नुकसान किससे हुआ?')}
              label={t('Listen', 'ऐका')}
            />
          </div>
          <ul className="towns">
            {vil.events.map((x) => {
              const { Icon } = KINDS[x.kind] || KINDS.flood;
              return (
                <li key={x.id}>
                  <button type="button" onClick={() => choose(vil.area, x.id)}>
                    <Icon size={28} aria-hidden />
                    <span>
                      <b>{p(x.name)}</b>
                      {!p(x.name).includes(day(x.date, true)) && (
                        <small>
                          {p(KINDS[x.kind])}, {day(x.date, true)}
                        </small>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {step === 2 && !(vil?.events.length > 1 && !ev) && (
        <section className="q">
          <h1>{t('Where is your field?', 'तुमचे शेत कुठे आहे?')}</h1>
          <div className="row center">
            <Hear
              text={t('Where is your field? Tap your field on the map.', 'तुमचे शेत कुठे आहे? नकाशावर तुमच्या शेतावर टॅप करा.')}
              label={t('Listen', 'ऐका')}
            />
          </div>
          <Problem error={act.error} />
          <div className="mini tall">
            {vil ? (
              <Suspense fallback={<Wait>{t('Opening the map', 'नकाशा उघडत आहे')}</Wait>}>
                <VillageMap
                  key={`${vil.area}-${vil.event}`}
                  scene={vil.scene}
                  base={topLayer(vil.scene)}
                  edge={vil.edge}
                  padding={14}
                  plain
                  parcels={vil.parcels}
                  selected={parcel}
                  onPick={(f) => {
                    setParcel(f.parcel);
                    setDraw(null);
                  }}
                  draw={draw}
                  onDraw={(c) => setDraw([...(draw || []), c])}
                  cover={[75.7246, 17.741]}
                />
              </Suspense>
            ) : (
              !act.error && <Wait>{t('Opening the map', 'नकाशा उघडत आहे')}</Wait>
            )}
          </div>
          {draw ? (
            <div className="row center">
              <p>{t('Tap each corner of your field.', 'तुमच्या शेताच्या प्रत्येक कोपऱ्यावर टॅप करा.')}</p>
              <Btn Icon={Undo2} disabled={!draw.length} onClick={() => setDraw(draw.slice(0, -1))}>
                {t('Undo', 'मागे घ्या')}
              </Btn>
              <Btn onClick={() => setDraw(null)}>{t('Stop', 'थांबवा')}</Btn>
            </div>
          ) : (
            <button
              type="button"
              className="link"
              onClick={() => {
                setParcel(null);
                setDraw([]);
              }}
            >
              <PencilRuler size={18} aria-hidden />
              {t('My field is not there', 'माझे शेत तिथे नाही')}
            </button>
          )}
          {!ring && !draw && (
            <p className="note">
              {t('Move the map with your finger to find your field.', 'तुमचे शेत शोधण्यासाठी बोटाने नकाशा सरकवा.')}
            </p>
          )}
          {ring && (
            <>
              <p className="ok">
                <Check size={20} aria-hidden />
                {chosen ? chosen.properties.area_ha : areaHa(ring).toFixed(2)} {t('hectares', 'हेक्टर')}
              </p>
              {next}
            </>
          )}
        </section>
      )}
      {step === 3 && (
        <section className="q">
          <h1>{t('Which crop was there?', 'तिथे कोणते पीक होते?')}</h1>
          <div className="row center">
            <Hear text={t('Which crop was there?', 'तिथे कोणते पीक होते?')} label={t('Listen', 'ऐका')} />
          </div>
          <div className="cropgrid">
            {Object.entries(CROPS).map(([k, [en, mr]]) => (
              <button
                type="button"
                key={k}
                aria-pressed={crop === k}
                onClick={() => {
                  setCrop(k);
                  setStep(4);
                }}
              >
                <CropArt id={k} size={62} />
                <span>{t(en, mr)}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {step === 4 && (
        <section className="q">
          <h1>{t('Stand in your field and take a photo', 'तुमच्या शेतात उभे राहून फोटो काढा')}</h1>
          <p>
            {t(
              'Allow location when the phone asks. It shows the photo is from your field.',
              'फोनने विचारल्यास लोकेशनला परवानगी द्या. फोटो तुमच्या शेतातील आहे हे त्यातून कळते.',
            )}
          </p>
          <Hear
            text={t(
              'Stand in your field and take a photo. Allow location when the phone asks.',
              'तुमच्या शेतात उभे राहून फोटो काढा. फोनने विचारल्यास लोकेशनला परवानगी द्या.',
            )}
            label={t('Listen', 'ऐका')}
          />
          {pick(photo, setPhoto, t('Take a photo', 'फोटो काढा'), t('Take it again', 'पुन्हा काढा'))}
          <details className="gov" open={!!gov}>
            <summary>{t('A government team already took a photo', 'सरकारी पथकाने आधीच फोटो काढला आहे')}</summary>
            <p>
              {t(
                'Add that photo if you have it. We compare its place with your field.',
                'तो फोटो असल्यास जोडा. आम्ही त्याचे स्थान तुमच्या शेताशी जुळवून पाहतो.',
              )}
            </p>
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
              <Camera size={20} aria-hidden />
              <span>{gov ? t('Choose another photo', 'दुसरा फोटो निवडा') : t('Choose the photo', 'फोटो निवडा')}</span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => e.target.files[0] && setGov(e.target.files[0])}
              />
            </label>
            {gov && <PhotoCheck file={gov} parcel={parcel} ring={draw} />}
          </details>
          {photo || gov ? (
            next
          ) : (
            <Btn kind="outline big" onClick={() => setStep(5)}>
              {t('I am not at the field now', 'मी आता शेतात नाही')}
            </Btn>
          )}
        </section>
      )}
      {step === 5 && (
        <section className="q">
          <h1>
            {t('Do you have any paper with your name and this field?', 'तुमचे नाव आणि हे शेत असलेला एखादा कागद आहे का?')}
          </h1>
          <p>{t('A seed bill, rent note or bank entry.', 'बियाण्याचे बिल, भाडे चिठ्ठी किंवा बँकेची नोंद.')}</p>
          <Hear
            text={t(
              'Do you have any paper with your name and this field? If not, that is okay.',
              'तुमचे नाव आणि हे शेत असलेला एखादा कागद आहे का? नसेल तरी चालेल.',
            )}
            label={t('Listen', 'ऐका')}
          />
          {pick(paper, setPaper, t('Yes, take its photo', 'हो, त्याचा फोटो काढा'), t('Take it again', 'पुन्हा काढा'))}
          {paper ? (
            next
          ) : (
            <Btn kind="outline big" onClick={() => setStep(6)}>
              {t('No, that is okay', 'नाही, चालेल')}
            </Btn>
          )}
        </section>
      )}
      {step === 6 && (
        <section className="q declare">
          <h1>{t('Self declaration', 'स्वयंघोषणापत्र')}</h1>
          <Hear text={[...DECLARE, READY_TO].map(p)} label={t('Listen', 'ऐका')} />
          <ol>
            {DECLARE.map((x) => (
              <li key={x.en}>{p(x)}</li>
            ))}
          </ol>
          <p className="lead">
            <b>{p(READY_TO)}</b>
          </p>
          <Btn
            kind="main big"
            Icon={Check}
            onClick={() => {
              setDeclared(true);
              setStep(7);
            }}
          >
            {t('Yes, I am ready to share it', 'हो, मी ती देण्यास तयार आहे')}
          </Btn>
          <Btn kind="outline big" onClick={() => nav('/farmer')}>
            {t('No, I do not want to share it', 'नाही, मला ती द्यायची नाही')}
          </Btn>
          <p className="note">{t('If you say no, nothing is saved.', 'तुम्ही नाही म्हटल्यास काहीही जतन होत नाही.')}</p>
        </section>
      )}
      {step === 7 && (
        <section className="q">
          <h1>{t('Send this to the officer?', 'हे अधिकाऱ्यांना पाठवायचे का?')}</h1>
          {ring && <FieldPicture scene={vil.scene} ring={ring} ratio={1.8} label={t('Your field', 'तुमचे शेत')} />}
          <dl className="recap">
            {[
              [t('Village', 'गाव'), p(vil?.name)],
              [t('Disaster', 'आपत्ती', 'आपदा'), p(vil?.events.find((x) => x.id === vil.event)?.name)],
              [t('Crop', 'पीक'), t(...(CROPS[crop] || ['', '']))],
              [t('Photo', 'फोटो'), photo ? t('Added', 'जोडला') : t('Later', 'नंतर')],
              ...(gov ? [[t('Official photo', 'अधिकृत फोटो'), t('Added', 'जोडला')]] : []),
              [t('Paper', 'कागद'), paper ? t('Added', 'जोडला') : t('None', 'नाही')],
              [t('Self declaration', 'स्वयंघोषणापत्र'), t('Yes', 'हो')],
            ].map(([k, x]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{x}</dd>
              </div>
            ))}
          </dl>
          <p className="note">
            <ShieldCheck size={18} aria-hidden /> {p(NOTICE.farmer)}
          </p>
          <Problem error={act.error} />
          <Btn kind="main big" Icon={Send} busy={act.busy === 's'} onClick={go}>
            {t('I agree, send it', 'मी सहमत आहे, पाठवा')}
          </Btn>
          <Btn kind="outline big" Icon={FileText} onClick={() => nav('/farmer')}>
            {t('No, leave', 'नाही, बाहेर पडा')}
          </Btn>
        </section>
      )}
    </Phone>
  );
}
const READY_TO = {
  en: 'Are you ready to share this information of your own free will?',
  mr: 'ही माहिती स्वतःच्या इच्छेने देण्यास तुम्ही तयार आहात का?',
};
