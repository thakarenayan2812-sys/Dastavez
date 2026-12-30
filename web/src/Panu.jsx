// Panu (पानू), the guide. "पान" means both a page and a leaf, so Panu is a page with a leaf.
// Panu never makes a sound. Panu waves, jumps and looks around instead.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Minus } from 'lucide-react';
import { keep, useLang } from './lib/lang.jsx';
import { calm } from './motion.jsx';
import { Btn } from './ui.jsx';

// How long each movement takes. The movements themselves are in motion.css, under .do-…
const ACTS = {
  wave: 1900,
  jump: 950,
  hops: 1500,
  dance: 2600,
  turn: 1100,
  look: 2400,
  stretch: 1900,
  bow: 1700,
  leaf: 1300,
};
const PLAY = ['wave', 'look', 'jump', 'leaf', 'dance', 'stretch', 'turn', 'hops', 'bow'],
  NAP = 75000;
const moves = () => keep.get('dz-panu-still') !== '1' && !calm();
/** Asks every Panu on the screen for one movement. */
export const panuDo = (act) => dispatchEvent(new CustomEvent('dz-panu', { detail: act }));

/** Panu alive: waves hello, does something small now and then, watches the pointer, and naps when nobody is there. */
export function Panu({ mood, size, hello = 'wave' }) {
  const [act, setAct] = useState(''),
    art = useRef(null);
  useEffect(() => {
    let next = 0,
      over = 0,
      last = '',
      seen = Date.now(),
      nap = false,
      frame = 0,
      at = null,
      put = '';
    const go = (a) => {
      if (!moves()) return;
      clearTimeout(over);
      setAct(''); // the same movement twice in a row starts again
      requestAnimationFrame(() => setAct(a));
      over = setTimeout(() => setAct(''), ACTS[a] + 60);
    };
    const plan = () => {
      clearTimeout(next);
      next = setTimeout(
        () => {
          if (!document.hidden && moves()) {
            if (Date.now() - seen > NAP) {
              nap = true;
              setAct('nap');
            } else if (!nap) {
              const L = PLAY.filter((a) => a !== last);
              last = L[Math.floor(Math.random() * L.length)];
              go(last);
            }
          }
          plan();
        },
        7000 + Math.random() * 7000,
      );
    };
    const awake = () => {
      seen = Date.now();
      if (!nap) return;
      nap = false;
      go('jump');
    };
    const look = () => {
      frame = 0;
      const eyes = art.current?.querySelector('.panu-look');
      if (!eyes || !moves()) return;
      const b = art.current.getBoundingClientRect(),
        x = at.x - b.left - b.width / 2,
        y = at.y - b.top - b.height / 2,
        far = Math.hypot(x, y) || 1,
        s = `translate(${Math.round((x / far) * 3)}px, ${Math.round((y / far) * 3)}px)`;
      if (s === put) return; // only a new direction is drawn
      put = s;
      eyes.style.transform = s;
    };
    const point = (e) => {
      awake();
      at = { x: e.clientX, y: e.clientY };
      frame ||= requestAnimationFrame(look);
    };
    const ask = (e) => {
      seen = Date.now();
      nap = false;
      if (e.detail === 'still') setAct('');
      else go(e.detail);
    };
    const first = setTimeout(() => go(hello), 500);
    plan();
    addEventListener('dz-panu', ask);
    addEventListener('pointermove', point, { passive: true });
    addEventListener('keydown', awake);
    return () => {
      [first, next, over].forEach(clearTimeout);
      cancelAnimationFrame(frame);
      removeEventListener('dz-panu', ask);
      removeEventListener('pointermove', point);
      removeEventListener('keydown', awake);
    };
  }, []);
  return <PanuArt mood={mood} size={size} act={act} at={art} />;
}

