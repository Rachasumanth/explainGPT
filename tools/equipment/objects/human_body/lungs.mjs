import { noise3 } from '../../kit.mjs';
import { branchTree, displayStand, mix, ovoid, pivotAt } from '../../anatomy.mjs';

// Human lungs seen from the front, one unit is a centimetre. The right lung (on the left of the picture) has three
// lobes, the left has two and a notch for the heart. The airways run on into the lungs, so the cutaway shows them.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A pair of lungs with the windpipe, the two main bronchi, the branching airways, the diaphragm and a magnified patch of air sacs. Make them breathe, follow the air in, and cut them open.',
};

const PINK = [0.86, 0.5, 0.5];
const GREY = [0.55, 0.45, 0.5];

export async function build(b) {
  const { G } = b;
  const nz = noise3(14);

  displayStand(b, { radius: 12, top: 2.4, z: -8 });

  // Diaphragm: the dome-shaped muscle under the lungs. It flattens when you breathe in.
  const dia = b.moving('diaphragm', b.root, { at: [0, 6, 0], label: 'Diaphragm', info: 'A sheet of muscle under the lungs. It tightens and flattens to pull air in, and relaxes and domes upwards to push air out.' });
  const dome = G.profile([[0.1, 6.9], [4, 6.7], [8, 5.9], [11.5, 4.7], [13, 3.5], [13, 3.0], [11.5, 4.2], [8, 5.3], [4, 6.1], [0.1, 6.3]], { seg: 48, smooth: 3 });
  G.paint(dome, (x, y, z) => {
    const r = Math.hypot(x, z);
    const fibre = 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 26);
    return mix(mix([0.6, 0.22, 0.22], [0.5, 0.17, 0.18], fibre), [0.9, 0.8, 0.62], Math.max(0, 1 - r / 4.5));
  });
  b.add(dia.part, G.at(dome, { s: [1, 1, 0.8] }), b.std('#ffffff', { rough: 0.6, coat: 0.15, double: true, name: 'diaphragm' }));

  // Lungs breathe about their own centres.
  const R = pivotAt(b, b.root, 'right_lung', [-6.4, 17, 0]);
  const L = pivotAt(b, b.root, 'left_lung', [6.4, 17, 0]);

  // One lung is a half cone with a concave inner face and a hollow base that sits on the diaphragm. The fissures between
  // the lobes are cut into the surface and painted darker, so the lobes read without being separate balloons.
  const sm = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
  const lung = (parent, side, seed) => {
    const m = side; // +1 for the left lung, whose inner face is at -x
    const fiss = (x, y, z) => {
      const u = y - (0.12 - 0.75 * z);
      const oblique = Math.abs(u) < 0.045 ? 1 - Math.abs(u) / 0.045 : 0;
      const horiz = side < 0 && u > 0 && z > 0.05 && Math.abs(y - 0.2) < 0.04 ? 1 - Math.abs(y - 0.2) / 0.04 : 0;
      return Math.max(oblique, horiz);
    };
    const prof = [[0, -0.84], [0.4, -0.93], [0.8, -0.82], [1, -0.45], [0.97, 0.1], [0.72, 0.5], [0.42, 0.8], [0.18, 0.95], [0, 1.0]];
    const base = G.displace(G.profile(prof, { seg: 40, smooth: 4 }), (x, y, z) => {
      const inner = -m * x;
      let d = -0.3 * sm(0.15, 0.9, inner) * (1 - sm(0.7, 1, y));
      if (m > 0) d -= 0.5 * sm(0.1, 0.8, inner) * sm(0, 0.7, z) * sm(-0.75, -0.3, y) * (1 - sm(0.05, 0.4, y));
      d -= 0.035 * fiss(x, y, z);
      return d + nz(x * 2 + seed, y * 2, z * 2) * 0.012;
    });
    G.paint(base, (x, y, z) => {
      const f = fiss(x, y, z);
      const lowerLobe = y - (0.12 - 0.75 * z) < 0;
      const tint = lowerLobe ? [0.8, 0.46, 0.5] : [0.92, 0.58, 0.55];
      const c = mix(mix(PINK, tint, 0.5), GREY, Math.max(0, nz(x * 3 + seed, y * 3, z * 3)) * 0.35);
      return mix(c, [0.4, 0.2, 0.25], f * 0.8);
    });
    b.add(parent, G.at(base, { s: [6.0, 12, 7.4] }), b.std('#ffffff', { rough: 0.5, coat: 0.35, double: true, name: 'lung' }));
    b.add(parent, G.at(G.profile(prof, { seg: 24, smooth: 2 }), { s: [5.4, 10.8, 6.6] }), b.std('#c97a80', { rough: 0.6, double: true, name: 'lung_inside' }));
  };
  const rl = b.part('right_lung', R.inner, { label: 'Right lung', info: 'Has three lobes, upper, middle and lower, divided by two grooves called fissures. It is a little larger than the left lung because the heart takes up room on the left.' });
  lung(b.group('', rl, { p: [-6.4, 17, 0] }), -1, 1);
  const ll = b.part('left_lung', L.inner, { label: 'Left lung', info: 'Has two lobes, upper and lower, divided by one fissure. It has a notch on its inner edge, the cardiac notch, where the heart sits.' });
  lung(b.group('', ll, { p: [6.4, 17, 0] }), 1, 2);

  // Airways: trachea with C-shaped cartilage rings, two main bronchi, then the branching tree inside each lung.
  const trachea = b.part('trachea', b.root, { label: 'Trachea', info: 'The windpipe. Rings of cartilage keep it open, and the lining is covered in tiny hairs that sweep dust and mucus up and out.' });
  b.add(trachea, G.sweep([[0, 35, -0.2], [0, 29.5, -0.2], [0, 25, 0]], 1.0, { seg: 8, radial: 16 }), b.std('#e8c6b4', { rough: 0.5, coat: 0.3, name: 'trachea' }));
  const rings = [];
  for (let i = 0; i < 9; i++) rings.push(G.at(G.torus(1.02, 0.17, 6, 18, Math.PI * 1.7), { p: [0, 34.5 - i * 1.15, -0.2], r: [Math.PI / 2, 0, Math.PI * 1.15 + 0.1] }));
  b.add(trachea, G.merge(rings), b.std('#f4ebdc', { rough: 0.45, name: 'cartilage' }));
  const larynx = b.part('larynx', b.root, { label: 'Larynx', info: 'The voice box at the top of the windpipe. Air passing the vocal cords makes sound.' });
  b.add(larynx, G.profile([[0.9, 35], [1.8, 35.8], [2.0, 37.4], [1.6, 38.6], [0.9, 38.8]], { seg: 20, smooth: 3 }), b.std('#e3b7a6', { rough: 0.5, coat: 0.3, double: true, name: 'larynx' }));

  const bronchi = b.part('bronchi', b.root, { label: 'Main bronchi', info: 'The windpipe splits into a right and a left bronchus. The right one is wider, shorter and steeper, so things that are breathed in by mistake usually end up on the right.' });
  const bmat = b.std('#e0a79a', { rough: 0.5, coat: 0.3, name: 'bronchus' });
  b.add(bronchi, G.sweep([[0, 25, 0], [-2.5, 23.4, 0], [-5.0, 21.4, 0.1]], 0.82, { seg: 8, radial: 12 }), bmat);
  b.add(bronchi, G.sweep([[0, 25, 0], [2.8, 23.8, 0], [6.0, 21.0, 0.1]], 0.7, { seg: 8, radial: 12 }), bmat);
  const treeOf = (parent, from, dir, seed) => {
    const tree = branchTree(G, { from, dir, len: 2.5, r: 0.5, depth: 4, spread: 0.55, shrink: 0.78, thin: 0.72, seed, pull: [0, -1, 0], pullK: 0.12, radial: 6, seg: 5 });
    b.add(parent, G.merge(tree), bmat);
  };
  const bt = b.part('bronchial_tree', R.inner, { label: 'Bronchial tree', info: 'The bronchi divide again and again, about 23 times, into thousands of thinner tubes. It looks like an upside-down tree.' });
  treeOf(bt, [-5.0, 21.4, 0.1], [-0.5, -0.6, 0.15], 21);
  treeOf(bt, [-5.0, 21.4, 0.1], [-0.3, 0.6, -0.1], 22);
  treeOf(bt, [-5.0, 21.4, 0.1], [0, -1, 0.3], 23);
  const bt2 = b.part('bronchial_tree_left', L.inner, { label: 'Bronchial tree, left', info: 'The left bronchus has two main branches, one for each lobe.' });
  treeOf(bt2, [6.0, 21.0, 0.1], [0.5, -0.6, 0.15], 31);
  treeOf(bt2, [6.0, 21.0, 0.1], [0.3, 0.6, -0.1], 32);
  treeOf(bt2, [6.0, 21.0, 0.1], [0, -1, 0.3], 33);

  // Magnified patch of air sacs on a bronchiole, with the capillaries that wrap them. Put to the front right.
  const AX = 23;
  const AY = 14;
  const alv = pivotAt(b, b.root, 'alveoli', [AX, AY, 6]);
  const sacs = b.part('alveoli', alv.inner, { label: 'Alveoli', info: 'Millions of tiny air sacs at the ends of the airways, shown here much larger than life. Oxygen passes through their thin walls into the blood, and carbon dioxide passes out. Together they have the area of a tennis court.' });
  b.add(sacs, G.sweep([[AX - 8, AY - 5, 6], [AX - 4, AY - 2.5, 6], [AX - 1.5, AY - 0.5, 6]], 0.55, { seg: 8, radial: 10 }), bmat);
  const sacGeos = [];
  const net = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const ring = i < 1 ? 0 : 2.9 + (i % 2) * 0.6;
    const c = [AX + Math.cos(a) * ring, AY + Math.sin(a * 1.3) * ring * 0.9, 6 + Math.sin(a) * ring * 0.7];
    sacGeos.push(G.at(G.blob(1.7, { seed: i + 40, amp: 0.05, freq: 2, ws: 18, hs: 12 }), { p: c }));
    for (let k = 0; k < 3; k++) net.push(G.at(G.torus(1.75, 0.09, 4, 22), { p: c, r: [k * 1.05 + a, k * 0.7, a * 0.5 + k] }));
  }
  b.add(sacs, G.merge(sacGeos), b.std('#f2b7b2', { alpha: 0.7, rough: 0.25, coat: 0.5, double: true, name: 'alveolus' }));
  const caps = b.part('capillaries', alv.inner, { label: 'Capillaries', info: 'Very fine blood vessels wrapped around the air sacs. Their walls are one cell thick, so gases cross in a fraction of a second.' });
  b.add(caps, G.merge(net), b.std('#b8262c', { rough: 0.4, name: 'capillary' }));

  // ---- animations ----
  const T = 4;
  const s = (x, y, z) => [x, y, z];
  const inflate = (side) => [[0, s(1, 1, 1)], [1.6, s(1.09, 1.06, 1.09)], [2.0, s(1.09, 1.06, 1.09)], [T, s(1, 1, 1)]].map(([t, v]) => [t, v.map((k, i) => (i === 0 ? 1 + (k - 1) * side : k))]);
  b.clip('breathe', [
    { node: R.pivot, scale: inflate(1) },
    { node: L.pivot, scale: inflate(1) },
    { node: dia.pivot, move: [[0, [0, 0, 0]], [1.6, [0, -1.8, 0]], [2.0, [0, -1.8, 0]], [T, [0, 0, 0]]], scale: [[0, s(1, 1, 1)], [1.6, s(1, 0.55, 1)], [2.0, s(1, 0.55, 1)], [T, s(1, 1, 1)]] },
    { node: alv.pivot, scale: [[0, s(1, 1, 1)], [1.6, s(1.12, 1.12, 1.12)], [2.0, s(1.12, 1.12, 1.12)], [T, s(1, 1, 1)]] },
  ]);
}

