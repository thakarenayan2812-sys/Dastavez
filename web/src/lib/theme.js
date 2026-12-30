// Light or dark. The choice is remembered on this computer; public/theme.js sets it again before the first paint.
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { keep } from './lang.jsx';
import { calm } from '../motion.jsx';

const root = document.documentElement,
  EVENT = 'dz-theme';
export const isDark = () => root.dataset.theme === 'dark';
export const onTheme = (f) => {
  addEventListener(EVENT, f);
  return () => removeEventListener(EVENT, f);
};
export const useDark = () => useSyncExternalStore(onTheme, isDark);

/** The new theme spreads like water from the button that was pressed. */
export function setDark(on, from) {
  const put = () => {
    if (on) root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    keep.set('dz-theme', on ? 'dark' : 'light');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', on ? '#102F39' : '#123F4B');
    flushSync(() => dispatchEvent(new Event(EVENT)));
  };
  if (!document.startViewTransition || calm() || !from) {
    put();
    return;
  }
  const r = from.getBoundingClientRect(),
    x = r.left + r.width / 2,
    y = r.top + r.height / 2,
    far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add('theming');
  const change = document.startViewTransition(put);
  change.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
        { duration: 620, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {});
  change.finished.finally(() => root.classList.remove('theming'));
}
