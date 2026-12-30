// A witness sees only this page: one field and three questions. Nobody's answers are ever shown here.
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, CircleHelp, MapPin, MapPinOff, Mic, X } from 'lucide-react';
import { call, errorPair, post } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { getLocal, keepLocal, newId, send } from '../lib/outbox.js';
import { canListen, hush, say, useListen } from '../lib/voice.js';
import { learnScene } from '../lib/geo.js';
import { FieldPicture } from '../FieldPicture.jsx';
import WhereMap from '../WhereMap.jsx';
import { clock, useLeft } from '../lib/left.js';
import { Panu } from '../Panu.jsx';
import { Btn, Hear, Problem, useAct, Wait } from '../ui.jsx';
import { NOTICE, Phone, place, Question } from './parts.jsx';

export default function Witness() {
  const { token } = useParams(),
    { t, p, lang } = useLang(),
    act = useAct(),
    key = `w:${token.slice(0, 12)}`,
    [d, setD] = useState(null),
    [bad, setBad] = useState(null),
    [step, setStep] = useState(0),
    [a, setA] = useState({}),
    [auto, setAuto] = useState(false),
    [end, setEnd] = useState(null),
    [near, setNear] = useState(undefined),
    id = useMemo(newId, []),
    left = useLeft(d?.until);
  useEffect(() => {
    (async () => {
      if (await getLocal(`done:${key}`)) {
        setEnd('before');
        return;
      }
      try {
        const x = await call(`/witness/${token}`);
        setD(x);
        keepLocal(key, x);
      } catch (e) {
        const old = e.code === 'offline' && (await getLocal(key));
        if (old) {
          learnScene(old.scene_meta);
          setD(old);
        } else setBad(e);
      }
    })();
  }, [token]);
  if (end)
    return (
      <Phone>
        <section className="q thanks">
          <Panu mood="happy" hello="hops" size={130} />
          <h1>
            {end === 'passed'
              ? t('Thank you. That is all.', 'धन्यवाद. एवढेच.', 'धन्यवाद। बस इतना ही।')
              : end === 'no'
                ? t('That is okay. Nothing was saved.', 'ठीक आहे. काहीही जतन केलेले नाही.')
                : t('Thank you', 'धन्यवाद')}
          </h1>
          <p>
            {end === 'passed'
              ? t(
                  'The officer will ask someone who knows this field. You can close this page.',
                  'हे शेत माहीत असलेल्या व्यक्तीला अधिकारी विचारतील. तुम्ही हे पान बंद करू शकता.',
                  'अधिकारी किसी ऐसे व्यक्ति से पूछेंगे जो यह खेत जानता है। आप यह पन्ना बंद कर सकते हैं।',
                )
              : end === 'no'
                ? t('You can close this page.', 'तुम्ही हे पान बंद करू शकता.')
                : end === 'waiting'
                  ? t(
                      'Your answers are saved on this phone. Keep this page open. They must reach the office before the 10 minutes end. If not, the officer will send a new link.',
                      'तुमची उत्तरे या फोनमध्ये जतन आहेत. हे पान उघडे ठेवा. 10 मिनिटे संपण्यापूर्वी ती कार्यालयात पोहोचायला हवीत. नाहीतर अधिकारी नवीन लिंक पाठवतील.',
                    )
                  : t(
                      'Your answers were sent to the officer. To withdraw them, contact the office.',
                      'तुमची उत्तरे अधिकाऱ्यांना पाठवली आहेत. ती मागे घेण्यासाठी कार्यालयाशी संपर्क साधा.',
                    )}
          </p>
        </section>
      </Phone>
    );
  if (bad) {
    const [en, mr] = errorPair(bad.code);
    return (
      <Phone>
        <section className="q thanks">
          <Panu size={120} />
          <h1>{t(en, mr)}</h1>
        </section>
      </Phone>
    );
  }
  if (!d)
    return (
      <Phone>
        <Wait>{t('Opening', 'उघडत आहे')}</Wait>
      </Phone>
    );
  if (left === 0)
    return (
      <Phone>
        <section className="q thanks">
          <Panu size={120} />
          <h1>{t(...errorPair('link_expired'))}</h1>
        </section>
      </Phone>
    );
  const yn = [
    { value: 'yes', label: t('Yes', 'हो'), icon: <Check size={30} strokeWidth={3} />, tone: 'yes' },
    { value: 'no', label: t('No', 'नाही'), icon: <X size={30} strokeWidth={3} />, tone: 'no' },
    { value: 'unsure', label: t('Not sure', 'नक्की माहीत नाही'), icon: <CircleHelp size={30} />, tone: 'unsure' },
  ];
  const Q = [
    null,
    null,
    { k: 'flood', text: t('Did flood water reach this field?', 'या शेतात पुराचे पाणी आले होते का?'), o: yn },
    { k: 'damage', text: t('Was the crop damaged?', 'पिकाचे नुकसान झाले का?'), o: yn },
  ][step];
  const pic = (
    <figure className="seen">
      <FieldPicture
        scene={d.scene}
        ring={d.ring}
        zoom={0.62}
        ratio={1.5}
        label={t('The field, seen from above', 'वरून दिसणारे शेत')}
      />
      <figcaption>
        {t(
          `The field with the yellow edge. Crop: ${p(d.crop_name)}. ${p(d.event_name)}.`,
          `पिवळी कड असलेले शेत. पीक: ${p(d.crop_name)}. ${p(d.event_name)}.`,
          `पीले किनारे वाला खेत। फ़सल: ${p(d.crop_name)}। ${p(d.event_name)}।`,
        )}
      </figcaption>
    </figure>
  );
  const go = () =>
    act.run('s', async () => {
      let dev = await getLocal('device');
      if (!dev) {
        dev = newId();
        await keepLocal('device', dev);
      }
      const r = await send({
        id,
        path: `/witness/${token}`,
        body: { answer_id: id, ...a, agreed: true, lang, device: dev, ...(near || {}) },
      });
      hush();
      await keepLocal(`done:${key}`, true);
      await keepLocal(key, undefined);
      setEnd(r);
    });
  return (
    <Phone
      step={step}
      of={5}
      back={
        step
          ? () => {
              hush();
              setStep(step - 1);
            }
          : null
      }
      sample={d.sample}
    >
      <p className={`left phone-left${left < 60 ? ' low' : ''}`} role="timer">
        <b>{clock(left)}</b>
        <span>{t('left to answer', 'उत्तरासाठी शिल्लक')}</span>
      </p>
      {step === 0 && (
        <section className="q start">
          <Panu mood="point" size={104} />
          <h1>{t('Namaste. Can you help with 3 short questions?', 'नमस्कार. 3 छोट्या प्रश्नांसाठी मदत कराल का?')}</h1>
          <p>{p(NOTICE.witness)}</p>
          <Hear text={p(NOTICE.witness)} label={t('Listen', 'ऐका')} />
          <div className="same2">
            <Btn
              kind="main big"
              onClick={() => {
                setAuto(true);
                setStep(1);
              }}
            >
              {t('I agree', 'मी सहमत आहे')}
            </Btn>
            <Btn kind="outline big" onClick={() => setEnd('no')}>
              {t('No, leave', 'नाही, बाहेर पडा')}
            </Btn>
          </div>
        </section>
      )}
      {step === 1 && (
        <KnowField
          d={d}
          token={token}
          auto={auto}
          onYes={() => setStep(2)}
          onPass={async () => {
            hush();
            await keepLocal(`done:${key}`, true);
            await keepLocal(key, undefined);
            setEnd('passed');
          }}
        />
      )}
      {Q && step < 4 && (
        <Question
          key={Q.k}
          id={`q-${Q.k}`}
          text={Q.text}
          options={Q.o}
          auto={auto}
          setAuto={setAuto}
          onAnswer={(v) => {
            setA({ ...a, [Q.k]: v });
            setStep(step + 1);
          }}
        >
          {pic}
        </Question>
      )}
      {step === 4 && (
        <WhoGrew
          first={a.grower_name || ''}
          auto={auto}
          onAnswer={(v) => {
            setA({ ...a, grower_name: v });
            setStep(5);
          }}
        >
          {pic}
        </WhoGrew>
      )}
      {step === 5 && (
        <section className="q">
          <h1>{t('Are these your answers?', 'ही तुमची उत्तरे आहेत का?')}</h1>
          <dl className="recap">
            {[
              ['flood', t('Flood water came', 'पुराचे पाणी आले')],
              ['damage', t('Crop was damaged', 'पिकाचे नुकसान झाले')],
              ['grower_name', t('Who grew it', 'पीक कोणी घेतले')],
            ].map(([k, n], i) => (
              <div key={k}>
                <dt>{n}</dt>
                <dd>
                  {{
                    yes: t('Yes', 'हो'),
                    no: t('No', 'नाही'),
                    unsure: t('Not sure', 'नक्की माहीत नाही'),
                  }[a[k]] ||
                    a[k] ||
                    t('I do not know', 'मला माहीत नाही', 'मुझे नहीं पता')}
                </dd>
                <button type="button" className="link" onClick={() => setStep(i + 2)}>
                  {t('Change', 'बदला')}
                </button>
              </div>
            ))}
          </dl>
          {near === undefined ? (
            <div className="ask-place">
              <p>
                {t(
                  'May we save how far you are from the field, in km? You can say no.',
                  'तुम्ही शेतापासून किती किमी दूर आहात हे जतन करू का? तुम्ही नाही म्हणू शकता.',
                )}
              </p>
              <div className="row">
                <Btn
                  Icon={MapPin}
                  busy={act.busy === 'p'}
                  onClick={() => act.run('p', async () => setNear(await place()))}
                >
                  {t('Yes, share', 'हो, सांगा')}
                </Btn>
                <Btn onClick={() => setNear(null)}>{t('No', 'नाही')}</Btn>
              </div>
            </div>
          ) : (
            <p className="note">
              {near ? t('Distance will be added.', 'अंतर जोडले जाईल.') : t('No location is shared.', 'स्थान दिलेले नाही.')}
            </p>
          )}
          <Problem error={act.error} />
          <Btn kind="main big" Icon={Check} busy={act.busy === 's'} onClick={go}>
            {t('Send my answers', 'माझी उत्तरे पाठवा')}
          </Btn>
        </section>
      )}
    </Phone>
  );
}

