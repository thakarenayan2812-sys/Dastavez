// A magnifying glass over a colour picture of the village shows what radar saw during the flood. Scrolling leads it
// along the river. It also follows the mouse, a finger and the arrow keys, and says how much of what it shows was
// newly under water.
import { useEffect, useRef, useState } from 'react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import { cover, H, W } from './canvas.js';
import { useGlide } from './glide.js';
import { barHeight } from './scroll.js';
import { GH, GW } from './water.js';

const WATER = '/sat/village_water_2025-09-30.png';
// the way of the glass while scrolling, in points of the picture: from the dry fields to the river and along it
const WAY = [
  [180, 330],
  [470, 190],
  [700, 215],
  [840, 330],
  [700, 420],
  [600, 330],
];
const along = (p) => {
  const x = Math.min(0.9999, Math.max(0, p)) * (WAY.length - 1),
    i = Math.floor(x),
    k = x - i,
    s = k * k * (3 - 2 * k);
  return [0, 1].map((j) => WAY[i][j] + (WAY[i + 1][j] - WAY[i][j]) * s);
};

export default function Lens() {
  const { t, day } = useLang(),
    box = useRef(null),
    lens = useRef(null),
    at = useRef(null), // the middle of the lens, 0 to 1 across and down the stage
    wet = useRef(null),
    wait = useRef(0),
    aim = useRef({ x: 0, y: 0, id: 0 }), // where the glass is going
    track = useRef(null),
    [off] = useState(barHeight),
    [share, setShare] = useState(null);
  const put = (x, y) => {
    const el = box.current,
      w = el.clientWidth,
      h = el.clientHeight,
      r = lens.current.offsetWidth / 2;
    at.current = [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))];
    const px = at.current[0] * w,
      py = at.current[1] * h,
      inside = lens.current.querySelector('.s-lens-in');
    lens.current.style.transform = `translate3d(${px - r}px, ${py - r}px, 0)`;
    inside.style.transform = `translate3d(${r - px}px, ${r - py}px, 0)`;
    clearTimeout(wait.current);
    wait.current = setTimeout(() => count(px, py, r, w, h), 180);
  };
  /** The glass glides to a place instead of jumping there. */
  const go = (x, y) => {
    const a = aim.current;
    a.x = Math.min(1, Math.max(0, x));
    a.y = Math.min(1, Math.max(0, y));
    if (calm() || !at.current) {
      put(a.x, a.y);
      return;
    }
    const step = () => {
      const [px, py] = at.current,
        dx = a.x - px,
        dy = a.y - py,
        near = Math.abs(dx) + Math.abs(dy) < 0.0008;
      put(near ? a.x : px + dx * 0.2, near ? a.y : py + dy * 0.2);
      a.id = near ? 0 : requestAnimationFrame(step);
    };
    if (!a.id) a.id = requestAnimationFrame(step);
  };
  useGlide(track, off, (p) => {
    const el = box.current;
    if (calm() || !el.clientWidth) return;
    const w = el.clientWidth,
      h = el.clientHeight,
      c = cover(w, h),
      r = lens.current.offsetWidth / 2,
      [x, y] = along(p),
      words = el.querySelector('h2').offsetTop + el.querySelector('.s-lens-words').offsetTop;
    go(
      Math.min(w - r, Math.max(r, c.x + x * c.k)) / w,
      Math.min(Math.max(r + 8, words - r * 0.9), Math.max(r + 8, c.y + y * c.k)) / h,
    );
  });
  const count = (px, py, r, w, h) => {
    if (!wet.current) return;
    const c = cover(w, h),
      gx = (W * c.k) / GW,
      gy = (H * c.k) / GH;
    let all = 0,
      in_ = 0;
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const x = c.x + (i + 0.5) * gx,
          y = c.y + (j + 0.5) * gy;
        if ((x - px) ** 2 + (y - py) ** 2 > r * r || x < 0 || y < 0 || x > w || y > h) continue;
        all++;
        if (wet.current[(j * GW + i) * 4 + 3] > 60) in_++;
      }
    if (all) setShare(Math.round((in_ / all) * 100));
  };
  useEffect(() => {
    const el = box.current,
      size = new ResizeObserver(() => {
        if (!lens.current) return; // the page has gone
        // the picture in the lens is exactly as large as the one around it
        Object.assign(lens.current.querySelector('.s-lens-in').style, {
          width: `${el.clientWidth}px`,
          height: `${el.clientHeight}px`,
        });
        if (at.current) put(...at.current);
        else {
          // the lens starts above the words, also on a small phone
          const r = lens.current.offsetWidth / 2,
            top = el.querySelector('h2').getBoundingClientRect().top - el.getBoundingClientRect().top;
          aim.current.x = 0.5;
          aim.current.y = Math.max(r + 8, Math.min(el.clientHeight * 0.42, top - r - 14)) / el.clientHeight;
          put(aim.current.x, aim.current.y);
        }
      });
    size.observe(el);
    const eye = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        eye.disconnect();
        const im = new Image();
        im.onload = () => {
          const c = Object.assign(document.createElement('canvas'), { width: GW, height: GH }),
            x = c.getContext('2d');
          x.drawImage(im, 0, 0, GW, GH);
          wet.current = x.getImageData(0, 0, GW, GH).data;
          put(...at.current);
        };
        im.src = WATER;
      },
      { rootMargin: '40% 0px' },
    );
    eye.observe(el);
    return () => {
      size.disconnect();
      eye.disconnect();
      clearTimeout(wait.current);
      cancelAnimationFrame(aim.current.id);
    };
  }, []);
  const point = (e) => {
    if (e.type === 'pointermove' && (e.pointerType !== 'mouse' ? !e.buttons : !e.movementX && !e.movementY)) return;
    const b = box.current.getBoundingClientRect();
    go((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
  };
  const key = (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const far = e.shiftKey ? 80 : 24;
    go(aim.current.x + (d[0] * far) / box.current.clientWidth, aim.current.y + (d[1] * far) / box.current.clientHeight);
  };
  return (
    <section className="s-lens" aria-labelledby="lens-h">
      <div className="s-lens-track" ref={track}>
        <div
          className="s-lens-stage"
          ref={box}
          role="group"
          tabIndex="0"
          aria-label={t(
            'Radar lens over the village. Move it with the arrow keys.',
            'गावावरचे रडार भिंग. बाणाच्या कळांनी हलवा.',
            'गाँव पर रडार लेंस। तीर वाली कुंजियों से हिलाएँ।',
          )}
          onPointerMove={point}
          onPointerDown={point}
          onKeyDown={key}
        >
          <img src="/sat/village_colour_2025-09-07.jpg" alt="" loading="lazy" draggable="false" />
          <div className="s-lens-round" ref={lens}>
            <i aria-hidden="true" />
            <div className="s-lens-glass">
              <div className="s-lens-in">
                <img src="/sat/village_radar_2025-09-30.jpg" alt="" loading="lazy" draggable="false" />
                <img src={WATER} alt="" loading="lazy" draggable="false" />
              </div>
            </div>
          </div>
          <div className="s-lens-words">
            <h2 id="lens-h">
              <span>
                {t('Clouds hide a flood from the eye.', 'ढग डोळ्यांपासून पूर लपवतात.', 'बादल आँखों से बाढ़ छिपा लेते हैं।')}
              </span>{' '}
              <span>{t('Radar sees through them.', 'रडार त्यांच्या आरपार पाहते.', 'रडार उनके आर-पार देखता है।')}</span>
            </h2>
            <p role="status">
              {share !== null &&
                t(
                  `${share}% of what the lens shows was newly under water.`,
                  `भिंगात दिसणाऱ्या भागापैकी ${share}% नव्याने पाण्याखाली होता.`,
                  `लेंस में दिखते हिस्से का ${share}% नया पानी में डूबा था।`,
                )}
            </p>
          </div>
        </div>
      </div>
      <p className="site-note">
        {t(
          `Around the lens: colour picture of ${day('2025-09-07', true)}, before the flood. In the lens: Sentinel-1 radar of ${day('2025-09-30', true)}, with the new water in blue. The next clear colour picture we use is from ${day('2025-10-12')}, when most of the water was gone.`,
          `भिंगाबाहेर: ${day('2025-09-07', true)} चे रंगीत चित्र, पुराआधीचे. भिंगात: ${day('2025-09-30', true)} चे Sentinel-1 रडार, नवीन पाणी निळ्या रंगात. आम्ही वापरलेले पुढचे स्पष्ट रंगीत चित्र ${day('2025-10-12')} चे आहे, तेव्हा बहुतेक पाणी ओसरले होते.`,
          `लेंस के बाहर: ${day('2025-09-07', true)} की रंगीन तस्वीर, बाढ़ से पहले की। लेंस में: ${day('2025-09-30', true)} का Sentinel-1 रडार, नया पानी नीले रंग में। हमारी अगली साफ़ रंगीन तस्वीर ${day('2025-10-12')} की है, तब तक ज़्यादातर पानी उतर चुका था।`,
        )}
      </p>
    </section>
  );
}
