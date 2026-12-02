import * as THREE from 'three';
import { noise3 } from '../../kit.mjs';

// The Sun at true size, one unit is a thousand kilometres (so the radius is 696 units). The ball rests on y=0 and a
// small Earth sits beside it at the same scale, to show how big the Sun really is.
export const meta = {
  grade: '6-8',
  unit: 1e6,
  description: 'The Sun at true size with its core, radiative zone, convection zone, granulated surface, sunspots, prominences and corona, and a tiny Earth beside it for scale. Cut it open to see the layers, make a prominence erupt.',
};

const R = 696;
const nz = noise3(5);
const dirOf = (lon, lat) => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
const orient = (n) => [Math.atan2(n[2], n[1]), 0, -Math.asin(n[0])];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const sun = b.group('pivot_sun', root, { p: [0, R, 0] });

  const surface = b.part('photosphere', sun, { label: 'Photosphere', info: 'The visible surface, about 5,500 degrees Celsius. It is not solid: it is the layer of gas where light finally escapes into space. It looks grainy because hot gas bubbles up in cells called granules.' });
  const g = G.blob(R, { seed: 11, amp: 0.0025, freq: 14, ws: 72, hs: 48 });
  G.paint(g, (x, y, z) => { const n = nz(x * 0.045, y * 0.045, z * 0.045); const t = 0.5 + 0.5 * Math.sin(n * 9); return [1, 0.62 + 0.2 * t, 0.12 + 0.12 * t]; });
  b.add(surface, g, b.std('#ffffff', { emissive: '#a04808', rough: 0.9, double: true, name: 'photosphere' }));

  const spots = b.part('sunspots', sun, { label: 'Sunspots', info: 'Dark patches about 1,500 degrees cooler than the rest of the surface, so they look dark beside it. They are places where strong magnetic fields hold back the heat, and some are bigger than the Earth. Their number rises and falls over an 11 year cycle.' });
  const umbras = [];
  const penumbras = [];
  // Groups of spots at different latitudes, none placed to line up like a pattern.
  for (const [lon, lat, s] of [[-0.62, 0.27, 0.07], [-0.5, 0.22, 0.03], [-0.71, 0.2, 0.025], [0.42, -0.19, 0.05], [0.52, -0.26, 0.022], [0.12, 0.43, 0.028], [-0.2, -0.5, 0.035], [0.95, 0.12, 0.04], [-1.05, -0.12, 0.03]]) {
    const n = dirOf(lon, lat);
    umbras.push(G.at(new THREE.SphereGeometry(R * 1.002, 24, 4, 0, Math.PI * 2, 0, s), { r: orient(n) }));
    penumbras.push(G.at(new THREE.SphereGeometry(R * 1.0012, 24, 4, 0, Math.PI * 2, 0, s * 1.9), { r: orient(n) }));
  }
  b.add(spots, G.merge(penumbras), b.std('#8a4510', { rough: 1, name: 'penumbra' }));
  b.add(spots, G.merge(umbras), b.std('#1c0a04', { rough: 1, name: 'spot' }));

  const conv = b.part('convection_zone', sun, { label: 'Convection zone', info: 'The outer 30 per cent of the Sun. Hot gas rises to the surface, cools, and sinks again, like water boiling in a pan. Heat takes weeks to cross it.' });
  b.add(conv, G.sphere(R * 0.985, 48, 32), b.std('#e8641c', { emissive: '#c8400a', rough: 0.9, double: true, name: 'convection' }));
  const rad = b.part('radiative_zone', sun, { label: 'Radiative zone', info: 'A dense layer from 25 to 70 per cent of the radius. Energy passes through it as light that is absorbed and re-emitted over and over, so one packet of energy takes about 100,000 years to get across.' });
  b.add(rad, G.sphere(R * 0.7, 40, 28), b.std('#f7a233', { emissive: '#d9780f', rough: 0.9, double: true, name: 'radiative' }));
  const core = b.part('core', sun, { label: 'Core', info: 'The centre, at 15 million degrees Celsius. Hydrogen nuclei are squeezed together into helium, and each second about 4 million tonnes of matter turn into energy. This is where all the Sun\'s light and heat come from.' });
  b.add(core, G.sphere(R * 0.25, 32, 22), b.std('#fff2b8', { emissive: '#fff0a0', rough: 0.6, name: 'core' }));

  const corona = b.part('corona', sun, { label: 'Corona', info: 'The thin outer atmosphere, a million degrees hot, far hotter than the surface below it. We only see it as a pale halo during a total solar eclipse.' });
  for (const [k, a] of Array.from({ length: 10 }, (_, i) => [1.03 + i * 0.05, 0.07 * Math.exp(-i * 0.3)])) b.add(corona, new THREE.SphereGeometry(R * k, 40, 28, 0, Math.PI * 2, 0, Math.acos(-0.99 / k)), b.std('#ffc060', { alpha: a, emissive: '#ff9a30', rough: 1, double: true, name: `corona_${Math.round(k * 100)}` }));

  // Prominences: arcs of glowing gas that start and end on the surface. Each has its own pivot at the base.
  const loops = [
    ['prominence_a', 'First prominence', 1.5, 0.15, 210, 0.16],
    ['prominence_b', 'Second prominence', -1.46, -0.3, 150, 0.13],
    ['prominence_c', 'Third prominence', 1.42, -0.55, 120, 0.11],
    ['prominence_d', 'Fourth prominence', -1.52, 0.5, 100, 0.1],
  ];
  const pivots = [];
  for (const [id, label, lon, lat, h, w] of loops) {
    const n = dirOf(lon, lat);
    const base = n.map((v) => v * R);
    const m = b.moving(id, sun, { at: base, label, info: 'A huge loop of glowing gas lifted off the surface by magnetic field lines. Loops can be 100,000 kilometres high and last for weeks, and some break away and fly into space as a solar storm.' });
    const t = [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)];
    const tl = Math.hypot(...t);
    const tn = t.map((v) => v / tl);
    const pts = Array.from({ length: 11 }, (_, i) => {
      const u = (i / 10) * 2 - 1;
      const k = R * 0.99 + h * (1 - u * u);
      return [n[0] * k + tn[0] * u * R * w, n[1] * k + tn[1] * u * R * w, n[2] * k + tn[2] * u * R * w];
    });
    b.add(m.part, G.sweep(pts, (tt) => 16 + 10 * Math.sin(tt * Math.PI), { seg: 30, radial: 8 }), b.std('#ff5a2a', { emissive: '#ff4010', rough: 0.8, name: 'prominence' }));
    pivots.push(m.pivot);
  }
  b.clip('erupt', pivots.map((pv, i) => ({ node: pv, scale: [[0, [1, 1, 1]], [1.4, [1.9, 1.9, 1.9]], [2.6, [2.2, 2.2, 2.2]], [3.6, [1, 1, 1]]].map(([t, s]) => [t + i * 0.0, s]) })));
  b.clip('spin', [{ node: sun, rotate: [[0, [0, 0, 0]], [4, [0, Math.PI / 2, 0]], [8, [0, Math.PI, 0]], [12, [0, Math.PI * 1.5, 0]], [16, [0, Math.PI * 2, 0]]] }]);

  const earth = b.part('earth_for_scale', root, { label: 'Earth, to scale', info: 'The Earth drawn at the same scale as the Sun. It is a dot 12,700 kilometres across next to a Sun of 1.4 million kilometres: more than a million Earths would fit inside the Sun.' });
  b.add(earth, G.sphere(6.37, 24, 16), b.std('#2f6fc4', { rough: 0.5, coat: 0.5, name: 'earth' }), { p: [R + 90, 6.37, 0] });
  b.add(earth, G.blob(6.4, { seed: 4, amp: 0.02, ws: 24, hs: 16 }), b.std('#4f9a48', { rough: 0.8, name: 'land' }), { p: [R + 90, 6.37, 0], s: [0.6, 0.97, 0.6] });
}

const shell = ['part_photosphere', 'part_convection_zone', 'part_radiative_zone', 'part_corona'];
export const actions = [
  { id: 'cutaway', label: 'Cut the Sun open', description: 'Slices the surface, the convection zone and the radiative zone to show the bright core where fusion happens.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'erupt', label: 'Erupt prominences', description: 'The loops of gas rise higher off the surface, then fall back.', parts: ['part_prominence_a', 'part_prominence_b', 'part_prominence_c', 'part_prominence_d'], durationSec: 3.6, loop: true, reversible: true },
  { id: 'spin', label: 'Rotate', description: 'The Sun turns once in about 25 days at its equator. It is gas, so the poles turn more slowly than the equator.', parts: ['part_photosphere', 'part_sunspots'], durationSec: 16, loop: true, reversible: true },
  { id: 'pulse', label: 'Shine', description: 'The corona and the core glow brighter and dimmer.', parts: ['part_corona', 'part_core'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_corona' }, { id: 'glow_pulse', part: 'part_core' }] },
];
