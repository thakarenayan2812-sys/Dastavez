// Recent disasters. The main officer adds one, chooses its villages, and claims are taken from that minute.
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Plus, RefreshCw, Satellite, Search, UsersRound } from 'lucide-react';
import Lines from '../Lines.jsx';
import { errorPair, post, useApi, useLive } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { KINDS } from '../disasters.js';
import { useGuide } from '../Panu.jsx';
import { Btn, Field, Input, Problem, useAct, Wait } from '../ui.jsx';
import Fold from '../Fold.jsx';
import SunMoon from '../figures/SunMoon.jsx';

const today = () => new Date(Date.now() + 198e5).toISOString().slice(0, 10); // the date in India
const STEPS = [
  {
    at: '[data-g="add-disaster"]',
    say: {
      en: 'Add a new disaster here. Farmers of the villages you choose can claim from that moment.',
      mr: 'नवीन आपत्ती येथे जोडा. तुम्ही निवडलेल्या गावांतील शेतकरी त्या क्षणापासून दावा करू शकतात.',
      hi: 'नई आपदा यहाँ जोड़ें। आपके चुने गाँवों के किसान उसी पल से दावा कर सकते हैं।',
    },
  },
  {
    at: '[data-g="disasters"]',
    say: {
      en: 'Each disaster keeps its own claims and satellite pictures. I look for new pictures every few hours.',
      mr: 'प्रत्येक आपत्तीचे दावे आणि उपग्रह चित्रे वेगळी राहतात. मी दर काही तासांनी नवीन चित्रे शोधते.',
      hi: 'हर आपदा के दावे और उपग्रह तस्वीरें अलग रहती हैं। मैं हर कुछ घंटों में नई तस्वीरें ढूँढती हूँ।',
    },
  },
];

