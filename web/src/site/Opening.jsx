// Scene 1. We stand by the river with the people of the village while the water goes down. Scrolling lifts the camera
// from the field to space: over the whole valley, and down again to the bend where the flood left its line.
// The ground is a real satellite picture. The people and plants are drawn.
import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import Lines from '../Lines.jsx';
import Figure from '../figures/Figure.jsx';
import farmer from '../figures/farmer.js';
import gardener from '../figures/gardener.js';
import SunMoon from '../figures/SunMoon.jsx';
import tree from '../figures/tree.js';
import vine from '../figures/vine.js';
import bush from './figures/siteBush.js';
import aunty from './figures/siteAunty.js';
import bloom from './figures/siteBloom.js';
import cloud from './figures/siteCloud.js';
import cloudTwo from './figures/siteCloudTwo.js';
import daisy from './figures/siteDaisy.js';
import girl from './figures/siteGirl.js';
import mill from './figures/siteMill.js';
import { RINGS, SHORE, smooth, trace, useCanvas } from './canvas.js';
import { camera, RIVER, VALLEY, VILLAGE } from './camera.js';
import { barHeight } from './scroll.js';
import LoginMenu from './LoginMenu.jsx';
import SiteWords from './SiteWords.jsx';
import valley from './pictures/site-valley.webp';
import './siteHero.css';

// who stands where: the figure, its place in the style sheet, and how near it is (0 far, 1 right in front of us)
const CAST = [
  [tree, 'tree', 0.25, 'grow'],
  [bush, 'bush', 0.2, 'grow'],
  [girl, 'girl', 0.36, 'rise'],
  [farmer, 'farmer', 0.46, 'rise'],
  [aunty, 'aunty', 0.55, 'rise'],
  [gardener, 'gardener', 0.7, 'rise'],
  [daisy, 'daisy', 0.86, 'grow'],
  [vine, 'vine', 1, 'grow'],
  [bloom, 'bloom', 0.95, 'grow'],
];
// the clouds: when each one comes, how far it moves aside, and to which side
const CLOUDS = [
  [0.1, 0.34, -1],
  [0.16, 0.36, 1],
  [0.25, 0.3, -1],
  [0.32, 0.32, 1],
  [0.4, 0.2, -1],
  [0.46, 0.24, 1],
];
const REACH = 120, // how far around the pointer the lines give way
  PUSH = 26;
const inVillage = (x, y) => [VILLAGE.x + x * VILLAGE.k, VILLAGE.y + y * VILLAGE.ky];

