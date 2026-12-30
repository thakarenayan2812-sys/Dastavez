// Reading aloud and listening, on the farmer, witness and form pages only. The recorded voice (ElevenLabs) is used first, then the phone's own voice.
import { useCallback, useEffect, useRef, useState } from 'react';

let recorded = null;
const files = async () => {
  recorded ??= await fetch('/audio/list.json')
    .then((r) => r.json())
    .catch(() => ({}));
  return recorded;
};
const FEMALE = /female|swara|aarohi|heera|kalpana|neerja|lekha|veena|raveena|google हिन्दी|google मराठी/i;
const pick = (lang) => {
  const all = window.speechSynthesis?.getVoices() || [];
  const has = (c) => {
    const L = all.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(c));
    return L.find((v) => FEMALE.test(v.name)) || L[0];
  };
  return lang === 'en' ? has('en-in') || has('en') : lang === 'hi' ? has('hi') : has('mr') || has('hi');
};
let player = null,
  turn = 0;
export function hush() {
  turn += 1;
  window.speechSynthesis?.cancel();
  player?.pause();
  player = null;
}

/** Reads one line, or several lines one after another. The same words always have the same recording. */
export async function say(text, lang) {
  hush();
  const mine = turn;
  const list = (await files())[lang] || {},
    lines = [text].flat().filter(Boolean);
  for (const x of lines) {
    if (mine !== turn) return;
    await (list[x] ? play(`/audio/${lang}/${list[x]}.mp3`) : speak(x, lang));
  }
}
const play = (src) =>
  new Promise((done) => {
    player = new Audio(src);
    player.onended = player.onerror = player.onpause = done;
    player.play().catch(done);
  });
const speak = (x, lang) =>
  new Promise((done) => {
    if (!window.speechSynthesis) return done();
    const u = new SpeechSynthesisUtterance(x),
      v = pick(lang);
    u.lang = v?.lang || `${lang}-IN`;
    if (v) u.voice = v;
    u.rate = 0.92;
    u.onend = u.onerror = done;
    window.speechSynthesis.speak(u);
  });
export const canSpeak = typeof window !== 'undefined' && ('Audio' in window || 'speechSynthesis' in window);
export const canListen =
  typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

const SAID = [
  ['unsure', /माहीत नाही|माहित नाही|नक्की नाही|सांगता येत नाही|पता नहीं|मालूम नहीं|पक्का नहीं|not sure|don'?t know|no idea/i],
  ['no', /नाही|नको|नहीं|\bno\b|\bnope\b/i],
  ['yes', /हो|होय|आले|झाले|हाँ|हां|जी|आया|हुआ|\byes\b|\byeah\b/i],
];
export const understand = (s) => SAID.find(([, r]) => r.test(s))?.[0] || null;

/** Listens for one short answer. The person must still tap to confirm. */
export function useListen(lang, onHeard) {
  const [on, set] = useState(false);
  const r = useRef(null),
    cb = useRef(onHeard);
  cb.current = onHeard;
  useEffect(() => () => r.current?.abort(), []);
  const start = useCallback(() => {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return;
    hush();
    const x = new R();
    r.current = x;
    x.lang = `${lang}-IN`;
    x.maxAlternatives = 4;
    x.onresult = (e) => {
      const all = [...e.results[0]].map((a) => a.transcript);
      cb.current(all.map(understand).find(Boolean) || null, all[0]);
    };
    x.onerror = () => {
      set(false);
      cb.current(null, '');
    };
    x.onend = () => set(false);
    set(true);
    x.start();
  }, [lang]);
  return { on, start, stop: () => r.current?.abort() };
}
