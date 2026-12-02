import * as THREE from 'three';
import { noise3, rng } from '../../kit.mjs';

// A mountain massif cut out of the ground as a block, one unit is a kilometre: 40 km by 40 km, the summit 11 km above the base
// of the block and 8.5 km above the foothills. The sides of the block show the rock layers. Trees, the flag and the hiker are drawn larger than life, since
// at this scale a real tree is a speck. The glacier and the river are laid along carved valleys.
export const meta = {
  grade: '3-5',
  unit: 1000,
  description: 'A block of land with a high mountain, coloured by zone: forest on the lower slopes, bare rock above the tree line and snow above the snow line. A glacier, a river, rock layers on the sides, a flag on the summit and a hiker to send up. Sizes of trees and people are exaggerated.',
};

const W = 40;
const Y0 = 2.6;
const SNOW = 6.6 + Y0;
const TREE = 3.8 + Y0;
const nz = noise3(23);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const PEAKS = [[0, 0, 7.4, 6.5], [-7, 5, 4.6, 4.8], [7.5, -5.5, 4.2, 5], [-4, -8, 3.2, 4.4], [4, 9, 2.6, 4.4]];
const VAL_RIVER = (z) => 3.2 + Math.sin(z * 0.35) * 1.1;
const VAL_GLAC = (z) => -2.6 - z * 0.25 + Math.sin(z * 0.5) * 0.25;

const height = (x, z) => {
  let h = 1.3 + 0.45 * nz(x * 0.12, 0, z * 0.12);
  for (const [px, pz, a, s] of PEAKS) h += a * Math.exp(-Math.pow(((x - px) ** 2 + (z - pz) ** 2) / (s * s), 0.7));
  h += (nz(x * 0.3, 1.5, z * 0.3) * 0.55 + nz(x * 0.7, 3.1, z * 0.7) * 0.25) * smooth(1, 6, h) * (h / 8);
  h -= 0.55 * Math.exp(-(((x - VAL_RIVER(z)) / 1.1) ** 2)) * smooth(1.5, 7, z) * smooth(8.5, 3, h);
  h -= 1.1 * Math.exp(-(((x - VAL_GLAC(z)) / 1.5) ** 2)) * smooth(1, 6, -z) * smooth(0, -1, -z - 9);
  return Math.max(h, 0.9) + Y0;
};
const BANDS = [[0, 1.6, '#4b3b2f'], [1.6, 3.2, '#8d7f77'], [3.2, 4.4, '#b49a72'], [4.4, 5.6, '#6f6c68'], [5.6, 7.0, '#9a8f84'], [7.0, 8.6, '#b8b0a6'], [8.6, 14, '#d6d0c8']];

