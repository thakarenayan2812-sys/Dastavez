// Scene 9. The contour lines bow, meet at the bottom and become a thumbprint around the button.
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import Figure from '../figures/Figure.jsx';
import farmer from '../figures/farmer.js';
import gardener from '../figures/gardener.js';
import tree from '../figures/tree.js';
import aunty from './figures/siteAunty.js';
import bloom from './figures/siteBloom.js';
import bush from './figures/siteBush.js';
import girl from './figures/siteGirl.js';
import looker from '../figures/looker.js';
import waterer from './figures/siteWaterer.js';
import { useGlide } from './glide.js';
import { smooth, useCanvas } from './canvas.js';
import { barHeight } from './scroll.js';
import LoginMenu from './LoginMenu.jsx';

const P = 110; // points on each line
// everyone from the first scene and the ride: figure, side, distance from that side in hundredths of the width, height
const ALL = [
  [tree, 'left', -2, 46, 'grow'],
  [farmer, 'left', 6, 40, 'rise'],
  [girl, 'left', 15.5, 31, 'rise'],
  [gardener, 'left', 22, 20, 'rise'],
  [bush, 'right', -1, 34, 'grow'],
  [looker, 'right', 1, 42, 'rise'],
  [aunty, 'right', 13.5, 44, 'rise'],
  [waterer, 'right', 23, 34, 'rise'],
  [bloom, 'right', 32, 15, 'grow'],
];

/** `p` goes from open lines (0) to the closed print (1). `core` is half the width of the button in the middle. */
function draw(ctx, w, h, p, core) {
  const N = w < 600 ? 12 : 15, // lines
    cx = w / 2,
    cy = h / 2,
    inX = core + 20,
    inY = 46,
    outY = Math.min(h / 2 - 12, 262),
    outX = Math.min(w / 2 - 12, Math.max(inX + 40, outY * 0.9));
  ctx.lineCap = 'round';
  for (let i = 0; i < N; i++) {
    const deep = (N - 1 - i) / (N - 1), // the top line becomes the outermost ring
      k = smooth(p * 1.15 - (i / N) * 0.15),
      rx = inX + deep * (outX - inX),
      ry = inY + deep * (outY - inY),
      y0 = ((i + 0.5) / N) * h,
      // the small breaks in the skin: two on every ring, none on the line around the button
      gaps = deep ? [(i * 0.382 + 0.17) % 1, (i * 0.618 + 0.55) % 1] : [];
    ctx.beginPath();
    let pen = false;
    for (let j = 0; j <= P; j++) {
      const u = j / P,
        a = Math.PI / 2 + u * Math.PI * 2, // from the bottom, over the top, back to the bottom
        rough = 1 + (0.022 * Math.sin(a * 3 + i * 0.16) + 0.012 * Math.sin(a * 5 - i * 0.22)) * k,
        x1 = cx + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.86 * rx * rough,
        y1 = cy + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.86 * ry * rough,
        x2 = u * (w + 40) - 20,
        y2 = y0 + Math.sin(u * 5.2 + i * 0.28) * 15 + Math.sin(u * 11 + i * 0.5) * 6,
        x = x2 + (x1 - x2) * k,
        y = y2 + (y1 - y2) * k;
      if (k > 0.6 && gaps.some((g) => Math.abs(u - g) < 0.016 * smooth((k - 0.6) * 2.5))) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      pen = true;
    }
    const lime = i === N - 1; // the one line that is followed through the whole page
    ctx.strokeStyle = lime ? '#c8f53c' : `rgb(195 220 225 / ${0.38 + 0.3 * k})`;
    ctx.lineWidth = lime ? 3 : w < 600 ? 1.8 : 2 + k * 0.8;
    ctx.stroke();
  }
}

export default function Ending() {
  const { t } = useLang(),
    track = useRef(null),
    p = useRef(calm() ? 1 : 0),
    [off] = useState(barHeight),
    [ref, paint] = useCanvas((ctx, w, h) => draw(ctx, w, h, p.current, ref.current.nextElementSibling.offsetWidth / 2));
  useGlide(track, off, (x) => {
    const to = calm() ? 1 : Math.min(1, x / 0.8);
    if (to === p.current) return;
    p.current = to;
    paint();
  });
  return (
    <section className="s-ending" ref={track} aria-labelledby="end-h">
      <div className="s-ending-stage">
        <div className="s-crowd" aria-hidden="true">
          {ALL.map(([of, side, x, tall, enter], i) => (
            <Figure
              key={i}
              of={of}
              enter={enter}
              className={`s-crowd-${i}`}
              style={{ [side]: `${x}vw`, height: `${tall}svh`, '--d': `${0.1 + i * 0.09}s` }}
            />
          ))}
          <svg viewBox="0 0 1600 120" preserveAspectRatio="none">
            <path d="M0 120V46C260 4 470 30 700 62S1200 88 1600 34V120Z" />
          </svg>
        </div>
        <h2 id="end-h">
          {t(
            'One clear claim file. The officer decides.',
            'एक स्पष्ट दावा फाइल. निर्णय अधिकारी घेतात.',
            'एक साफ़ दावा फ़ाइल। फ़ैसला अधिकारी का।',
          )}
        </h2>
        <div className="s-print">
          <canvas ref={ref} aria-hidden="true" />
          <LoginMenu big />
        </div>
        <Link to="/guide" className="s-ending-check">
          <BookOpen size={19} aria-hidden />
          {t('How to use Dastavez', 'दस्तावेज़ कसे वापरावे', 'दस्तावेज़ का इस्तेमाल कैसे करें')}
        </Link>
      </div>
    </section>
  );
}
