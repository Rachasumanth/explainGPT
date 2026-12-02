import { leafOutline } from '../../plantparts.mjs';
import { mix, pivotAt } from '../../anatomy.mjs';

// A flower on its stem, one unit is a centimetre. The petals open round the stamens and the pistil in the middle, and the
// cutaway opens the ovary to show the ovules. A pot of soil holds the stem.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A flower with petals, sepals, stamens carrying pollen, a pistil with stigma, style and ovary full of ovules, and the stem on a pot. Open the petals, move pollen to the stigma, watch the pollen tube grow, and cut the ovary open.',
};

const FY = 24;
const N = 6;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const pot = b.part('pot', root, { label: 'Pot', info: 'A pot of soil that holds the stem upright.', fixed: true });
  b.add(pot, G.profile([[0, 0], [5.4, 0], [6.4, 6], [6.8, 7.4], [6, 7.4], [5.4, 6.4], [0, 6.4]].map(([r, y]) => [r, y]), { seg: 28, smooth: 0 }), b.std('#c4673e', { rough: 0.8, name: 'pot' }));
  b.add(pot, G.cyl(5.5, 5.5, 1.0, 24), 'soil', { p: [0, 6.9, 0] });

  const stem = b.part('stem', root, { label: 'Stem', info: 'Holds the flower up towards the light and the insects, and carries water up and sugar down through its tubes.' });
  b.add(stem, G.sweep([[0, 6.2, 0], [0.5, 12, 0.2], [-0.3, 18, 0], [0, FY - 1.5, 0]], 0.42, { seg: 16, radial: 10 }), b.std('#4f9a48', { rough: 0.55, name: 'stem' }));
  const lf = b.part('leaves', root, { label: 'Leaves', info: 'The leaves on the stem make the food for the whole plant.' });
  for (const [s, y] of [[-1, 11], [1, 15.5]]) {
    const o = leafOutline(8, 3.6, { belly: 0.5 });
    b.add(lf, G.at(G.extrudeB(o, 0.14, { bevel: 0.04, segs: 1 }), { p: [s * 0.4, y, 0], r: [Math.PI / 2 - 0.5, 0, s * 1.2 - 1.57 * (s > 0 ? 0 : 0)] }), b.std('#3f9a4a', { rough: 0.5, coat: 0.3, double: true, name: 'leaf' }));
  }
  const rec = b.part('receptacle', root, { label: 'Receptacle', info: 'The swollen top of the stem that holds all the parts of the flower.' });
  b.add(rec, G.profile([[0, FY - 2], [0.5, FY - 1.8], [1.6, FY - 0.5], [1.5, FY + 0.2], [0, FY + 0.3]], { seg: 20, smooth: 2 }), b.std('#5aa84a', { rough: 0.5, name: 'receptacle' }));

  const sep = b.part('sepals', root, { label: 'Sepals', info: 'Small green leaves under the petals. They wrapped the flower while it was a bud and now protect it from below.' });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    b.add(sep, G.at(G.extrudeB(leafOutline(3.6, 1.4, { belly: 0.3 }), 0.1, { bevel: 0.03, segs: 1 }), { p: [Math.cos(a) * 0.8, FY - 0.3, Math.sin(a) * 0.8], r: [Math.PI / 2 - 0.7, 0, -a + Math.PI / 2], }), b.std('#3d8f40', { rough: 0.55, double: true, name: 'sepal' }));
  }

  // Petals: each hinged at its base so it can fold up round the middle and open out again.
  const petals = b.part('petals', root, { label: 'Petals', info: 'The bright part of the flower. Colour, shape and scent attract insects such as bees, which carry pollen from flower to flower.' });
  const hinges = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const h = b.group(`pivot_petal_${i}`, petals, { p: [Math.cos(a) * 0.9, FY + 0.1, Math.sin(a) * 0.9], r: [0, -a, 0] });
    const g = G.extrudeB(leafOutline(6.4, 3.8, { belly: 0.55, point: 0.7 }), 0.12, { bevel: 0.04, segs: 1 });
    G.paint(g, (x, y) => mix([0.98, 0.5, 0.65], [0.85, 0.2, 0.45], Math.min(1, Math.max(0, y / 6.4))));
    // petal in the XY plane, base at the hinge, tilted out about 40 degrees from the horizontal
    const tilt = b.group('', h, { r: [0.55, 0, 0] });
    b.add(tilt, G.at(g, { r: [-Math.PI / 2, 0, 0] }), b.std('#ffffff', { rough: 0.45, coat: 0.2, double: true, name: 'petal' }));
    hinges.push(h);
  }

  // Stamens: filament and anther covered in pollen
  const st = b.part('stamens', root, { label: 'Stamens', info: 'The male parts. Each has a thin stalk, the filament, and an anther on top that makes pollen, a yellow powder of tiny grains that each carry male cells.' });
  const pollen = pivotAt(b, st, 'pollen', [0, FY + 3.6, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = 1.6;
    b.add(st, G.sweep([[Math.cos(a) * 0.5, FY + 0.2, Math.sin(a) * 0.5], [Math.cos(a) * r * 0.9, FY + 2, Math.sin(a) * r * 0.9], [Math.cos(a) * r * 1.5, FY + 3.4, Math.sin(a) * r * 1.5]], 0.06, { seg: 8, radial: 5 }), b.std('#d9e8a0', { rough: 0.5, name: 'filament' }));
    b.add(st, G.at(G.blob(0.28, { seed: i, amp: 0.1, ws: 8, hs: 6, squash: [0.7, 1.7, 0.7] }), { p: [Math.cos(a) * r * 1.5, FY + 3.7, Math.sin(a) * r * 1.5] }), b.std('#f4c82a', { rough: 0.6, name: 'anther' }));
  }
  const grains = [];
  for (let i = 0; i < 26; i++) grains.push(G.at(G.sphere(0.07, 5, 4), { p: [(Math.cos(i * 2.4) * 2.4), FY + 3.8 + (i % 4) * 0.12, Math.sin(i * 2.4) * 2.4] }));
  b.add(pollen.inner, G.merge(grains), b.std('#ffe04a', { emissive: '#e0a800', rough: 0.7, name: 'pollen' }));

  // Pistil
  const pi = b.part('pistil', root, { label: 'Pistil', info: 'The female part in the middle. A sticky tip, the stigma, catches pollen. A tube, the style, leads down to the ovary at the base, where the seeds will grow.' });
  b.add(pi, G.sweep([[0, FY + 0.4, 0], [0.1, FY + 2.2, 0], [0, FY + 4.4, 0]], 0.17, { seg: 8, radial: 8 }), b.std('#8fd070', { rough: 0.45, coat: 0.3, name: 'style' }));
  b.add(pi, G.blob(0.5, { seed: 4, amp: 0.15, ws: 12, hs: 9, squash: [1.3, 0.8, 1.3] }), b.std('#e7d44a', { rough: 0.5, coat: 0.25, name: 'stigma' }), { p: [0, FY + 4.7, 0] });
  const ov = b.part('ovary', root, { label: 'Ovary', info: 'The swollen base of the pistil. It holds the ovules, each with an egg cell. After the egg is fertilised the ovule grows into a seed and the ovary into a fruit.' });
  b.add(ov, G.sphere(1.5, 20, 14), b.std('#8fd070', { alpha: 0.55, rough: 0.3, coat: 0.5, double: true, name: 'ovary' }), { p: [0, FY - 0.2, 0], s: [1, 1.1, 1] });
  for (const [x, y, z] of [[0.45, 0.2, 0.2], [-0.5, 0.1, -0.1], [0.1, -0.5, 0.4], [-0.2, 0.6, -0.4], [0.3, -0.2, -0.6]]) b.add(ov, G.sphere(0.28, 8, 6), b.std('#f7efb4', { rough: 0.5, coat: 0.25, name: 'ovule' }), { p: [x, FY - 0.2 + y, z] });
  const tube = pivotAt(b, pi, 'tube', [0, FY + 4.5, 0]);
  const pt = b.part('pollen_tube', tube.inner, { label: 'Pollen tube', info: 'A grain that lands on the stigma grows a long tube down through the style to an ovule. The male cells travel down it to fertilise the egg.' });
  b.add(pt, G.sweep([[0, FY + 4.6, 0.05], [0.07, FY + 2.4, 0.08], [0.02, FY + 0.6, 0.05], [0.1, FY - 0.3, 0.1]], 0.07, { seg: 14, radial: 6 }), b.std('#ff7a2a', { emissive: '#ff5a00', rough: 0.5, name: 'tube' }));
  b.place(tube.pivot, { p: [0, FY + 4.5, 0], s: [1, 0.001, 1] });

  // Seeds-to-be need a way to see them; the bee carries pollen between flowers
  const bee = pivotAt(b, root, 'bee', [8, FY + 8, 3]);
  const bp = b.part('pollinator', bee.inner, { label: 'Bee', info: 'Bees visit flowers for nectar and pollen. Pollen sticks to their hairs and some of it rubs off on the next flower they visit, which is pollination.' });
  b.add(bp, G.blob(1, { seed: 3, amp: 0.02, ws: 12, hs: 8, squash: [1.2, 0.9, 0.9] }), b.std('#e9b72a', { rough: 0.7, name: 'bee' }), { p: [8, FY + 8, 3] });
  for (const dx of [-0.2, 0.5]) b.add(bp, G.at(G.rcyl(0.9, 0.2, 0.05, 12), { r: [0, 0, Math.PI / 2], s: [1, 1, 0.9] }), b.std('#2a1f18', { rough: 0.7, name: 'stripe' }), { p: [8 + dx, FY + 8, 3], s: [1, 1, 1] });
  for (const s of [-1, 1]) b.add(bp, G.at(G.blob(1, { seed: 2, amp: 0, ws: 10, hs: 8, squash: [1.0, 0.1, 0.55] }), { p: [8, FY + 8.9, 3 + s * 0.9], r: [s * 0.5, 0, 0] }), b.std('#dfeaf5', { alpha: 0.55, rough: 0.2, double: true, name: 'wing' }));
  b.place(bee.pivot, { p: [8, FY + 8, 3], s: 0.001 });

  // ---- animations
  const O = [0, 0, 0];
  const open = (a) => [[0, [0, 0, -a]], [1.8, O]];
  b.clip('bloom', hinges.map((h) => ({ node: h, rotate: [[0, [0.95, 0, 0]], [1.8, O]] })));
  b.clip('pollinate', [
    { node: bee.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.3, [1, 1, 1]], [3.4, [1, 1, 1]], [3.8, [0.001, 0.001, 0.001]]], move: [[0, [14, 6, 6]], [1.6, [-4.4, -4, -2.4]], [2.4, [-4.4, -4, -2.4]], [3.8, [14, 8, 6]]] },
  ]);
  b.clip('grow_tube', [{ node: tube.pivot, scale: [[0, [1, 0.001, 1]], [3, [1, 1, 1]]] }]);
  void open;
}

const shell = ['part_ovary', 'part_petals'];
export const actions = [
  { id: 'bloom', label: 'Open the petals', description: 'The petals unfold from a closed bud and bend back to show the stamens and the pistil. Reverse it to close the flower again.', parts: ['part_petals'], durationSec: 1.8, loop: false, reversible: true },
  { id: 'pollinate', label: 'Bee visit', description: 'A bee lands in the flower, brushes the pollen with its body and flies off, carrying some to the next flower.', parts: ['part_pollinator', 'part_stamens', 'part_pistil'], durationSec: 3.8, loop: false, reversible: true },
  { id: 'grow_tube', label: 'Grow the pollen tube', description: 'A pollen grain on the stigma sends a tube down the style to an ovule. This is how fertilisation reaches the egg cell.', parts: ['part_pollen_tube', 'part_pistil', 'part_ovary'], durationSec: 3, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the ovary and the petals to show the ovules inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
