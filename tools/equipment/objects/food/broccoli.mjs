import { noise3 } from '../../kit.mjs';
import { mixc } from '../../animalkit.mjs';

// A head of broccoli standing on its cut stalk, one unit is a centimetre: 14 cm tall, 12 cm across. Seven florets, each drawn as one
// lumpy dome. A real floret is hundreds of closed flower buds.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A head of broccoli with a pale green stalk, branches and a crown of dark green florets that are really tight flower buds. Break one floret off, or cut the head in half to see the pale core of the stalk.',
};

const FL = [[0, 9.4, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * Math.PI * 2 + 0.3) * 3.5, 7.6 + (i % 2) * 0.6, Math.sin((i / 6) * Math.PI * 2 + 0.3) * 3.5])];

export async function build(b) {
  const { G } = b;
  const nz = noise3(29);
  const stalk = b.part('stalk', b.root, { label: 'Stalk', info: 'The thick stem, which is as good to eat as the florets. It carries water up from the roots and sugar down from the leaves, and the outer skin can be tough and is often peeled.' });
  b.add(stalk, G.profile([[0, 0], [1.35, 0], [1.4, 0.2], [1.15, 3], [1.25, 5.2], [0, 5.5]], { seg: 22, smooth: 3 }), b.std('#86b25a', { rough: 0.7, double: true, name: 'broccoli_stalk' }));
  const pith = b.part('pith', b.root, { label: 'Pith', info: 'The soft pale middle of the stalk. It is sweeter and more tender than the outer layer, and the strands of tubes just inside the skin are what makes the outside stringy.' });
  b.add(pith, G.rcyl(0.7, 5.3, 0.25, 16), b.std('#e2eebd', { rough: 0.7, name: 'broccoli_pith' }), { p: [0, 2.7, 0] });
  const br = b.part('branches', b.root, { label: 'Branches', info: 'The stalk divides into branches, and each branch ends in a floret. The branches are also edible, and a head is a tree in miniature.' });
  b.add(br, G.merge(FL.map(([x, y, z], i) => G.sweep([[0, 4.8, 0], [x * 0.35, 5.8 + i * 0.05, z * 0.35], [x * 0.8, y - 1.3, z * 0.8]], 0.5 - (i ? 0.08 : 0), { seg: 6, radial: 6 }))), b.std('#8fb860', { rough: 0.75, name: 'broccoli_branch' }));

  const dome = (i, p) => {
    const parts = [G.blob(2.3, { seed: i + 3, amp: 0.3, freq: 4, ws: 16, hs: 11, squash: [1, 0.85, 1] })];
    for (let k = 0; k < 3; k++) parts.push(G.at(G.blob(1.0, { seed: i * 3 + k, amp: 0.3, freq: 4, ws: 10, hs: 8 }), { p: [Math.cos(k * 2.1 + i) * 1.6, 0.9, Math.sin(k * 2.1 + i) * 1.6] }));
    const g = G.merge(parts);
    G.paint(g, (x, y, z) => mixc([0.09, 0.27, 0.11], [0.2, 0.42, 0.16], 0.5 + nz(x * 2 + i, y * 2, z * 2) * 0.7));
    return G.at(g, { p });
  };
  const fls = b.part('florets', b.root, { label: 'Florets', info: 'The dark green heads are flower buds that never opened. If broccoli is left in the field it opens into small yellow flowers. The dark green is from chlorophyll, and a floret is rich in vitamin C and vitamin K.' });
  b.add(fls, G.merge(FL.slice(1).map((p, i) => dome(i + 1, p))), b.std('#ffffff', { rough: 0.8, name: 'broccoli_floret' }));
  const loose = b.moving('loose_floret', b.root, { at: [FL[0][0], FL[0][1] - 1.4, FL[0][2]], label: 'Loose floret', info: 'The middle floret, which can be broken off from its branch. Cooks break a head into florets of the same size so they cook evenly.' });
  b.add(loose.part, dome(0, FL[0]), b.std('#ffffff', { rough: 0.8, name: 'broccoli_floret' }));

  b.clip('pick_floret', [{ node: loose.pivot, move: [[0, [0, 0, 0]], [1.4, [0, 4.5, 0]], [2.6, [0, 4.5, 0]]], rotate: [[0, [0, 0, 0]], [1.4, [0.5, 0, 0.3]], [2.6, [0.5, 0, 0.3]]] }]);
}

const shell = ['part_stalk', 'part_florets', 'part_branches'];
export const actions = [
  { id: 'pick_floret', label: 'Break off a floret', description: 'The middle floret lifts off its branch, as you do when you break a head into pieces for cooking.', parts: ['part_loose_floret', 'part_branches'], durationSec: 2.6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the head in half', description: 'Cuts the stalk, branches and florets in half from top to bottom to show the pale core of the stalk.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
