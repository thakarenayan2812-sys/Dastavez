// Scene 4. A bicycle ride through the village, sideways, while the page scrolls down. It stops where a claim stops:
// at the field, with the neighbours, under the satellites, and at the officer's table.
import { useRef, useState } from 'react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import Figure from '../figures/Figure.jsx';
import farmer from '../figures/farmer.js';
import reader from '../figures/reader.js';
import SunMoon from '../figures/SunMoon.jsx';
import tree from '../figures/tree.js';
import vine from '../figures/vine.js';
import bloom from './figures/siteBloom.js';
import bush from './figures/siteBush.js';
import cloud from './figures/siteCloud.js';
import cloudTwo from './figures/siteCloudTwo.js';
import cyclist from './figures/siteCyclist.js';
import daisy from './figures/siteDaisy.js';
import globe from './figures/siteGlobe.js';
import lilac from './figures/siteLilac.js';
import looker from '../figures/looker.js';
import mushroom from './figures/siteMushroom.js';
import neighbours from './figures/siteNeighbours.js';
import { smooth } from './canvas.js';
import { useGlide } from './glide.js';
import { barHeight } from './scroll.js';
import './siteRide.css';

const LAST = 4, // the title, then four stops
  REST = 0.55, // scroll spent standing at a stop, against 1 for the road to the next one
  ALL = (LAST + 1) * REST + LAST;
/** From scroll (0 to 1) to a place on the road (0 to 4). */
const place = (p) => {
  let left = p * ALL;
  for (let i = 0; i < LAST; i++) {
    if (left <= REST) return i;
    left -= REST;
    if (left < 1) return i + smooth(left);
    left -= 1;
  }
  return LAST;
};
// what stands along the road: figure, how many stops along, height in hundredths of the stage
const FAR = [
  [bush, 0.62, 20],
  [tree, 0.92, 30],
  [bush, 1.5, 24],
  [tree, 1.86, 26],
  [bush, 2.3, 22],
  [tree, 2.62, 31],
];
// right in front of us: figure, the stop it belongs to, how far across the screen it stands there, height
const NEAR = [
  [bloom, 0, 52, 34],
  [vine, 1, 41, 40],
  [daisy, 2, 38, 32],
  [lilac, 3, 41, 40],
  [mushroom, 3.5, 60, 34],
  [bloom, 4, 92, 34],
];

function Stops() {
  const { t } = useLang();
  const all = [
    [
      <Figure key="f" of={farmer} className="s-stop-one" />,
      t('The farmer shows the field', 'शेतकरी शेत दाखवतात', 'किसान खेत दिखाते हैं'),
      t(
        'On a phone, or on the paper form from the office. A photo and any paper go in too.',
        'फोनवर, किंवा कार्यालयाच्या कागदी अर्जावर. फोटो आणि असेल तो कागदही जोडला जातो.',
        'फ़ोन पर, या दफ़्तर के कागज़ी फ़ॉर्म पर। फ़ोटो और जो कागज़ हो, वह भी जुड़ता है।',
      ),
    ],
    [
      <Figure key="n" of={neighbours} className="s-stop-wide" />,
      t('Three people answer', 'तीन जण उत्तर देतात', 'तीन लोग जवाब देते हैं'),
      t(
        'Two neighbours and one village official. Nobody tells them whose claim it is.',
        'दोन शेजारी आणि एक ग्राम अधिकारी. दावा कोणाचा आहे हे त्यांना कोणीही सांगत नाही.',
        'दो पड़ोसी और एक ग्राम अधिकारी। दावा किसका है, यह उन्हें कोई नहीं बताता।',
      ),
    ],
    [
      <Figure key="g" of={globe} className="s-stop-globe" />,
      t('Satellites show the field', 'उपग्रह शेत दाखवतात', 'उपग्रह खेत दिखाते हैं'),
      t(
        'Radar shows where the water was. Colour pictures show what happened to the crop.',
        'पाणी कुठे होते ते रडार दाखवते. पिकाचे काय झाले ते रंगीत चित्रे दाखवतात.',
        'पानी कहाँ था, यह रडार दिखाता है। फ़सल का क्या हुआ, यह रंगीन तस्वीरें दिखाती हैं।',
      ),
    ],
    [
      <span key="o" className="s-stop-pair">
        <Figure of={looker} />
        <Figure of={reader} />
      </span>,
      t('The officer reads one file', 'अधिकारी एकच फाइल वाचतात', 'अधिकारी एक ही फ़ाइल पढ़ते हैं'),
      t(
        'It holds the proof, and says what is still missing. The officer decides.',
        'त्यात पुरावे असतात आणि अजून काय कमी आहे तेही लिहिलेले असते. निर्णय अधिकारी घेतात.',
        'उसमें सबूत होते हैं, और अभी क्या कम है, यह भी लिखा होता है। फ़ैसला अधिकारी का।',
      ),
    ],
  ];
  return (
    <ol className="s-stops">
      {all.map(([who, head, words], i) => (
        <li key={i} style={{ '--at': i + 1 }}>
          <div>
            <h3>{head}</h3>
            <p>{words}</p>
          </div>
          {who}
        </li>
      ))}
    </ol>
  );
}