// Vertical wall under one edge of the terrain, one flat strip per rock band.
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
      const q = [[a[0], Math.max(y0, 0), a[2]], [b[0], Math.max(y0, 0), b[2]], [b[0], Math.max(tb, y0), b[2]], [a[0], Math.max(ta, y0), a[2]]];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); col.push(c.r, c.g, c.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const ridgePath = (pts) => pts.map(([x, z]) => [x, height(x, z) + 0.04, z]);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rand = rng('mountain');
  const H = W / 2;

  const rock = b.part('rock_layers', root, { label: 'Rock layers', info: 'The sides of the block show layers of rock, each laid down at a different time. Most of the big mountain ranges, such as the Himalaya, were made when two continents ran into each other and the layers were crumpled and pushed up. Everest still rises about 4 millimetres a year.', fixed: true });
  const n = 48;
  const edges = [(t) => [-H + t * W, height(-H + t * W, -H), -H], (t) => [-H + t * W, height(-H + t * W, H), H], (t) => [-H, height(-H, -H + t * W), -H + t * W], (t) => [H, height(H, -H + t * W), -H + t * W]];
  b.add(rock, G.merge(edges.map((e) => wall(e, n))), b.std('#ffffff', { rough: 0.95, double: true, name: 'strata' }));

  const ground = b.part('slopes', root, { label: 'Slopes', info: 'The mountain itself. A mountain has a summit, ridges between peaks, steep faces of bare rock and valleys cut by rivers and ice. Air gets thinner and colder with height, about 6 degrees colder for every kilometre up, so the plants change from forest to nothing at all.' });
  const ter = G.terrain(W, W, height, { nx: 110, nz: 110 });
  G.paint(ter, (x, y, z, nx_, ny) => {
    const steep = 1 - ny;
    const grass = [0.36, 0.5, 0.26];
    const forest = [0.2, 0.34, 0.18];
    const rockc = [0.46, 0.43, 0.4];
    const snow = [0.95, 0.97, 1.0];
    const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
    let c = mix(grass, forest, smooth(1.4 + Y0, 2.6 + Y0, y));
    c = mix(c, rockc, Math.max(smooth(TREE - 0.3, TREE + 0.7, y), smooth(0.25, 0.5, steep) * smooth(2.5 + Y0, 3.5 + Y0, y)));
    const snowy = smooth(SNOW - 0.4, SNOW + 0.5, y + nz(x * 0.5, 5, z * 0.5) * 0.5) * (1 - smooth(0.55, 0.85, steep));
    return mix(c, snow, snowy);
  });
  b.add(ground, ter, b.std('#ffffff', { rough: 0.9, double: true, name: 'terrain' }));

  const trees = b.part('forest', root, { label: 'Forest', info: 'Trees on the lower slopes. Above the tree line, about 3.5 kilometres here (a little over 3 kilometres in the Alps), it is too cold and windy for trees to grow. Trees are drawn about 10 times life size so they can be seen.' });
  const tg = [];
  for (let i = 0; i < 700 && tg.length < 260; i++) {
    const x = (rand() - 0.5) * (W - 3);
    const z = (rand() - 0.5) * (W - 3);
    const y = height(x, z);
    const sl = Math.hypot(height(x + 0.3, z) - y, height(x, z + 0.3) - y) / 0.3;
    if (y < 1.2 + Y0 || y > TREE - 0.3 || sl > 0.7) continue;
    if (Math.abs(x - VAL_RIVER(z)) < 0.9 && z > 1) continue;
    const s = 0.8 + rand() * 0.5;
    tg.push(G.cone(0.2 * s, 0.7 * s, 6).translate(x, y + 0.3 * s, z));
  }
  b.add(trees, G.merge(tg), b.std('#2f5e2c', { rough: 0.9, name: 'tree' }));

  const gl = b.part('glacier', root, { label: 'Glacier', info: 'A river of ice. Snow piles up high on the mountain, packs down into ice, and slides slowly downhill under its own weight, about a metre a day. It carves the valley into a U shape and leaves a heap of rubble called a moraine at its end.' });
  const gp = ridgePath(Array.from({ length: 12 }, (_, i) => [VAL_GLAC(-2 - i * 0.9) - 0.0, -2 - i * 0.9])).map(([x, y, z]) => [x, y + 0.04, z]);
  b.add(gl, G.tube(gp, 0.24, 40, 8), b.std('#cfe8ff', { rough: 0.2, coat: 0.5, name: 'ice' }));

  const rv = b.part('river', root, { label: 'River', info: 'Snow melt and rain run down the slopes into streams that join into a river. Water carves the valley and carries sand and stones to lower ground, where it drops them on a plain.' });
  const rp = ridgePath(Array.from({ length: 14 }, (_, i) => [VAL_RIVER(2 + i * 1.3), 2 + i * 1.3]));
  b.add(rv, G.tube(rp, 0.13, 50, 6), b.std('#3a86d6', { rough: 0.08, coat: 1, name: 'river' }));

  const flag = b.part('summit_flag', root, { label: 'Summit', info: 'The highest point of this mountain: 8.5 kilometres above the foothills, nearly the height of Mount Everest. A flag marks it. The pole and flag are not to scale.' });
  const top = height(0, 0);
  b.add(flag, G.cyl(0.03, 0.03, 0.9, 6), 'steel', { p: [0, top + 0.45, 0] });
  b.add(flag, G.box(0.5, 0.3, 0.02), 'plastic:red', { p: [0.26, top + 0.75, 0] });

  // Hiker's route from the valley bottom to the summit
  const route = [[11, 8], [8.5, 6], [6, 3.5], [3.2, 2], [1.5, 0.9], [0.4, 0.2], [0, 0]].map(([x, z]) => [x, height(x, z), z]);
  const hk = b.moving('hiker', root, { at: [route[0][0], route[0][1], route[0][2]], label: 'Hiker', info: 'A hiker climbing from the foot of the mountain to the top. Going up, the air gets thinner, so there is less oxygen to breathe, and colder, so mountaineers carry extra clothes and oxygen above about 8 kilometres. Drawn about 100 times life size.' });
  b.add(hk.part, G.merge([G.cyl(0.07, 0.09, 0.28, 8).translate(0, 0.14, 0), G.sphere(0.07, 8, 6).translate(0, 0.34, 0)]), b.std('#e0432b', { rough: 0.6, name: 'hiker' }), { p: route[0] });

  const clouds = b.moving('clouds', root, { at: [-14, 12.6, 4], label: 'Clouds', info: 'Moist air that is pushed up the slope cools, and its water turns into cloud. That is why mountains are often hidden in cloud and get so much rain and snow on the windward side.' });
  const cg = [];
  [[0, 0, 0, 1.8], [1.6, 0.1, 0.5, 1.4], [-1.5, -0.1, 0.4, 1.3], [0.4, 0.2, -1.3, 1.2]].forEach(([x, y, z, s]) => cg.push(G.sphere(s, 14, 10).translate(-14 + x, 12.6 + y, 4 + z)));
  b.add(clouds.part, G.merge(cg), b.std('#f5f8ff', { alpha: 0.85, rough: 1, name: 'cloud' }));

  b.clip('climb', [{ node: hk.pivot, move: route.map((p, i) => [i * 1.2, [p[0] - route[0][0], p[1] - route[0][1], p[2] - route[0][2]]]) }]);
  b.clip('drift', [{ node: clouds.pivot, move: [[0, [0, 0, 0]], [6, [26, 0, -2]], [12, [0, 0, 0]]] }]);
  b.clip('glacier_flow', [{ node: gl, move: [[0, [0, 0, 0]], [3, [-0.1, 0, 0.6]], [6, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'climb', label: 'Climb to the summit', description: 'The hiker walks up from the forest, past the tree line and over the rock and snow to the flag on the top.', parts: ['part_hiker', 'part_slopes', 'part_summit_flag'], durationSec: 7.2, loop: false, reversible: true },
  { id: 'drift', label: 'Clouds blow past', description: 'Clouds drift over the mountain, and snow or rain falls where they are pushed up the slope.', parts: ['part_clouds'], durationSec: 12, loop: true, reversible: true },
  { id: 'glacier_flow', label: 'Glacier creeps', description: 'The ice slowly slides down its valley and back, to show how a glacier flows downhill.', parts: ['part_glacier'], durationSec: 6, loop: true, reversible: true },
  { id: 'show_zones', label: 'Show the zones', description: 'The forest and the glacier glow, to point out the forest zone low down and the ice high up.', parts: ['part_forest', 'part_glacier'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'highlight_outline', part: 'part_forest' }, { id: 'highlight_outline', part: 'part_glacier' }] },
];
