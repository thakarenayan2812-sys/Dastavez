// Scene 4. One field stays still while the four questions of every claim are answered. The readings come from
// sample.json, which the real engine wrote (tools/make_site_sample.py). Nothing here is typed in by hand.
import { useRef, useState } from 'react';
import { Camera, Check, FileQuestionMark } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import Figure from '../figures/Figure.jsx';
import looker from '../figures/looker.js';
import { useGlide } from './glide.js';
import { Status } from '../ui.jsx';
import { barHeight, scrollInto } from './scroll.js';
import sample from './sample.json';
import after from './pictures/site-after.webp';
import greenAfter from './pictures/site-green-after.webp';
import greenBefore from './pictures/site-green-before.webp';
import radar from './pictures/site-radar.webp';
import water from './pictures/site-water.webp';

const F = sample.facts,
  STEPS = 5; // four questions, then all of them together

function useWords() {
  const { t, day, p } = useLang(),
    d = sample.dates,
    n = (x) => x.toFixed(2),
    wet = Math.round(F.wet * 100);
  return [
    {
      ask: t('Did flood water reach this field?', 'या शेतात पुराचे पाणी आले होते का?'),
      say: t(
        `Radar saw new water on ${wet}% of the field on ${day(d.radar)}. ${F.flood_yes} of ${F.answered} witnesses say yes.`,
        `${day(d.radar)} रोजी रडारला शेताच्या ${wet}% भागावर नवे पाणी दिसले. ${F.answered} पैकी ${F.flood_yes} साक्षीदार हो म्हणतात.`,
        `${day(d.radar)} को रडार ने खेत के ${wet}% हिस्से पर नया पानी देखा। ${F.answered} में से ${F.flood_yes} गवाह हाँ कहते हैं।`,
      ),
    },
    {
      ask: t('Was the crop damaged?', 'पिकाचे नुकसान झाले का?'),
      say: t(
        `Greenness fell from ${n(F.before)} to ${n(F.after)}. ${F.damage_yes} of ${F.answered} witnesses say yes.`,
        `हिरवेपणा ${n(F.before)} वरून ${n(F.after)} पर्यंत घसरला. ${F.answered} पैकी ${F.damage_yes} साक्षीदार हो म्हणतात.`,
        `हरियाली ${n(F.before)} से घटकर ${n(F.after)} रह गई। ${F.answered} में से ${F.damage_yes} गवाह हाँ कहते हैं।`,
      ),
    },
    {
      ask: t('Is this the right field?', 'हेच ते शेत आहे का?', 'क्या यही वह खेत है?'),
      say:
        F.photo_metres > 0
          ? t(
              `The photo was taken ${Math.round(F.photo_metres)} m from the field.`,
              `फोटो शेतापासून ${Math.round(F.photo_metres)} मीटरवर काढला आहे.`,
              `फ़ोटो खेत से ${Math.round(F.photo_metres)} मीटर दूर लिया गया।`,
            )
          : t(
              'The location saved in the photo is inside the marked field.',
              'फोटोमध्ये साठवलेले ठिकाण आखलेल्या शेताच्या आतच आहे.',
              'फ़ोटो में दर्ज जगह निशान लगाए गए खेत के अंदर ही है।',
            ),
    },
    {
      ask: t('Who grew the crop?', 'पीक कोणी घेतले होते?', 'फ़सल किसने उगाई थी?'),
      say: t(
        `${F.names_claimant} witnesses wrote the name ${p(sample.name)} on their own. No paper has been checked yet.`,
        `${F.names_claimant} साक्षीदारांनी स्वतःहून ${p(sample.name)} हे नाव लिहिले. अजून एकही कागद तपासलेला नाही.`,
        `${F.names_claimant} गवाहों ने अपने आप ${p(sample.name)} नाम लिखा। अभी कोई कागज़ जाँचा नहीं गया।`,
      ),
    },
  ];
}

