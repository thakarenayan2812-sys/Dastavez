// Where a field is: the field itself, the witness's own field, the houses and the river, in one picture from above.
import { imageOf, sceneOf, toPx, topLayer } from './lib/geo.js';
import { useLang } from './lib/lang.jsx';

export default function WhereMap({ scene, ring, where }) {
  const { t } = useLang(),
    sc = sceneOf(scene),
    ratio = 1.15,
    px = (r) => r.map((c) => toPx(sc, c)),
    mid = (r) => [0, 1].map((i) => r.reduce((a, q) => a + q[i], 0) / r.length),
    me = px(ring),
    own = where.own && px(where.own),
    home = where.houses && toPx(sc, where.houses),
    river = where.river && toPx(sc, where.river),
    all = [...me, ...(own || []), ...(home ? [home] : [])],
    xs = all.map((q) => q[0]),
    ys = all.map((q) => q[1]);
  // wide enough for every mark and its label, but never wider than the picture
  let w = Math.max((Math.max(...xs) - Math.min(...xs)) * 1.55, (Math.max(...ys) - Math.min(...ys)) * 1.6 * ratio, 190);
  w = Math.min(w, sc.size[0], sc.size[1] * ratio);
  const h = w / ratio,
    x = Math.min(Math.max(0, (Math.min(...xs) + Math.max(...xs)) / 2 - w / 2), sc.size[0] - w),
    y = Math.min(Math.max(0, (Math.min(...ys) + Math.max(...ys)) / 2 - h / 2), sc.size[1] - h),
    u = w / 100, // one hundredth of the picture: every size follows it
    pts = (r) => r.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' '),
    a = own && mid(own),
    b = mid(me),
    seen = (q) => q[0] > x + 4 * u && q[0] < x + w - 4 * u && q[1] > y + 4 * u && q[1] < y + h - 4 * u;
  const label = (q, text, fill, ink, up) => {
    const lw = (text.length * 2.75 + 5) * u,
      cx = Math.min(Math.max(q[0], x + lw / 2 + u), x + w - lw / 2 - u),
      above = up ? q[1] - 8.5 * u > y + 4 * u : q[1] + 8.5 * u > y + h - 4 * u, // no room on this side: use the other
      cy = q[1] + (above ? -8.5 : 8.5) * u;
    return (
      <g>
        <rect x={cx - lw / 2} y={cy - 3.4 * u} width={lw} height={6.8 * u} rx={1.6 * u} fill={fill} />
        <text x={cx} y={cy + 1.7 * u} textAnchor="middle" fontSize={4.6 * u} fontWeight="700" fill={ink}>
          {text}
        </text>
      </g>
    );
  };
  const len = a && Math.hypot(b[0] - a[0], b[1] - a[1]);
  return (
    <svg
      className="fieldpic wheremap"
      viewBox={`${x} ${y} ${w} ${h}`}
      role="img"
      aria-label={t('Where the field is, seen from above', 'शेत कुठे आहे, वरून पाहिल्यास', 'खेत कहाँ है, ऊपर से देखने पर')}
    >
      <image href={imageOf(scene, topLayer(scene))} width={sc.size[0]} height={sc.size[1]} preserveAspectRatio="none" />
      {a && len > 16 * u && (
        <line
          x1={a[0]}
          y1={a[1]}
          x2={b[0]}
          y2={b[1]}
          stroke="#fff"
          strokeWidth={0.9 * u}
          strokeDasharray={`${2.4 * u} ${1.6 * u}`}
        />
      )}
      {own && (
        <polygon
          points={pts(own)}
          fill="#1F7A99"
          fillOpacity="0.45"
          stroke="#fff"
          strokeWidth={0.9 * u}
          strokeLinejoin="round"
        />
      )}
      <polygon
        points={pts(me)}
        fill="#EFA823"
        fillOpacity="0.4"
        stroke="#fff"
        strokeWidth={1.8 * u}
        strokeLinejoin="round"
      />
      <polygon points={pts(me)} fill="none" stroke="#EFA823" strokeWidth={1.1 * u} strokeLinejoin="round" />
      {home && seen(home) && (
        <g>
          <circle cx={home[0]} cy={home[1]} r={3.6 * u} fill="#fff" />
          <path
            d={`M${home[0] - 2.1 * u} ${home[1] + 0.1 * u}L${home[0]} ${home[1] - 2 * u}L${home[0] + 2.1 * u} ${home[1] + 0.1 * u}M${home[0] - 1.4 * u} ${home[1] - 0.2 * u}v${1.9 * u}h${2.8 * u}v${-1.9 * u}`}
            fill="none"
            stroke="#123F4B"
            strokeWidth={0.7 * u}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </g>
      )}
      {river && seen(river) && Math.hypot(river[0] - b[0], river[1] - b[1]) > 14 * u && (
        <text
          x={river[0]}
          y={river[1]}
          textAnchor="middle"
          fontSize={4.4 * u}
          fontWeight="700"
          fill="#CFEAF4"
          stroke="#0F3F52"
          strokeWidth={0.9 * u}
          paintOrder="stroke"
        >
          {t('River', 'नदी')}
        </text>
      )}
      {home && seen(home) && label(home, t('Village', 'गाव'), '#fff', '#123F4B', home[1] < b[1])}
      {own && label(a, t('Your field', 'तुमचे शेत'), '#1F7A99', '#fff', a[1] < b[1])}
      {label(
        b,
        t('This field', 'हे शेत', 'यह खेत'),
        '#EFA823',
        '#123F4B',
        a ? a[1] >= b[1] : home ? home[1] >= b[1] : true,
      )}
    </svg>
  );
}
