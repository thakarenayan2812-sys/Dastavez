// SHA-256 in plain JavaScript. The browser's own version works only on https pages, and this scene must work everywhere.
// A test compares it with the engine.
const primes = [];
for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
const part = (x) => ((x - Math.floor(x)) * 2 ** 32) | 0,
  K = primes.map((p) => part(Math.cbrt(p))),
  START = primes.slice(0, 8).map((p) => part(Math.sqrt(p))),
  turn = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256(text) {
  const raw = new TextEncoder().encode(text),
    size = Math.ceil((raw.length + 9) / 64) * 64,
    all = new Uint8Array(size),
    see = new DataView(all.buffer),
    h = [...START],
    w = new Int32Array(64);
  all.set(raw);
  all[raw.length] = 0x80;
  see.setUint32(size - 4, raw.length * 8);
  for (let at = 0; at < size; at += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = see.getInt32(at + i * 4);
      else {
        const a = w[i - 15],
          b = w[i - 2];
        w[i] = w[i - 16] + (turn(a, 7) ^ turn(a, 18) ^ (a >>> 3)) + w[i - 7] + (turn(b, 17) ^ turn(b, 19) ^ (b >>> 10));
      }
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      const x = (k + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0,
        y = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [k, g, f, e, d, c, b, a] = [g, f, e, (d + x) | 0, c, b, a, (x + y) | 0];
    }
    [a, b, c, d, e, f, g, k].forEach((v, i) => {
      h[i] = (h[i] + v) | 0;
    });
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

/** The fingerprint of a small file, made the same way as content_hash() in engine/seal.py: names in order, no spaces. */
export const fingerprint = (content) =>
  sha256(JSON.stringify(Object.fromEntries(Object.entries(content).sort(([a], [b]) => (a < b ? -1 : 1)))));