export default function Disasters() {
  const { t, p, day, time } = useLang(),
    { me, reload } = useMe(),
    nav = useNavigate(),
    list = useApi('/disasters'),
    act = useAct(),
    [adding, setAdding] = useState(null), // null, 'new', or the disaster that gets more villages
    [fresh, setFresh] = useState(null);
  useLive((e) => ['pictures', 'disaster', 'claim_started'].includes(e.kind) && list.reload());
  useGuide(
    'disasters',
    {
      en: 'When something new happens, add it here. You do not have to wait for the satellite.',
      mr: 'नवीन काही घडल्यास ते येथे जोडा. उपग्रहाची वाट पाहण्याची गरज नाही.',
      hi: 'कुछ नया हो तो उसे यहाँ जोड़ें। उपग्रह का इंतज़ार करने की ज़रूरत नहीं।',
    },
    STEPS,
  );
  const show = (d, code) =>
    act.run(`go${d.id}`, async () => {
      if (code && code !== me.area.code) await post(`/villages/${code}/go`);
      await post(`/disasters/${d.id}/go`);
      await reload();
      nav('/officer');
    });
  return (
    <div className="page disasters">
      <header className="page-head">
        <Lines on="rail" />
        <div>
          <h1>{t('Disasters', 'आपत्ती', 'आपदाएँ')}</h1>
          <p>
            {me.main
              ? t(
                  'Add a recent disaster and its villages. Farmers can claim at once.',
                  'नुकतीच घडलेली आपत्ती आणि तिची गावे जोडा. शेतकरी लगेच दावा करू शकतात.',
                  'हाल की आपदा और उसके गाँव जोड़ें। किसान तुरंत दावा कर सकते हैं।',
                )
              : t(
                  'Disasters your village is part of. The main officer adds new ones.',
                  'तुमचे गाव ज्या आपत्तींमध्ये आहे त्या. नवीन आपत्ती मुख्य अधिकारी जोडतात.',
                  'वे आपदाएँ जिनमें आपका गाँव है। नई आपदा मुख्य अधिकारी जोड़ते हैं।',
                )}
          </p>
        </div>
        <SunMoon className="head-who" />
        {me.main && !adding && (
          <div data-g="add-disaster">
            <Btn kind="main" Icon={Plus} onClick={() => setAdding('new')}>
              {t('Add a recent disaster', 'नुकतीच घडलेली आपत्ती जोडा', 'हाल की आपदा जोड़ें')}
            </Btn>
          </div>
        )}
      </header>
      <Problem error={list.error || act.error} />
      {fresh && (
        <div className="opened" role="status">
          <Check size={26} aria-hidden />
          <div>
            <b>
              {p(fresh.name)}: {t('claims are open', 'दावे सुरू झाले', 'दावे शुरू हो गए')}
            </b>
            <p>
              {t(
                `Farmers of ${fresh.villages} village${fresh.villages === 1 ? '' : 's'} can claim now, and you can print paper forms for it. Satellite pictures are added by themselves when they are ready.`,
                `${fresh.villages} गावांतील शेतकरी आता दावा करू शकतात आणि तुम्ही यासाठी कागदी अर्ज छापू शकता. उपग्रह चित्रे तयार झाल्यावर आपोआप जोडली जातात.`,
                `${fresh.villages} गाँवों के किसान अब दावा कर सकते हैं, और आप इसके लिए कागज़ी फ़ॉर्म छाप सकते हैं। उपग्रह तस्वीरें तैयार होने पर अपने आप जुड़ जाती हैं।`,
              )}
            </p>
          </div>
          <Btn onClick={() => nav('/officer/new')}>{t('Print paper forms', 'कागदी अर्ज छापा', 'कागज़ी फ़ॉर्म छापें')}</Btn>
        </div>
      )}
      {adding && (
        <AddForm
          old={adding === 'new' ? null : adding}
          onClose={() => setAdding(null)}
          onDone={async (x) => {
            setAdding(null);
            setFresh(x);
            await reload();
            list.reload();
          }}
        />
      )}
      {list.loading && <Wait>{t('Reading the list', 'यादी वाचत आहे')}</Wait>}
      <ol className="dlist" data-g="disasters">
        {list.data?.map((d) => {
          const { Icon } = KINDS[d.kind] || KINDS.flood,
            wait = d.villages.filter((v) => v.state !== 'ready'),
            busy = d.villages.some((v) => v.looking),
            mine = d.villages.find((v) => v.code === me.area.code),
            why = wait.find((v) => v.note)?.note;
          return (
            <li key={d.id} className={me.area.event?.id === d.id ? 'now' : ''}>
              <span className="dicon">
                <Icon size={26} aria-hidden />
              </span>
              <div className="dmain">
                <h2>{p(d.name)}</h2>
                {!p(d.name).includes(day(d.date, true)) && (
                  <p>
                    {p(KINDS[d.kind])}, {day(d.date, true)}
                  </p>
                )}
                <span className={d.taking ? 'chip on' : 'chip'}>
                  {d.taking
                    ? t('Taking claims', 'दावे सुरू', 'दावे चालू')
                    : t('New claims stopped', 'नवीन दावे थांबवले', 'नए दावे रोके गए')}
                </span>
              </div>
              <dl>
                <div>
                  <dt>{t('Claims', 'दावे')}</dt>
                  <dd>{d.claims}</dd>
                </div>
                <div>
                  <dt>{t('Villages', 'गावे')}</dt>
                  <dd>{d.villages.length}</dd>
                </div>
              </dl>
              <div className="dsky">
                <p>
                  <Satellite size={17} aria-hidden />
                  {busy
                    ? t('Looking for satellite pictures', 'उपग्रह चित्रे शोधत आहे', 'उपग्रह तस्वीरें ढूँढ रही हूँ')
                    : !wait.length
                      ? t('Satellite pictures are ready', 'उपग्रह चित्रे तयार आहेत', 'उपग्रह तस्वीरें तैयार हैं')
                      : t(
                          `${d.villages.length - wait.length} of ${d.villages.length} villages have all pictures`,
                          `${d.villages.length} पैकी ${d.villages.length - wait.length} गावांची सर्व चित्रे आली`,
                          `${d.villages.length} में से ${d.villages.length - wait.length} गाँवों की सभी तस्वीरें आईं`,
                        )}
                </p>
                {!busy && wait.length > 0 && (
                  <small>
                    {why === 'no_radar'
                      ? t(
                          'The satellite has not passed over since that day. It comes every 6 to 12 days.',
                          'त्या दिवसानंतर उपग्रह अजून येथून गेलेला नाही. तो दर 6 ते 12 दिवसांनी येतो.',
                          'उस दिन के बाद उपग्रह अभी यहाँ से नहीं गुज़रा। वह हर 6 से 12 दिन में आता है।',
                        )
                      : why === 'cloudy'
                        ? t(
                            'Radar is here. A clear crop picture is still to come.',
                            'रडार चित्र आले आहे. पिकाचे स्वच्छ चित्र अजून यायचे आहे.',
                            'रडार तस्वीर आ गई है। फ़सल की साफ़ तस्वीर अभी आनी है।',
                          )
                        : why && why !== 'looking'
                          ? t(...errorPair(`place_${why}`))
                          : ''}
                    {wait[0].looked_at &&
                      ` ${t('Last checked', 'शेवटचे तपासले', 'पिछली जाँच')} ${time(wait[0].looked_at)}.`}
                  </small>
                )}
              </div>
              <div className="row">
                <Btn
                  kind="main small"
                  Icon={ArrowRight}
                  busy={act.busy === `go${d.id}`}
                  disabled={!d.villages.length}
                  onClick={() => show(d, mine ? null : [...d.villages].sort((a, b) => b.claims - a.claims)[0]?.code)}
                >
                  {t('Show its claims', 'याचे दावे दाखवा', 'इसके दावे दिखाएँ')}
                </Btn>
              </div>
              {(me.main || (wait.length > 0 && !busy)) && (
                <Fold name={`act${d.id}`} title={t('More actions', 'आणखी कृती', 'और काम')}>
                  <div className="row">
                    {wait.length > 0 && !busy && (
                      <Btn
                        kind="quiet small"
                        Icon={RefreshCw}
                        busy={act.busy === `l${d.id}`}
                        onClick={() =>
                          act.run(`l${d.id}`, async () => {
                            await post(`/disasters/${d.id}/look`);
                            await list.reload();
                          })
                        }
                      >
                        {t('Check for new pictures', 'नवीन चित्रे तपासा', 'नई तस्वीरें देखें')}
                      </Btn>
                    )}
                    {me.main && (
                      <>
                        <Btn kind="quiet small" Icon={Plus} onClick={() => setAdding(d)}>
                          {t('Add villages', 'गावे जोडा', 'गाँव जोड़ें')}
                        </Btn>
                        <Btn
                          kind="quiet small"
                          busy={act.busy === `t${d.id}`}
                          onClick={() =>
                            act.run(`t${d.id}`, async () => {
                              await post(`/disasters/${d.id}/taking`, { on: !d.taking });
                              await reload();
                              await list.reload();
                            })
                          }
                        >
                          {d.taking
                            ? t('Stop new claims', 'नवीन दावे थांबवा', 'नए दावे रोकें')
                            : t('Take claims again', 'पुन्हा दावे घ्या', 'फिर से दावे लें')}
                        </Btn>
                      </>
                    )}
                  </div>
                </Fold>
              )}
              {d.villages.length > 0 && (
                <Fold name={`dis${d.id}`} title={t('Villages', 'गावे')} note={d.villages.length}>
                  <ul>
                    {d.villages.map((v) => (
                      <li key={v.code}>
                        <button
                          type="button"
                          className="link"
                          disabled={!me.main && v.code !== me.area.code}
                          onClick={() => show(d, v.code)}
                        >
                          {p(v.name)}
                        </button>
                        <span>{v.claims}</span>
                      </li>
                    ))}
                  </ul>
                </Fold>
              )}
            </li>
          );
        })}
      </ol>
      <small className="fine">
        {t(
          'These three are read from water on the ground, which radar can see through clouds. Fire claims are not taken yet.',
          'या तिन्ही प्रकारांत जमिनीवरील पाणी मोजले जाते, जे रडारला ढगांतूनही दिसते. आगीचे दावे अजून घेतले जात नाहीत.',
          'इन तीनों में ज़मीन का पानी मापा जाता है, जो रडार को बादलों के पार भी दिखता है। आग के दावे अभी नहीं लिए जाते।',
        )}
      </small>
    </div>
  );
}

