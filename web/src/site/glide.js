// Scrolling with a little weight: a pinned scene follows the scroll and settles, instead of jumping with every notch
// of the wheel. The page itself scrolls as always; only the scene is a moment behind.
import { useEffect, useRef } from 'react';

/** Calls `go` with 0 when the element reaches the top of the screen, up to 1 when it has scrolled past. */
export function useGlide(ref, off, go) {
  const live = useRef(go);
  live.current = go;
  useEffect(() => {
    let id = 0,
      last = 0,
      at = 0,
      to = 0;
    const read = () => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return to;
      const room = r.height - innerHeight + off;
      return room > 0 ? Math.min(1, Math.max(0, (off - r.top) / room)) : 0;
    };
    const step = (now) => {
      if (!ref.current) return; // the page has gone
      const d = to - at;
      at = Math.abs(d) < 0.0004 ? to : at + d * (1 - Math.exp(-Math.max(0, Math.min(50, now - last)) / 90));
      last = now;
      live.current(at);
      id = at === to ? 0 : requestAnimationFrame(step);
    };
    const ask = () => {
      to = read();
      if (id || at === to) return;
      last = performance.now();
      id = requestAnimationFrame(step);
    };
    at = to = read();
    live.current(at);
    const o = new ResizeObserver(ask);
    o.observe(ref.current);
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(id);
      o.disconnect();
      removeEventListener('scroll', ask);
      removeEventListener('resize', ask);
    };
  }, [ref, off]);
}
