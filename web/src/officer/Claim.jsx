import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QR from 'qrcode-svg';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCheck,
  Eye,
  FileCheck2,
  FileText,
  Footprints,
  KeyRound,
  Hand,
  MessageSquarePlus,
  Printer,
  QrCode,
  ScanText,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { call, post, saveBlob, useApi, useLive } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { CropArt } from '../crops.jsx';
import { BeforeAfter, FieldPicture } from '../FieldPicture.jsx';
import FieldStory from '../FieldStory.jsx';
import { Count, Thread } from '../motion.jsx';
import { far, TEAMS } from '../PhotoCheck.jsx';
import { clock, useLeft } from '../lib/left.js';
import AskPeople from './AskPeople.jsx';
import { Decide, DecideButton, Decided } from './Decision.jsx';
import { CropChart } from '../CropChart.jsx';
import { useGuide, usePanu } from '../Panu.jsx';
import { toast } from '../feedback.jsx';
import Fold from '../Fold.jsx';
import { Btn, Dialog, Problem, STATUS, Status, useAct, Wait } from '../ui.jsx';
import { DOCS, MARKS } from './words.js';
import { READY } from '../ready.js';
import { EVENTS } from './events.js';

const STEPS = [
  {
    at: '[data-g="head"]',
    say: {
      en: 'The stamp shows how well the evidence agrees. "Verified" means sources agree. It never means approved.',
      mr: 'शिक्का दाखवतो की पुरावे किती जुळतात. "पडताळले" म्हणजे पुरावे जुळतात. याचा अर्थ मंजूर असा नाही.',
    },
  },
  {
    at: '[data-g="pics"]',
    say: {
      en: 'Scroll slowly and watch the flood reach this field. Below it, drag the line to compare before and after.',
      mr: 'हळू स्क्रोल करा आणि पूर या शेतापर्यंत कसा आला ते पहा. त्याखाली, आधी आणि नंतर पाहण्यासाठी रेषा सरकवा.',
    },
  },
  {
    at: '[data-g="four"]',
    say: {
      en: 'Every claim answers these four questions. Each one shows its reason in plain words.',
      mr: 'प्रत्येक दावा या चार प्रश्नांची उत्तरे देतो. प्रत्येकाचे कारण सोप्या शब्दांत दिले आहे.',
    },
  },
  {
    at: '[data-g="people"]',
    say: {
      en: 'You decide who to ask: two farmers and one village official. Each link works once, for 10 minutes. Answers appear here by themselves.',
      mr: 'कोणाला विचारायचे ते तुम्ही ठरवता: दोन शेतकरी आणि एक ग्राम अधिकारी. प्रत्येक लिंक एकदाच आणि 10 मिनिटे चालते. उत्तरे येथे आपोआप दिसतात.',
    },
  },
  {
    at: '[data-g="papers"]',
    say: {
      en: 'Add a photo or a paper. I can read printed papers, but you check and confirm.',
      mr: 'फोटो किंवा कागद जोडा. छापील कागद मी वाचू शकते, पण तपासून तुम्हीच खात्री करा.',
    },
  },
  {
    at: '[data-g="next"]',
    say: { en: 'This is the most useful next step for this claim.', mr: 'या दाव्यासाठी सर्वात उपयोगी पुढचे पाऊल हे आहे.' },
  },
  {
    at: '[data-g="make"]',
    say: {
      en: 'When you are ready, make the sealed claim file. Its QR code shows if anyone changes it later.',
      mr: 'तयार झाल्यावर मोहोरबंद दावा फाइल बनवा. नंतर कोणी बदल केल्यास तिचा QR कोड ते दाखवतो.',
    },
  },
];

