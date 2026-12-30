// The water edges of the real radar dates, ready to be blended. For every point of a grid as fine as the satellite
// (about 10 m) we keep the distance to the edge of the water. Blending two dates then lets the edge itself move.
import { H, W } from './canvas.js';

export const GW = 258,
  GH = 147;
const BOX = [75.712, 17.7345, 75.736, 17.7475]; // west, south, east, north of the village picture
const FAR = 1e9;

/** Squared distance to the nearest marked point, one row or column at a time (Felzenszwalb and Huttenlocher). */
function line(f, n, from, step, v, z, g) {
  let k = 0;
  for (let q = 0; q < n; q++) g[q] = f[from + q * step];
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s;
    do {
      const r = v[k];
      s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r);
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    f[from + q * step] = (q - v[k]) ** 2 + g[v[k]];
  }
}
function far(mark, w, h) {
  const f = new Float64Array(w * h),
    n = Math.max(w, h),
    v = new Int32Array(n),
    z = new Float64Array(n + 1),
    g = new Float64Array(n);
  for (let i = 0; i < f.length; i++) f[i] = mark(i) ? 0 : 1e6;
  for (let x = 0; x < w; x++) line(f, h, x, w, v, z, g);
  for (let y = 0; y < h; y++) line(f, w, y * w, 1, v, z, g);
  return f;
}

/** Above 0 is water, below 0 is land, in grid steps. */
function distances(geo) {
  const w = GW * 2,
    h = GH * 2,
    c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    x = c.getContext('2d', { willReadFrequently: true });
  x.beginPath();
  for (const f of geo.features)
    for (const ring of f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat()) {
      ring.forEach(([lon, lat], i) => {
        const px = ((lon - BOX[0]) / (BOX[2] - BOX[0])) * w,
          py = ((BOX[3] - lat) / (BOX[3] - BOX[1])) * h;
        if (i) x.lineTo(px, py);
        else x.moveTo(px, py);
      });
      x.closePath();
    }
  x.fill('evenodd');
  const a = x.getImageData(0, 0, w, h).data,
    wet = (i) => a[i * 4 + 3] > 127,
    toWet = far(wet, w, h),
    toDry = far((i) => !wet(i), w, h),
    out = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      let s = 0;
      for (const at of [0, 1, w, w + 1]) {
        const p = j * 2 * w + i * 2 + at;
        s += Math.sqrt(toDry[p]) - Math.sqrt(toWet[p]);
      }
      out[j * GW + i] = s / 8;
    }
  return out;
}

/** The distances for the four radar dates. Before the flood there is no new water, so the first one is all land. */
export async function waters(dates) {
  const later = await Promise.all(
    dates.slice(1).map(async (d) => {
      const r = await fetch(`/sat/village_water_${d}.geojson`);
      if (!r.ok) throw new Error('water');
      return distances(await r.json());
    }),
  );
  const top = later[0].reduce((a, b) => Math.max(a, b), 0) + 1;
  return [later[0].map((v) => v - top), ...later];
}

const small = document.createElement('canvas');
small.width = GW;
small.height = GH;
const mix = new Float32Array(GW * GH);
let pixels = null;

/** Draws the water between date `at` and the next one. `at` = 1.5 is half way from the second to the third date. */
export function pour(ctx, all, at, { k, x: ox, y: oy }) {
  const i0 = Math.min(all.length - 1, Math.floor(at)),
    a = all[i0],
    b = all[Math.min(all.length - 1, i0 + 1)],
    m = at - i0,
    sx = small.getContext('2d');
  pixels ??= sx.createImageData(GW, GH);
  const d = pixels.data;
  for (let i = 0; i < mix.length; i++) {
    const v = a[i] + (b[i] - a[i]) * m,
      p = i * 4;
    mix[i] = v;
    d[p] = 63;
    d[p + 1] = 157;
    d[p + 2] = 189;
    d[p + 3] = 158 * Math.min(1, Math.max(0, v + 0.5));
  }
  sx.putImageData(pixels, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(small, ox, oy, W * k, H * k);
  // the edge: where the distance passes 0 inside each square of the grid
  const cx = (W * k) / GW,
    cy = (H * k) / GH;
  ctx.beginPath();
  for (let j = 0; j < GH - 1; j++)
    for (let i = 0; i < GW - 1; i++) {
      const p = j * GW + i,
        v0 = mix[p],
        v1 = mix[p + 1],
        v2 = mix[p + GW + 1],
        v3 = mix[p + GW],
        c = (v0 > 0) | ((v1 > 0) << 1) | ((v2 > 0) << 2) | ((v3 > 0) << 3);
      if (!c || c === 15) continue;
      const X = ox + (i + 0.5) * cx,
        Y = oy + (j + 0.5) * cy,
        e = [];
      if (v0 > 0 !== v1 > 0) e.push(X + (v0 / (v0 - v1)) * cx, Y);
      if (v1 > 0 !== v2 > 0) e.push(X + cx, Y + (v1 / (v1 - v2)) * cy);
      if (v2 > 0 !== v3 > 0) e.push(X + (v3 / (v3 - v2)) * cx, Y + cy);
      if (v3 > 0 !== v0 > 0) e.push(X, Y + (v0 / (v0 - v3)) * cy);
      for (let q = 0; q + 3 < e.length; q += 4) {
        ctx.moveTo(e[q], e[q + 1]);
        ctx.lineTo(e[q + 2], e[q + 3]);
      }
    }
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c8f53c';
  ctx.stroke();
}