/** The witness gives a name in their own words. Nobody's name is suggested, so the answer is their own. */
function WhoGrew({ first, auto, onAnswer, children }) {
  const { t, lang } = useLang(),
    [name, setName] = useState(first),
    listen = useListen(lang, (_, words) => words && setName(words)),
    ask = t(
      "Who grew the crop in this field? Write that person's name.",
      'या शेतातील पीक कोणी घेतले? त्या व्यक्तीचे नाव लिहा.',
      'इस खेत की फ़सल किसने उगाई? उस व्यक्ति का नाम लिखें।',
    );
  useEffect(() => {
    if (auto) say(ask, lang);
    return hush;
  }, [lang]);
  return (
    <section className="q">
      <h1>{ask}</h1>
      <div className="row center">
        <Hear text={ask} label={t('Listen', 'ऐका')} />
      </div>
      {children}
      <form
        className="whogrew"
        onSubmit={(e) => {
          e.preventDefault();
          onAnswer(name.trim());
        }}
      >
        <label className="field">
          <span>{t('Name of the person who grew it', 'पीक घेणाऱ्या व्यक्तीचे नाव', 'फ़सल उगाने वाले का नाम')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength="80" autoComplete="off" />
        </label>
        {canListen && (
          <button
            type="button"
            className={`mic${listen.on ? ' on' : ''}`}
            onClick={listen.on ? listen.stop : listen.start}
          >
            <Mic size={24} aria-hidden />
            <span>
              {listen.on
                ? t('Listening. Say the name', 'ऐकत आहे. नाव बोला', 'सुन रही हूँ। नाम बोलें')
                : t('Say the name instead', 'त्याऐवजी नाव बोला', 'इसके बजाय नाम बोलें')}
            </span>
          </button>
        )}
        <Btn type="submit" kind="main big" Icon={Check} disabled={name.trim().length < 2}>
          {t('Next', 'पुढे')}
        </Btn>
      </form>
      <Btn kind="outline big" Icon={CircleHelp} onClick={() => onAnswer('')}>
        {t('I do not know', 'मला माहीत नाही', 'मुझे नहीं पता')}
      </Btn>
    </section>
  );
}

/** First of all: does this person know which field we mean? The picture from above alone is not enough. */
function KnowField({ d, token, auto, onYes, onPass }) {
  const { t, p, lang } = useLang(),
    act = useAct(),
    [sure, setSure] = useState(false),
    [gone, setGone] = useState(false),
    ask = t('Do you know this field?', 'तुम्हाला हे शेत माहीत आहे का?', 'क्या आप यह खेत जानते हैं?'),
    lines = d.where.lines.map(p);
  useEffect(() => {
    if (auto) say([ask, ...lines], lang);
    return hush;
  }, [lang]);
  if (sure)
    return (
      <section className="q">
        <h1>{t('You do not know this field?', 'तुम्हाला हे शेत माहीत नाही?', 'आप यह खेत नहीं जानते?')}</h1>
        <p>
          {t(
            'That is okay. This link ends and the officer asks someone else.',
            'चालेल. ही लिंक बंद होईल आणि अधिकारी दुसऱ्या कोणाला विचारतील.',
            'कोई बात नहीं। यह लिंक बंद हो जाएगी और अधिकारी किसी और से पूछेंगे।',
          )}
        </p>
        <Problem error={act.error} />
        <Btn
          kind="main big"
          Icon={MapPinOff}
          busy={act.busy}
          onClick={() =>
            act.run('pass', async () => {
              await post(`/witness/${token}/pass`, { agreed: true });
              await onPass();
            })
          }
        >
          {t('Yes, ask someone else', 'हो, दुसऱ्या कोणाला विचारा', 'हाँ, किसी और से पूछें')}
        </Btn>
        <Btn kind="outline big" onClick={() => setSure(false)}>
          {t('Show me the field again', 'शेत पुन्हा दाखवा', 'खेत फिर से दिखाएँ')}
        </Btn>
      </section>
    );
  return (
    <section className="q knowfield">
      <h1>{ask}</h1>
      <WhereMap scene={d.scene} ring={d.ring} where={d.where} />
      <ul className="wherelines">
        {lines.map((x, i) => (
          <li key={x} className={i === 0 && d.where.own ? 'mine' : ''}>
            {x}
          </li>
        ))}
      </ul>
      <div className="row center">
        <Hear text={[ask, ...lines]} label={t('Listen', 'ऐका')} />
      </div>
      {d.photo && !gone && (
        <figure className="ground">
          <img
            src={`/api/witness/${token}/photo`}
            alt={t('The field, seen from the ground', 'जमिनीवरून दिसणारे शेत', 'ज़मीन से दिखता खेत')}
            onError={() => setGone(true)}
          />
          <figcaption>{t('The field, seen from the ground', 'जमिनीवरून दिसणारे शेत', 'ज़मीन से दिखता खेत')}</figcaption>
        </figure>
      )}
      <Btn kind="main big" Icon={Check} onClick={onYes}>
        {t('Yes, I know this field', 'हो, मला हे शेत माहीत आहे', 'हाँ, मैं यह खेत जानता/जानती हूँ')}
      </Btn>
      <Btn kind="outline big" Icon={MapPinOff} onClick={() => setSure(true)}>
        {t('I do not know this field', 'मला हे शेत माहीत नाही', 'मैं यह खेत नहीं जानता/जानती')}
      </Btn>
    </section>
  );
}
