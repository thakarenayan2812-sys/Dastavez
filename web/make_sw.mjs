// Writes the service worker with the exact list of built files, so the phone pages open without internet.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`],
  );
const all = walk('dist').map((f) => f.slice(4)),
  first = all
    .filter((f) => f.startsWith('/assets/') && !/Shell|Admin|[Ss]ite/.test(f))
    .concat(
      ['/theme.js', '/icon.svg', '/icon-192.png', '/audio/list.json', '/map/outline.json', '/sat/village_colour_2025-10-12.jpg'].filter((f) =>
        all.includes(f),
      ),
    );
const id = createHash('sha256').update(readFileSync('dist/index.html')).update(all.join()).digest('hex').slice(0, 10);
writeFileSync(
  'dist/sw.js',
  `// Made by make_sw.mjs
const V = 'dastavez-${id}', FIRST = ${JSON.stringify(['/', ...first])};
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FIRST)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || (u.pathname.startsWith('/api/') && !u.pathname.startsWith('/api/pictures/'))) return;      // private data is never cached here
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('/'))); return; }
  if (u.pathname === '/audio/list.json') { e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request))); return; }      // new recordings are used at once
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok && /^\\/(assets|sat|audio|api\\/pictures)\\//.test(u.pathname)) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); } return r; })));
});
`,
);
console.log(`service worker ${id}: ${first.length + 1} files ready for offline use`);
