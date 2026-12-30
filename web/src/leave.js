// Closing is as smooth as opening. React takes a closed part away at once, so a still copy of it plays the way out.
import { useLayoutEffect, useRef } from 'react';
import { calm } from './motion.jsx';

const OUT = {
  drop: [{ opacity: 1 }, { opacity: 0, transform: 'translateY(18px) scale(0.985)' }],
  up: [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-10px) scale(0.97)' }],
  left: [{ opacity: 1 }, { opacity: 0, transform: 'translateX(-60px)' }],
  right: [{ opacity: 1 }, { opacity: 0, transform: 'translateX(24px)' }],
};

/** Give the returned ref to a part that comes and goes. `way` is where it leaves to. */
export function useLeave(way = 'drop', ms = 260) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current,
      home = el?.parentElement;
    return () => {
      if (!el || calm() || !el.offsetWidth) return;
      const b = el.getBoundingClientRect(),
        modal = el.matches('dialog'),
        copy = el.cloneNode(true),
        from = el.querySelectorAll('input, textarea, select'),
        tops = [el, ...el.querySelectorAll('*')].map((n) => n.scrollTop);
      copy.querySelectorAll('input, textarea, select').forEach((n, i) => {
        n.value = n.type === 'file' ? '' : from[i].value;
        n.checked = from[i].checked;
      });
      copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
      copy.removeAttribute('id');
      copy.inert = true;
      copy.setAttribute('aria-hidden', 'true');
      copy.classList.add('leaving');
      if (modal) copy.setAttribute('open', '');
      Object.assign(copy.style, { left: 0, top: 0, width: `${b.width}px`, height: `${b.height}px` });
      queueMicrotask(() => {
        if (!home.isConnected) return; // the whole page has gone, not only this part
        home.append(copy);
        const c = copy.getBoundingClientRect(); // a moved parent changes where "0, 0" is
        copy.style.left = `${b.left - c.left}px`;
        copy.style.top = `${b.top - c.top}px`;
        [copy, ...copy.querySelectorAll('*')].forEach((n, i) => tops[i] && (n.scrollTop = tops[i]));
        const go = copy.animate(OUT[way], { duration: ms, easing: 'cubic-bezier(0.4, 0, 0.7, 0.2)', fill: 'forwards' });
        go.onfinish = go.oncancel = () => copy.remove();
        if (modal) {
          const veil = Object.assign(document.createElement('div'), { className: 'leaving-veil', inert: true });
          copy.before(veil);
          veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () =>
            veil.remove();
        }
      });
    };
  }, []);
  return ref;
}
