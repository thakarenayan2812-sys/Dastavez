// The people and plants of the website. A figure is a few pictures on top of each other, so that an arm, a flower or a
// wheel can move alone. The graphics card moves them; nothing moves while the figure is off the screen.
import { useEffect, useRef } from 'react';
import './figures.css';

const made = new WeakMap();
const src = (part) => {
  if (!made.has(part)) made.set(part, `data:image/svg+xml,${encodeURIComponent(part.svg)}`);
  return made.get(part);
};

let eye;
const heard = new WeakMap();
/** `on` stays from the first time the figure is seen, `away` comes and goes. */
function watch(el) {
  eye ??= new IntersectionObserver(
    (all) => {
      for (const e of all) heard.get(e.target)?.(e.isIntersecting);
    },
    { rootMargin: '6% 0px' },
  );
  heard.set(el, (seen) => {
    el.classList.toggle('away', !seen);
    if (seen) el.classList.add('on');
  });
  eye.observe(el);
  return () => {
    eye.unobserve(el);
    heard.delete(el);
  };
}

/** `of` is one of the figure files. `enter` says how it comes in: 'grow', 'rise', 'pop', or nothing at all. */
export default function Figure({ of, enter = '', className = '', style }) {
  const ref = useRef(null);
  useEffect(() => {
    const stop = watch(ref.current);
    return () => stop();
  }, []);
  const pc = (a, b) => `${((a / b) * 100).toFixed(2)}%`;
  return (
    <div
      ref={ref}
      className={`fig away${enter && ` fig-${enter}`}${className && ` ${className}`}`}
      style={{ aspectRatio: `${of.w} / ${of.h}`, ...style }}
      aria-hidden="true"
    >
      <div className="fig-box">
        {of.parts.map((part, i) => (
          <span
            key={i}
            className={part.how ? `is-${part.how}` : undefined}
            style={{ left: pc(part.x, of.w), top: pc(part.y, of.h), width: pc(part.w, of.w), height: pc(part.h, of.h) }}
          >
            <img
              src={src(part)}
              alt=""
              draggable="false"
              style={part.at && { transformOrigin: `${part.at[0]}% ${part.at[1]}%` }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}
