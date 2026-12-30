// The land on top of the reading pages: hills in three layers, and somebody who belongs to the page. While the page
// scrolls away, the near things sink faster than the far ones. The browser does that alone, from the scroll position.
import Figure from '../figures/Figure.jsx';
import farmer from '../figures/farmer.js';
import looker from '../figures/looker.js';
import reader from '../figures/reader.js';
import SunMoon from '../figures/SunMoon.jsx';
import tree from '../figures/tree.js';
import vine from '../figures/vine.js';
import aunty from './figures/siteAunty.js';
import bloom from './figures/siteBloom.js';
import bush from './figures/siteBush.js';
import cloud from './figures/siteCloud.js';
import cloudTwo from './figures/siteCloudTwo.js';
import globe from './figures/siteGlobe.js';
import home from './figures/siteHome.js';
import mill from './figures/siteMill.js';
import neighbours from './figures/siteNeighbours.js';
import waterer from './figures/siteWaterer.js';
import './siteLand.css';

// far things, then near things: figure, distance from the right edge in hundredths of the width, height and foot in
// hundredths of the land, how it comes in
const FAR = {
    how: [
      [tree, 40, 44, 23, 'grow'],
      [tree, 1, 52, 22, 'grow'],
    ],
    officer: [
      [tree, 2, 50, 22, 'grow'],
      [mill, 34, 42, 25, 'grow'],
    ],
    farmer: [
      [tree, 28, 58, 22, 'grow'],
      [bush, 1, 40, 22, 'grow'],
    ],
    witness: [
      [tree, 33, 50, 22, 'grow'],
      [tree, 1, 60, 22, 'grow'],
    ],
    evidence: [[mill, 36, 44, 25, 'grow']],
    offices: [
      [mill, 36, 52, 24, 'grow'],
      [tree, 0, 50, 22, 'grow'],
    ],
    business: [
      [mill, 36, 50, 24, 'grow'],
      [tree, 1, 56, 22, 'grow'],
    ],
    about: [[tree, 40, 44, 23, 'grow']],
  },
  NEAR = {
    how: [
      [farmer, 31, 66, 9, 'rise'],
      [aunty, 20, 72, 8, 'rise'],
      [looker, 2, 70, 8, 'rise'],
    ],
    officer: [
      [looker, 17, 74, 8, 'rise'],
      [reader, 2, 42, 7, 'rise'],
    ],
    farmer: [
      [farmer, 13, 76, 8, 'rise'],
      [vine, 4, 50, 8, 'grow'],
    ],
    witness: [[neighbours, 5, 68, 8, 'rise']],
    evidence: [
      [bloom, 9, 58, 7, 'grow'],
      [looker, 17, 76, 8, 'rise'],
      [vine, 1, 46, 8, 'grow'],
    ],
    offices: [
      [home, 14, 66, 9, 'rise'],
      [waterer, 4, 56, 8, 'rise'],
    ],
    business: [
      [farmer, 24, 72, 8, 'rise'],
      [reader, 8, 42, 7, 'rise'],
    ],
    about: [
      [aunty, 30, 66, 8, 'rise'],
      [globe, 3, 84, 5, 'pop'],
    ],
  };

const People = ({ all, wait }) =>
  all.map(([of, right, tall, foot, enter], i) => (
    <Figure
      key={i}
      of={of}
      enter={enter}
      style={{ '--r': right, height: `${tall}%`, bottom: `${foot}%`, '--d': `${wait + i * 0.12}s` }}
    />
  ));

export default function SiteLand({ of }) {
  return (
    <div className="s-land" aria-hidden="true">
      <div className="s-land-sky">
        <SunMoon className="s-land-sun" />
        <Figure of={cloud} className="s-land-cloud" />
        <Figure of={cloudTwo} className="s-land-cloud s-two-cloud" />
      </div>
      <div className="s-land-far">
        <svg viewBox="0 0 1600 200" preserveAspectRatio="none">
          <path d="M0 200V120C190 40 380 60 620 110C860 20 1080 10 1290 70C1410 30 1510 30 1600 60V200Z" />
        </svg>
      </div>
      <div className="s-land-mid" key={`f-${of}`}>
        <svg viewBox="0 0 1600 200" preserveAspectRatio="none">
          <path d="M0 200V128C260 70 520 150 800 116S1330 40 1600 104V200Z" />
        </svg>
        <People all={FAR[of]} wait={0.1} />
      </div>
      <div className="s-land-near" key={`n-${of}`}>
        <People all={NEAR[of]} wait={0.25} />
      </div>
      <svg className="s-land-soil" viewBox="0 0 1600 100" preserveAspectRatio="none">
        <path d="M0 100V52C240 14 470 40 760 58S1290 78 1600 30V100Z" />
      </svg>
    </div>
  );
}
