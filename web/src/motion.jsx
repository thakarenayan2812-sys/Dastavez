// One small motion system. Movement always shows what changed or where you are, never decoration.
import { useEffect, useRef, useState } from 'react';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Calls `go` with 0 when the element reaches the top of the screen, up to 1 when it has scrolled past. It changes
 *  styles itself and does not make React draw, so scrolling stays smooth. */
export function useScrollDrive(ref, off, go) {
  const live = useRef(go);
  live.current = go;
  useEffect(() => {
    let wait = 0;
    const see = () => {
      wait = 0;
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const room = r.height - innerHeight + off;
      live.current(room > 0 ? Math.min(1, Math.max(0, (off - r.top) / room)) : 0);
    };
    const ask = () => {
      if (!wait) wait = requestAnimationFrame(see);
    };
    see();
    const o = new ResizeObserver(ask);
    o.observe(ref.current);
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(wait);
      o.disconnect();
      removeEventListener('scroll', ask);
      removeEventListener('resize', ask);
    };
  }, [ref, off]);
}

/** True from the first time the element is on screen. */
export function useSeen(ref) {
  const [on, set] = useState(false);
  useEffect(() => {
    if (!ref.current || calm()) {
      set(true);
      return undefined;
    }
    const o = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          set(true);
          o.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    o.observe(ref.current);
    return () => o.disconnect();
  }, [ref]);
  return on;
}

/** A number that counts up once, when it is first seen. */
export function Count({ to, digits = 0, suffix = '' }) {
  const ref = useRef(null),
    seen = useSeen(ref),
    [v, set] = useState(calm() ? to : 0),
    from = useRef(0);
  useEffect(() => {
    if (!seen) return undefined;
    if (calm()) {
      set(to);
      return undefined;
    }
    const a = from.current,
      t0 = performance.now();
    let id = 0;
    const go = (now) => {
      const k = Math.min(1, (now - t0) / 800),
        x = a + (to - a) * (1 - (1 - k) ** 3);
      from.current = x;
      set(x);
      if (k < 1) id = requestAnimationFrame(go);
    };
    id = requestAnimationFrame(go);
    return () => cancelAnimationFrame(id);
  }, [seen, to]);
  return (
    <span ref={ref}>
      <span aria-hidden="true">
        {v.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}
        {suffix}
      </span>
      <span className="sr">
        {to}
        {suffix}
      </span>
    </span>
  );
}

/** A list of the sections on a long page. A line fills as you read, and a tap goes there. */
export function Thread({ items, label }) {
  const [now, setNow] = useState(items[0]?.[0]);
  useEffect(() => {
    let wait = 0;
    const see = () => {
      wait = 0;
      const at = items.filter(
        ([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) < innerHeight * 0.42,
      );
      setNow((at.at(-1) || items[0])[0]);
    };
    const ask = () => {
      if (!wait) wait = requestAnimationFrame(see);
    };
    see();
    addEventListener('scroll', ask, { passive: true });
    return () => {
      cancelAnimationFrame(wait);
      removeEventListener('scroll', ask);
    };
  }, [items.length]);
  const i = items.findIndex(([id]) => id === now);
  return (
    <nav className="thread" aria-label={label} style={{ '--at': items.length > 1 ? i / (items.length - 1) : 0 }}>
      {items.map(([id, name], k) => (
        <a
          key={id}
          href={`#${id}`}
          className={k <= i ? 'on' : ''}
          aria-current={id === now ? 'true' : undefined}
          onClick={(e) => {
            e.preventDefault();
            const el = document.getElementById(id);
            if (el?.matches('details')) el.open = true;
            el?.scrollIntoView({ behavior: calm() ? 'instant' : 'smooth', block: 'start' });
          }}
        >
          <i />
          <span>{name}</span>
        </a>
      ))}
    </nav>
  );
}