export default function Opening({ next }) {
  const { t, day } = useLang(),
    still = calm(),
    track = useRef(null),
    stage = useRef(null),
    wide = useRef(null),
    close = useRef(null),
    far = useRef(null),
    words = useRef(null),
    over = useRef(null),
    haze = useRef(null),
    shade = useRef(null),
    water = useRef(null),
    clouds = useRef([]),
    cast = useRef([]),
    now = useRef({ p: 0, to: 0, x: 0, y: 0, tx: 0, ty: 0, mx: 0, my: 0, a: 0, ta: 0, t0: 0, w: 0, h: 0, level: 0.42 }),
    [up, setUp] = useState(false), // the camera has arrived over the village
    [off] = useState(barHeight);

  const [ref, paint] = useCanvas((ctx, w, h) => {
    const m = now.current,
      time = performance.now();
    m.t0 ||= time;
    const age = still ? 9 : (time - m.t0) / 1000,
      cam = camera(m.p, w, h, m.level);
    let last = [w / 2, h * 2];
    const bend = (x, y) => {
        const q = cam.see(x, y) || last;
        last = q;
        if (m.a < 0.004) return q;
        const dx = (q[0] - m.mx) / REACH,
          dy = (q[1] - m.my) / REACH,
          f = m.a * PUSH * Math.exp(-(dx * dx + dy * dy) / 2);
        return [q[0] + dx * f, q[1] + dy * f];
      },
      there = (x, y) => bend(...inVillage(x, y));
    ctx.lineJoin = ctx.lineCap = 'round';
    // the river: the water in its bed, and the current on it. Both fade as the camera climbs to the plain picture
    const seen = smooth((age - 0.4) / 1.2) * (1 - smooth((m.p - 0.24) / 0.3));
    if (seen > 0.01) {
      const left = [],
        right = [];
      RIVER.forEach(([x, y], i) => {
        const [ax, ay] = RIVER[Math.max(0, i - 1)],
          [bx, by] = RIVER[Math.min(RIVER.length - 1, i + 1)],
          long = Math.hypot(bx - ax, by - ay) || 1,
          nx = (-(by - ay) / long) * 6,
          ny = ((bx - ax) / long) * 6,
          l = cam.see(x + nx, y + ny),
          q = cam.see(x - nx, y - ny);
        if (l && q) {
          left.push(l);
          right.unshift(q);
        }
      });
      const all = [...left, ...right];
      ctx.beginPath();
      all.forEach((q, i) => {
        const n = all[(i + 1) % all.length];
        if (i) ctx.quadraticCurveTo(...q, (q[0] + n[0]) / 2, (q[1] + n[1]) / 2);
        else ctx.moveTo(...q);
      });
      ctx.closePath();
      ctx.fillStyle = `rgb(99 169 171 / ${0.86 * seen})`;
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (let i = -2; i < 3; i++) {
        ctx.beginPath();
        let on = false;
        RIVER.forEach(([x, y]) => {
          const q = cam.see(x + i * 1.9, y + i * 1.3);
          if (q) ctx[on ? 'lineTo' : 'moveTo'](...q);
          on = !!q;
        });
        ctx.setLineDash([34 + i * 9, 58 - i * 6]);
        ctx.lineDashOffset = -time / (26 + i * 4) + i * 31;
        ctx.strokeStyle = `rgb(245 250 250 / ${0.6 * seen})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.setLineDash([]);
    RINGS.slice(0, w < 700 ? 3 : RINGS.length).forEach((r, i) => {
      const on = smooth(age * 0.9 - 1.5 - i * 0.14) * (0.35 + 0.65 * smooth((m.p - 0.5) / 0.4));
      if (on < 0.01) return;
      trace(ctx, r, there);
      ctx.strokeStyle = `rgb(245 250 250 / ${on * (0.6 - i * 0.075)})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    });
    // the line the flood left
    const drawn = smooth((age - 1.1) / 1.9);
    trace(ctx, SHORE, there);
    ctx.setLineDash(drawn < 1 ? [drawn * 4200, 9000] : []);
    ctx.strokeStyle = '#c8f53c';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.setLineDash([]);
    return !still && (age < 4.6 || seen > 0.01);
  });

  useEffect(() => {
    const m = now.current,
      el = stage.current;
    let id = 0;
    /** Puts every layer in its place for the scroll `m.p` and the pointer. */
    const pose = () => {
      const { w, h, p, x, y } = m,
        cam = camera(p, w, h, m.level),
        sky = cam.horizon - m.level * h,
        e = p * p * (3 - 2 * p);
      wide.current.style.transform = cam.css();
      close.current.style.transform = cam.css(VILLAGE.x, VILLAGE.y, VILLAGE.k, VILLAGE.ky);
      close.current.style.opacity = 0.62 * smooth((p - 0.5) / 0.3);
      far.current.style.transform = `translate3d(${x * -10}px,${Math.max(-h * 1.4, sky) + y * -4}px,0)`;
      // the air lies where the far edge of the picture is, the shade over the near land goes as we climb
      haze.current.style.transform = `translate3d(0,${Math.max(-h, cam.see(VALLEY.w / 2, 0)[1])}px,0)`;
      shade.current.style.opacity = 1 - smooth(p / 0.3);
      water.current.style.transform = `translate3d(${x * -40}px,${e * h * 2.2}px,0)`;
      words.current.style.transform = `translate3d(${x * 6}px,${-p * h * 1.5 + y * 3}px,0)`;
      words.current.style.opacity = 1 - smooth((p - 0.1) / 0.2);
      words.current.style.visibility = p > 0.34 ? 'hidden' : '';
      cast.current.forEach((q, i) => {
        const d = CAST[i] ? CAST[i][2] : 0.6;
        q.style.transform = `translate3d(${x * -34 * d}px,${e * h * (1.1 + d * 3.4) + y * -10 * d}px,0) scale(${1 + e * d * 1.6})`;
      });
      clouds.current.forEach((q, i) => {
        const [from, wide, side] = CLOUDS[i],
          k = (p - from) / 0.42;
        q.style.transform = `translate3d(${side * k * k * w * wide + x * -60}px,${(k * 1.5 - 0.3) * h}px,0) scale(${0.45 + k * 1.25})`;
        q.style.opacity = k > 0 && k < 1 ? Math.min(1, k * 5, (1 - k) * 5) : 0;
      });
      if (!still) over.current.style.opacity = smooth((p - 0.78) / 0.14);
    };
    const step = () => {
      const dp = m.to - m.p,
        dx = m.tx - m.x,
        dy = m.ty - m.y;
      m.p = Math.abs(dp) < 0.0004 ? m.to : m.p + dp * 0.16;
      m.x += dx * 0.07;
      m.y += dy * 0.07;
      m.a += (m.ta - m.a) * 0.09;
      pose();
      setUp(m.p > 0.8);
      paint();
      const more = m.p !== m.to || Math.abs(dx) + Math.abs(dy) > 0.002 || Math.abs(m.ta - m.a) > 0.004;
      id = more ? requestAnimationFrame(step) : 0;
    };
    const go = () => {
      if (!id && m.w) id = requestAnimationFrame(step);
    };
    const size = new ResizeObserver(() => {
      if (!stage.current) return; // the page has gone
      m.w = el.clientWidth;
      m.h = el.clientHeight;
      m.level = m.h > m.w ? 0.5 : 0.4;
      el.style.setProperty('--level', `${m.level * 100}%`);
      pose();
      paint();
    });
    size.observe(el);
    if (still) return () => size.disconnect();
    const scroll = () => {
      const r = track.current.getBoundingClientRect(),
        room = r.height - innerHeight + off;
      m.to = Math.min(1, Math.max(0, (off - r.top) / room));
      if (r.bottom > -200) go();
    };
    const move = (e) => {
      if (e.pointerType === 'touch') return;
      const b = el.getBoundingClientRect();
      m.mx = e.clientX - b.left;
      m.my = e.clientY - b.top;
      m.tx = (m.mx / b.width) * 2 - 1;
      m.ty = (m.my / b.height) * 2 - 1;
      m.ta = 1;
      go();
    };
    const out = () => {
      m.ta = m.tx = m.ty = 0;
      go();
    };
    scroll();
    m.p = m.to; // coming back to a page that is already scrolled
    go();
    addEventListener('scroll', scroll, { passive: true });
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerleave', out);
    return () => {
      cancelAnimationFrame(id);
      size.disconnect();
      removeEventListener('scroll', scroll);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', out);
    };
  }, [still, off, paint]);

  const note = t(
    `Sina river, Solapur, seen from space on ${day('2025-10-12', true)}. The green line shows how far the flood reached on ${day('2025-09-30')}.`,
    `सीना नदी, सोलापूर, ${day('2025-10-12', true)} रोजी अवकाशातून. हिरवी रेषा ${day('2025-09-30')} रोजी पूर कुठपर्यंत आला होता ते दाखवते.`,
    `सीना नदी, सोलापुर, ${day('2025-10-12', true)} को अंतरिक्ष से। हरी रेखा दिखाती है कि ${day('2025-09-30')} को बाढ़ कहाँ तक आई थी।`,
  );
  const last = (
    <div className={`s-hero-over${up ? ' on' : ''}`} ref={over}>
      <p>
        <span>{t('On the ground, the water is gone.', 'जमिनीवर पाणी ओसरले आहे.', 'ज़मीन पर पानी उतर चुका है।')}</span>{' '}
        <span>
          {t('From space, its edge was recorded.', 'अवकाशातून त्याची कड नोंदली गेली.', 'अंतरिक्ष से उसका किनारा दर्ज हुआ।')}
        </span>
      </p>
      <small>{note}</small>
    </div>
  );
  return (
    <section className={`s-hero${still ? ' s-hero-still' : ''}`} ref={track}>
      <div className="s-hero-stage" ref={stage}>
        <div className="s-hero-far" ref={far} aria-hidden="true">
          <Lines on="rail" />
          <SunMoon className="s-h-sun" />
          <svg className="s-hero-hills" viewBox="0 0 1600 300" preserveAspectRatio="none">
            <path d="M0 300V150C130 96 240 88 372 132C470 60 610 20 742 92C860 40 980 66 1088 126C1210 72 1390 40 1600 128V300Z" />
            <path d="M0 300V206C160 168 300 184 452 200C620 150 800 160 930 206C1100 170 1330 160 1600 210V300Z" />
          </svg>
          <Figure of={mill} className="s-h-mill s-h-mill-1" style={{ '--spin': '11s' }} />
          <Figure of={mill} className="s-h-mill s-h-mill-2" style={{ '--spin': '8s' }} />
          <Figure of={mill} className="s-h-mill s-h-mill-3" style={{ '--spin': '14s' }} />
        </div>
        <img ref={wide} className="s-hero-ground" src={valley} width="1500" height="782" alt="" fetchPriority="high" />
        <img
          ref={close}
          className="s-hero-ground s-hero-close"
          src="/sat/village_colour_2025-10-12.jpg"
          width="1290"
          height="734"
          alt=""
        />
        <div className="s-hero-haze" ref={haze} aria-hidden="true" />
        <div className="s-hero-shade" ref={shade} aria-hidden="true" />
        <canvas ref={ref} aria-hidden="true" />
        <div className="s-hero-words" ref={words}>
          <h1>
            <SiteWords>{t('The water leaves.', 'पाणी ओसरते.', 'पानी उतर जाता है।')}</SiteWords>{' '}
            <SiteWords from={3}>{t('The proof should not.', 'पुरावा ओसरू नये.', 'सबूत नहीं मिटना चाहिए।')}</SiteWords>
          </h1>
          <div className="s-hero-lead">
            <p>
              {t(
                'Dastavez turns scattered flood evidence into one clear claim file for the officer.',
                'पुराचे विखुरलेले पुरावे एकत्र करून दस्तावेज़ अधिकाऱ्यांसाठी एक स्पष्ट दावा फाइल तयार करते.',
                'बाढ़ के बिखरे सबूतों को जोड़कर दस्तावेज़ अधिकारी के लिए एक साफ़ दावा फ़ाइल बनाता है।',
              )}
            </p>
            <div className="s-hero-do">
              <LoginMenu big way="up" />
              <a className="btn big on-water" href="#flood" onClick={next}>
                <ArrowDown size={18} aria-hidden />
                <span>{t('See how it works', 'हे कसे चालते ते पाहा', 'यह कैसे काम करता है, देखें')}</span>
              </a>
            </div>
          </div>
        </div>
        {CLOUDS.map((_, i) => (
          <div
            key={i}
            className={`s-hero-cloud s-hero-cloud-${i}`}
            ref={(q) => {
              clouds.current[i] = q;
            }}
          >
            <Figure of={i % 2 ? cloudTwo : cloud} />
          </div>
        ))}
        <div
          className="s-hero-bank"
          aria-hidden="true"
          ref={(q) => {
            cast.current[CAST.length] = q;
          }}
        >
          <svg viewBox="0 0 1600 260" preserveAspectRatio="none">
            <path d="M0 260V150C180 112 330 150 520 138C760 118 900 74 1130 62C1330 50 1480 70 1600 88V260Z" />
          </svg>
        </div>
        {CAST.map(([of, place, , enter], i) => (
          <div
            key={place}
            className={`s-h s-h-${place}`}
            ref={(q) => {
              cast.current[i] = q;
            }}
          >
            <Figure of={of} enter={enter} style={{ '--d': `${1 + i * 0.13}s` }} />
          </div>
        ))}
        <div className="s-hero-sea" ref={water} aria-hidden="true">
          <div className="s-hero-water">
            <i />
            <i />
            <i />
          </div>
        </div>
        {!still && last}
      </div>
      {still && last}
    </section>
  );
}
