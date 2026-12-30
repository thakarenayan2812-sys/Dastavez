// Shared drawing helpers of the public pages. A canvas is drawn again only when something changed and it is on screen.
import { useCallback, useEffect, useRef } from 'react';
import shore from '../art/shore.json';

export const W = 1290,
  H = 734; // size of every village picture, in picture points

/** Where a picture lands when it fills a box, the same way as object-fit: cover. */
export function cover(w, h) {
  const k = Math.max(w / W, h / H);
  return { k, x: (w - W * k) / 2, y: (h - H * k) / 2 };
}

/** `draw(ctx, width, height)` may return true to be called again on the next frame. Returns the canvas ref and a
 *  function that asks for one new drawing. */
export function useCanvas(draw) {
  const ref = useRef(null),
    live = useRef(draw),
    ask = useRef(null);
  live.current = draw;
  useEffect(() => {
    const el = ref.current,
      ctx = el.getContext('2d');
    let id = 0,
      seen = false,
      w = 0,
      h = 0,
      k = 1;
    const run = () => {
      id = 0;
      if (!seen || !w) return;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (live.current(ctx, w, h)) paint();
    };
    const paint = () => {
      if (!id) id = requestAnimationFrame(run);
    };
    ask.current = paint;
    const size = new ResizeObserver(() => {
      w = el.clientWidth;
      h = el.clientHeight;
      k = Math.min(devicePixelRatio || 1, 1.5);
      el.width = Math.round(w * k);
      el.height = Math.round(h * k);
      run();
    });
    const eye = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) paint();
    });
    size.observe(el);
    eye.observe(el);
    return () => {
      size.disconnect();
      eye.disconnect();
      cancelAnimationFrame(id);
      ask.current = null;
    };
  }, []);
  return [ref, useCallback(() => ask.current?.(), [])];
}

/** The ready-made contour paths as lists of points, so that they can be bent. */
function read(d) {
  return d
    .split('M')
    .slice(1)
    .map((part) => {
      const steps = [];
      for (const [, c, nums] of `M${part}`.matchAll(/([MLQZ])([^MLQZ]*)/g))
        steps.push([c, (nums.match(/-?\d+(\.\d+)?/g) || []).map(Number)]);
      return steps;
    });
}
export const RINGS = shore.rings.map(read);
export const SHORE = read(shore.shore);

/** Draws one contour. `bend` moves every point a little and returns its new place. */
export function trace(ctx, parts, bend) {
  ctx.beginPath();
  for (const steps of parts)
    for (const [c, n] of steps) {
      if (c === 'Z') ctx.closePath();
      else {
        const [x, y] = bend(n[0], n[1]);
        if (c === 'M') ctx.moveTo(x, y);
        else if (c === 'L') ctx.lineTo(x, y);
        else ctx.quadraticCurveTo(x, y, ...bend(n[2], n[3]));
      }
    }
}
export const smooth = (x) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