export function PanuArt({ mood = 'idle', size = 92, act = '', at }) {
  return (
    <svg
      ref={at}
      className={`panu ${mood}${act ? ` do-${act}` : ''}`}
      viewBox="0 0 120 140"
      width={size}
      height={(size * 140) / 120}
      aria-hidden="true"
    >
      <ellipse className="panu-shade" cx="60" cy="134" rx="30" ry="4" fill="#123F4B" opacity=".16" />
      <g className="panu-body">
        <path className="panu-leg" d="M46 114v14" stroke="#123F4B" strokeWidth="6" strokeLinecap="round" />
        <path className="panu-leg two" d="M74 114v14" stroke="#123F4B" strokeWidth="6" strokeLinecap="round" />
        <path
          className="panu-left"
          d="M27 78C15 82 12 91 15 98"
          stroke="#123F4B"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
        <path
          className="panu-right"
          d="M93 76C105 72 109 62 107 52"
          stroke="#123F4B"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M36 22H72L96 46V108a10 10 0 0 1-10 10H34a10 10 0 0 1-10-10V34a12 12 0 0 1 12-12Z"
          fill="#FFFFFF"
          stroke="#123F4B"
          strokeWidth="4.500"
          strokeLinejoin="round"
        />
        <path
          d="M72 22V38a8 8 0 0 0 8 8H96Z"
          fill="#A9C5CB"
          stroke="#123F4B"
          strokeWidth="4.500"
          strokeLinejoin="round"
        />
        <path
          className="panu-leaf"
          d="M44 21C32 17 29 8 33 1C43 2 49 11 44 21ZM44 21C46 14 53 11 59 13C58 20 51 24 44 21Z"
          fill="#C8F53C"
          stroke="#123F4B"
          strokeWidth="3.200"
          strokeLinejoin="round"
        />
        <g className="panu-look">
          <g className="panu-eyes" fill="#123F4B">
            <ellipse cx="47" cy="66" rx="4.200" ry="5.600" />
            <ellipse cx="73" cy="66" rx="4.200" ry="5.600" />
            <circle cx="48.600" cy="63.600" r="1.500" fill="#fff" />
            <circle cx="74.600" cy="63.600" r="1.500" fill="#fff" />
          </g>
        </g>
        <circle cx="38.500" cy="76" r="4.600" fill="#2B7181" opacity=".38" />
        <circle cx="81.500" cy="76" r="4.600" fill="#2B7181" opacity=".38" />
        <path
          className="panu-mouth"
          d={mood === 'talk' ? 'M53 76Q60 88 67 76Z' : 'M52 77Q60 85 68 77'}
          fill={mood === 'talk' ? '#2B7181' : 'none'}
          stroke="#123F4B"
          strokeWidth="3.200"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M36 98C46 92 52 102 62 97S78 92 84 96"
          stroke="#2B7181"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        <path d="M37 107H66" stroke="#C6DBDF" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const Ctx = createContext({ guide: () => {}, nudge: () => {} });
/** A screen tells Panu its name, its welcome line and the steps to show. */
export function useGuide(id, hello, steps) {
  const { guide } = useContext(Ctx),
    key = JSON.stringify([id, hello]);
  useEffect(() => {
    guide({ id, hello, steps });
    return () => guide(null);
  }, [key]);
}
export const usePanu = () => useContext(Ctx);

export function PanuProvider({ children }) {
  const { t, p, lang } = useLang();
  const [page, setPage] = useState(null),
    [step, setStep] = useState(-1),
    [open, setOpen] = useState(false),
    [away, setAway] = useState(() => keep.get('dz-panu') === 'away'),
    [tip, setTip] = useState(null);
  useEffect(() => {
    const home = () => setAway(keep.get('dz-panu') === 'away'); // the settings page can call or hide Panu
    addEventListener('dz-panu-home', home);
    return () => removeEventListener('dz-panu-home', home);
  }, []);
  const guide = useCallback((g) => {
    setPage(g);
    setStep(-1);
    setTip(null);
    if (g) {
      panuDo('wave'); // hello on every page
      const seen = keep.get(`dz-seen-${g.id}`);
      setOpen(!seen);
      keep.set(`dz-seen-${g.id}`, '1');
    }
  }, []);
  const nudge = useCallback((pair) => {
    setTip(pair);
    if (pair) setOpen(true);
  }, []);
  const value = useMemo(() => ({ guide, nudge }), [guide, nudge]);
  const steps = page?.steps || [],
    now = steps[step];
  const end = () => {
    setStep(-1);
    setOpen(false);
  };
  const move = (d) => {
    let i = step + d;
    while (steps[i] && !document.querySelector(steps[i].at)) i += d;
    if (i >= steps.length || i < 0) end();
    else setStep(i);
  };
  useEffect(() => {
    if (!now) return undefined;
    const k = (e) => {
      if (e.key === 'Escape') end();
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'ArrowLeft') move(-1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return (
    <Ctx.Provider value={value}>
      {children}
      {page &&
        !now &&
        (away ? (
          <button
            type="button"
            className="panu-call"
            onClick={() => {
              setAway(false);
              keep.set('dz-panu', 'here');
              setOpen(true);
            }}
          >
            <PanuArt size={30} />
            <span>{t('Help', 'मदत')}</span>
          </button>
        ) : (
          <aside className="panu-dock" aria-label={t('Panu, your guide', 'पानू, तुमची मार्गदर्शक')}>
            {open && (
              <div className="bubble" role="status">
                <p>{p(tip || page.hello)}</p>
                <div className="row">
                  {steps.length > 0 && (
                    <Btn kind="main small" onClick={() => move(1)}>
                      {t('Show me around', 'मला दाखव')}
                    </Btn>
                  )}
                  <Btn
                    kind="quiet small"
                    onClick={() => {
                      setOpen(false);
                      setTip(null);
                    }}
                  >
                    {t('Got it', 'समजले')}
                  </Btn>
                </div>
              </div>
            )}
            <div className="panu-stand">
              <button
                type="button"
                className="panu-btn"
                onClick={() => {
                  setTip(null);
                  setOpen(!open);
                  panuDo(open ? 'bow' : 'jump');
                }}
                aria-expanded={open}
                aria-label={t('Ask Panu for help', 'पानूला मदत विचारा')}
              >
                <Panu mood={open ? 'talk' : 'idle'} size={open ? 84 : 58} />
              </button>
              <button
                type="button"
                className="panu-min"
                onClick={() => {
                  setAway(true);
                  keep.set('dz-panu', 'away');
                }}
                aria-label={t('Hide Panu', 'पानूला लपवा')}
              >
                <Minus size={14} />
              </button>
            </div>
          </aside>
        ))}
      {now &&
        createPortal(
          <Spot
            key={`${step}${lang}`}
            step={now}
            n={step + 1}
            of={steps.length}
            onNext={() => move(1)}
            onBack={step > 0 ? () => move(-1) : null}
            onEnd={end}
          />,
          document.body,
        )}
    </Ctx.Provider>
  );
}

/** Lights up one part of the screen while Panu explains it. */
function Spot({ step, n, of, onNext, onBack, onEnd }) {
  const { p, t } = useLang(),
    [box, setBox] = useState(null),
    card = useRef(null);
  useEffect(() => {
    const el = document.querySelector(step.at);
    if (!el) {
      onNext();
      return undefined;
    }
    // what is folded opens while Panu explains it
    (el.matches('details') ? el : el.querySelector('.fold'))?.setAttribute('open', '');
    const r0 = el.getBoundingClientRect();
    if (r0.top < 0 || r0.bottom > innerHeight)
      el.scrollIntoView({ block: r0.height > innerHeight * 0.7 ? 'start' : 'center', behavior: 'instant' });
    const see = () => {
      const r = el.getBoundingClientRect();
      setBox({ x: r.left, y: r.top, w: r.width, h: r.height });
    };
    see();
    const i = setInterval(see, 250);
    window.addEventListener('resize', see);
    card.current?.querySelector('.main')?.focus();
    return () => {
      clearInterval(i);
      window.removeEventListener('resize', see);
    };
  }, [step.at]);
  const b = box || { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0 },
    W = Math.min(390, innerWidth - 24),
    H = 190,
    pad = 8;
  const right = b.x + b.w + W + 30 < innerWidth,
    left = b.x - W - 30 > 0,
    below = b.y + b.h + H + 26 < innerHeight,
    above = b.y - H - 26 > 0;
  const mid = Math.min(Math.max(12, b.y + b.h / 2 - H / 2), innerHeight - H - 24),
    cx = Math.min(Math.max(12, b.x + b.w / 2 - W / 2), innerWidth - W - 12);
  const at = right
    ? { left: b.x + b.w + 22, top: mid }
    : left
      ? { left: b.x - W - 22, top: mid }
      : below
        ? { left: cx, top: b.y + b.h + 20 }
        : above
          ? { left: cx, top: b.y - H - 20 }
          : { left: innerWidth - W - 28, top: innerHeight - H - 40 };
  return (
    <div className="spot" role="dialog" aria-modal="true" aria-label={t('Guide', 'मार्गदर्शक')}>
      <svg width="100%" height="100%" onClick={onEnd}>
        <defs>
          <mask id="hole">
            <rect width="100%" height="100%" fill="#fff" />
            <rect x={b.x - pad} y={b.y - pad} width={b.w + pad * 2} height={b.h + pad * 2} rx="12" fill="#000" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="#0C2B33" opacity=".62" mask="url(#hole)" />
        <rect
          x={b.x - pad}
          y={b.y - pad}
          width={b.w + pad * 2}
          height={b.h + pad * 2}
          rx="12"
          fill="none"
          stroke="#C8F53C"
          strokeWidth="3"
        />
      </svg>
      <div className="spot-card" ref={card} style={{ ...at, width: W }}>
        <PanuArt mood="point" size={78} />
        <div>
          <p aria-live="polite">{p(step.say)}</p>
          <div className="row">
            {onBack && <Btn kind="quiet small" Icon={ArrowLeft} onClick={onBack} aria-label={t('Back', 'मागे')} />}
            <Btn kind="main small" onClick={onNext} Icon={n < of ? ArrowRight : undefined}>
              {n < of ? t('Next', 'पुढे') : t('Done', 'झाले')}
            </Btn>
            <span className="count">
              {n} / {of}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
