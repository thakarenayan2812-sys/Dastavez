// The page everyone sees first: the ten scenes of the public website.
import { useLang } from '../lib/lang.jsx';
import Site from './Site.jsx';
import Opening from './Opening.jsx';
import Flood from './Flood.jsx';
import OneFile from './OneFile.jsx';
import Ride from './Ride.jsx';
import Questions from './Questions.jsx';
import Lens from './Lens.jsx';
import TenMinutes from './TenMinutes.jsx';
import BreakSeal from './BreakSeal.jsx';
import FormSpeaks from './FormSpeaks.jsx';
import Ending from './Ending.jsx';
import { barHeight, scrollInto } from './scroll.js';
import './scenes.css';

export default function SiteHome() {
  const { t } = useLang();
  const next = (e) => {
    e.preventDefault();
    const el = document.getElementById('flood');
    scrollInto(el, 0, barHeight());
    el.focus({ preventScroll: true });
  };
  return (
    <Site
      title={t(
        'Dastavez: flood evidence in one claim file',
        'दस्तावेज़: पुराचा पुरावा एका दावा फाइलमध्ये',
        'दस्तावेज़: बाढ़ के सबूत एक दावा फ़ाइल में',
      )}
      about={t(
        'Dastavez turns scattered flood evidence into one clear claim file for the officer.',
        'पुराचे विखुरलेले पुरावे एकत्र करून दस्तावेज़ अधिकाऱ्यांसाठी एक स्पष्ट दावा फाइल तयार करते.',
        'बाढ़ के बिखरे सबूतों को जोड़कर दस्तावेज़ अधिकारी के लिए एक साफ़ दावा फ़ाइल बनाता है।',
      )}
    >
      <Opening next={next} />
      <Flood />
      <OneFile />
      <Ride />
      <Questions />
      <Lens />
      <TenMinutes />
      <BreakSeal />
      <FormSpeaks />
      <Ending />
    </Site>
  );
}
