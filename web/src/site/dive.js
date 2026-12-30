// The way from the public pages to the login: the river comes closer until it is the picture the login page opens with.
import { calm } from '../motion.jsx';
import shore from '../art/shore.json';
import { H, W } from './canvas.js';

const PICTURE = '/sat/village_colour_2025-09-07.jpg'; // the first picture of FloodView.jsx
const SVG = 'http://www.w3.org/2000/svg';

export const warm = () => {
  new Image().src = PICTURE;
};
export function dive(go) {
  if (calm() || document.querySelector('.site-dive')) {
    go();
    return;
  }
  const box = document.createElement('div'),
    img = new Image(),
    svg = document.createElementNS(SVG, 'svg');
  box.className = 'site-dive';
  box.setAttribute('aria-hidden', 'true');
  img.src = PICTURE;
  img.alt = '';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  for (const d of [shore.shore, ...shore.rings]) {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  box.append(img, svg);
  document.body.append(box);
  const ease = 'cubic-bezier(0.4, 0, 0.2, 1)',
    on = { duration: 430, easing: ease, fill: 'forwards' };
  box.animate([{ opacity: 0 }, { opacity: 1 }], { ...on, duration: 260 });
  // the login page starts at 1.12 and settles to 1, so the two movements join
  img.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }], on);
  svg.animate(
    [
      { transform: 'scale(1)', opacity: 1 },
      { transform: 'scale(1.5)', opacity: 0 },
    ],
    on,
  );
  setTimeout(() => {
    go();
    box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }).onfinish = () => box.remove();
  }, 430);
}
