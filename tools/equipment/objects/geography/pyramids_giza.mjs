import { noise3, rng } from '../../kit.mjs';
import { terrainBlock, steppedPyramid } from '../../diorama.mjs';

// The Giza plateau, one unit is a hundred metres. The three big pyramids and three small ones stand on a limestone
// plateau, the Sphinx lies in front, and the Nile runs down the east side. Cut the Great Pyramid open to walk its passages.
export const meta = {
  grade: '6-8',
  unit: 100,
  description: 'The pyramids of Giza on their desert plateau with the Sphinx and the Nile. Cut the Great Pyramid open to follow its passages to the King\'s Chamber, the Queen\'s Chamber and the chamber under the ground, or watch the ramp and the blocks that built it.',
};

const W = 9;
const nz = noise3(17);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
// north is -z, the Nile is on the east side (+x)
const KHUFU = { x: 0, z: 0, half: 1.15, h: 1.46 };
const KHAFRE = { x: -2.4, z: 2.0, half: 1.075, h: 1.43 };
const MENKAURE = { x: -3.7, z: 3.3, half: 0.52, h: 0.65 };

const ground = (x, z) => {
  const dunes = nz(x * 0.45, 2, z * 0.45) * 0.07 + nz(x * 1.4, 7, z * 1.4) * 0.015;
  const bank = smooth(3.0, 3.8, x);
  return (dunes * (1 - smooth(-1, 1, 3 - Math.hypot(x + 1.5, z - 1.5)) * 0.7) - bank * 0.4) + 0.12;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rand = rng('giza');
  const t = terrainBlock(b, root, {
    W, ground, minH: -0.3, nx: 100,
    slabs: [['#d9c08a', 0.12], ['#b99a5e', 0.18], ['#8f7448', 0.22]],
    label: 'Desert plateau', info: 'The Giza plateau is a shelf of limestone above the Nile valley. The builders cut the stone for the pyramids from the same ground they stand on.',
    soilLabel: 'Rock layers', soilInfo: 'Layers of limestone under the sand.',
    paint: (x, y, z) => {
      const n = nz(x * 1.2, 3, z * 1.2) * 0.5 + 0.5;
      if (x > 3.0 && x < 3.55) return [0.28 + n * 0.1, 0.5 + n * 0.1, 0.2];
      if (x >= 3.55) return [0.45, 0.4 + n * 0.05, 0.28];
      return [0.8 + n * 0.08, 0.68 + n * 0.08, 0.45 + n * 0.06];
    },
  });
  const Y = (x, z) => t.surface(x, z);

  const nile = b.part('nile', root, { label: 'River Nile', info: 'The Nile floods every year and leaves rich black mud, so the narrow strip beside it is green and the desert behind it is not. Nearly all ancient Egyptians lived on this strip.' });
  b.add(nile, G.rbox(W - 0.02, 0.01, W - 0.02, 0.003), b.std('#3f7fa8', { alpha: 0.8, rough: 0.05, double: true, name: 'nile_water' }), { p: [0, t.total + t.lift - 0.2, 0] });

  // courses of limestone, a little different in colour each
  const stone = (base, spread = 0.07) => (i, n, x, y, z) => { const v = (((i * 7919) % 13) / 13 - 0.5) * spread; return [base[0] + v, base[1] + v, base[2] + v * 0.8]; };
  const gp = b.part('great_pyramid', root, { label: 'Great Pyramid of Khufu', info: 'Built about 2560 BC for the pharaoh Khufu. It was 146 metres tall and the tallest building on Earth for nearly four thousand years. About 2.3 million blocks of stone went into it.' });
  const gy0 = Y(KHUFU.x, KHUFU.z);
  b.add(gp, G.merge(steppedPyramid({ half: KHUFU.half, height: KHUFU.h, courses: 54, top: 0.1, at: [KHUFU.x, gy0 - 0.02, KHUFU.z], paint: stone([0.8, 0.7, 0.5]) })), b.std('#ffffff', { rough: 0.95, double: true, name: 'limestone' }));
  const kp = b.part('khafre_pyramid', root, { label: 'Pyramid of Khafre', info: 'Khafre was Khufu\'s son. His pyramid looks the tallest because it stands on higher ground, and it still has some of its smooth white casing stones at the top.' });
  const ky0 = Y(KHAFRE.x, KHAFRE.z);
  b.add(kp, G.merge(steppedPyramid({ half: KHAFRE.half, height: KHAFRE.h, courses: 50, top: 0.03, at: [KHAFRE.x, ky0 - 0.02, KHAFRE.z], paint: (i, n, ...r) => (i > n * 0.76 ? [0.9, 0.86, 0.74] : stone([0.78, 0.68, 0.48])(i, n, ...r)) })), b.std('#ffffff', { rough: 0.9, double: true, name: 'limestone_khafre' }));
  const mp = b.part('menkaure_pyramid', root, { label: 'Pyramid of Menkaure', info: 'The smallest of the three, about 65 metres tall. The lower courses were faced with dark red granite brought by boat from Aswan, 800 kilometres up the Nile.' });
  const my0 = Y(MENKAURE.x, MENKAURE.z);
  b.add(mp, G.merge(steppedPyramid({ half: MENKAURE.half, height: MENKAURE.h, courses: 26, top: 0.02, at: [MENKAURE.x, my0 - 0.02, MENKAURE.z], paint: (i, n, ...r) => (i < n * 0.4 ? [0.55, 0.3, 0.26] : stone([0.8, 0.7, 0.5])(i, n, ...r)) })), b.std('#ffffff', { rough: 0.9, double: true, name: 'limestone_menkaure' }));

  const qp = b.part('queens_pyramids', root, { label: 'Queens\' pyramids', info: 'Three small pyramids beside the Great Pyramid for the family of Khufu. They are about 30 metres tall.' });
  b.add(qp, G.merge([-0.9, 0, 0.9].flatMap((z) => steppedPyramid({ half: 0.23, height: 0.3, courses: 12, top: 0.01, at: [1.95, Y(1.95, z) - 0.02, z], paint: stone([0.78, 0.68, 0.48]) }))), b.std('#ffffff', { rough: 0.95, double: true, name: 'limestone_queens' }));

  // Sphinx (drawn a little larger than true, so it reads on the table)
  const sph = b.part('sphinx', root, { label: 'Great Sphinx', info: 'A lion\'s body with the head of a pharaoh, carved from one outcrop of limestone. It is 73 metres long and 20 metres high, and it guards the causeway to the Pyramid of Khafre.' });
  const sx = -0.4;
  const sz = 3.2;
  const sy = Y(sx, sz);
  const s = 1.5;
  const sandstone = b.std('#d6b57c', { rough: 0.95, name: 'sphinx_stone' });
  b.add(sph, G.rbox(0.74 * s, 0.07 * s, 0.22 * s, 0.015), sandstone, { p: [sx, sy + 0.03, sz] });
  b.add(sph, G.blob(0.5 * s, { seed: 5, amp: 0.04, ws: 18, hs: 12, squash: [0.9, 0.22, 0.28] }), sandstone, { p: [sx - 0.04, sy + 0.1 * s, sz] });
  for (const dz of [-0.07, 0.07]) b.add(sph, G.rbox(0.36 * s, 0.055 * s, 0.05 * s, 0.01), sandstone, { p: [sx + 0.46 * s, sy + 0.075 * s, sz + dz * s] });
  b.add(sph, G.rbox(0.14 * s, 0.14 * s, 0.1 * s, 0.015), sandstone, { p: [sx + 0.29 * s, sy + 0.12 * s, sz], r: [0, 0, 0.0] });
  b.add(sph, G.sphere(0.058 * s, 14, 10), b.std('#d9bb86', { rough: 0.9, name: 'sphinx_face' }), { p: [sx + 0.31 * s, sy + 0.21 * s, sz], s: [0.85, 1.05, 0.85] });
  b.add(sph, G.at(G.extrude([[0, 0.07], [0.0, -0.1], [-0.11, -0.12], [-0.12, 0.05], [-0.06, 0.1]], 0.1 * s), { p: [sx + 0.28 * s, sy + 0.22 * s, sz], r: [0, 0, 0] }), b.std('#3b73d1', { rough: 0.6, name: 'nemes' }));

  // Causeway from the Pyramid of Khafre to the Sphinx, and the valley
  const cw = b.part('causeway', root, { label: 'Causeway', info: 'A covered stone road. Each pyramid had one, climbing from a temple at the edge of the Nile floodplain to a temple against the pyramid.' });
  b.add(cw, G.rbox(3.6, 0.03, 0.12, 0.008), b.std('#c9b27a', { rough: 0.95, name: 'causeway' }), { p: [KHAFRE.x + 2.0, Y(KHAFRE.x + 2, KHAFRE.z - 0.5) + 0.0, KHAFRE.z - 0.9], r: [0, 0.18, 0] });
  b.add(cw, G.rbox(0.28, 0.07, 0.2, 0.01), b.std('#c9b27a', { rough: 0.95, name: 'temple' }), { p: [2.9, Y(2.9, 2.2) + 0.03, 2.2] });

  // Palms along the Nile
  const palms = b.part('palms', root, { label: 'Date palms', info: 'Date palms grow beside the river. The Egyptians ate the dates, wove the leaves into baskets and used the trunks for beams.' });
  const pt = [];
  const pl = [];
  for (let i = 0; i < 16; i++) {
    const x = 3.2 + rand() * 0.25;
    const z = -4.2 + i * 0.52 + rand() * 0.2;
    const y0 = Y(x, z);
    const H = 0.12 + rand() * 0.04;
    pt.push(G.sweep([[x, y0, z], [x + 0.01, y0 + H * 0.5, z], [x + 0.02, y0 + H, z]], 0.006, { seg: 5, radial: 5 }));
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; pl.push(G.at(G.sphere(0.06, 6, 4), { p: [x + 0.02 + Math.cos(a) * 0.045, y0 + H, z + Math.sin(a) * 0.045], s: [1, 0.12, 0.35], r: [0, -a, 0.3] })); }
  }
  b.add(palms, G.merge(pt), b.std('#6b5a48', { rough: 0.95, name: 'palm_trunk' }));
  b.add(palms, G.merge(pl), b.std('#3f8a3a', { rough: 0.7, double: true, name: 'palm_frond' }));

  // Inside the Great Pyramid, along the north-south plane through the middle. North is -z.
  const cx = KHUFU.x;
  const base = gy0;
  const P = (z, y) => [cx, base + y, z];
  const tunnel = (pts, r) => G.sweep(pts.map(([z, y]) => P(z, y)), r, { seg: pts.length * 6, radial: 8 });
  const dark = b.std('#2c2822', { rough: 1, name: 'passage' });
  const entrance = [-1.02, 0.17];
  const junction = [-0.72, 0.03];
  const sub = [0.0, -0.3];
  const dp = b.part('descending_passage', root, { label: 'Entrance and descending passage', info: 'The way in, high on the north face, is a low passage that slopes down at 26 degrees through the stone and then the rock below the pyramid, to a chamber cut out of the bedrock.' });
  b.add(dp, tunnel([entrance, junction, sub], 0.014), dark);
  const sc = b.part('subterranean_chamber', root, { label: 'Underground chamber', info: 'An unfinished room cut deep into the rock, about 30 metres below the ground. It may have been the first plan for the burial chamber before the builders changed their minds.' });
  b.add(sc, G.rbox(0.14, 0.035, 0.09, 0.006), b.std('#6b5a46', { rough: 1, name: 'rock_room' }), { p: P(0.02, -0.3) });
  const ap = b.part('ascending_passage', root, { label: 'Ascending passage', info: 'A branch that climbs back up from the descending passage at the same slope. It was sealed with granite plugs that the first explorers had to tunnel round.' });
  b.add(ap, tunnel([junction, [-0.34, 0.25]], 0.014), dark);
  const gg = b.part('grand_gallery', root, { label: 'Grand Gallery', info: 'A huge sloping hall, 47 metres long and 8.5 metres high, with the stone walls stepping inwards towards the top, an arch of stone called a corbelled vault. It leads up to the King\'s Chamber.' });
  b.add(gg, tunnel([[-0.34, 0.25], [0.06, 0.45]], 0.03), b.std('#463a2c', { rough: 1, name: 'gallery' }));
  const qc = b.part('queens_chamber', root, { label: 'Queen\'s Chamber', info: 'A room at the middle of the pyramid, with a pointed roof, reached by a long flat passage. No queen was buried here, the name is a mistake made by early explorers.' });
  b.add(qc, tunnel([[-0.34, 0.25], [-0.02, 0.25]], 0.012), dark);
  b.add(qc, G.rbox(0.057, 0.05, 0.057, 0.006), b.std('#c4a876', { rough: 0.9, name: 'queen_room' }), { p: P(0.03, 0.26) });
  const kc = b.part('kings_chamber', root, { label: 'King\'s Chamber', info: 'The burial chamber, lined with red granite and roofed with nine granite beams weighing up to 80 tonnes. An empty stone sarcophagus stands in it.' });
  b.add(kc, tunnel([[0.06, 0.45], [0.2, 0.47]], 0.012), dark);
  b.add(kc, G.rbox(0.105, 0.058, 0.052, 0.006), b.std('#a64a38', { rough: 0.7, coat: 0.3, name: 'granite' }), { p: P(0.3, 0.48) });
  b.add(kc, G.rbox(0.032, 0.02, 0.014, 0.003), b.std('#1b1c1f', { rough: 0.4, name: 'sarcophagus' }), { p: P(0.32, 0.465) });
  const shafts = b.part('air_shafts', root, { label: 'Air shafts', info: 'Narrow channels about 20 centimetres wide that run from the chambers towards the outside. They may have been meant to guide the spirit of the king to the stars.' });
  b.add(shafts, tunnel([[0.28, 0.5], [0.4, 0.68], [0.52, 0.8]], 0.005), b.std('#6b6358', { rough: 1, name: 'shaft' }));
  b.add(shafts, tunnel([[0.3, 0.5], [-0.2, 0.62], [-0.54, 0.78]], 0.005), b.std('#6b6358', { rough: 1, name: 'shaft' }));
  b.add(shafts, tunnel([[0.03, 0.26], [0.2, 0.36], [0.3, 0.46]], 0.004), b.std('#6b6358', { rough: 1, name: 'shaft' }));

  // The ramp and a sledge, hidden until the build action
  const RX = 0.5;
  const rampPv = b.group('pivot_ramp', root, { p: [RX, base, 0], s: 0.001 });
  const ramp = b.part('construction_ramp', rampPv, { label: 'Building ramp', info: 'One idea for how the blocks reached the top is a long ramp of mud brick and rubble, raised higher as the pyramid grew. Gangs of workers hauled each block on a wooden sledge, wetting the sand in front to cut the friction.' });
  b.add(ramp, G.extrude([[0, 0], [0, 1.0], [2.2, 0]], 0.34), b.std('#b49a6e', { rough: 1, name: 'ramp' }));
  const SX = RX + 2.1;
  const sled = b.moving('stone_block', root, { at: [SX, base + 0.02, 0.0], label: 'Stone block on a sledge', info: 'A limestone block of about 2.5 tonnes, which is the average, on a wooden sledge. Around fifty people could haul one.' });
  b.add(sled.part, G.rbox(0.09, 0.06, 0.09, 0.008), b.std('#e8d6a8', { rough: 0.9, name: 'block' }), { p: [SX, base + 0.06, 0.0] });
  b.place(sled.pivot, { p: [SX, base + 0.02, 0.0], s: 0.001 });

  b.clip('build_ramp', [{ node: rampPv, scale: [[0, [0.001, 0.001, 0.001]], [1.6, [1, 1, 1]]] }]);
  const haul = Array.from({ length: 9 }, (_, k) => [(k / 8) * 6, [-(k / 8) * 2.1, (k / 8) * 0.93, 0]]);
  b.clip('haul_block', [
    { node: rampPv, scale: [[0, [1, 1, 1]], [6, [1, 1, 1]]] },
    { node: sled.pivot, scale: [[0, [1, 1, 1]], [5.9, [1, 1, 1]], [6, [0.001, 0.001, 0.001]]], move: haul },
  ]);
}

