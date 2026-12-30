// The street map of India: free OpenFreeMap tiles made from OpenStreetMap, drawn in our own colours.
import { Map as GLMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import { isDark, onTheme } from './lib/theme.js';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(workerUrl);
const L = (id, layer, type, paint, more = {}) => ({
  id,
  type,
  source: 'osm',
  'source-layer': layer,
  paint,
  ...more,
});
const road = (id, classes, color, w, minzoom) =>
  L(
    id,
    'transportation',
    'line',
    { 'line-color': color, 'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 6, w * 0.4, 14, w * 3.2] },
    { filter: ['in', ['get', 'class'], ['literal', classes]], minzoom, layout: { 'line-cap': 'round' } },
  );
const label = (id, classes, size, minzoom, weight = 'Regular') =>
  L(
    id,
    'place',
    'symbol',
    { 'text-color': '#232A5C', 'text-halo-color': '#F7F8FD', 'text-halo-width': 1.6 },
    {
      filter: ['in', ['get', 'class'], ['literal', classes]],
      minzoom,
      layout: {
        'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name:latin']],
        'text-font': [`Noto Sans ${weight}`],
        'text-size': size,
        'text-max-width': 8,
      },
    },
  );
export const STYLE = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    home: { type: 'geojson', data: '/map/outline.json' }, // our own file, so the map is never empty
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#E4E9F3' } },
    {
      id: 'home-land',
      type: 'fill',
      source: 'home',
      filter: ['==', ['get', 'k'], 's'],
      paint: { 'fill-color': '#FAF9F4', 'fill-antialias': false },
    },
    L(
      'green',
      'landcover',
      'fill',
      { 'fill-color': '#DCE8D0', 'fill-opacity': 0.75 },
      {
        filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass', 'wetland']]],
      },
    ),
    L(
      'town',
      'landuse',
      'fill',
      { 'fill-color': '#E9DFCB', 'fill-opacity': 0.7 },
      {
        filter: ['==', ['get', 'class'], 'residential'],
      },
    ),
    L('water', 'water', 'fill', { 'fill-color': '#8FC1D3' }),
    L('river', 'waterway', 'line', {
      'line-color': '#5FA3BA',
      'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.6, 14, 3],
    }),
    road('r3', ['minor', 'tertiary', 'secondary'], '#D9CDB2', 0.8, 10),
    road('r2', ['primary', 'trunk'], '#E3BE6B', 1.2, 6),
    road('r1', ['motorway'], '#DDA032', 1.5, 5),
    {
      id: 'home-districts',
      type: 'line',
      source: 'home',
      filter: ['==', ['get', 'k'], 'd'],
      paint: {
        'line-color': '#A3ACC6',
        'line-width': 0.8,
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.75, 12, 0],
      },
    },
    {
      id: 'home-states',
      type: 'line',
      source: 'home',
      filter: ['==', ['get', 'k'], 's'],
      paint: {
        'line-color': '#5D6791',
        'line-width': 1.6,
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.9, 12, 0],
      },
    },
    L(
      'state',
      'boundary',
      'line',
      { 'line-color': '#7D87AA', 'line-width': 1.2, 'line-dasharray': [3, 2] },
      {
        filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
      },
    ),
    label('l3', ['village', 'hamlet', 'suburb'], 12.5, 11),
    label('l2', ['town'], 13.5, 7),
    label('l1', ['city'], 15.5, 4.5, 'Bold'),
  ],
};

const NIGHT = {
  '#E4E9F3': '#0C1E24',
  '#FAF9F4': '#16313A',
  '#DCE8D0': '#1C3F3B',
  '#E9DFCB': '#234049',
  '#8FC1D3': '#1D5C70',
  '#5FA3BA': '#2C7A92',
  '#D9CDB2': '#34525B',
  '#E3BE6B': '#6E6A4A',
  '#DDA032': '#93793F',
  '#A3ACC6': '#3B5F69',
  '#5D6791': '#7BA3AE',
  '#7D87AA': '#5C8390',
  '#232A5C': '#DCEBEE',
  '#F7F8FD': '#0C1E24',
};
const inked = (dark) => ({
  ...STYLE,
  layers: STYLE.layers.map((l) => ({
    ...l,
    paint: Object.fromEntries(Object.entries(l.paint).map(([k, v]) => [k, (dark && NIGHT[v]) || v])),
  })),
});

export function openMap(el, { center = [75.9, 18.6], zoom = 6.3, onLoad, onTiles, onFail }) {
  let m;
  try {
    m = new GLMap({
      container: el,
      center,
      zoom,
      minZoom: 4.2,
      maxZoom: 16.5,
      maxBounds: [
        [60, 2],
        [105, 41],
      ],
      attributionControl: false,
      style: inked(isDark()),
      fadeDuration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200,
    });
  } catch {
    onFail?.(); // this browser cannot draw maps
    return () => {};
  }
  m.addControl(new NavigationControl({ showCompass: false }), 'top-right');
  let names = [];
  const lost = () => {
    onTiles?.(false);
    if (names.length) return;
    names = [null];
    // without the street map there are no place names, so our own file gives the state names
    fetch('/map/outline.json')
      .then((r) => r.json())
      .then((d) => {
        names = d.features
          .filter((f) => f.properties.k === 'n')
          .map((f) => {
            const b = document.createElement('b');
            b.className = 'mapname';
            b.textContent = f.properties.name[document.documentElement.lang] || f.properties.name.en;
            return new Marker({ element: b }).setLngLat(f.geometry.coordinates).addTo(m);
          });
      })
      .catch(() => {});
  };
  m.on('error', (e) => {
    if (String(e.error?.message || e.error).match(/fetch|network|http|tile|openfreemap/i)) lost();
  });
  m.on('data', (e) => {
    if (e.sourceId === 'osm' && e.tile?.hasData?.()) {
      onTiles?.(true);
      names.forEach((x) => x?.remove());
    }
  });
  const ready = () => onLoad?.(m);
  // 'load' waits for the tiles. Our own shapes must work without them, so the style is enough.
  if (m.isStyleLoaded()) ready();
  else m.once('styledata', ready);
  const off = onTheme(() =>
    inked(isDark()).layers.forEach((l) => {
      if (!m.getLayer(l.id)) return;
      for (const [k, v] of Object.entries(l.paint)) if (k.endsWith('color')) m.setPaintProperty(l.id, k, v);
    }),
  );
  const ro = new ResizeObserver(() => m.resize());
  ro.observe(el);
  return () => {
    ro.disconnect();
    off();
    m.remove();
  };
}
