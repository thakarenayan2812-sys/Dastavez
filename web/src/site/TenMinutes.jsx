// Scene 6. The phone of one witness, from opening the link to sending the answers. Scrolling runs the clock.
import { useRef, useState } from 'react';
import { Check, EyeOff, Eye } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import Figure from '../figures/Figure.jsx';
import aunty from './figures/siteAunty.js';
import girl from './figures/siteGirl.js';
import { useGlide } from './glide.js';
import { barHeight } from './scroll.js';
import sample from './sample.json';
import after from './pictures/site-after.webp';

const ENDS = [0.16, 0.33, 0.5, 0.84], // the scroll at which each question is answered
  clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`,
  left = (x) => 600 - Math.round(Math.min(x, ENDS[3]) * 520);
/** Whole written signs, so that Marathi and Hindi vowels never stand alone. */
const letters = (s) =>
  Intl.Segmenter ? [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment) : [...s];

/** `step`: 0 know the field, 1 water, 2 damage, 3 the name, 4 sent. `part` is how much of the name is written. */
function WitnessPhone({ step, part = 1, time }) {
  const { t, p } = useLang(),
    name = letters(p(sample.name)),
    asks = [
      t('Do you know this field?', 'तुम्हाला हे शेत माहीत आहे का?', 'क्या आप यह खेत जानते हैं?'),
      t('Did flood water reach this field?', 'या शेतात पुराचे पाणी आले होते का?'),
      t('Was the crop damaged?', 'पिकाचे नुकसान झाले का?'),
      t(
        "Who grew the crop in this field? Write that person's name.",
        'या शेतातील पीक कोणी घेतले? त्या व्यक्तीचे नाव लिहा.',
        'इस खेत की फ़सल किसने उगाई? उस व्यक्ति का नाम लिखें।',
      ),
    ],
    ring = sample.ring.map((x) => x.join()).join(' ');
  return (
    <div
      className="s-phone"
      role="img"
      aria-label={
        step < 4
          ? t(`A witness's phone: ${asks[step]}`, `साक्षीदाराचा फोन: ${asks[step]}`, `गवाह का फ़ोन: ${asks[step]}`)
          : t("A witness's phone: the answers are sent", 'साक्षीदाराचा फोन: उत्तरे पाठवली', 'गवाह का फ़ोन: जवाब भेज दिए गए')
      }
    >
      <p className="s-phone-time" style={step < 4 ? undefined : { visibility: 'hidden' }}>
        <b>{time}</b> {t('left to answer', 'उत्तरासाठी शिल्लक')}
      </p>
      {step < 4 ? (
        <div className="s-phone-ask" key={step}>
          <strong>{asks[step]}</strong>
          <div className="s-phone-field">
            <img src={after} alt="" loading="lazy" />
            <svg viewBox="0 0 100 100">
              <polygon points={ring} />
            </svg>
          </div>
          {step < 3 ? (
            <span className="s-phone-yes">
              <Check size={20} />
              {t('Yes', 'हो')}
            </span>
          ) : (
            <span className="s-phone-name">
              {name.slice(0, Math.round(part * name.length)).join('')}
              <i />
            </span>
          )}
        </div>
      ) : (
        <div className="s-phone-ask s-phone-sent">
          <Check size={46} strokeWidth={2.4} />
          <strong>{t('Thank you. The answers are sent.', 'धन्यवाद. उत्तरे पाठवली.', 'धन्यवाद। जवाब भेज दिए गए।')}</strong>
          <span>{t('This link does not work again.', 'ही लिंक पुन्हा चालत नाही.', 'यह लिंक दोबारा नहीं चलती।')}</span>
        </div>
      )}
    </div>
  );
}

function Words() {
  const { t } = useLang();
  return (
    <>
      <h2 id="ten-h">
        <span>
          {t(
            'Nobody is told whose claim it is.',
            'दावा कोणाचा आहे हे कोणालाही सांगितले जात नाही.',
            'दावा किसका है, यह किसी को नहीं बताया जाता।',
          )}
        </span>{' '}
        <span>{t('They write the name themselves.', 'नाव ते स्वतः लिहितात.', 'नाम वे ख़ुद लिखते हैं।')}</span>
      </h2>
      <dl>
        <div>
          <dt>
            <Eye size={20} aria-hidden />
            {t('The witness sees', 'साक्षीदाराला दिसते', 'गवाह को दिखता है')}
          </dt>
          <dd>
            {t('Where the field is, the crop and the disaster', 'शेत कुठे आहे, पीक आणि आपत्ती', 'खेत कहाँ है, फ़सल और आपदा')}
          </dd>
        </div>
        <div>
          <dt>
            <EyeOff size={20} aria-hidden />
            {t('The witness is not told', 'साक्षीदाराला सांगितले जात नाही', 'गवाह को नहीं बताया जाता')}
          </dt>
          <dd>
            {t(
              'Who made the claim, or what others answered',
              'दावा कोणी केला, किंवा इतरांनी काय उत्तर दिले',
              'दावा किसने किया, या दूसरों ने क्या जवाब दिया',
            )}
          </dd>
        </div>
      </dl>
      <p className="s-ten-note">
        {t(
          'The link works once and ends after 10 minutes. The name here is made up.',
          'लिंक एकदाच चालते आणि 10 मिनिटांनी संपते. इथले नाव काल्पनिक आहे.',
          'लिंक एक ही बार चलती है और 10 मिनट में ख़त्म हो जाती है। यहाँ का नाम काल्पनिक है।',
        )}
      </p>
    </>
  );
}

export default function TenMinutes() {
  return (
    <section className="s-ten" aria-labelledby="ten-h">
      {calm() ? <Still /> : <Moving />}
    </section>
  );
}

function Moving() {
  const track = useRef(null),
    [off] = useState(barHeight),
    [x, setX] = useState(0);
  // only whole seconds are shown, so React draws a small part at most once per step of the clock
  useGlide(track, off, (v) => setX(Math.round(v * 520) / 520));
  const step = ENDS.filter((e) => x >= e).length,
    part = Math.min(1, Math.max(0, (x - ENDS[2] - 0.05) / 0.22));
  return (
    <div className="s-ten-track" ref={track}>
      <div className="s-ten-stage">
        <div className="s-ten-words">
          <p className="s-clock" aria-hidden="true">
            {[...clock(left(x))].map((c, i) => (
              <span key={i} className={c === ':' ? 's-colon' : ''}>
                {c}
              </span>
            ))}
          </p>
          <Words />
        </div>
        <div className="s-ten-scene">
          <Figure of={aunty} enter="rise" className="s-ten-aunty" />
          <Figure of={girl} enter="rise" className="s-ten-girl" style={{ '--d': '0.18s' }} />
          <WitnessPhone step={step} part={part} time={clock(left(x))} />
        </div>
      </div>
    </div>
  );
}

/** Reduced motion: the beginning, the name and the end, side by side. */
function Still() {
  return (
    <div className="s-ten-still">
      <div className="s-ten-words">
        <Words />
      </div>
      <div>
        <WitnessPhone step={0} time="10:00" />
        <WitnessPhone step={3} time={clock(left(ENDS[3]))} />
        <WitnessPhone step={4} time={clock(left(1))} />
      </div>
    </div>
  );
}