const shell = ['part_great_pyramid', 'part_terrain', 'part_soil_layers', 'part_nile', 'part_palms', 'part_queens_pyramids', 'part_causeway'];
const rooms = ['part_kings_chamber', 'part_queens_chamber', 'part_subterranean_chamber'];
export const actions = [
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the Great Pyramid in half from north to south to show its passages and chambers.', parts: [...shell, ...rooms, 'part_grand_gallery'], params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'explore_passages', label: 'Walk the passages', description: 'Follows the way in: down the entrance passage, up the ascending passage and the Grand Gallery to the King\'s Chamber.', parts: ['part_descending_passage', 'part_ascending_passage', 'part_grand_gallery', 'part_kings_chamber'], durationSec: 4, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_grand_gallery', params: { speed: 0.12, path: [[0, 0.17, -1.02], [0, 0.03, -0.72], [0, 0.25, -0.34], [0, 0.45, 0.06], [0, 0.47, 0.3]].map(([x, y, z]) => [x, y + 0.0, z]) } }, { id: 'label_pop', part: 'part_kings_chamber' }] },
  { id: 'show_chambers', label: 'Name the chambers', description: 'Labels the King\'s Chamber, the Queen\'s Chamber and the unfinished chamber under the ground.', parts: rooms, durationSec: 2, loop: false, reversible: true, effects: rooms.map((part) => ({ id: 'label_pop', part })) },
  { id: 'build_ramp', label: 'Raise the ramp', description: 'A long ramp grows up the side of the pyramid. This is one of the ideas for how the stones were lifted.', parts: ['part_construction_ramp'], durationSec: 1.6, loop: false, reversible: true },
  { id: 'haul_block', label: 'Haul a block', description: 'A block on a sledge is dragged up the ramp to the course that is being built.', parts: ['part_construction_ramp', 'part_stone_block'], durationSec: 6, loop: true, reversible: true },
  { id: 'show_pyramids', label: 'Name the pyramids', description: 'Points out the three great pyramids in turn: Khufu, Khafre and Menkaure, and the Sphinx.', parts: ['part_great_pyramid', 'part_khafre_pyramid', 'part_menkaure_pyramid', 'part_sphinx'], durationSec: 2.5, loop: false, reversible: true, effects: ['part_great_pyramid', 'part_khafre_pyramid', 'part_menkaure_pyramid', 'part_sphinx'].map((part) => ({ id: 'label_pop', part })) },
];
