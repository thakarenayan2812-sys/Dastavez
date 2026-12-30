// How it works: the three people of one claim, one screen each, on the one line that runs through the whole website.
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { calm, useScrollDrive } from '../motion.jsx';
import Shot from './SiteShot.jsx';
import Site from './Site.jsx';
import { Top } from './SitePage.jsx';
import { barHeight } from './scroll.js';
import { BY_APP, BY_PEOPLE, WAY } from './siteText.js';
import './siteMore.css';

/** The line grows with the scroll. Two boxes move against each other, so nothing is drawn again. */
function Way() {
  const { p } = useLang(),
    still = calm(),
    way = useRef(null),
    line = useRef(null),
    [off] = useState(barHeight),
    [on, setOn] = useState(still ? WAY.length : 0);
  useScrollDrive(way, off, (x) => {
    if (still) return;
    const box = way.current,
      from = (innerHeight * 0.55) / box.offsetHeight,
      tip = Math.min(1, from + (1 - from) * x),
      hide = (1 - tip) * 100;
    line.current.style.transform = `translateY(${-hide}%)`;
    line.current.firstChild.style.transform = `translateY(${hide}%)`;
    const y = tip * box.offsetHeight;
    setOn([...box.querySelectorAll('.s-way-no')].filter((n) => n.offsetTop + n.offsetHeight / 2 <= y).length);
  });
  return (
    <div className="s-way" ref={way}>
      <div className="s-way-line" ref={line} aria-hidden="true">
        <svg viewBox="0 0 100 300" preserveAspectRatio="none">
          <path d="M50 0 C50 10 18 16 18 26 S50 40 50 50 S82 85 82 100 S50 138 50 150 S18 185 18 200 S50 238 50 250 S82 264 82 276 S50 290 50 300" />
        </svg>
      </div>
      <ol>
        {WAY.map((w, i) => (
          <li key={w.role}>
            <i className={`s-way-no${on > i ? ' on' : ''}`} aria-hidden="true">
              {i + 1}
            </i>
            <div className="s-way-say">
              <p>{p(w.who)}</p>
              <h2>{p(w.head)}</h2>
              <p>{p(w.say)}</p>
              <Link to={`/guide#${w.role}`}>
                {p(w.more)}
                <ArrowRight size={18} aria-hidden />
              </Link>
            </div>
            <Shot pic={w.pic} title={p(w.screen)} />
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function SiteHow() {
  const { t, p } = useLang(),
    title = t('How it works', 'हे कसे चालते', 'यह कैसे काम करता है');
  return (
    <Site
      title={t('How Dastavez works', 'दस्तावेज़ कसे चालते', 'दस्तावेज़ कैसे काम करता है')}
      about={t(
        'One flood claim in three parts: the farmer tells, three witnesses answer alone, the officer compares and decides.',
        'पुराचा एक दावा, तीन भागांत: शेतकरी सांगतात, तीन साक्षीदार एकट्याने उत्तर देतात, अधिकारी तुलना करून निर्णय घेतात.',
        'बाढ़ का एक दावा, तीन हिस्सों में: किसान बताते हैं, तीन गवाह अकेले जवाब देते हैं, अधिकारी मिलाकर देखते हैं और फ़ैसला करते हैं।',
      )}
    >
      <div className="s-how">
        <Top
          land="how"
          title={title}
          lead={t(
            'One claim passes through the hands of three kinds of people. Each adds only what they know themselves.',
            'एक दावा तीन प्रकारच्या व्यक्तींच्या हातातून जातो. प्रत्येक जण फक्त स्वतःला माहीत असलेलेच सांगतो.',
            'एक दावा तीन तरह के लोगों के हाथों से गुज़रता है। हर कोई केवल वही जोड़ता है जो वह ख़ुद जानता है।',
          )}
        />
        <Way />
        <div className="s-way-end">
          <Link to="/guide" className="btn main big">
            <BookOpen size={20} aria-hidden />
            {t('How to use Dastavez', 'दस्तावेज़ कसे वापरावे', 'दस्तावेज़ का इस्तेमाल कैसे करें')}
          </Link>
          <p>
            {t(
              'The pictures are real screens and papers of the app, with made-up people and fields.',
              'चित्रे अ‍ॅपच्या खऱ्या स्क्रीनची आणि कागदांची आहेत. त्यातील व्यक्ती आणि शेते काल्पनिक आहेत.',
              'तस्वीरें ऐप की असली स्क्रीन और कागज़ों की हैं। उनमें लोग और खेत काल्पनिक हैं।',
            )}
          </p>
        </div>
      </div>
      <div className="s-more">
        <section className="s-part" aria-labelledby="split-h">
          <h2 id="split-h">
            {t(
              'What the app does, and what people do',
              'अ‍ॅप काय करते आणि माणसे काय करतात',
              'ऐप क्या करता है और लोग क्या करते हैं',
            )}
          </h2>
          <div className="s-two s-even">
            {[
              [t('The app', 'अ‍ॅप', 'ऐप'), BY_APP],
              [t('Only people', 'फक्त माणसे', 'केवल लोग'), BY_PEOPLE],
            ].map(([head, list]) => (
              <div key={head}>
                <h3>{head}</h3>
                <ul className="s-dots">
                  {list.map((x) => (
                    <li key={x.en}>{p(x)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="s-plain">
            {t(
              'How each answer is measured, and what it cannot tell, is on the page',
              'प्रत्येक उत्तर कसे मोजले जाते आणि ते काय सांगू शकत नाही, हे या पानावर आहे:',
              'हर जवाब कैसे मापा जाता है और क्या नहीं बता सकता, यह इस पन्ने पर है:',
            )}{' '}
            <Link to="/evidence" className="s-in">
              {t('The evidence', 'पुरावे', 'सबूत')}
            </Link>
          </p>
        </section>
      </div>
    </Site>
  );
}
