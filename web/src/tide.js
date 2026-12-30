// Between two pages of the website a wave rolls over the screen: up over the old page, and away from the new one.
// Under it the new page has a moment to load, so nothing flashes.
import { calm } from './motion.jsx';

const WAVE = 'M0 60C200 0 380 0 600 48S1010 110 1240 56 1500 6 1600 30V1000H0Z';
let busy = false;

export function tide(go) {
  if (busy || calm() || !document.body.animate) {
    go();
    return;
  }
  busy = true;
  const el = document.createElement('div'),
    ns = 'http://www.w3.org/2000/svg';
  el.className = 'tide';
  el.setAttribute('aria-hidden', 'true');
  for (const name of ['foam', 'deep']) {
    const s = document.createElementNS(ns, 'svg'),
      d = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 1600 1000');
    s.setAttribute('preserveAspectRatio', 'none');
    s.setAttribute('class', name);
    d.setAttribute('d', WAVE);
    s.append(d);
    el.append(s);
  }
  document.body.append(el);
  const all = [...el.children],
    end = () => {
      el.remove();
      busy = false;
    },
    move = (from, to, ms, easing) =>
      Promise.all(
        all.map(
          (s, i) =>
            s.animate([{ transform: `translateY(${from}%)` }, { transform: `translateY(${to}%)` }], {
              duration: ms,
              delay: (from > to && to >= 0 ? i : 1 - i) * 70,
              easing,
              fill: 'both',
            }).finished,
        ),
      );
  setTimeout(end, 3500); // whatever happens, the screen is free again
  move(104, -6, 400, 'cubic-bezier(.45,0,.3,1)')
    .then(async () => {
      go();
      for (let i = 0; i < 24; i++) {
        await new Promise((r) => setTimeout(r, 45));
        if (i && document.querySelector('h1')) break;
      }
      await move(-6, -118, 460, 'cubic-bezier(.5,0,.25,1)');
    })
    .finally(end);
}