function AddForm({ old, onClose, onDone }) {
  const { t, p } = useLang(),
    act = useAct(),
    towns = useApi('/villages/opened'),
    [f, setF] = useState({ kind: 'flood', date: '', name: '' }),
    [pick, setPick] = useState(null),
    [q, setQ] = useState('');
  const has = useMemo(() => new Set(old?.villages.map((v) => v.code)), [old]),
    free = (towns.data || []).filter((v) => !has.has(v.code)),
    chosen = pick ?? new Set(),
    seen = free.filter((v) =>
      `${v.name.en} ${v.name.mr} ${v.name.hi} ${v.taluka?.en || ''}`.toLowerCase().includes(q.trim().toLowerCase()),
    ),
    all = free.length > 0 && chosen.size === free.length;
  const flip = (code) => {
    const s = new Set(chosen);
    if (!s.delete(code)) s.add(code);
    setPick(s);
  };
  return (
    <form
      className="addform"
      onSubmit={(e) => {
        e.preventDefault();
        act.run('add', async () => {
          const villages = [...chosen];
          if (old) {
            const r = await post(`/disasters/${old.id}/villages`, { villages });
            await onDone({ name: old.name, villages: r.villages });
          } else await onDone(await post('/disasters', { ...f, villages }));
        });
      }}
    >
      <h2>
        {old
          ? t(`Add villages to: ${old.name.en}`, `गावे जोडा: ${p(old.name)}`, `गाँव जोड़ें: ${p(old.name)}`)
          : t('A recent disaster', 'नुकतीच घडलेली आपत्ती', 'हाल की आपदा')}
      </h2>
      {!old && (
        <>
          <fieldset className="kinds">
            <legend>{t('What happened?', 'काय घडले?', 'क्या हुआ?')}</legend>
            {Object.entries(KINDS).map(([k, x]) => (
              <button type="button" key={k} aria-pressed={f.kind === k} onClick={() => setF({ ...f, kind: k })}>
                <x.Icon size={26} aria-hidden />
                {p(x)}
              </button>
            ))}
          </fieldset>
          <div className="cols">
            <Field label={t('On which day?', 'कोणत्या दिवशी?', 'किस दिन?')}>
              {(id) => (
                <input
                  id={id}
                  type="date"
                  required
                  min="2017-03-01"
                  max={today()}
                  value={f.date}
                  onChange={(e) => setF({ ...f, date: e.target.value })}
                />
              )}
            </Field>
            <Input
              label={t('Name, if people use one', 'नाव, असल्यास', 'नाम, अगर हो')}
              hint={t('For example: Sina river flood', 'उदाहरण: सीना नदीचा पूर', 'उदाहरण: सीना नदी की बाढ़')}
              maxLength="80"
              value={f.name}
              onChange={(x) => setF({ ...f, name: x })}
            />
          </div>
        </>
      )}
      <fieldset className="pickv">
        <legend>
          <UsersRound size={19} aria-hidden />
          {t('Which villages can claim?', 'कोणती गावे दावा करू शकतात?', 'कौन से गाँव दावा कर सकते हैं?')}
        </legend>
        <div className="row">
          <Btn kind="quiet small" onClick={() => setPick(all ? new Set() : new Set(free.map((v) => v.code)))}>
            {all ? t('Clear all', 'सर्व काढा', 'सब हटाएँ') : t('Choose all', 'सर्व निवडा', 'सब चुनें')}
          </Btn>
          {free.length > 8 && (
            <label className="search">
              <Search size={17} aria-hidden />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('Find a village', 'गाव शोधा')}
                aria-label={t('Find a village', 'गाव शोधा')}
              />
            </label>
          )}
        </div>
        {towns.loading && <Wait>{t('Reading the villages', 'गावे वाचत आहे')}</Wait>}
        <div className="vticks">
          {seen.map((v) => (
            <label key={v.code} className={chosen.has(v.code) ? 'on' : ''}>
              <input type="checkbox" checked={chosen.has(v.code)} onChange={() => flip(v.code)} />
              <span>
                <b>{p(v.name)}</b>
                <small>{v.taluka ? p(v.taluka) : t('Practice village', 'सरावासाठी गाव')}</small>
              </span>
            </label>
          ))}
        </div>
        <p className="note">
          {t('The village is not here?', 'गाव येथे नाही?', 'गाँव यहाँ नहीं है?')}{' '}
          <Link to="/officer/villages">
            {t('Open it first on All villages', 'ते आधी "सर्व गावे" मध्ये सुरू करा', 'पहले उसे "सभी गाँव" में शुरू करें')}
          </Link>
        </p>
      </fieldset>
      <Problem error={act.error || towns.error} />
      <div className="row">
        <Btn type="submit" kind="main" Icon={Check} busy={act.busy} disabled={!chosen.size || (!old && !f.date)}>
          {old
            ? t('Add these villages', 'ही गावे जोडा', 'ये गाँव जोड़ें')
            : t('Add it and start taking claims', 'जोडा आणि दावे सुरू करा', 'जोड़ें और दावे शुरू करें')}
        </Btn>
        <Btn onClick={onClose}>{t('Cancel', 'रद्द करा')}</Btn>
      </div>
    </form>
  );
}
