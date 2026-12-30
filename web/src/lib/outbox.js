// Keeps answers on the phone until they are sent. Every item has its own id, so it is saved exactly once.
import { useEffect, useState } from 'react';
import { ApiError, call } from './api.js';

const open = () =>
  new Promise((ok, no) => {
    const r = indexedDB.open('dastavez', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('out', { keyPath: 'id' });
      r.result.createObjectStore('keep');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
async function tx(store, mode, f) {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode),
      q = f(t.objectStore(store));
    t.oncomplete = () => {
      ok(q?.result);
      db.close();
    };
    t.onerror = () => no(t.error);
  });
}
export const newId = () =>
  crypto.randomUUID?.() ||
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const keepLocal = (k, v) =>
  tx('keep', 'readwrite', (s) => (v === undefined ? s.delete(k) : s.put(v, k))).catch(() => {});
export const getLocal = (k) => tx('keep', 'readonly', (s) => s.get(k)).catch(() => undefined);
export const waiting = () => tx('out', 'readonly', (s) => s.getAll()).catch(() => []);
const changed = () => window.dispatchEvent(new Event('dastavez:outbox'));

/** Add to the outbox and try to send now. Returns 'sent' or 'waiting', or throws if the server says no. */
export async function send(item) {
  await tx('out', 'readwrite', (s) => s.put({ at: Date.now(), ...item }));
  changed();
  const left = await flush();
  const mine = left.find((x) => x.id === item.id);
  if (mine?.refused) {
    await tx('out', 'readwrite', (s) => s.delete(item.id));
    changed();
    throw new ApiError(mine.refused, 400);
  }
  return mine ? 'waiting' : 'sent';
}

let busy = null;
export const flush = () =>
  (busy ??= go().finally(() => {
    busy = null;
  }));
async function go() {
  for (const x of (await waiting()).sort((a, b) => a.at - b.at)) {
    if (x.refused) continue;
    try {
      let path = x.path;
      if (x.claim) {
        const real = await getLocal(`claim:${x.claim}`);
        if (!real) continue;
        path = path.replace('{claim}', real);
      } // wait until its claim is saved
      const form = x.file ? new FormData() : null;
      if (form) {
        Object.entries(x.fields).forEach(([k, v]) => v != null && form.append(k, v));
        form.append('file', x.file, 'file');
      }
      const r = await call(path, form ? { form } : { body: x.body });
      if (x.newClaim) await keepLocal(`claim:${x.newClaim}`, r.id);
      await tx('out', 'readwrite', (s) => s.delete(x.id));
    } catch (e) {
      if (e.status >= 400 && e.status !== 401 && e.status !== 429 && e.status < 500)
        await tx('out', 'readwrite', (s) => s.put({ ...x, refused: e.code }));
      else if (e.status === 0) break;
    }
  }
  changed();
  return waiting();
}

export function useOutbox() {
  const [n, set] = useState(0);
  useEffect(() => {
    const see = async () => set((await waiting()).length),
      go2 = () => flush();
    see();
    go2();
    window.addEventListener('dastavez:outbox', see);
    window.addEventListener('online', go2);
    const i = setInterval(() => navigator.onLine && go2(), 20000);
    return () => {
      window.removeEventListener('dastavez:outbox', see);
      window.removeEventListener('online', go2);
      clearInterval(i);
    };
  }, []);
  return n;
}

/** Things the server did not accept, so the person can see them and remove them. */
export const refused = async () => (await waiting()).filter((x) => x.refused);
export const drop = async (id) => {
  await tx('out', 'readwrite', (s) => s.delete(id));
  changed();
};
