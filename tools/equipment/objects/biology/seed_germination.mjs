import { rng, noise3 } from '../../kit.mjs';
import { leafOutline } from '../../plantparts.mjs';
import { mix, pivotAt } from '../../anatomy.mjs';

// A bean seedling in a slice of soil, one unit is a centimetre. Rest pose is the young plant. The germinate clip starts
// from the whole seed and grows the root down, the shoot up and the first leaves open.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A bean seed in soil with its split seed coat, the cotyledons that feed the seedling, the first root with its root hairs, the shoot and the first leaves. Watch it germinate, water it with rain and follow the water up from the roots.',
};

const SY = 11;
const GY = 15;

export async function build(b) {
  const { G } = b;
  const nz = noise3(53);
  const rand = rng('bean');
  const root = b.root;

  const soil = b.part('soil', root, { label: 'Soil', info: 'A slice of soil. It holds water and minerals that the roots take up, and air in the gaps, which the roots need to breathe.', fixed: true });
  const sg = G.rbox(28, GY, 5, 0.5, 2);
  G.paint(sg, (x, y, z) => mix(y > GY * 0.78 ? [0.32, 0.2, 0.12] : [0.4, 0.27, 0.17], [0.24, 0.15, 0.1], 0.5 + 0.5 * nz(x * 0.9, y * 0.9, z * 0.9)));
  b.add(soil, sg, b.std('#ffffff', { rough: 0.95, name: 'soil' }), { p: [0, GY / 2, -3] });
  const stones = [];
  for (let i = 0; i < 18; i++) stones.push(G.at(G.blob(0.5 + rand() * 0.5, { seed: i, amp: 0.2, ws: 8, hs: 6 }), { p: [(rand() - 0.5) * 25, 1.5 + rand() * 11, -0.4] }));
  b.add(soil, G.merge(stones), b.std('#8c8478', { rough: 0.9, name: 'pebble' }));
  const grass = [];
  for (let i = 0; i < 40; i++) { const x = (rand() - 0.5) * 27; grass.push(G.at(G.cone(0.14, 1.2 + rand(), 4), { p: [x, GY + 0.5, -3 + (rand() - 0.5) * 3], r: [0, 0, (rand() - 0.5) * 0.5] })); }
  b.add(soil, G.merge(grass), b.std('#5fa84a', { rough: 0.6, name: 'grass' }));

  // Seed coat in two halves that have split apart
  const coat = b.part('seed_coat', root, { label: 'Seed coat', info: 'The tough skin that protected the seed while it waited. When the seed swells with water the coat splits and the root pushes out.' });
  const cpv = [-1, 1].map((s) => pivotAt(b, coat, s < 0 ? 'coat_left' : 'coat_right', [0, SY, 0]));
  cpv.forEach((c, i) => {
    const s = i ? 1 : -1;
    b.add(c.inner, G.at(G.hemi(1, 18, 10), { r: [0, 0, s * -Math.PI / 2], s: [1.5, 2.3, 1.4] }), b.std('#9b6a4a', { rough: 0.65, coat: 0.2, double: true, name: 'seed_coat' }), { p: [s * 1.4, SY - 0.2, 0.05] });
  });
  const cot = b.part('cotyledons', root, { label: 'Cotyledons', info: 'The two fat halves of the bean. They are the seed leaves and the food store, full of starch and protein. They feed the seedling until its own leaves can make food, and they shrink as they are used up.' });
  const cotP = [-1, 1].map((s) => pivotAt(b, cot, s < 0 ? 'cot_left' : 'cot_right', [s * 0.9, SY, 0]));
  cotP.forEach((c, i) => { const s = i ? 1 : -1; b.add(c.inner, G.blob(1, { seed: 3 + i, amp: 0.04, ws: 16, hs: 12, squash: [1.0, 1.9, 0.9] }), b.std('#e9d9a0', { rough: 0.55, coat: 0.2, name: 'cotyledon' }), { p: [s * 0.95, SY, 0] }); });

  // Root grows down from the base of the seed, with side roots and hairs
  const rootP = pivotAt(b, root, 'root', [0, SY - 1.6, 0]);
  const rt = b.part('roots', rootP.inner, { label: 'Roots', info: 'The first root, the radicle, is the first thing out of the seed. It always grows down, towards water, and then sends out side roots. Roots anchor the plant and take up water and minerals.' });
  const rm = b.std('#efe4cc', { rough: 0.6, name: 'root' });
  b.add(rt, G.sweep([[0, SY - 1.6, 0], [0.3, SY - 4, 0.1], [-0.2, SY - 7, 0], [0.2, 1.3, 0]], (t) => 0.34 - 0.24 * t, { seg: 18, radial: 8 }), rm);
  const hairs = [];
  [[0.2, SY - 3.6, 1], [-0.1, SY - 4.6, -1], [0.1, SY - 5.6, 1], [-0.1, SY - 6.6, -1], [0.05, SY - 8, 1]].forEach(([x, y, s], i) => {
    const len = 3.6 - i * 0.45;
    b.add(rt, G.sweep([[x, y, 0], [x + s * len * 0.5, y - 0.8, 0.1], [x + s * len, y - 2, 0]], 0.14, { seg: 8, radial: 5 }), rm);
    for (let k = 0; k < 7; k++) { const t = 0.2 + k * 0.11; const hx = x + s * len * t; const hy = y - 2 * t * t - 0.4 * t; hairs.push(G.sweep([[hx, hy, 0], [hx + 0.15, hy - 0.4, 0.15], [hx + 0.1, hy - 0.8, 0.3]], 0.025, { seg: 2, radial: 3, caps: false })); }
  });
  const rh = b.part('root_hairs', rootP.inner, { label: 'Root hairs', info: 'Tiny hairs, each a single cell, on the young root. They make the surface of the root huge so it can soak up as much water as possible.' });
  b.add(rh, G.merge(hairs), b.std('#ffffff', { rough: 0.7, name: 'root_hair' }));

  // Shoot: stem, small bud, first pair of leaves
  const shootP = pivotAt(b, root, 'shoot', [0, SY + 1.6, 0]);
  const shoot = b.part('shoot', shootP.inner, { label: 'Shoot', info: 'The plumule grows up as a shoot. It bends into a hook at first so the tender tip is pulled up through the soil instead of being pushed, and it straightens in the light.' });
  b.add(shoot, G.sweep([[0, SY + 1.6, 0], [0.2, SY + 4, 0], [-0.2, SY + 7, 0.1], [0, SY + 10, 0]], (t) => 0.3 - 0.1 * t, { seg: 14, radial: 8 }), b.std('#78b55a', { rough: 0.5, name: 'shoot' }));
  const leafP = pivotAt(b, shootP.inner, 'leaves', [0, SY + 10, 0]);
  const fl = b.part('first_leaves', leafP.inner, { label: 'First leaves', info: 'The first true leaves, a pair on a young bean. Unlike the cotyledons they are green and thin, and they make food by photosynthesis, so the plant can finally feed itself.' });
  for (const s of [-1, 1]) b.add(fl, G.at(G.extrudeB(leafOutline(5, 3.6, { belly: 0.5, point: 0.8 }), 0.1, { bevel: 0.03, segs: 1 }), { p: [0, SY + 9.8, 0.1], r: [Math.PI / 2 - 0.5, 0, s * 1.15 + (s > 0 ? -Math.PI / 2 : Math.PI / 2) - (s > 0 ? Math.PI / 2 * 0 : 0)] }), b.std('#3f9a4a', { rough: 0.5, coat: 0.3, double: true, name: 'leaf' }));
  b.add(fl, G.blob(0.35, { seed: 4, amp: 0.1, ws: 8, hs: 6, squash: [0.7, 1.2, 0.7] }), b.std('#8fcf6a', { rough: 0.5, name: 'bud' }), { p: [0, SY + 10.4, 0] });

  const S = 0.001;
  const sq = (a, c = a) => [a, c, a];
  b.clip('germinate', [
    { node: cpv[0].pivot, move: [[0, [1.2, 0, 0]], [1, [1.2, 0, 0]], [2.4, [0, 0, 0]]] },
    { node: cpv[1].pivot, move: [[0, [-1.2, 0, 0]], [1, [-1.2, 0, 0]], [2.4, [0, 0, 0]]] },
    ...cotP.map((c) => ({ node: c.pivot, scale: [[0, [1.35, 1.2, 1.2]], [5.5, [1, 1, 1]]] })),
    { node: rootP.pivot, scale: [[0, sq(S)], [0.8, sq(S)], [4, [1, 1, 1]]] },
    { node: shootP.pivot, scale: [[0, sq(S)], [2, sq(S)], [5.5, [1, 1, 1]]] },
    { node: leafP.pivot, scale: [[0, sq(S)], [4.8, sq(S)], [6.5, [1, 1, 1]]] },
  ]);
}

const cm = (pts) => pts.map(([x, y, z = 0]) => [x * 0.01, y * 0.01, z * 0.01]);
const WATER = cm([[0.2, 1.4], [-0.2, 4], [0.2, 8], [0, SY - 1], [0, SY + 4], [0, SY + 10]]);

export const actions = [
  { id: 'germinate', label: 'Germinate', description: 'The seed swells, the root grows down, then the shoot grows up and the first leaves open. The cotyledons shrink as the seedling uses up their food.', parts: ['part_seed_coat', 'part_cotyledons', 'part_roots', 'part_shoot', 'part_first_leaves'], durationSec: 6.5, loop: false, reversible: true },
  { id: 'rain', label: 'Rain', description: 'Rain falls on the soil. A seed needs water, warmth and air to germinate, and light is not needed until the leaves appear.', parts: ['part_soil'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'rain_streaks', part: 'part_soil' }] },
  { id: 'water_uptake', label: 'Water uptake', description: 'Dots enter through the root hairs, travel up the root and the stem and reach the leaves.', parts: ['part_roots', 'part_root_hairs', 'part_shoot'], durationSec: 2.5, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_roots', params: { path: WATER, speed: 0.1 } }] },
];
