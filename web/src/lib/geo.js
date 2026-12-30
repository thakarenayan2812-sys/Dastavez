import data from './scenes.json';

export const CREDIT = data.credit;
export const SCENES = { ...data.scenes };
export const sceneOf = (k) => SCENES[k] || SCENES.village;
/** Villages opened in the app are not known when it is built. The server describes them. */
export const learnScene = (m) => {
  if (m?.key && !data.scenes[m.key]) SCENES[m.key] = m;
};
/** Every edge point as one box: [west, south, east, north]. */
export const boxOf = (rings) => {
  const p = rings.flat();
  return [0, 1].map((i) => Math.min(...p.map((q) => q[i]))).concat([0, 1].map((i) => Math.max(...p.map((q) => q[i]))));
};
export const corners = ([w, s, e, n]) => [
  [w, n],
  [e, n],
  [e, s],
  [w, s],
];
export const toPx = (sc, [lon, lat]) => {
  const [w, s, e, n] = sc.bbox,
    [W, H] = sc.size;
  return [((lon - w) / (e - w)) * W, ((n - lat) / (n - s)) * H];
};
export const areaHa = (ring) => {
  if (ring.length < 3) return 0;
  const k = Math.cos((ring[0][1] * Math.PI) / 180) * 111320;
  let a = 0;
  ring.forEach(([x, y], i) => {
    const [u, v] = ring[(i + 1) % ring.length];
    a += (x - ring[0][0]) * k * (v - ring[0][1]) * 110600 - (u - ring[0][0]) * k * (y - ring[0][1]) * 110600;
  });
  return Math.abs(a) / 2e4;
};
export const imageOf = (scene, layer) =>
  data.scenes[scene] ? `/sat/${scene}_${layer}` : `/api/pictures/${scene}/${layer}`;
/** The best picture to show from above. Some villages have no clear colour picture. */
export const topLayer = (scene, when = 'after') => {
  const s = sceneOf(scene),
    d = s[`crop_${when}`],
    r = s[`radar_${when}`];
  if (d) return `colour_${d}.jpg`;
  // a very recent disaster: only pictures from before it exist
  return r ? `radar_${r}.jpg` : s.crop_before ? `colour_${s.crop_before}.jpg` : `radar_${s.radar_before}.jpg`;
};
/** A square-ish window around one field, in picture pixels. */
export function windowOf(sc, ring, zoom = 1, ratio = 1.6) {
  const p = ring.map((c) => toPx(sc, c)),
    xs = p.map((q) => q[0]),
    ys = p.map((q) => q[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
    cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  let w =
    Math.max((Math.max(...xs) - Math.min(...xs)) * 2.7, (Math.max(...ys) - Math.min(...ys)) * 2.4 * ratio, 150) / zoom;
  w = Math.min(w, sc.size[0], sc.size[1] * ratio);
  const h = w / ratio;
  return {
    x: Math.min(Math.max(0, cx - w / 2), sc.size[0] - w),
    y: Math.min(Math.max(0, cy - h / 2), sc.size[1] - h),
    w,
    h,
    points: p.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' '),
  };
}
