// The village map. Our own saved satellite pictures are the background, so it works without outside map tiles.
import { useEffect, useRef, useState } from 'react';
import { Map as GLMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { boxOf, corners, imageOf, sceneOf } from './lib/geo.js';
import { useLang } from './lib/lang.jsx';
import { NoMap, STATUS } from './ui.jsx';

setWorkerUrl(workerUrl);
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMPTY = { type: 'FeatureCollection', features: [] };
const statusColour = [
  'match',
  ['get', 'status'],
  ...Object.entries(STATUS).flatMap(([k, v]) => [k, v.color]),
  '#F5FAFA',
];
// a screen may give each field its own colour and height. Without them the claim status decides.
const byStatus = ['coalesce', ['get', 'color'], statusColour];
const quiet = ['all', ['==', ['get', 'status'], 'none'], ['!', ['has', 'color']]];
const poly = (pts) => ({
  type: 'FeatureCollection',
  features: pts.length
    ? [
        ...(pts.length > 2
          ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...pts, pts[0]]] } }]
          : []),
        ...(pts.length > 1
          ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } }]
          : []),
        ...pts.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } })),
      ]
    : [],
});

let draws;
const canDraw = () => (draws ??= !!document.createElement('canvas').getContext('webgl2'));

/** Without WebGL2 only the map is missing. The list, the form and the route around it still work. */
export default function VillageMap(props) {
  if (canDraw()) return <DrawnMap {...props} />;
  return (
    <div className="map" role="region" aria-label={props.label}>
      <NoMap />
      {props.children}
    </div>
  );
}

