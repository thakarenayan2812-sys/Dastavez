// The flight of the first scene. The ground is one real satellite picture lying flat, seen by a camera that starts low
// beside the river, climbs, and comes down on the village. The picture and the drawn lines use the same numbers.
import { H, W } from './canvas.js';

export const VALLEY = { w: 1500, h: 782 }; // Sina valley, 75.63 to 75.8092 east, 17.69 to 17.7795 north
/** Where the village picture lies in the picture of the valley (both from data/satellite/scenes.json). */
export const VILLAGE = {
  x: ((75.712 - 75.63) / 0.1792) * VALLEY.w,
  y: ((17.7795 - 17.7475) / 0.0895) * VALLEY.h,
  k: ((75.736 - 75.712) / 0.1792) * (VALLEY.w / W),
};
VILLAGE.ky = ((17.7475 - 17.7345) / 0.0895) * (VALLEY.h / H);

const mix = (a, b, k) => a + (b - a) * k,
  ease = (k) => k * k * (3 - 2 * k),
  D = Math.PI / 180;

/** The stops of the flight: the point of the picture we look at, how large it is, the tilt, and where it stands. */
function stops(w, h, tall) {
  const cover = Math.max(w / (W * VILLAGE.k), h / (H * VILLAGE.ky)),
    all = Math.max(w / VALLEY.w, h / VALLEY.h);
  return [
    {
      at: 0,
      x: tall ? 748 : 742,
      y: tall ? 452 : 470,
      s: Math.max(h * (tall ? 0.0052 : 0.0061), w * 0.0025),
      tilt: 77,
      on: tall ? 0.8 : 0.9,
    },
    { at: 0.46, x: 752, y: 380, s: all * (tall ? 1.05 : 1.45), tilt: 38, on: 0.56 },
    { at: 1, x: VILLAGE.x + (W * VILLAGE.k) / 2, y: VILLAGE.y + (H * VILLAGE.ky) / 2, s: cover, tilt: 0, on: 0.5 },
  ];
}

/** The camera at `p` (0 to 1) of the flight over a stage of `w` by `h`. `level` is where the horizon starts, 0 to 1. */
export function camera(p, w, h, level) {
  const tall = h > w,
    S = stops(w, h, tall),
    i = p < S[1].at ? 0 : 1,
    a = S[i],
    b = S[i + 1],
    k = ease((p - a.at) / (b.at - a.at)),
    P = h * 1.1,
    tilt = mix(a.tilt, b.tilt, k) * D,
    s = Math.exp(mix(Math.log(a.s), Math.log(b.s), k)),
    cx = mix(a.x, b.x, k),
    cy = mix(a.y, b.y, k),
    on = mix(a.on, b.on, k) * h,
    eye = level * h + P / Math.tan(S[0].tilt * D), // height of the eye on the stage
    sin = Math.sin(tilt),
    cos = Math.cos(tilt);
  return {
    /** Height of the horizon on the stage. It leaves at the top as the camera looks down. */
    horizon: tilt > 0.02 ? eye - P / Math.tan(tilt) : -1e5,
    /** A point of the valley picture on the stage, or null behind the eye. */
    see(x, y) {
      const Y = (y - cy) * s,
        near = P - Y * sin;
      if (near < P * 0.12) return null;
      const f = P / near;
      return [w / 2 + (x - cx) * s * f, eye + (on - eye + Y * cos) * f];
    },
    /** The same as a CSS transform, for a picture whose corner lies at `x`, `y` and whose points are `kx` by `ky` large. */
    css(x = 0, y = 0, kx = 1, ky = 1) {
      return `translate(${w / 2}px,${eye}px) perspective(${P}px) translate3d(0,${on - eye}px,0) rotateX(${tilt}rad) scale(${s}) translate(${x - cx}px,${y - cy}px) scale(${kx},${ky})`;
    },
  };
}

/** The middle of the river in the valley picture, from the hills in the north to the south. */
export const RIVER = [
  684, 0, 650, 25, 622, 60, 600, 85, 570, 110, 560, 135, 566, 160, 590, 185, 625, 210, 655, 235, 690, 262, 735, 275,
  785, 290, 812, 310, 808, 330, 785, 360, 765, 390, 745, 420, 730, 460, 710, 500, 690, 535, 690, 560, 710, 585, 740,
  600, 800, 594, 870, 592, 930, 572, 985, 552, 1040, 545, 1085, 520, 1120, 485, 1150, 468, 1172, 480, 1182, 510, 1170,
  550, 1148, 590, 1142, 640, 1145, 700, 1160, 745, 1180, 782,
].reduce((all, n, i, l) => (i % 2 ? [...all, [l[i - 1], n]] : all), []);
