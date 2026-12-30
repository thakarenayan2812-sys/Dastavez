// The fields around the farmer's screen. Wide: on both sides of it. On a phone: a strip under the first question.
import Figure from '../figures/Figure.jsx';
import farmer from '../figures/farmer.js';
import gardener from '../figures/gardener.js';
import SunMoon from '../figures/SunMoon.jsx';
import tree from '../figures/tree.js';
import vine from '../figures/vine.js';

const WIDE = [
    [tree, { '--l': '2%', '--h': '50%', '--b': '15%' }, 'grow', 'far'],
    [farmer, { '--l': '14%', '--h': '56%', '--b': '7%' }, 'rise'],
    [vine, { '--r': '19%', '--h': '40%', '--b': '9%' }, 'grow', 'far'],
    [tree, { '--r': '1%', '--h': '44%', '--b': '16%' }, 'grow', 'far'],
    [gardener, { '--r': '8%', '--h': '27%', '--b': '7%' }, 'rise'],
  ],
  STRIP = [
    [tree, { '--l': '4%', '--h': '72%' }, 'grow'],
    [farmer, { '--l': '25%', '--h': '88%', '--b': '8%' }, 'rise'],
    [gardener, { '--r': '6%', '--h': '50%', '--b': '6%' }, 'rise'],
  ];

export default function Fields({ wide }) {
  return (
    <div className={`fields${wide ? ' wide' : ''}`} aria-hidden="true">
      <SunMoon
        style={
          wide
            ? { '--l': '9%', '--h': '24%', '--b': '66%', '--low': '290%' }
            : { '--l': '66%', '--h': '40%', '--b': '56%', '--low': '180%' }
        }
      />
      <svg viewBox="0 0 1600 300" preserveAspectRatio="none">
        <path className="hill" d="M0 300V120C230 20 480 10 760 96C1010 170 1290 30 1600 84V300Z" />
      </svg>
      {(wide ? WIDE : STRIP).map(([of, style, enter, far], i) => (
        <Figure key={i} of={of} enter={enter} className={far} style={{ ...style, '--d': `${i * 0.1}s` }} />
      ))}
      <svg viewBox="0 0 1600 300" preserveAspectRatio="none" className="front">
        <path className="soil" d="M0 300V222C300 190 560 240 860 226S1360 188 1600 232V300Z" />
      </svg>
    </div>
  );
}
