import { arrow, river, truck } from '../../mech.mjs';

// Masonry arch bridge, metres. The arch ring is built from separate stone blocks (voussoirs) with a keystone at the
// crown. Rubble fill and a road sit on top, held in by two spandrel walls.
export const meta = {
  grade: '6-8',
  description: 'A stone arch bridge over a river: seventeen shaped stones locked by a keystone, spandrel walls, rubble fill and a road on top. The arrows show the load squeezing along the arch and pushing outward on the abutments.',
};

const A = 13; // inside half span
const BH = 9; // inside rise
const T = 1.7; // ring thickness
const SPR = 4; // springing height
const DECK = 12;
const N = 17;
const W = 10;

const ell = (a, b, th, t = 0) => [(a + t) * Math.cos(th), SPR + (b + t) * Math.sin(th)];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  river(b, root, { w: 66, d: 26, y: 1.6 });

  const base = b.part('abutments', root, { label: 'Abutments', info: 'Solid rock foundations on both banks. The arch pushes sideways as well as down, and these must hold it without moving.', fixed: true });
  for (const s of [-1, 1]) {
    b.add(base, G.rbox(19.5, SPR + 0.4, 16, 0.4), b.std('#8a8780', { rough: 1, name: 'rock' }), { p: [s * 23.3, (SPR + 0.4) / 2, 0] });
    b.add(base, G.rbox(9.4, DECK - 0.4, 24, 0.3), b.std('#7d6f58', { rough: 1, name: 'earth' }), { p: [s * 28.3, (DECK - 0.4) / 2, 0] });
    b.add(base, G.rbox(9.4, 0.5, 24, 0.2), b.std('#5aa84a', { rough: 1, name: 'grass' }), { p: [s * 28.3, DECK - 0.15, 0] });
  }

  const ring = b.part('arch_ring', root, { label: 'Arch ring', info: 'Stones cut to a wedge shape. Each one presses on its neighbours, so the whole ring is squeezed. Stone is strong in compression, which is why this shape works without any steel.', });
  const key = b.part('keystone', root, { label: 'Keystone', info: 'The last stone placed at the top of the arch. It locks the others in place, and until it goes in the arch needs a wooden frame to hold it up.' });
  const stone = [b.std('#b9b2a2', { rough: 0.95, name: 'stone_a' }), b.std('#a79f8e', { rough: 0.95, name: 'stone_b' }), b.std('#c4bda9', { rough: 0.95, name: 'stone_c' })];
  for (let i = 0; i < N; i++) {
    const t0 = (i / N) * Math.PI;
    const t1 = ((i + 1) / N) * Math.PI;
    const isKey = i === (N - 1) / 2;
    const g = isKey ? 0.015 : 0.012;
    const ext = isKey ? 0.5 : 0;
    const out = [...[0, 1].map((k) => ell(A, BH, k ? t1 - g : t0 + g, T + ext)), ...[1, 0].map((k) => ell(A, BH, k ? t1 - g : t0 + g, 0))];
    const poly = [out[3], out[2], out[1], out[0]].map(([x, y]) => [x, y]);
    b.add(isKey ? key : ring, G.extrudeB([poly[0], poly[1], poly[2], poly[3]].map(([x, y]) => [x, y]).reverse(), W, { bevel: 0.16 }), isKey ? b.std('#d9c58a', { rough: 0.9, name: 'keystone' }) : stone[i % 3]);
  }

  const outerCurve = Array.from({ length: 28 }, (_, k) => ell(A, BH, (k / 27) * Math.PI, T));
  const wallPoly = [[-(A + T + 9), SPR], [-(A + T + 9), DECK], [A + T + 9, DECK], [A + T + 9, SPR], ...outerCurve];
  const walls = b.part('spandrel_walls', root, { label: 'Spandrel walls', info: 'Stone walls on the front and back of the bridge. They hold the fill in place between the arch and the road.' });
  for (const z of [-W / 2 - 0.5, W / 2 + 0.5]) b.add(walls, G.extrudeB(wallPoly, 1.0, { bevel: 0.15 }), b.std('#a4a090', { rough: 1, name: 'wall_stone' }), { p: [0, 0, z] });
  const courses = [];
  for (let y = SPR + 1; y < DECK; y += 1) courses.push(G.at(G.box(2 * (A + T + 9) + 0.1, 0.06, 0.05), { p: [0, y, 0] }));
  for (const z of [-W / 2 - 0.99, W / 2 + 0.99]) b.add(walls, G.merge(courses), b.std('#6d6a5f', { rough: 1, name: 'mortar' }), { p: [0, 0, z * 1.0] });

  const fill = b.part('fill', root, { label: 'Rubble fill', info: 'Loose stone and earth packed between the walls. It spreads a wheel load over many arch stones, so a point load does not crack the ring.' });
  b.add(fill, G.extrudeB(wallPoly, W, { bevel: 0.1 }), b.std('#7d6f58', { rough: 1, name: 'rubble' }));

  const road = b.part('road', root, { label: 'Road', info: 'The surface that vehicles drive on. It lies over the fill, level from bank to bank.' });
  b.add(road, G.rbox(66, 0.5, W + 2, 0.1), b.std('#7e7e82', { rough: 0.95, name: 'asphalt' }), { p: [0, DECK + 0.25, 0] });
  b.add(road, G.merge(Array.from({ length: 14 }, (_, i) => G.at(G.box(1.8, 0.02, 0.22), { p: [-23.4 + i * 3.6, DECK + 0.52, 0] }))), 'white');
  for (const z of [-W / 2 - 0.5, W / 2 + 0.5]) b.add(road, G.rbox(2 * (A + T + 9), 0.8, 1.2, 0.15), b.std('#b9b2a2', { rough: 0.95, name: 'parapet' }), { p: [0, DECK + 0.9, z] });

  const tr = truck(b, root, 'car', '#3b73d1');
  tr.pivot.setTranslation([-28, DECK + 0.5, 0]);
  const forces = b.group('pivot_forces', root, { s: [0.001, 0.001, 0.001] });
  const fp = b.part('force_arrows', forces, { label: 'Force arrows', info: 'The load follows the curve of the arch down to the abutments. At the feet it turns into a push down and a push outward, called thrust.' });
  const flow = Array.from({ length: 5 }, (_, k) => { const th = (0.12 + k * 0.19) * Math.PI; return ell(A, BH, th, T / 2); });
  const red = b.std('#d6453d', { emissive: '#7a1a14', rough: 0.4, name: 'compression' });
  for (const sx of [0, 1]) {
    const pts = flow.map(([x, y]) => [sx ? x : -x, y, -W / 2 - 1.4]);
    for (let k = 0; k < pts.length - 1; k++) if (k % 2 === 0) b.add(fp, arrow(pts[k], pts[k + 1], 0.2), red);
  }
  for (const s of [-1, 1]) b.add(fp, arrow([s * (A + T + 0.2), SPR - 1.8, -W / 2 - 1.4], [s * (A + T + 6), SPR - 1.8, -W / 2 - 1.4], 0.2), b.std('#f0902b', { emissive: '#7a3d00', rough: 0.4, name: 'thrust' }));
  b.add(fp, arrow([0, DECK + 5, -W / 2 - 1.4], [0, DECK + 1.2, -W / 2 - 1.4], 0.25), b.std('#f2cf2e', { emissive: '#7a6500', rough: 0.4, name: 'load' }));

  b.clip('drive', [{ node: tr.pivot, move: [[0, [0, 0, 0]], [6, [56, 0, 0]]] }]);
  b.clip('show_forces', [{ node: forces, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

const shell = ['part_spandrel_walls', 'part_road'];

export const actions = [
  { id: 'drive', label: 'Drive across', description: 'A vehicle crosses the arch. The weight spreads through the fill into the ring of stones.', parts: ['part_car', 'part_road', 'part_arch_ring'], durationSec: 6, loop: true, reversible: true },
  { id: 'show_forces', label: 'Show thrust', description: 'Red arrows follow the load along the arch, a yellow arrow shows the weight on top, and orange arrows show the outward thrust at each foot.', parts: ['part_force_arrows', 'part_arch_ring', 'part_abutments'], durationSec: 0.8, loop: false, reversible: true },
  { id: 'highlight_keystone', label: 'Show the keystone', description: 'The keystone at the crown glows. It is the stone that locks the ring.', parts: ['part_keystone'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_keystone' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the front wall and the road so the rubble fill and the arch stones behind it can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
