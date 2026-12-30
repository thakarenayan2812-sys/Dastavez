// English and Marathi sit next to each other in the code: t('Village', 'गाव').
// Hindi comes from hindi.js. A sentence with numbers or names inside carries its Hindi as a third value.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { HI } from './hindi.js';

const Ctx = createContext(null);
const MR = 'जानेवारी फेब्रुवारी मार्च एप्रिल मे जून जुलै ऑगस्ट सप्टेंबर ऑक्टोबर नोव्हेंबर डिसेंबर'.split(' ');
const HM = 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर'.split(' ');
const EN = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const MONTHS = { en: EN, mr: MR, hi: HM };
export const LANGS = [
  ['mr', 'मराठी'],
  ['hi', 'हिन्दी'],
  ['en', 'English'],
];
/** One text in the chosen language. */
export const say3 = (lang, en, mr, hi) => (lang === 'mr' ? mr : lang === 'hi' ? (hi ?? HI[en] ?? en) : en);
export const keep = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private window */
    }
  },
};

const known = (k) => LANGS.some(([x]) => x === k);
/** On the public website a new visitor starts in the language of the browser. Every other page starts in Marathi. */
const website = () =>
  ['/', '/guide', '/evidence', '/how', '/offices', '/business', '/about'].includes(location.pathname);
const guess = () => (website() ? (navigator.languages.map((x) => x.slice(0, 2)).find(known) ?? 'en') : 'mr');

export function LangProvider({ children }) {
  const chosen = useRef(known(keep.get('dz-lang')) || !website()), // a guess is not kept
    [lang, put] = useState(() => (known(keep.get('dz-lang')) ? keep.get('dz-lang') : guess()));
  const setLang = useCallback((k) => {
    chosen.current = true;
    keep.set('dz-lang', k);
    put(k);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    if (chosen.current) keep.set('dz-lang', lang);
  }, [lang]);
  const t = useCallback((en, mr, hi) => say3(lang, en, mr, hi), [lang]);
  const v = useMemo(
    () => ({
      lang,
      setLang,
      t,
      p: (pair) => (pair ? (pair[lang] ?? say3(lang, pair.en, pair.mr)) : ''), // text that comes from the server in every language
      day: (d, year) => {
        if (!d) return '';
        const [y, m, x] = d.slice(0, 10).split('-').map(Number);
        return `${x} ${MONTHS[lang][m - 1]}${year ? ` ${y}` : ''}`;
      },
      time: (iso) => {
        if (!iso) return '';
        const d = new Date(iso);
        return `${d.getDate()} ${MONTHS[lang][d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      },
    }),
    [lang, t, setLang],
  );
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useLang = () => useContext(Ctx);
