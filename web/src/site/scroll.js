import { calm } from '../motion.jsx';

/** Height of the bar on top (--top in styles.css and look.css). */
export const barHeight = () => parseInt(getComputedStyle(document.documentElement).getPropertyValue('--top'), 10) || 62;

/** Scrolls to a part (0 to 1) of a pinned scene. `off` is the height of the bar on top. */
export function scrollInto(el, part, off) {
  const b = el.getBoundingClientRect(),
    room = b.height - innerHeight + off;
  scrollTo({ top: scrollY + b.top - off + Math.max(0, room) * part, behavior: calm() ? 'auto' : 'smooth' });
}