export default function Claim() {
  const { id } = useParams(),
    { t, p, day, time, lang } = useLang(),
    nav = useNavigate(),
    { data: d, error, reload } = useApi(`/claims/${id}`),
    act = useAct(),
    { nudge } = usePanu(),
    { me, reload: again } = useMe(),
    [box, setBox] = useState(null),
    [looked, setLooked] = useState(false);
  const away = error?.code === 'not_found' && me.main && !looked;
  useEffect(() => {
    if (!away) return;
    // the main officer opened a claim of another village
    post(`/claims/${id}/go`)
      .then(again)
      .then(reload)
      .catch(() => {})
      .finally(() => setLooked(true));
  }, [away]);
  useLive((e) => {
    if (!e.claim || e.claim === id) reload();
  });
  const step = d?.steps[0];
  useGuide(
    'claim',
    {
      en: 'This is one claim, like a paper file. The stamp on top shows how well the evidence agrees.',
      mr: 'हा एक दावा आहे, कागदी फाइलसारखा. वरचा शिक्का पुरावे किती जुळतात ते दाखवतो.',
    },
    STEPS,
  );
  const [n, setN] = useState(null);
  useEffect(() => {
    if (!d) return;
    if (n !== null && d.answered > n)
      nudge({
        en: `A new answer has arrived. ${d.answered} of 3 people have answered.`,
        mr: `नवीन उत्तर आले आहे. 3 पैकी ${d.answered} जणांनी उत्तर दिले आहे.`,
        hi: `नया जवाब आया है। 3 में से ${d.answered} लोगों ने जवाब दिया है।`,
      });
    setN(d.answered);
  }, [d?.answered]);
  if (error && !d && !away)
    return (
      <div className="page">
        <Problem error={error} />
        <Link to="/officer" className="btn quiet">
          {t('Back to the village', 'गावाकडे परत')}
        </Link>
      </div>
    );
  if (!d) return <Wait>{t('Opening the file', 'फाइल उघडत आहे')}</Wait>;
  const dead = d.state !== 'open';
  const pack = () =>
    act.run('pack', async () => {
      const r = await post(`/claims/${id}/packet`, { lang });
      nav(`/officer/packets/${r.id}`);
    });
  const parts = [
    ['s-four', t('Four questions', 'चार प्रश्न')],
    ...(d.satellite ? [['s-sky', t('From space', 'अवकाशातून')]] : []),
    ['s-people', t('Witnesses', 'साक्षीदार')],
    ['s-papers', t('Photos and papers', 'फोटो आणि कागद')],
    ['s-gaps', t('Missing and uncertain', 'नसलेले आणि अनिश्चित')],
    ['s-past', t('Earlier claims', 'आधीचे दावे')],
  ];
  return (
    <div className="claim">
      <div className="file-bar">
        <b>{p(d.name)}</b>
        <span>{d.id}</span>
        <Status s={d.status} />
        <Thread items={parts} label={t('Parts of this file', 'या फाइलचे भाग')} />
      </div>
      <article className="file">
        <header className="file-head" data-g="head">
          <Link to="/officer" className="back">
            <ArrowLeft size={18} aria-hidden />
            {t('Village', 'गाव')}
          </Link>
          <div className="title">
            <CropArt id={d.crop} size={58} />
            <div>
              <h1>{p(d.name)}</h1>
              <p>
                {d.id}, {p(d.crop_name)}, {p(d.season_name)}, {d.area_ha} {t('ha', 'हेक्टर')}
                {d.sample && <em>{t('Sample', 'नमुना')}</em>}
              </p>
              <p className="from-event">{p(d.event_name)}</p>
            </div>
            <Status s={d.status} big />
          </div>
          <MainFiles d={d} dead={dead} reload={reload} />
          {dead && (
            <p className="problem">
              {d.state === 'closed'
                ? t(
                    'Consent was withdrawn. This claim is closed and is not used.',
                    'संमती मागे घेतली आहे. हा दावा बंद आहे आणि वापरला जात नाही.',
                  )
                : t('The details were erased on request.', 'विनंतीनुसार माहिती पुसली आहे.')}
            </p>
          )}
          {d.decision && <Decided x={d.decision} phone={d.on_phone} onChange={() => setBox('decide')} />}
          {d.review_state === 'reviewed' && !d.decision && (
            <p className="ok">
              <ClipboardCheck size={18} aria-hidden />
              {t('You marked this file as reviewed.', 'तुम्ही ही फाइल तपासली आहे.')}
            </p>
          )}
        </header>

        <section id="s-four" data-g="four">
          <h2>{t('Four questions', 'चार प्रश्न')}</h2>
          <div className="four">
            {d.reasons.map((r, i) => (
              <div key={r.q.en} className={`is-${r.status} rise`}>
                <header>
                  <h3>{p(r.q)}</h3>
                  <Status s={r.status} />
                </header>
                <p>{p(r.text)}</p>
                {i === 0 && d.satellite && (
                  <small>
                    {d.satellite.sureness.firm
                      ? t(
                          `Firm: same result with all ${d.satellite.sureness.runs} settings`,
                          `पक्का निकाल: सर्व ${d.satellite.sureness.runs} सेटिंगमध्ये सारखाच`,
                          `पक्का नतीजा: सभी ${d.satellite.sureness.runs} सेटिंग में एक जैसा`,
                        )
                      : t(
                          `Unsure: changes with the settings, ${Math.round(d.satellite.sureness.low * 100)}% to ${Math.round(d.satellite.sureness.high * 100)}%`,
                          `खात्री नाही: सेटिंगनुसार बदलतो, ${Math.round(d.satellite.sureness.low * 100)}% ते ${Math.round(d.satellite.sureness.high * 100)}%`,
                          `पक्का नहीं: सेटिंग के साथ बदलता है, ${Math.round(d.satellite.sureness.low * 100)}% से ${Math.round(d.satellite.sureness.high * 100)}%`,
                        )}
                  </small>
                )}
                {i === 2 && d.land_use && (
                  <small>
                    {t('ISRO Bhuvan land use, 2015-16', 'इस्रो भुवन जमीन वापर, 2015-16')}: {p(d.land_use)}
                  </small>
                )}
              </div>
            ))}
          </div>
        </section>

        {d.satellite ? (
          <div id="s-sky" className="sky" data-g="pics">
            <section className="storybox">
              <h2>{t('The flood, day by day', 'पूर, दिवसेंदिवस', 'बाढ़, दिन-ब-दिन')}</h2>
              <p className="note">
                {t(
                  'Keep scrolling. The satellite comes down to this field.',
                  'स्क्रोल करत रहा. उपग्रहाचे चित्र या शेतापर्यंत जवळ येते.',
                  'स्क्रोल करते रहें। उपग्रह की तस्वीर इस खेत तक पास आती है।',
                )}
              </p>
              <FieldStory scene={d.scene} ring={d.ring} sat={d.satellite} dates={d.dates} />
            </section>
            <Fold name="compare" open title={t('Before and after', 'आधी आणि नंतर', 'पहले और बाद में')}>
              <BeforeAfter scene={d.scene} ring={d.ring} dates={d.dates} />
            </Fold>
            <Fold
              name="chart"
              title={t('Crop greenness over the season', 'हंगामातील पिकाचा हिरवेपणा', 'मौसम भर फ़सल की हरियाली')}
            >
              <CropChart crop={d.satellite.crop} radar={d.satellite.radar} flood={d.disaster_date} />
            </Fold>
          </div>
        ) : d.waiting && d.ring ? (
          <div className="skyless">
            <FieldPicture scene={d.scene} ring={d.ring} label={t('The field, seen from above', 'वरून दिसणारे शेत')} />
            <div>
              <h2>{t('Waiting for the satellite', 'उपग्रहाची वाट पाहत आहे', 'उपग्रह का इंतज़ार है')}</h2>
              <p>
                {t(
                  'This picture is from before the disaster. When the satellite has passed over, this field is measured by itself. You can collect the other evidence now.',
                  'हे चित्र आपत्तीच्या आधीचे आहे. उपग्रह गेल्यावर हे शेत आपोआप मोजले जाईल. इतर पुरावा तुम्ही आताच गोळा करू शकता.',
                  'यह तस्वीर आपदा से पहले की है। उपग्रह के गुज़रने पर यह खेत अपने आप मापा जाएगा। बाकी सबूत आप अभी जुटा सकते हैं।',
                )}
              </p>
            </div>
          </div>
        ) : (
          <p className="empty">{t('No satellite reading for this field.', 'या शेताची उपग्रह नोंद नाही.')}</p>
        )}

        <People d={d} reload={reload} dead={dead} />
        <Papers d={d} reload={reload} dead={dead} />

        <Fold
          id="s-gaps"
          name="gaps"
          title={t('Missing and uncertain', 'नसलेले आणि अनिश्चित')}
          note={t(`${8 - d.completeness} missing`, `${8 - d.completeness} नाहीत`, `${8 - d.completeness} नहीं हैं`)}
        >
          <div className="two">
            <div>
              <h3>{t('What is missing', 'काय उपलब्ध नाही')}</h3>
              <ul className="dots">
                {d.items
                  .filter((i) => !i.have)
                  .map((i) => (
                    <li key={i.code}>{p(i.name)}</li>
                  ))}
                {d.completeness === 8 && (
                  <li>{t('Nothing. All eight items are here.', 'काहीही नाही. आठही गोष्टी येथे आहेत.')}</li>
                )}
              </ul>
            </div>
            <div>
              <h3>{t('What is uncertain', 'कशाबद्दल खात्री नाही')}</h3>
              <ul className="dots">
                {d.uncertain.map((u) => (
                  <li key={u.en}>{p(u)}</li>
                ))}
              </ul>
            </div>
          </div>
        </Fold>

        <Fold
          id="s-past"
          name="past"
          title={t('Earlier claims in the records', 'नोंदींमधील आधीचे दावे')}
          note={d.history.available ? d.history.claims.length : 0}
        >
          {d.history.available ? (
            <table className="plain">
              <thead>
                <tr>
                  <th>{t('Season', 'हंगाम')}</th>
                  <th>{t('Scheme', 'योजना')}</th>
                  <th>{t('Recorded decision', 'नोंदलेला निर्णय')}</th>
                  <th>{t('Recorded reason', 'नोंदलेले कारण')}</th>
                </tr>
              </thead>
              <tbody>
                {d.history.claims.map((h) => (
                  <tr key={h.season + h.scheme.en}>
                    <td>{p(h.season_name)}</td>
                    <td>
                      {p(h.scheme)}
                      {h.sample && <em>{t('Sample', 'नमुना')}</em>}
                    </td>
                    <td>{p(h.decision_name)}</td>
                    <td>{p(h.reason) || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="empty">
              {t(
                'Previous claim history: not available from the records we have.',
                'आधीच्या दाव्यांचा इतिहास: आमच्याकडील नोंदींमध्ये उपलब्ध नाही.',
              )}
            </p>
          )}
        </Fold>

        <details className="log">
          <summary>
            {t(
              `Full history, ${d.events.length} entries`,
              `संपूर्ण इतिहास, ${d.events.length} नोंदी`,
              `पूरा इतिहास, ${d.events.length} प्रविष्टियाँ`,
            )}
            {d.chain_ok ? (
              <span className="ok">
                <ShieldCheck size={16} aria-hidden />
                {t('Unchanged', 'बदल नाही')}
              </span>
            ) : (
              <span className="problem">{t('This history does not match its seal', 'हा इतिहास मोहोरेशी जुळत नाही')}</span>
            )}
          </summary>
          <ol>
            {d.events
              .slice()
              .reverse()
              .map((e) => (
                <li key={e.seq}>
                  <b>{p(EVENTS[e.type]) || e.type}</b>
                  <span>{time(e.at)}</span>
                  <code title="SHA-256">{e.hash}</code>
                </li>
              ))}
          </ol>
        </details>
      </article>

      <aside className="desk">
        {!dead && (
          <section className="next" data-g="next">
            <h2>{t('What would complete this claim?', 'हा दावा कशाने पूर्ण होईल?')}</h2>
            {step ? (
              <ol>
                {d.steps.map((s) => (
                  <li key={s.code}>
                    <b>{p(s.text)}</b>
                    {s.gain > 0 && (
                      <span>
                        {t('Then', 'नंतर')}: <Status s={s.then} />
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p>{t('Nothing more is needed. Read it and decide.', 'आणखी काही गरज नाही. वाचून निर्णय घ्या.')}</p>
            )}
          </section>
        )}
        {!dead && (
          <section className="make" data-g="make">
            <Problem error={act.error} />
            <Btn kind="main big" Icon={FileCheck2} busy={act.busy === 'pack'} onClick={pack}>
              {t('Make the claim file', 'दावा फाइल बनवा')}
            </Btn>
            {!d.decision && d.ring && <DecideButton onClick={() => setBox('decide')} />}
            <Fold name="actions" title={t('More actions', 'आणखी कृती', 'और काम')}>
              <div className="btns">
                <Btn Icon={MessageSquarePlus} onClick={() => setBox('ask')}>
                  {t('Request more evidence', 'आणखी पुरावा मागवा')}
                </Btn>
                <Btn
                  Icon={ClipboardCheck}
                  busy={act.busy === 'rev'}
                  onClick={() =>
                    act.run('rev', async () => {
                      const old = d.review_state === 'reviewed' ? 'reviewed' : 'draft',
                        set = async (state) => {
                          await post(`/claims/${id}/review`, { state });
                          reload();
                        };
                      await set(old === 'reviewed' ? 'draft' : 'reviewed');
                      toast(
                        old === 'reviewed'
                          ? { en: 'The review is open again.', mr: 'तपासणी पुन्हा सुरू झाली.', hi: 'जाँच फिर से खुल गई।' }
                          : {
                              en: `${id} is marked as reviewed.`,
                              mr: `${id} तपासले म्हणून नोंदवले.`,
                              hi: `${id} जाँचा हुआ दर्ज हुआ।`,
                            },
                        { undo: () => set(old) },
                      );
                    })
                  }
                >
                  {d.review_state === 'reviewed'
                    ? t('Open the review again', 'तपासणी पुन्हा सुरू करा')
                    : t('Mark as reviewed', 'तपासले म्हणून नोंदवा')}
                </Btn>
                <Btn Icon={Footprints} onClick={() => setBox('note')}>
                  {t('Add a note or visit', 'टीप किंवा भेट नोंदवा')}
                </Btn>
                <Btn
                  Icon={Printer}
                  busy={act.busy === 'rec'}
                  onClick={() =>
                    act.run('rec', async () =>
                      saveBlob(await post(`/claims/${id}/receipt`, { lang }), `${id}_receipt.pdf`),
                    )
                  }
                >
                  {t("Farmer's receipt", 'शेतकऱ्याची पावती')}
                </Btn>
                <Btn Icon={KeyRound} onClick={() => setBox('pin')}>
                  {t('Reset PIN', 'नवीन PIN कोड')}
                </Btn>
              </div>
            </Fold>
            {d.packets.length > 0 && (
              <ul className="packs" aria-label={t('Claim files made', 'बनवलेल्या दावा फाइल', 'बनी हुई दावा फ़ाइलें')}>
                {d.packets.map((k) => (
                  <li key={k.id}>
                    <Link to={`/officer/packets/${k.id}`}>
                      <FileText size={16} aria-hidden />
                      {t(`Claim file ${k.version}`, `दावा फाइल ${k.version}`, `दावा फ़ाइल ${k.version}`)}
                    </Link>
                    <span>{time(k.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <Fold
          name="items"
          className="items box"
          title={t(
            `${d.completeness} of 8 items present`,
            `8 पैकी ${d.completeness} पुरावे उपलब्ध`,
            `8 में से ${d.completeness} सबूत मौजूद`,
          )}
        >
          <ul>
            {d.items.map((i) => (
              <li key={i.code} className={i.have ? 'on' : ''}>
                <i>{i.have && <Check size={13} strokeWidth={3.5} aria-hidden />}</i>
                {p(i.name)}
                <span className="sr">{i.have ? t('present', 'उपलब्ध') : t('missing', 'नाही')}</span>
              </li>
            ))}
          </ul>
          <p className={d.declared ? 'signed' : 'signed no'}>
            <Hand size={17} aria-hidden />
            {d.declared
              ? `${t('Self declaration given', 'स्वयंघोषणा दिली आहे')}, ${day(d.declared, true)}`
              : t('No self declaration', 'स्वयंघोषणा नाही')}
          </p>
          <p className="strength">
            <span>{t('Strength of evidence', 'पुराव्याची ताकद')}</span>
            <b>
              <Count to={d.strength} />
            </b>
            <i>
              <em style={{ width: `${d.strength}%` }} />
            </i>
            <small>
              {t('Only sets the reading order. Not an approval score.', 'फक्त वाचण्याचा क्रम ठरवते. मंजुरीचा गुण नाही.')}
            </small>
          </p>
        </Fold>
        {d.checks.length > 0 && (
          <Fold name="checks" className="checks box" title={t('Points to check', 'तपासायचे मुद्दे')} note={d.checks.length}>
            <ul className="dots">
              {d.checks.map((c) => (
                <li key={c.text.en}>{p(c.text)}</li>
              ))}
            </ul>
            <small>
              {t(
                'These are questions for you. They do not change the status.',
                'हे तुमच्यासाठी प्रश्न आहेत. त्यामुळे स्थिती बदलत नाही.',
              )}
            </small>
          </Fold>
        )}
        {!dead && <Ask d={d} />}
        {d.requests.length > 0 && (
          <Fold
            name="notes"
            className="box"
            title={t('Notes and requests', 'टिपा आणि विनंत्या')}
            note={d.requests.length}
          >
            <ul className="notes">
              {d.requests.map((r) => (
                <li key={r.id}>
                  <b>{p(KINDS[r.kind])}</b>
                  <p>{r.text || p(READY[r.kind])}</p>
                  <small>
                    {r.by}, {time(r.at)}
                    {!['note', 'visit'].includes(r.kind) &&
                      (r.done_at
                        ? `. ${t('Farmer replied', 'शेतकऱ्याने उत्तर दिले')} ${time(r.done_at)}`
                        : `. ${t('Waiting', 'प्रतीक्षा')}`)}
                  </small>
                </li>
              ))}
            </ul>
          </Fold>
        )}
        {!dead && <Hearing id={id} />}
        <small className="fine">
          {t(
            'Dastavez does not approve claims and does not prove ownership. The officer decides.',
            'दस्तावेज़ दावे मंजूर करत नाही आणि मालकी सिद्ध करत नाही. निर्णय अधिकारी घेतात.',
          )}
          {d.form_no && ` ${t('Paper form', 'कागदी अर्ज')} ${d.form_no}.`} {p(d.event_name)}.
        </small>
      </aside>
      {box === 'ask' && (
        <Request
          id={id}
          onClose={() => setBox(null)}
          done={() => {
            setBox(null);
            reload();
          }}
          kinds={['paper', 'photo', 'field', 'witness']}
          title={t('Request more evidence', 'आणखी पुरावा मागवा')}
        />
      )}
      {box === 'note' && (
        <Request
          id={id}
          onClose={() => setBox(null)}
          done={() => {
            setBox(null);
            reload();
          }}
          kinds={['note', 'visit']}
          title={t('Add a note or visit', 'टीप किंवा भेट नोंदवा')}
        />
      )}
      {box === 'decide' && <Decide d={d} onClose={() => setBox(null)} done={reload} />}
      {box === 'pin' && <Pin id={id} onClose={() => setBox(null)} />}
    </div>
  );
}

const KINDS = {
  note: { en: 'Note', mr: 'टीप' },
  visit: { en: 'Field visit', mr: 'शेत भेट' },
  photo: { en: 'Photo of the field', mr: 'शेताचा फोटो' },
  paper: { en: 'Any paper', mr: 'कोणताही कागद' },
  field: { en: 'Mark the field again', mr: 'शेत पुन्हा दाखवा' },
  witness: { en: 'Village answers', mr: 'गावातील उत्तरे' },
};

function Request({ id, onClose, done, kinds, title }) {
  const { t, p } = useLang(),
    act = useAct(),
    [kind, setKind] = useState(kinds[0]),
    [text, setText] = useState(p(READY[kinds[0]]));
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="seg wrap">
        {kinds.map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={k === kind}
            onClick={() => {
              setKind(k);
              if (p(READY[k])) setText(p(READY[k]));
            }}
          >
            {p(KINDS[k])}
          </button>
        ))}
      </div>
      <label className="field">
        <span>
          {['note', 'visit'].includes(kind)
            ? t('What did you see or decide to remember?', 'तुम्ही काय पाहिले किंवा लक्षात ठेवायचे आहे?')
            : t('The farmer sees this message', 'शेतकऱ्याला हा संदेश दिसतो')}
        </span>
        <textarea rows="4" maxLength="600" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <Problem error={act.error} />
      <div className="row end">
        <Btn onClick={onClose}>{t('Cancel', 'रद्द करा')}</Btn>
        <Btn
          kind="main"
          Icon={Send}
          busy={act.busy}
          onClick={() =>
            act.run('x', async () => {
              await post(`/claims/${id}/requests`, { kind, text: text.trim() === p(READY[kind]) ? '' : text });
              done();
            })
          }
        >
          {['note', 'visit'].includes(kind) ? t('Save', 'जतन करा') : t('Send', 'पाठवा')}
        </Btn>
      </div>
    </Dialog>
  );
}

function Pin({ id, onClose }) {
  const { t } = useLang(),
    act = useAct(),
    [code, setCode] = useState(null);
  return (
    <Dialog title={t('New PIN for the farmer', 'शेतकऱ्यासाठी नवीन PIN')} onClose={onClose}>
      <p>
        {t(
          'Check who the person is first. Then give them this one-time code. It works for 30 minutes.',
          'आधी व्यक्तीची ओळख तपासा. मग हा एकदाच चालणारा कोड द्या. तो 30 मिनिटे चालतो.',
        )}
      </p>
      {code ? (
        <p className="code">{code}</p>
      ) : (
        <Btn
          kind="main"
          Icon={KeyRound}
          busy={act.busy}
          onClick={() => act.run('x', async () => setCode((await post(`/claims/${id}/pin-reset`)).code))}
        >
          {t('Make a code', 'कोड बनवा')}
        </Btn>
      )}
      <Problem error={act.error} />
    </Dialog>
  );
}

function Hearing({ id }) {
  const { t, p } = useLang(),
    { data } = useApi(`/claims/${id}/summary`);
  return data ? (
    <Fold name="hears" className="plainwords box" title={t('What the farmer hears', 'शेतकऱ्याला काय ऐकू येते')}>
      <p>{p(data)}</p>
    </Fold>
  ) : null;
}

export const ANSWER = {
  yes: { en: 'Yes', mr: 'हो' },
  no: { en: 'No', mr: 'नाही' },
  unsure: { en: 'Not sure', mr: 'नक्की माहीत नाही' },
  named: { en: 'The named farmer', mr: 'नमूद शेतकरी' },
  other: { en: 'Someone else', mr: 'दुसरे कोणी' },
};

function People({ d, reload, dead }) {
  const { t, p, time } = useLang(),
    [ask, setAsk] = useState(null);
  return (
    <Fold
      id="s-people"
      data-g="people"
      name="people"
      title={t('Witness answers', 'साक्षीदारांची उत्तरे')}
      note={t(`${d.answered} of 3`, `3 पैकी ${d.answered}`, `3 में से ${d.answered}`)}
    >
      <div className="people">
        {d.witnesses.map((w) => (
          <div key={w.role} className={`rise ${w.answer ? 'in' : ''}`}>
            <h3>
              <Users size={18} aria-hidden />
              {p(w.role_name)}
            </h3>
            {w.asked && (
              <p className="who-asked">
                <b>{p(w.asked.name)}</b>
                {w.role === 'official' && `, ${p(w.asked.kind_name)}`}
              </p>
            )}
            {w.answer ? (
              <>
                <dl>
                  <dt>{t('Water came?', 'पाणी आले?')}</dt>
                  <dd data-a={w.answer.flood}>{p(ANSWER[w.answer.flood])}</dd>
                  <dt>{t('Crop damaged?', 'नुकसान झाले?')}</dt>
                  <dd data-a={w.answer.damage}>{p(ANSWER[w.answer.damage])}</dd>
                  <dt>{t('Who grew it?', 'पीक कोणाचे?')}</dt>
                  <dd data-a={w.answer.grower}>{w.answer.grower_name || p(ANSWER[w.answer.grower])}</dd>
                </dl>
                {w.answer.grower_name && <Compare id={d.id} w={w} name={p(d.name)} dead={dead} reload={reload} />}
                <small>
                  {w.answer.via === 'paper'
                    ? t(
                        `On paper, typed by ${w.answer.entered_by}`,
                        `कागदावर, ${w.answer.entered_by} यांनी भरले`,
                        `कागज़ पर, ${w.answer.entered_by} ने भरा`,
                      )
                    : t('Answered on a phone', 'फोनवर उत्तर दिले')}
                  , {time(w.answer.at)}
                  {w.answer.distance_km != null &&
                    `, ${w.answer.distance_km} ${t('km from the field', 'किमी शेतापासून')}`}
                </small>
              </>
            ) : (
              <Pending w={w} dead={dead} onAsk={() => setAsk(w.role)} />
            )}
          </div>
        ))}
      </div>
      {ask && <AskPeople d={d} role={ask} reload={reload} onClose={() => setAsk(null)} />}
    </Fold>
  );
}

/** The witness wrote a name. The app compares spelling; the officer has the last word. */
function Compare({ id, w, name, dead, reload }) {
  const { t } = useLang(),
    act = useAct(),
    { grower: g, grower_by: by } = w.answer,
    set = (same) =>
      act.run(String(same), async () => {
        await post(`/claims/${id}/grower/${w.role}`, { same });
        reload();
      });
  return (
    <div className={`namecheck ${g}`}>
      <p>
        {g === 'named'
          ? t(`Matches ${name}`, `${name} यांच्याशी जुळते`, `${name} से मिलता है`)
          : g === 'near'
            ? t(
                `Close to ${name}. Is it the same person?`,
                `${name} यांच्याशी जवळपास जुळते. तीच व्यक्ती आहे का?`,
                `${name} से मिलता-जुलता है। क्या वही व्यक्ति है?`,
              )
            : t(`Different from ${name}`, `${name} यांच्यापेक्षा वेगळे`, `${name} से अलग`)}
        {by && ` (${t(`compared by ${by}`, `${by} यांनी तुलना केली`, `${by} ने मिलाया`)})`}
      </p>
      <Problem error={act.error} />
      {!dead && (
        <div className="row">
          {g !== 'named' && (
            <Btn kind="quiet small" busy={act.busy === 'true'} onClick={() => set(true)}>
              {t('Same person', 'तीच व्यक्ती', 'वही व्यक्ति')}
            </Btn>
          )}
          {g !== 'other' && (
            <Btn kind="quiet small" busy={act.busy === 'false'} onClick={() => set(false)}>
              {t('Different person', 'वेगळी व्यक्ती', 'अलग व्यक्ति')}
            </Btn>
          )}
        </div>
      )}
    </div>
  );
}

function Pending({ w, dead, onAsk }) {
  const { t, p } = useLang(),
    left = useLeft(w.until);
  return (
    <>
      <p role={left ? 'timer' : undefined}>
        {left > 0
          ? t(`Waiting. ${clock(left)} left`, `प्रतीक्षा. ${clock(left)} शिल्लक`, `इंतज़ार। ${clock(left)} बाकी`)
          : w.asked
            ? t('No answer came in 10 minutes.', '10 मिनिटांत उत्तर आले नाही.')
            : w.passed.length
              ? t('Ask someone else.', 'दुसऱ्या कोणाला विचारा.', 'किसी और से पूछें।')
              : t('Not asked yet.', 'अजून विचारले नाही.')}
      </p>
      {w.passed.length > 0 && (
        <p className="passed">
          {t(
            `Did not know this field: ${w.passed.map((x) => x.name.en).join(', ')}`,
            `हे शेत माहीत नव्हते: ${w.passed.map((x) => p(x.name)).join(', ')}`,
            `यह खेत नहीं जानते थे: ${w.passed.map((x) => p(x.name)).join(', ')}`,
          )}
        </p>
      )}
      {!dead && (
        <Btn kind="quiet small" Icon={QrCode} onClick={onAsk}>
          {w.asked ? t('Ask again', 'पुन्हा विचारा') : t('Choose who to ask', 'कोणाला विचारायचे ते निवडा')}
        </Btn>
      )}
    </>
  );
}

export function Qr({ text, size = 200 }) {
  const path = useMemo(() => {
    const m = new QR({ content: text, padding: 0, ecl: 'M' }).qrcode.modules;
    let s = '';
    m.forEach((c, x) =>
      c.forEach((v, y) => {
        if (v) s += `M${x} ${y}h1v1h-1z`;
      }),
    );
    return { s, n: m.length };
  }, [text]);
  const { t } = useLang();
  return (
    <svg
      className="qr"
      role="img"
      aria-label={t('QR code', 'QR कोड')}
      viewBox={`-2 -2 ${path.n + 4} ${path.n + 4}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
    >
      <rect x="-2" y="-2" width="100%" height="100%" fill="#fff" />
      <path d={path.s} fill="#123F4B" />
    </svg>
  );
}

const fileOf = (e) => `/api/files/${e.id}?v=${e.sha256.slice(0, 8)}`,
  isPdf = (e) => e.mime === 'application/pdf';

/** A word to press, for every file. A PDF opens in its own tab, a picture opens over the page. */
function OpenFile({ e, onView, children }) {
  const { t } = useLang(),
    say = children || t('Open', 'उघडा', 'खोलें');
  return isPdf(e) ? (
    <a className="btn quiet small" href={fileOf(e)} target="_blank" rel="noreferrer">
      <Eye size={18} aria-hidden />
      <span>{say}</span>
    </a>
  ) : (
    <Btn kind="quiet small" Icon={Eye} onClick={() => onView(e)}>
      {say}
    </Btn>
  );
}

/** The small picture. If it does not load, a file sign stands in its place, so there is always something to press. */
function Small({ e, alt }) {
  const [bad, setBad] = useState(false);
  return isPdf(e) || bad ? (
    <FileText size={54} aria-label={isPdf(e) ? 'PDF' : alt} />
  ) : (
    <img src={fileOf(e)} alt={alt} loading="lazy" onError={() => setBad(true)} />
  );
}

function FileView({ e, onClose }) {
  const { t, p } = useLang();
  return (
    <Dialog
      title={e.kind === 'photo' ? t('Photo of the field', 'शेताचा फोटो') : p(e.doc_name) || t('Paper form', 'कागदी अर्ज')}
      onClose={onClose}
      wide
    >
      <img className="full" src={fileOf(e)} alt="" />
      <small>
        {t('Hidden location data is removed from this copy.', 'या प्रतीतून लपलेली स्थान माहिती काढली आहे.')}{' '}
        <a href={`/api/files/${e.id}?original=1`} target="_blank" rel="noreferrer">
          {t('Open the original', 'मूळ फाइल उघडा')}
        </a>
      </small>
    </Dialog>
  );
}

/** The scanned form and the finished claim file, at the top of the claim, so they are never hidden in a closed part. */
function MainFiles({ d, dead, reload }) {
  const { t } = useLang(),
    act = useAct(),
    [view, setView] = useState(null),
    forms = d.evidence.filter((e) => e.kind === 'form' && e.has_file),
    made = d.state === 'erased' ? null : d.packets[0],
    lost = !!d.form_no && !forms.length && !dead;
  const add = (ev) => {
    const files = [...ev.target.files];
    ev.target.value = '';
    if (files.length)
      act.run('scan', async () => {
        try {
          for (const f of files) {
            const x = new FormData();
            x.append('kind', 'form');
            x.append('file', f);
            await call(`/claims/${d.id}/evidence`, { form: x });
          }
          toast({ en: 'The paper form is saved.', mr: 'कागदी अर्ज जतन झाला.', hi: 'कागज़ी फ़ॉर्म सेव हो गया।' });
        } finally {
          reload();
        }
      });
  };
  if (!forms.length && !made && !lost) return null;
  return (
    <div className="main-files">
      {lost && (
        <p className="note">
          {t(
            `The scan of paper form ${d.form_no} is not saved in this claim.`,
            `कागदी अर्ज ${d.form_no} ची प्रत या दाव्यात जतन झालेली नाही.`,
            `कागज़ी फ़ॉर्म ${d.form_no} की प्रति इस दावे में सेव नहीं है।`,
          )}
        </p>
      )}
      <div className="row">
        {lost && (
          <label className="btn quiet small">
            <Upload size={18} aria-hidden />
            <span>{t('Add the paper form', 'कागदी अर्ज जोडा', 'कागज़ी फ़ॉर्म जोड़ें')}</span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,application/pdf"
              disabled={act.busy === 'scan'}
              onChange={add}
            />
          </label>
        )}
        {forms.map((e, i) => (
          <OpenFile key={e.id} e={e} onView={setView}>
            {forms.length === 1
              ? t('Open the paper form', 'कागदी अर्ज उघडा', 'कागज़ी फ़ॉर्म खोलें')
              : t(`Open paper form ${i + 1}`, `कागदी अर्ज ${i + 1} उघडा`, `कागज़ी फ़ॉर्म ${i + 1} खोलें`)}
          </OpenFile>
        ))}
        {made && (
          <Link className="btn quiet small" to={`/officer/packets/${made.id}`}>
            <FileCheck2 size={18} aria-hidden />
            <span>{t('Open the claim file', 'दावा फाइल उघडा', 'दावा फ़ाइल खोलें')}</span>
          </Link>
        )}
        {act.busy === 'scan' && <Wait>{t('Saving', 'जतन करत आहे')}</Wait>}
      </div>
      <Problem error={act.error} />
      {view && <FileView e={view} onClose={() => setView(null)} />}
    </div>
  );
}

function Papers({ d, reload, dead }) {
  const { t, p, day } = useLang(),
    act = useAct(),
    [kind, setKind] = useState('seed_bill'),
    [team, setTeam] = useState('panchnama'),
    [read, setRead] = useState(null),
    [view, setView] = useState(null),
    [gone, setGone] = useState(null);
  const name = (e) =>
      e.kind === 'form'
        ? t('Paper form', 'कागदी अर्ज')
        : e.kind === 'paper'
          ? p(e.doc_name)
          : e.origin === 'official'
            ? t('Official photo', 'अधिकृत फोटो')
            : t('Photo', 'फोटो'),
    // what the farmer sent is not for the office to remove
    remove = (e) =>
      !dead &&
      e.by === 'officer' && (
        <Btn kind="quiet small" Icon={Trash2} onClick={() => setGone(e)}>
          {t('Remove', 'काढून टाका', 'हटाएँ')}
        </Btn>
      );
  const up = (what) => (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f)
      act.run('up', async () => {
        const x = new FormData();
        x.append('kind', what);
        if (what === 'paper') x.append('doc_type', kind);
        if (what === 'official') {
          x.set('kind', 'photo');
          x.append('origin', 'official');
          x.append('office', TEAMS[team].en);
        }
        x.append('file', f);
        const r = await call(`/claims/${d.id}/evidence`, { form: x });
        reload();
        if (what === 'paper' && f.type.startsWith('image/')) look(r.id);
      });
  };
  const look = (eid) =>
    act.run(`r${eid}`, async () => {
      const r = await call(`/evidence/${eid}/read`, { method: 'POST' });
      setRead({ id: eid, name: r.name || '', area_ha: r.area_ha ?? '', season: r.season || '', eng: r.english_only });
    });
  const docs = d.evidence.filter((e) => e.kind !== 'photo'),
    photos = d.evidence.filter((e) => e.kind === 'photo'),
    ed = (k) => (e) => setRead({ ...read, [k]: e.target.value });
  return (
    <Fold
      id="s-papers"
      data-g="papers"
      name="papers"
      title={t('Photos and papers', 'फोटो आणि कागद')}
      note={d.evidence?.length}
    >
      <Problem error={act.error} />
      <div className="papers">
        {photos.map((e) => (
          <figure key={e.id}>
            <button type="button" onClick={() => setView(e)}>
              <Small e={e} alt={t('Photo of the field', 'शेताचा फोटो')} />
            </button>
            <figcaption>
              <b>
                {e.origin === 'official' ? t('Official photo', 'अधिकृत फोटो') : t('Photo', 'फोटो')}
                {e.taken_at && `, ${day(e.taken_at)}`}
              </b>
              {e.office && <span>{p(Object.values(TEAMS).find((x) => x.en === e.office)) || e.office}</span>}
              <span className={e.distance_m == null ? '' : e.distance_m < 1 ? 'spot-yes' : 'spot-far'}>
                {e.distance_m == null
                  ? t('No location', 'स्थान नाही')
                  : e.distance_m < 1
                    ? t('Inside the field', 'शेताच्या आत')
                    : t(
                        `${far(e.distance_m)} from the field`,
                        `शेतापासून ${far(e.distance_m, 'mr')}`,
                        `खेत से ${far(e.distance_m, 'hi')}`,
                      )}
                {e.loc_source === 'stamp' && ` (${t('read from the words on it', 'त्यावरील अक्षरांतून वाचले')})`}
                {e.loc_source === 'phone' &&
                  ` (${t('phone location, not from the photo', 'फोनचे स्थान, फोटोमधील नाही')})`}
              </span>
              {e.has_file && <OpenFile e={e} onView={setView} />}
              {remove(e)}
            </figcaption>
          </figure>
        ))}
        {docs.map((e) => (
          <figure key={e.id}>
            <button
              type="button"
              onClick={() => (isPdf(e) ? window.open(fileOf(e), '_blank', 'noopener') : setView(e))}
            >
              <Small e={e} alt={p(e.doc_name) || t('Paper form', 'कागदी अर्ज')} />
            </button>
            <figcaption>
              <b>{e.kind === 'form' ? t('Paper form', 'कागदी अर्ज') : p(e.doc_name)}</b>
              {e.kind === 'paper' && (
                <select
                  value={e.mark}
                  disabled={dead}
                  aria-label={t('Your check', 'तुमची तपासणी')}
                  className={`mark ${e.mark}`}
                  onChange={(x) =>
                    act.run('m', async () => {
                      const old = e.mark,
                        set = async (mark) => {
                          await post(`/evidence/${e.id}/mark`, { mark });
                          reload();
                        };
                      await set(x.target.value);
                      toast(
                        { en: 'Your check is saved.', mr: 'तुमची तपासणी जतन झाली.', hi: 'आपकी जाँच सहेजी गई।' },
                        { undo: () => set(old) },
                      );
                    })
                  }
                >
                  {Object.entries(MARKS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {p(v)}
                    </option>
                  ))}
                </select>
              )}
              {e.read && (
                <span>
                  {t('Paper says', 'कागदावर')}:{' '}
                  {[e.read.name, e.read.area_ha && `${e.read.area_ha} ${t('ha', 'हेक्टर')}`, p(SEASON[e.read.season])]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              )}
              {e.kind === 'paper' && !dead && e.mime !== 'application/pdf' && (
                <Btn kind="quiet small" Icon={ScanText} busy={act.busy === `r${e.id}`} onClick={() => look(e.id)}>
                  {t('Read this paper', 'हा कागद वाचा')}
                </Btn>
              )}
              {e.has_file && <OpenFile e={e} onView={setView} />}
              {remove(e)}
            </figcaption>
          </figure>
        ))}
        {!dead && (
          <div className="adder">
            <label className="btn quiet">
              <Upload size={18} aria-hidden />
              <span>{t("Add the farmer's photo", 'शेतकऱ्याचा फोटो जोडा')}</span>
              <input type="file" accept="image/jpeg,image/png" onChange={up('photo')} />
            </label>
            <select
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              aria-label={t('Who took the official photo', 'अधिकृत फोटो कोणी काढला')}
            >
              {Object.entries(TEAMS).map(([k, v]) => (
                <option key={k} value={k}>
                  {p(v)}
                </option>
              ))}
            </select>
            <label className="btn quiet">
              <Upload size={18} aria-hidden />
              <span>{t('Add an official photo', 'अधिकृत फोटो जोडा')}</span>
              <input type="file" accept="image/jpeg,image/png" onChange={up('official')} />
            </label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              aria-label={t('Kind of paper', 'कागदाचा प्रकार')}
            >
              {Object.entries(DOCS).map(([k, v]) => (
                <option key={k} value={k}>
                  {p(v)}
                </option>
              ))}
            </select>
            <label className="btn quiet">
              <Upload size={18} aria-hidden />
              <span>{t('Add this paper', 'हा कागद जोडा')}</span>
              <input type="file" accept="image/jpeg,image/png,application/pdf" onChange={up('paper')} />
            </label>
            {act.busy === 'up' && <Wait>{t('Saving', 'जतन करत आहे')}</Wait>}
          </div>
        )}
      </div>
      {read && (
        <Dialog title={t('Is this what the paper says?', 'कागदावर हेच लिहिले आहे का?')} onClose={() => setRead(null)} wide>
          <div className="readbox">
            <img src={`/api/files/${read.id}`} alt={t('The paper', 'कागद')} />
            <div>
              <p>
                {t(
                  'The reader can make mistakes. Correct anything that is wrong, then confirm.',
                  'वाचताना चूक होऊ शकते. चुकीचे असल्यास दुरुस्त करा आणि मग खात्री करा.',
                )}
              </p>
              {read.eng && !(read.name && read.area_ha && read.season) && (
                <p className="note">
                  {t(
                    'This computer reads printed English only. Type what is written in Marathi or Hindi.',
                    'हा संगणक फक्त छापील इंग्रजी वाचतो. मराठी किंवा हिंदीत लिहिलेले टाइप करा.',
                    'यह कंप्यूटर सिर्फ़ छपी अंग्रेज़ी पढ़ता है। मराठी या हिंदी में लिखा हुआ टाइप करें।',
                  )}
                </p>
              )}
              <label className="field">
                <span>{t('Name', 'नाव')}</span>
                <input value={read.name} onChange={ed('name')} />
              </label>
              <label className="field">
                <span>{t('Area in hectares', 'क्षेत्र, हेक्टरमध्ये')}</span>
                <input inputMode="decimal" value={read.area_ha} onChange={ed('area_ha')} />
              </label>
              <label className="field">
                <span>{t('Season', 'हंगाम')}</span>
                <select value={read.season} onChange={ed('season')}>
                  <option value="">{t('Not written', 'लिहिलेले नाही')}</option>
                  {Object.entries(SEASON).map(([k, v]) => (
                    <option key={k} value={k}>
                      {p(v)}
                    </option>
                  ))}
                  {read.season && !SEASON[read.season] && <option value={read.season}>{read.season}</option>}
                </select>
              </label>
              <Btn
                kind="main"
                Icon={Check}
                busy={act.busy === 'c'}
                onClick={() =>
                  act.run('c', async () => {
                    await post(`/evidence/${read.id}/confirm`, {
                      name: read.name || null,
                      area_ha: read.area_ha === '' ? null : Number(read.area_ha),
                      season: read.season || null,
                    });
                    setRead(null);
                    reload();
                  })
                }
              >
                {t('Yes, this is correct', 'हो, हे बरोबर आहे')}
              </Btn>
            </div>
          </div>
        </Dialog>
      )}
      {gone && (
        <Dialog
          title={t('Remove this file?', 'ही फाइल काढून टाकायची का?', 'यह फ़ाइल हटाएँ?')}
          onClose={() => setGone(null)}
        >
          <p>
            <b>{name(gone)}</b>
          </p>
          <p>
            {t(
              'It is deleted for good and cannot be brought back. The history of the claim keeps that it was removed.',
              'ती कायमची पुसली जाईल आणि परत आणता येणार नाही. ती काढल्याची नोंद दाव्याच्या इतिहासात राहील.',
              'यह हमेशा के लिए मिट जाएगी और वापस नहीं लाई जा सकेगी। इसे हटाने का रिकॉर्ड दावे के इतिहास में रहेगा।',
            )}
          </p>
          <Problem error={act.error} />
          <div className="row end">
            <Btn onClick={() => setGone(null)}>{t('Keep it', 'राहू द्या', 'रहने दें')}</Btn>
            <Btn
              kind="danger"
              Icon={Trash2}
              busy={act.busy === 'gone'}
              onClick={() =>
                act.run('gone', async () => {
                  await call(`/evidence/${gone.id}`, { method: 'DELETE' });
                  setGone(null);
                  reload();
                  toast({ en: 'The file is removed.', mr: 'फाइल काढून टाकली.', hi: 'फ़ाइल हटा दी गई।' });
                })
              }
            >
              {t('Remove', 'काढून टाका', 'हटाएँ')}
            </Btn>
          </div>
        </Dialog>
      )}
      {view && <FileView e={view} onClose={() => setView(null)} />}
    </Fold>
  );
}
export const SEASON = {
  'kharif-2025': { en: 'Kharif 2025', mr: 'खरीप 2025' },
  'rabi-2024': { en: 'Rabi 2024-25', mr: 'रब्बी 2024-25' },
  'kharif-2024': { en: 'Kharif 2024', mr: 'खरीप 2024' },
  'kharif-2023': { en: 'Kharif 2023', mr: 'खरीप 2023' },
};

function Ask({ d }) {
  const { t, p, lang } = useLang(),
    act = useAct(),
    [q, setQ] = useState(''),
    [a, setA] = useState(null),
    [see, setSee] = useState(null);
  const ask = (text) => {
    setQ(text);
    act.run('ask', async () => {
      setSee(null);
      setA(await post(`/claims/${d.id}/ask`, { question: text, lang }));
    });
  };
  const ready = [
    t(
      `Why is this ${STATUS[d.status].en.toLowerCase()}?`,
      `याची स्थिती "${STATUS[d.status].mr}" का आहे?`,
      `इसकी स्थिति "${p(STATUS[d.status])}" क्यों है?`,
    ),
    t('What did the satellite see?', 'उपग्रहाला काय दिसले?'),
    t('What should I check on a visit?', 'भेटीत मी काय तपासावे?'),
  ];
  return (
    <Fold name="ask" className="ask box" title={t('Ask the file', 'फाइलला विचारा')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) ask(q.trim());
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength="400"
          placeholder={t('Ask about this claim', 'या दाव्याबद्दल विचारा')}
          aria-label={t('Your question', 'तुमचा प्रश्न')}
        />
        <Btn type="submit" kind="main" Icon={ArrowRight} busy={act.busy} aria-label={t('Ask', 'विचारा')} />
      </form>
      <div className="ready">
        {ready.map((x) => (
          <button type="button" key={x} onClick={() => ask(x)}>
            {x}
          </button>
        ))}
      </div>
      <Problem error={act.error} />
      {a && (
        <div className="answer" aria-live="polite">
          {a.lead && (
            <p>
              <b>{p(a.lead)}</b>
            </p>
          )}
          {a.sentences.map((s) => (
            <p key={s.text}>
              {s.text}{' '}
              {s.evidence.map((e) => (
                <button
                  type="button"
                  key={e}
                  className="cite"
                  aria-expanded={see === e}
                  onClick={() => setSee(see === e ? null : e)}
                >
                  {e}
                </button>
              ))}
            </p>
          ))}
          {see && (
            <blockquote>
              <b>{see}</b> {a.facts[see]}
            </blockquote>
          )}
          {a.kind === 'found' && (
            <small>
              {t(
                'Copied from this file, word for word. The numbers show where each line comes from.',
                'या फाइलमधून जसेच्या तसे घेतले आहे. प्रत्येक ओळ कुठून आली ते क्रमांक दाखवतात.',
                'इस फ़ाइल से जैसा का तैसा लिया गया है। हर पंक्ति कहाँ से आई, यह नंबर दिखाते हैं।',
              )}
            </small>
          )}
          {a.kind === 'answer' && (
            <small>
              {t(
                'Written by AI from this file only. Check the evidence numbers.',
                'फक्त या फाइलमधून AI ने लिहिले आहे. पुरावा क्रमांक तपासा.',
              )}
            </small>
          )}
        </div>
      )}
    </Fold>
  );
}