function Title() {
  const { t } = useLang();
  return (
    <header className="s-ride-title">
      <h2 id="ride-h">
        {t('Follow one claim through the village.', 'एका दाव्यासोबत गावातून फिरा.', 'एक दावे के साथ गाँव में चलें।')}
      </h2>
      <p>
        {t(
          "From a field to the officer's table, in four stops.",
          'शेतापासून अधिकाऱ्यांच्या टेबलापर्यंत, चार थांब्यांत.',
          'खेत से अधिकारी की मेज़ तक, चार पड़ावों में।',
        )}
      </p>
    </header>
  );
}

export default function Ride() {
  return (
    <section className="s-ride" aria-labelledby="ride-h">
      {calm() ? (
        <div className="s-ride-still">
          <Title />
          <Stops />
        </div>
      ) : (
        <Moving />
      )}
    </section>
  );
}

function Moving() {
  const track = useRef(null),
    stage = useRef(null),
    road = useRef(null),
    back = useRef(null),
    mid = useRef(null),
    front = useRef(null),
    line = useRef(null),
    bike = useRef(null),
    day = useRef(null),
    sky = useRef([]),
    was = useRef(-1),
    [off] = useState(barHeight),
    [at, setAt] = useState(0);
  useGlide(track, off, (p) => {
    const x = place(p),
      w = stage.current.clientWidth,
      h = stage.current.clientHeight,
      step = w * (h > w ? 1 : 0.86), // the same as --step in siteRide.css
      gone = x * step,
      box = bike.current,
      r = box.offsetHeight * 0.185; // the wheel
    if (was.current === x + w) return;
    was.current = x + w;
    road.current.style.transform = `translate3d(${-gone}px,0,0)`;
    mid.current.style.transform = `translate3d(${-gone * 0.42}px,0,0)`;
    back.current.style.transform = `translate3d(${-gone * 0.16}px,0,0)`;
    front.current.style.transform = `translate3d(${-gone * 1.45}px,0,0)`;
    line.current.style.transform = `scaleX(${gone + box.offsetLeft + box.offsetWidth * 0.3})`;
    box.style.transform = `translate3d(0,${Math.sin(gone / 37) * 2.5}px,0) rotate(${Math.sin(gone / 61) * 0.7}deg)`;
    box.style.setProperty('--turn', `${-gone / r}rad`);
    day.current.style.transform = `translate3d(${(0.24 + 0.66 * p) * w}px,${(0.57 - 0.25 * smooth(p * 2.2)) * h}px,0)`;
    sky.current.forEach((q, i) => {
      q.style.transform = `translate3d(${-gone * (0.07 + i * 0.03)}px,0,0)`;
    });
    setAt(Math.round(x));
  });
  return (
    <div className="s-ride-track" ref={track}>
      <div className="s-ride-stage" ref={stage}>
        <div className="s-ride-sun" ref={day}>
          <SunMoon />
        </div>
        {[cloud, cloudTwo, cloud, cloudTwo].map((of, i) => (
          <div
            key={i}
            className="s-ride-cloud"
            style={{ '--i': i }}
            ref={(q) => {
              sky.current[i] = q;
            }}
          >
            <Figure of={of} />
          </div>
        ))}
        <svg className="s-ride-back" ref={back} viewBox="0 0 2400 300" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 300V140C220 60 420 60 620 130C800 40 1010 30 1220 120C1420 60 1620 40 1840 124C2020 70 2200 70 2400 130V300Z" />
        </svg>
        <div className="s-ride-mid" ref={mid} aria-hidden="true">
          <svg viewBox="0 0 3600 200" preserveAspectRatio="none">
            <path d="M0 200V96C300 40 560 40 820 92C1100 150 1300 60 1600 58C1900 56 2100 130 2400 96C2700 62 3000 40 3600 100V200Z" />
          </svg>
          {FAR.map(([of, x, tall], i) => (
            <Figure key={i} of={of} style={{ '--x': x, '--tall': tall }} />
          ))}
        </div>
        <div className="s-ride-ground" aria-hidden="true" />
        <div className="s-ride-road" ref={road}>
          <i className="s-ride-way" aria-hidden="true" />
          <i className="s-ride-line" ref={line} aria-hidden="true" />
          <Title />
          <Stops />
        </div>
        <div className="s-ride-bike" ref={bike}>
          <Figure of={cyclist} style={{ '--spin': '3.4s' }} />
          <span className="s-ride-files" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <i key={n} className={at >= n ? 'on' : ''} style={{ '--n': n }} />
            ))}
          </span>
        </div>
        <div className="s-ride-front" ref={front} aria-hidden="true">
          {NEAR.map(([of, stop, x, tall], i) => (
            <Figure key={i} of={of} style={{ '--stop': stop, '--x': x, '--tall': tall }} />
          ))}
        </div>
        <div className="s-ride-dots" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} className={at === n ? 'on' : ''} />
          ))}
        </div>
      </div>
    </div>
  );
}