function DrawnMap({
  scene = 'village',
  parcels,
  base = 'colour_2025-10-12.jpg',
  water,
  waterDates = [],
  three,
  plain,
  selected,
  onPick,
  onHover,
  focus,
  draw,
  onDraw,
  route,
  edge,
  intro,
  padding,
  cover,
  children,
  label,
}) {
  const box = useRef(null),
    map = useRef(null),
    marks = useRef([]),
    [ready, setReady] = useState(false),
    { lang, t, p } = useLang(),
    live = useRef({});
  live.current = { onPick, onHover, draw, onDraw };
  const sc = sceneOf(scene),
    see = edge ? boxOf(edge) : sc.bbox,
    bounds = [
      [see[0], see[1]],
      [see[2], see[3]],
    ];
  const pad = padding || (edge ? { top: 66, bottom: 104, left: 40, right: 70 } : 24);
  if (edge) cover = null; // a real village is shown whole, inside its own edge

  /** Fill the whole area with the village, centred on the claims. */
  const view = (m) => {
    const fit = m.cameraForBounds(bounds, { padding: cover ? 0 : pad });
    if (!cover) return fit;
    const { clientWidth: w, clientHeight: h } = m.getContainer(),
      nw = m.project([sc.bbox[0], sc.bbox[3]]),
      se = m.project([sc.bbox[2], sc.bbox[1]]),
      k = 2 ** (fit.zoom - m.getZoom());
    return {
      center: cover,
      zoom: fit.zoom + Math.max(0, Math.log2(Math.max(w / ((se.x - nw.x) * k), h / ((se.y - nw.y) * k)))) + 0.05,
    };
  };

  useEffect(() => {
    const m = new GLMap({
      container: box.current,
      style: {
        version: 8,
        sources: {},
        layers: [], // clear, so the lines of the page show around the picture
      },
      bounds,
      fitBoundsOptions: { padding: cover ? 0 : pad },
      maxBounds: edge
        ? undefined
        : cover
          ? bounds
          : [
              [sc.bbox[0] - 0.012, sc.bbox[1] - 0.009],
              [sc.bbox[2] + 0.012, sc.bbox[3] + 0.009],
            ],
      attributionControl: false,
      maxPitch: 65,
      dragRotate: true,
      minZoom: edge ? 10.5 : 12,
      maxZoom: 18.5,
    });
    map.current = m;
    m.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
    m.touchZoomRotate.enable();
    m.on('load', () => {
      if (cover) m.jumpTo(view(m));
      const at = corners(sc.bbox);
      m.addSource('base', { type: 'image', url: imageOf(scene, base), coordinates: at });
      m.addLayer({
        id: 'base',
        type: 'raster',
        source: 'base',
        paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' },
      });
      waterDates.forEach((d) => {
        m.addSource(`w${d}`, { type: 'image', url: imageOf(scene, `water_${d}.png`), coordinates: at });
        m.addLayer({
          id: `w${d}`,
          type: 'raster',
          source: `w${d}`,
          paint: {
            'raster-opacity': 0,
            'raster-opacity-transition': { duration: still() ? 0 : 700 },
            'raster-fade-duration': 0,
          },
        });
      });
      if (edge) {
        // the picture outside the village is made darker, and nothing beyond the picture is covered
        const [w, s] = [0, 1].map((i) => Math.min(sc.bbox[i], see[i])),
          [e, n] = [2, 3].map((i) => Math.max(sc.bbox[i], see[i])),
          world = [
            [w, s],
            [e, s],
            [e, n],
            [w, n],
            [w, s],
          ];
        m.addSource('out', {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [world, ...edge] } },
        });
        m.addSource('edge', {
          type: 'geojson',
          lineMetrics: true,
          data: {
            type: 'FeatureCollection',
            features: edge.map((r) => ({
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: r },
            })),
          },
        });
        m.addLayer({
          id: 'out',
          type: 'fill',
          source: 'out',
          paint: { 'fill-color': '#123F4B', 'fill-opacity': 0.62 },
        });
      }
      m.addSource('p', { type: 'geojson', data: EMPTY, promoteId: 'parcel' });
      m.addSource('d', { type: 'geojson', data: EMPTY });
      m.addSource('r', { type: 'geojson', data: EMPTY });
      m.addSource('flood3d', { type: 'geojson', data: EMPTY });
      m.addLayer({
        id: 'fill',
        type: 'fill',
        source: 'p',
        paint: {
          'fill-color': plain ? '#EFA823' : byStatus,
          'fill-opacity': plain
            ? [
                'case',
                ['boolean', ['feature-state', 'on'], false],
                0.55,
                ['boolean', ['feature-state', 'hot'], false],
                0.3,
                0.06,
              ]
            : [
                'case',
                quiet,
                ['case', ['boolean', ['feature-state', 'hot'], false], 0.3, 0.04],
                ['boolean', ['feature-state', 'hot'], false],
                0.95,
                0.72,
              ],
        },
      });
      m.addLayer({
        id: 'line',
        type: 'line',
        source: 'p',
        paint: {
          'line-color': ['case', ['boolean', ['feature-state', 'on'], false], '#EFA823', '#FFFFFF'],
          'line-width': [
            'case',
            ['boolean', ['feature-state', 'on'], false],
            4,
            ['==', ['get', 'status'], 'none'],
            1,
            2,
          ],
          'line-opacity': ['case', ['==', ['get', 'status'], 'none'], edge ? 0.38 : 0.55, 0.95],
        },
      });
      m.addLayer({
        id: 'water3d',
        type: 'fill-extrusion',
        source: 'flood3d',
        layout: { visibility: 'none' },
        paint: { 'fill-extrusion-color': '#3FA3C4', 'fill-extrusion-height': 9, 'fill-extrusion-opacity': 0.5 },
      });
      m.addLayer({
        id: 'solid',
        type: 'fill-extrusion',
        source: 'p',
        filter: ['case', ['has', 'tall'], ['>', ['get', 'tall'], 0], ['!=', ['get', 'status'], 'none']],
        layout: { visibility: 'none' },
        paint: {
          'fill-extrusion-color': byStatus,
          'fill-extrusion-height': ['coalesce', ['get', 'tall'], ['+', 14, ['*', 1.5, ['get', 'strength']]]],
          'fill-extrusion-opacity': 0.94,
        },
      });
      m.addLayer({
        id: 'route',
        type: 'line',
        source: 'r',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#EFA823', 'line-width': 4, 'line-dasharray': [1.5, 1.5] },
      });
      m.addLayer({
        id: 'df',
        type: 'fill',
        source: 'd',
        filter: ['==', '$type', 'Polygon'],
        paint: { 'fill-color': '#EFA823', 'fill-opacity': 0.4 },
      });
      m.addLayer({ id: 'dl', type: 'line', source: 'd', paint: { 'line-color': '#EFA823', 'line-width': 3 } });
      m.addLayer({
        id: 'dp',
        type: 'circle',
        source: 'd',
        filter: ['==', '$type', 'Point'],
        paint: {
          'circle-radius': 7,
          'circle-color': '#fff',
          'circle-stroke-color': '#123F4B',
          'circle-stroke-width': 3,
        },
      });
      if (edge) {
        const trace = (k) =>
          m.setPaintProperty('edge', 'line-gradient', [
            'step',
            ['line-progress'],
            '#EFA823',
            Math.min(0.9999, Math.max(0.0001, k)),
            k >= 1 ? '#EFA823' : 'rgba(239,168,35,0)',
          ]);
        m.addLayer({
          id: 'edge',
          type: 'line',
          source: 'edge',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-width': 3.5, 'line-gradient': ['step', ['line-progress'], '#EFA823', 0.9999, '#EFA823'] },
        });
        if (intro && !still()) {
          // the village edge is drawn once, so the eye finds the village first
          const t0 = performance.now();
          const draw1 = (now) => {
            if (!map.current) return;
            const k = Math.min(1, (now - t0) / 1500);
            trace(1 - (1 - k) ** 2);
            if (k < 1) requestAnimationFrame(draw1);
          };
          trace(0);
          requestAnimationFrame(draw1);
        }
      }
      let hot = null;
      const heat = (id) => {
        if (hot != null) m.setFeatureState({ source: 'p', id: hot }, { hot: false });
        hot = id;
        if (id != null) m.setFeatureState({ source: 'p', id }, { hot: true });
      };
      const hit = (e) =>
        m.queryRenderedFeatures(e.point, { layers: ['fill', 'solid'].filter((l) => m.getLayer(l)) })[0];
      m.on('mousemove', (e) => {
        const f = live.current.draw ? null : hit(e);
        if ((f?.id ?? null) !== hot) live.current.onHover?.(f ? f.properties : null, e.point);
        heat(f?.id ?? null);
        m.getCanvas().style.cursor = live.current.draw
          ? 'crosshair'
          : f && (plain || f.properties.claim || f.properties.person)
            ? 'pointer'
            : '';
      });
      const far = () => box.current?.parentElement.classList.toggle('far', !!edge && m.getZoom() < 15);
      far();
      m.on('zoomend', far);
      m.on('mouseout', () => {
        heat(null);
        live.current.onHover?.(null);
      });
      m.on('click', (e) => {
        if (live.current.draw) {
          live.current.onDraw?.([+e.lngLat.lng.toFixed(6), +e.lngLat.lat.toFixed(6)]);
          return;
        }
        const f = hit(e);
        if (f) live.current.onPick?.(f.properties);
      });
      setReady(true);
    });
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
  }, [scene]);

  useEffect(() => {
    if (ready) map.current.getSource('base').updateImage({ url: imageOf(scene, base) });
  }, [ready, base]);
  useEffect(() => {
    if (ready) map.current.getSource('p').setData(parcels || EMPTY);
  }, [ready, parcels]);
  useEffect(() => {
    if (ready) map.current.getSource('d').setData(poly(draw || []));
  }, [ready, draw]);
  useEffect(() => {
    if (ready)
      map.current
        .getSource('r')
        .setData(
          route ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route } } : EMPTY,
        );
  }, [ready, route]);
  useEffect(() => {
    if (!ready) return;
    const m = map.current;
    waterDates.forEach((d) => m.setPaintProperty(`w${d}`, 'raster-opacity', d === water && !three ? 1 : 0));
    if (three) m.getSource('flood3d').setData(water ? imageOf(scene, `water_${water}.geojson`) : EMPTY);
  }, [ready, water, three]);
  useEffect(() => {
    if (!ready || selected == null) return undefined;
    const m = map.current;
    m.setFeatureState({ source: 'p', id: selected }, { on: true });
    return () => map.current && m.setFeatureState({ source: 'p', id: selected }, { on: false });
  }, [ready, selected, parcels]);
  useEffect(() => {
    if (!ready || !focus) return;
    const m = map.current,
      w = m.getContainer().clientWidth;
    // beside the card on a wide map, above it on a phone
    m.easeTo({
      center: focus,
      zoom: Math.max(m.getZoom(), edge ? 14.4 : m.getZoom()),
      offset: w > 620 ? [-Math.min(170, w * 0.2), 90] : [0, -90],
      duration: still() ? 0 : 700,
    });
  }, [ready, focus?.[0], focus?.[1]]);
  useEffect(() => {
    if (!ready || three === undefined) return;
    const m = map.current;
    ['solid', 'water3d'].forEach((l) => m.setLayoutProperty(l, 'visibility', three ? 'visible' : 'none'));
    m.setLayoutProperty('fill', 'visibility', three ? 'none' : 'visible');
    if (!three && m.getPitch() === 0) return;
    const cam = view(m);
    m.easeTo({ ...cam, pitch: three ? 58 : 0, bearing: three ? -24 : 0, duration: still() ? 0 : 1300 });
  }, [ready, three]);
  useEffect(() => {
    if (!ready) return undefined;
    marks.current.forEach((x) => x.remove());
    marks.current = [];
    if (!plain)
      (parcels?.features || [])
        .filter((f) => f.properties.claim)
        .forEach((f) => {
          const r = f.geometry.coordinates[0],
            x = Math.max(...r.map((q) => q[0])),
            y = r.reduce((s, q) => s + q[1], 0) / r.length,
            q = f.properties,
            s = STATUS[q.status];
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `pin is-${q.status}${q.fresh ? ' fresh' : ''}`;
          const cut = q.claim.lastIndexOf('-') + 1;
          // from far away only the last number is shown, so the labels do not pile up
          b.append(
            Object.assign(document.createElement('span'), { textContent: q.claim.slice(0, cut) }),
            q.claim.slice(cut) + (q.claims > 1 ? ` +${q.claims - 1}` : ''),
          );
          b.setAttribute('aria-label', `${q.claim}, ${q[`name_${lang}`]}, ${p(s)}`);
          b.onclick = (e) => {
            e.stopPropagation();
            live.current.onPick?.(q);
          };
          marks.current.push(
            new Marker({ element: b, anchor: 'left', offset: [5, 0] }).setLngLat([x, y]).addTo(map.current),
          );
        });
    return () => marks.current.forEach((x) => x.remove());
  }, [ready, parcels, lang, plain]);

  return (
    <div className="map" role="region" aria-label={label || t('Village map', 'गावाचा नकाशा')}>
      <div ref={box} className="map-gl" />
      {children}
    </div>
  );
}