/** The field from above. Only what lies over it changes. `at` is the question, 4 means all are answered. */
function Field({ at }) {
  const { t, p, day } = useLang(),
    d = sample.dates,
    ring = sample.ring.map((x) => x.join()).join(' '),
    show = (...k) => (k.includes(at) ? 'on' : '');
  return (
    <div
      className="s-qfield"
      role="img"
      aria-label={t(
        'The sample field from above, with the evidence for this question',
        'वरून दिसणारे नमुना शेत आणि या प्रश्नाचा पुरावा',
        'ऊपर से दिखता नमूना खेत और इस सवाल का सबूत',
      )}
    >
      <img src={after} alt="" className="on" />
      <img src={radar} alt="" className={show(0)} />
      <img src={water} alt="" className={`s-wet ${show(0)}`} />
      <div className={`s-half ${show(1)}`}>
        <img src={greenAfter} alt="" className="on" />
        <img src={greenBefore} alt="" className="on s-left" />
        <b>{day(d.before)}</b>
        <b>{day(d.after)}</b>
      </div>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className={`s-near ${show(2)}`} cx={sample.photo[0]} cy={sample.photo[1]} r={sample.metres30} />
        <polygon className="s-under" points={ring} />
        <polygon points={ring} />
      </svg>
      <span className={`s-shot ${show(2)}`} style={{ left: `${sample.photo[0]}%`, top: `${sample.photo[1]}%` }}>
        <Camera size={20} />
      </span>
      <div className={`s-slips ${show(3)}`}>
        {Array.from({ length: F.names_claimant }, (_, i) => (
          <span key={i}>
            <Check size={15} strokeWidth={3} />
            {p(sample.name)}
          </span>
        ))}
        {!F.paper && (
          <span className="s-none">
            <FileQuestionMark size={15} />
            {t('No paper yet', 'अजून कागद नाही', 'अभी कागज़ नहीं')}
          </span>
        )}
      </div>
    </div>
  );
}
function Head() {
  const { t, p } = useLang();
  return (
    <header>
      <h2 id="ask-h">{t('Four questions about one field', 'एका शेताबद्दल चार प्रश्न', 'एक खेत के बारे में चार सवाल')}</h2>
      <p>
        {t(
          `Sample claim ${sample.claim}. ${p(sample.name)} and the field edge are made up. The satellite pictures are real.`,
          `नमुना दावा ${sample.claim}. ${p(sample.name)} आणि शेताची हद्द काल्पनिक आहेत. उपग्रह चित्रे खरी आहेत.`,
          `नमूना दावा ${sample.claim}। ${p(sample.name)} और खेत की हद काल्पनिक हैं। उपग्रह तस्वीरें असली हैं।`,
        )}
      </p>
    </header>
  );
}
function Together() {
  const { t } = useLang();
  return (
    <>
      <h3 className="s-qbig">
        {t(
          'It never says yes or no to the money. It shows what the evidence says.',
          'पैशांबाबत ते कधीच हो किंवा नाही म्हणत नाही. पुरावा काय सांगतो, ते दाखवते.',
          'यह पैसे पर कभी हाँ या ना नहीं कहता। यह दिखाता है कि सबूत क्या कहते हैं।',
        )}
      </h3>
      <p>
        {t(
          'The whole claim is as strong as its weakest answer. Here one paper is still open. The officer decides.',
          'संपूर्ण दावा त्याच्या सर्वात कमकुवत उत्तराइतकाच भक्कम असतो. इथे एक कागद अजून बाकी आहे. निर्णय अधिकारी घेतात.',
          'पूरा दावा उतना ही मज़बूत है जितना उसका सबसे कमज़ोर जवाब। यहाँ एक कागज़ अभी बाकी है। फ़ैसला अधिकारी का है।',
        )}
      </p>
      <Status s={sample.overall} big />
    </>
  );
}

export default function Questions() {
  return (
    <section className="s-ask" id="questions" aria-labelledby="ask-h">
      {calm() ? <Still /> : <Moving />}
    </section>
  );
}

function Moving() {
  const { t } = useLang(),
    words = useWords(),
    track = useRef(null),
    [at, setAt] = useState(0),
    [off] = useState(barHeight);
  useGlide(track, off, (p) => setAt(Math.min(STEPS - 1, Math.floor(p * STEPS))));
  const go = (i) => scrollInto(track.current, (i + 0.5) / STEPS, off);
  return (
    <div className="s-ask-track" ref={track}>
      <div className="s-ask-stage">
        <Field at={at} />
        <div className="s-ask-side">
          <Head />
          <ol>
            {words.map((w, i) => (
              <li key={i} className={at === i ? 's-now' : ''}>
                <button type="button" aria-current={at === i ? 'step' : undefined} onClick={() => go(i)}>
                  <i>{i + 1}</i>
                  <span>{w.ask}</span>
                  {at > i && <Status s={sample.questions[i]} />}
                </button>
              </li>
            ))}
          </ol>
          <div aria-live="polite">
            <div className="s-answer" key={at}>
              {at < 4 ? (
                <>
                  <h3>{words[at].ask}</h3>
                  <p>{words[at].say}</p>
                  <Status s={sample.questions[at]} big />
                </>
              ) : (
                <>
                  <Together />
                </>
              )}
            </div>
          </div>
        </div>
        <Figure of={looker} enter="rise" className="s-ask-who" />
      </div>
    </div>
  );
}

/** Reduced motion: every question with its own picture, one below the other. */
function Still() {
  const { t } = useLang(),
    words = useWords();
  return (
    <div className="s-ask-still">
      <Head />
      <ol>
        {words.map((w, i) => (
          <li key={i}>
            <Field at={i} />
            <div className="s-answer">
              <h3>{w.ask}</h3>
              <p>{w.say}</p>
              <Status s={sample.questions[i]} big />
            </div>
          </li>
        ))}
      </ol>
      <div className="s-answer">
        <Together />
      </div>
    </div>
  );
}