const cm = (pts) => pts.map(([x, y, z]) => [x * 0.01, y * 0.01, z * 0.01]);
const AIR_R = cm([[0, 39, -0.2], [0, 33, -0.2], [0, 25.5, 0], [-2.5, 23.4, 0], [-5, 21.4, 0.1], [-8.5, 19.2, 0.3], [-9.2, 14.5, 0.3]]);
const AIR_L = cm([[0, 39, -0.2], [0, 33, -0.2], [0, 25.5, 0], [2.8, 23.8, 0], [6, 21, 0.1], [9, 18, 0.3], [9.4, 13.5, 0.3]]);
const shell = ['part_right_lung', 'part_left_lung'];

export const actions = [
  { id: 'breathe', label: 'Breathe', description: 'The diaphragm flattens and the lungs fill, then the diaphragm relaxes and air leaves. The air sacs swell and shrink with them.', parts: ['part_right_lung', 'part_left_lung', 'part_diaphragm', 'part_alveoli'], durationSec: 4, loop: true, reversible: true },
  { id: 'airflow', label: 'Follow the air', description: 'Dots travel down the windpipe, split at the bronchi and flow into each lung.', parts: ['part_trachea', 'part_bronchi'], durationSec: 2.5, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_trachea', params: { path: AIR_R, speed: 0.14 } }, { id: 'electron_flow', part: 'part_bronchi', params: { path: AIR_L, speed: 0.14 } }] },
  { id: 'gas_exchange', label: 'Gas exchange', description: 'The air sacs and the capillaries around them glow while oxygen moves into the blood and carbon dioxide moves out.', parts: ['part_alveoli', 'part_capillaries'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_alveoli' }, { id: 'glow_pulse', part: 'part_capillaries' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the front of both lungs to show the branching airways inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
