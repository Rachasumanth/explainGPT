import * as THREE from 'three';
import { noise3 } from '../../kit.mjs';

// An arch dam in a narrow valley, one unit is 10 m. The wall is 225 m high and 420 m across the top, as thick as 140 m at the
// base and 30 m at the crest, like Hoover Dam. The arch bends upstream, so the pressure of the lake pushes the wall into
// the valley sides. The powerhouse and the intake are simplified.
export const meta = {
  grade: '6-8',
  unit: 10,
  description: 'An arch dam closing a valley, with the lake behind it, the intake tower, the pipe through the wall to a powerhouse, an inspection gallery, and outlets for letting water out. Cut the wall open, release water, and draw the lake down.',
};

const nz = noise3(53);
const BED = 2;
const CREST = 24.5;
const WATER = 23;
const RU = 45;
const CZ = 45;
const SLOPE = 1.3;
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };

const height = (x, z) => {
  const u = Math.abs(x) - 4;
  let h = BED + Math.max(0, u) * SLOPE;
  h += nz(x * 0.2, 0, z * 0.2) * 1.1 * smooth(0, 6, u);
  if (z > 0) h -= 0.15 * Math.min(1, z / 30);
  return Math.max(h, BED);
};
const BANDS = [[0, 1.2, '#4b3b2f'], [1.2, 7, '#7d7a74'], [7, 14, '#8d7f77'], [14, 22, '#a39784'], [22, 40, '#7d7a74']];

