// For offices: how a district could start, what the app needs, who sees what, and what is still open. No saved time
// stands here, because none has been measured. The proposed price is on the Business case page.
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import Site from './Site.jsx';
import { Path, Table, Top } from './SitePage.jsx';
import { BEFORE, GAINS, LOGINS, NEEDS, SAFE, START } from './siteText.js';
import './siteMore.css';

export default function SiteOffices() {
  const { t, p } = useLang(),
    needs = t('What it needs to run', 'चालवण्यासाठी काय लागते', 'चलाने के लिए क्या चाहिए'),
    sees = t('Who sees what', 'कोणाला काय दिसते', 'किसे क्या दिखता है');
  return (
    <Site
      title={t('Dastavez for offices', 'कार्यालयांसाठी दस्तावेज़', 'दफ़्तरों के लिए दस्तावेज़')}
      about={t(
        'How a district could start with Dastavez, what it needs to run, how data is kept safe, and what is still open.',
        'जिल्हा दस्तावेज़ची सुरुवात कशी करू शकतो, चालवण्यासाठी काय लागते, माहिती सुरक्षित कशी राहते आणि काय बाकी आहे.',
        'ज़िला दस्तावेज़ की शुरुआत कैसे कर सकता है, चलाने के लिए क्या चाहिए, जानकारी कैसे सुरक्षित रहती है और क्या बाकी है।',
      )}
    >
      <div className="s-more">
        <Top
          land="offices"
          title={t('For offices', 'कार्यालयांसाठी', 'दफ़्तरों के लिए')}
          lead={t(
            'Dastavez is a student prototype. No office uses it today. This page says what a careful start would take.',
            'दस्तावेज़ हा विद्यार्थी प्रकल्प आहे. आज कोणतेही कार्यालय तो वापरत नाही. काळजीपूर्वक सुरुवात कशी करता येईल ते हे पान सांगते.',
            'दस्तावेज़ एक छात्र परियोजना है। आज कोई दफ़्तर इसे इस्तेमाल नहीं करता। सँभलकर शुरुआत कैसे हो सकती है, यह पन्ना बताता है।',
          )}
        >
          <h2 className="s-path-h">
            {t('How a district could start', 'जिल्हा सुरुवात कशी करू शकतो', 'ज़िला शुरुआत कैसे कर सकता है')}
          </h2>
          <Path stops={START} />
          <p className="s-strong">
            {t('This order is our own suggestion.', 'हा क्रम आमची स्वतःची सूचना आहे.', 'यह क्रम हमारा अपना सुझाव है।')}
          </p>
        </Top>
        <section className="s-part" aria-labelledby="gain-h">
          <h2 id="gain-h">{t('What the office gets', 'कार्यालयाला काय मिळते', 'दफ़्तर को क्या मिलता है')}</h2>
          <div className="s-gains">
            {GAINS.map(([head, say]) => (
              <div key={head.en}>
                <h3>{p(head)}</h3>
                <p>{p(say)}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="s-part" aria-labelledby="need-h">
          <h2 id="need-h">{needs}</h2>
          <Table caption={needs} head={[t('Part', 'भाग', 'हिस्सा'), t('What for', 'कशासाठी', 'किसलिए')]} rows={NEEDS} />
        </section>
        <section className="s-part" aria-labelledby="safe-h">
          <h2 id="safe-h">{t('How data is kept safe', 'माहिती सुरक्षित कशी राहते', 'जानकारी कैसे सुरक्षित रहती है')}</h2>
          <div className="s-two s-even">
            <div>
              <h3>{sees}</h3>
              <Table
                caption={sees}
                head={[t('Login', 'लॉग इन', 'लॉग इन'), t('Sees', 'दिसते', 'दिखता है')]}
                rows={LOGINS}
              />
            </div>
            <div>
              <h3>{t('Built in', 'आधीपासून असलेली सुरक्षा', 'पहले से मौजूद सुरक्षा')}</h3>
              <ul className="s-dots">
                {SAFE.map((x) => (
                  <li key={x.en}>{p(x)}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="s-note">
            {t(
              'No system is perfectly safe. The shared test logins use a password only and hold made-up data.',
              'कोणतीही यंत्रणा पूर्णपणे सुरक्षित नसते. सामायिक चाचणी खाती फक्त पासवर्डने उघडतात आणि त्यात काल्पनिक माहिती असते.',
              'कोई भी व्यवस्था पूरी तरह सुरक्षित नहीं होती। साझा टेस्ट खाते केवल पासवर्ड से खुलते हैं और उनमें काल्पनिक जानकारी है।',
            )}
          </p>
        </section>
        <section className="s-part" aria-labelledby="open-h">
          <h2 id="open-h">
            {t('What is open before real use', 'खऱ्या वापराआधी काय बाकी आहे', 'असली इस्तेमाल से पहले क्या बाकी है')}
          </h2>
          <ul className="s-dots">
            {BEFORE.map((x) => (
              <li key={x.en}>{p(x)}</li>
            ))}
          </ul>
          <p className="s-plain">
            <Link to="/evidence" className="s-in">
              {t('Read all limits and results', 'सर्व मर्यादा आणि निकाल वाचा', 'सभी सीमाएँ और नतीजे पढ़ें')}
            </Link>
          </p>
          <p>
            <Link to="/business" className="s-in">
              {t(
                'Business case: a proposed price and plan',
                'व्यवसाय योजना: प्रस्तावित किंमत आणि आराखडा',
                'व्यवसाय योजना: प्रस्तावित क़ीमत और योजना',
              )}
            </Link>
          </p>
          <Link to="/guide#officer" className="btn main big">
            <BookOpen size={20} aria-hidden />
            {t('Guide for the officer', 'अधिकाऱ्यांसाठी मार्गदर्शक', 'अधिकारी के लिए गाइड')}
          </Link>
        </section>
      </div>
    </Site>
  );
}