function wall(edge, n) {
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  const pts = Array.from({ length: n + 1 }, (_, i) => edge(i / n));
  for (const [y0, y1, hex] of BANDS) {
    c.set(hex);
    for (let i = 0; i < n; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const ta = Math.min(a[1], y1);
      const tb = Math.min(b[1], y1);
      if (ta <= y0 && tb <= y0) continue;
      const q = [[a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], Math.max(tb, y0), b[2]], [a[0], Math.max(ta, y0), a[2]]];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); col.push(c.r, c.g, c.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const XW = 30;
  const Z0 = -50;
  const Z1 = 40;
  const concrete = b.std('#c9c6bd', { rough: 0.9, double: true, name: 'concrete' });

  const rock = b.part('rock_layers', root, { label: 'Rock of the valley', info: 'Layers of rock under and beside the dam. A dam needs solid rock that will not crack or let water through, and engineers drill and fill the rock under it with cement to seal it. The valley walls take most of the push from an arch dam.', fixed: true });
  const n = 60;
  const edges = [(t) => [-XW + t * 2 * XW, height(-XW + t * 2 * XW, Z0), Z0], (t) => [-XW + t * 2 * XW, height(-XW + t * 2 * XW, Z1), Z1], (t) => [-XW, height(-XW, Z0 + t * (Z1 - Z0)), Z0 + t * (Z1 - Z0)], (t) => [XW, height(XW, Z0 + t * (Z1 - Z0)), Z0 + t * (Z1 - Z0)]];
  b.add(rock, G.merge(edges.map((e) => wall(e, n))), b.std('#ffffff', { rough: 0.95, double: true, name: 'strata' }));

  const val = b.part('valley', root, { label: 'Valley', info: 'The steep valley that the river cut. A dam is built where the valley is narrow, so the wall can be short, and where it widens behind, so the lake holds a lot of water.' });
  const ter = G.terrain(2 * XW, Z1 - Z0, (x, z) => height(x, z + (Z0 + Z1) / 2), { nx: 90, nz: 80 });
  G.paint(ter, (x, y, z, nx_, ny) => {
    const steep = 1 - ny;
    const t = Math.max(smooth(0.2, 0.45, steep), smooth(18, 30, y) * 0.5);
    const g = [0.34, 0.46, 0.25];
    const r = [0.5, 0.46, 0.4];
    return g.map((v, i) => v + (r[i] - v) * t);
  });
  b.add(val, ter, b.std('#ffffff', { rough: 0.95, double: true, name: 'terrain' }), { p: [0, 0, (Z0 + Z1) / 2] });

  const a = Math.asin(21 / RU);
  const arch = b.part('dam_wall', root, { label: 'Dam wall', info: 'A curved wall of concrete, thin at the top and thick at the bottom because water pressure grows with depth: 10 metres down it is twice the air pressure, 100 metres down it is eleven times. The curve passes the load sideways into the valley walls like a stone arch in a bridge.' });
  const prof = [[RU, BED - 0.5], [RU, CREST], [RU - 3, CREST], [RU - 14, BED - 0.5], [RU, BED - 0.5]];
  b.add(arch, G.lathe(prof, 48, Math.PI - a, 2 * a), concrete, { p: [0, 0, CZ] });
  b.add(arch, G.lathe([[RU - 2.2, CREST + 0.05], [RU - 0.9, CREST + 0.05]], 48, Math.PI - a, 2 * a), b.std('#6a6c70', { rough: 0.8, double: true, name: 'road' }), { p: [0, 0, CZ] });

  const wp = b.moving('reservoir', root, { at: [0, BED, -26], label: 'Reservoir', info: 'The lake that builds up behind the dam, here about 480 metres long on this model, and 210 metres deep at the wall. It stores water for drinking, farms and power, and for a flood or a dry season.' });
  b.add(wp.part, G.at(G.extrude([[-3.8, BED + 0.05], [3.8, BED + 0.05], [19.0, WATER - 0.1], [-19.0, WATER - 0.1]], 48.4), { p: [0, 0, -26.2] }), b.std('#2f78c4', { alpha: 0.7, rough: 0.08, coat: 0.6, double: true, name: 'lake' }));

  const riv = b.part('river_below', root, { label: 'River below the dam', info: 'The river downstream. Releases from the dam keep a steady flow in it, so the river does not run dry in summer or flood in the rains.' });
  b.add(riv, G.at(G.extrude([[-3.2, BED + 0.03], [3.2, BED + 0.03], [3.2, BED + 0.2], [-3.2, BED + 0.2]], 26), { p: [0, 0, 29] }), b.std('#3a86d6', { alpha: 0.8, rough: 0.08, double: true, name: 'river' }));

  const tower = b.part('intake_tower', root, { label: 'Intake tower', info: 'A tall concrete tower in the lake. Gates in it let water into the pipe at several depths. Water from deep down is cold and low in oxygen, so a tower lets the operators pick the layer that suits the river below.' });
  b.add(tower, G.cyl(2.2, 2.4, CREST + 4 - BED, 20), concrete, { p: [0, (CREST + 4 + BED) / 2, -2.3] });
  b.add(tower, G.cyl(2.8, 2.8, 1.5, 20), b.std('#5a6a7a', { rough: 0.7, name: 'tower_cap' }), { p: [0, CREST + 4.4, -2.3] });
  b.add(tower, G.merge([8, 13, 18].map((y) => G.box(1.6, 1.1, 0.4).translate(0, y, -4.6))), b.std('#2b2d33', { rough: 0.6, name: 'intake_gate' }));

  const pen = b.part('penstock', root, { label: 'Penstock', info: 'A steel pipe 4 metres wide that carries water from the intake through the dam to the turbines. The water drops about 200 metres on the way, which is what gives it the pressure to turn the turbines hard.' });
  b.add(pen, G.tube([[0, 7.6, -2.3], [0, 7.2, 5], [0, 5.0, 12], [0, 4.4, 20.5]], 1.3, 40, 12), b.std('#6a7f92', { metal: 0.7, rough: 0.4, name: 'penstock' }));

  const gal = b.part('inspection_gallery', root, { label: 'Inspection gallery', info: 'A tunnel inside the wall that follows the arch. Engineers walk it to check for cracks, to measure how much the wall moves, and to catch any water that seeps through. Big dams can sway a few centimetres as the lake rises and falls.' });
  const Rm = 40.45;
  const gp = Array.from({ length: 13 }, (_, i) => { const d = -0.46 + (0.92 * i) / 12; return [Rm * Math.sin(d), 12, CZ - Rm * Math.cos(d)]; });
  b.add(gal, G.tube(gp, 0.9, 40, 10), b.std('#3c3f45', { rough: 0.9, name: 'gallery' }));

  const ph = b.part('powerhouse', root, { label: 'Powerhouse', info: 'The building at the foot of the dam where the pipe ends at the turbines and generators. The water runs out into the river below. Hydroelectric plants make about 16 per cent of the electricity in the world.' });
  b.add(ph, G.rbox(14, 6, 9, 0.3), b.std('#d6d2c4', { rough: 0.8, name: 'powerhouse' }), { p: [0, BED + 3, 24] });
  b.add(ph, G.box(14.4, 0.6, 9.4), b.std('#4a6a58', { rough: 0.7, name: 'roof' }), { p: [0, BED + 6.3, 24] });
  b.add(ph, G.merge([-5, 0, 5].map((x) => G.box(1.6, 2.2, 0.2).translate(x, 0, 0))), b.std('#2b2d33', { rough: 0.6, name: 'window' }), { p: [0, BED + 3.4, 28.55] });

  // Outlet jets: sheets of water leaving the base of the wall on a tilt, scaled out along their length by the clip.
  const jet = b.group('pivot_release', root, { p: [0, 7, 12.4], r: [0.5, 0, 0] });
  const rel = b.part('release_flow', jet, { label: 'Water released', info: 'Outlet pipes near the bottom of the dam let water out in a controlled way, to keep the river flowing, to lower the lake before a flood, or to move silt. The jets leave with great force, so they end in a concrete pool that takes up their energy.' });
  b.add(rel, G.merge([-8, 8].map((x) => G.box(2.6, 0.7, 10).translate(x, 0, 5))), b.std('#b8e0ff', { alpha: 0.75, emissive: '#6aa8e0', rough: 0.1, double: true, name: 'jet' }));
  b.place(jet, { p: [0, 7, 12.4], r: [0.5, 0, 0], s: [1, 1, 0.01] });

  b.clip('release', [{ node: jet, scale: [[0, [1, 1, 0.01]], [1.2, [1, 1, 1]], [4, [1, 1, 1]], [5, [1, 1, 0.01]]] }]);
  b.clip('drawdown', [{ node: wp.pivot, scale: [[0, [1, 1, 1]], [3, [1, 0.72, 1]], [4, [1, 0.72, 1]], [7, [1, 1, 1]]] }]);
}

const shell = ['part_dam_wall'];
export const actions = [
  { id: 'cutaway', label: 'Cut the wall open', description: 'Slices the middle of the dam wall to show the pipe running through and the tunnel inside it.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.3, loop: false, reversible: true },
  { id: 'release', label: 'Release water', description: 'Water jets out of the outlets at the foot of the wall and falls into the river below.', parts: ['part_release_flow', 'part_river_below'], durationSec: 5, loop: false, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_river_below' }] },
  { id: 'drawdown', label: 'Lower the lake', description: 'The level in the lake falls as water is let out for a dry season, then fills again as rivers flow in.', parts: ['part_reservoir'], durationSec: 7, loop: false, reversible: true },
];
