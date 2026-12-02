import { noise3 } from '../../kit.mjs';
import { mixc } from '../../animalkit.mjs';

// A loaf of white bread on a board, one unit is a centimetre: 16 cm long, 11 cm wide, 11 cm tall. Four slices are separate parts at
// the cut end of the loaf. The crumb is one solid block with no air holes, a real loaf has thousands of small ones.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A loaf of bread on a wooden board, with a golden-brown crust, three cuts across the top, soft white crumb inside and four slices cut off the end. Slice the loaf, or cut it in half to see the crust and the crumb.',
};

const HALF = [[-5.2, 0], [5.2, 0], [5.6, 3.5], [5.4, 6.6], [4.4, 9.2], [2.4, 10.8], [0, 11.3], [-2.4, 10.8], [-4.4, 9.2], [-5.4, 6.6], [-5.6, 3.5]];
const scaled = (k) => HALF.map(([x, y]) => [x * k, y * k + (1 - k) * 4]);

export async function build(b) {
  const { G } = b;
  const nz = noise3(53);
  const board = b.part('board', b.root, { label: 'Board', info: 'A wooden board for cutting bread. The grain of the wood and a lip at the edge keep crumbs and the loaf in place.', fixed: true });
  b.add(board, G.rbox(18, 1.5, 30, 0.5), 'wood', { p: [0, 0.75, 0] });
  const hold = b.group('', b.root, { p: [0, 1.5, 0] });
  const paint = (g) => G.paint(g, (x, y, z, nx, ny, nzn) => {
    if (Math.abs(nzn) > 0.7) return mixc([0.96, 0.88, 0.66], [0.9, 0.78, 0.52], 0.5 + nz(x * 2, y * 2, z * 2) * 0.5);
    const t = Math.min(1, y / 11);
    return mixc([0.82, 0.55, 0.22], [0.58, 0.3, 0.1], t * 0.9 + nz(x * 0.6, y * 0.6, z * 0.6) * 0.2);
  });
  const matC = b.std('#ffffff', { rough: 0.85, double: true, name: 'bread' });

  const crust = b.part('crust', hold, { label: 'Crust', info: 'The brown outside of the loaf. In the hot oven the surface dries out and the sugars and proteins react to make the brown colour and the baked smell. This is called the Maillard reaction. The crust is crisp and the crumb is soft.' });
  const lg = G.extrudeB(HALF, 12, { bevel: 0.9 });
  paint(lg);
  b.add(crust, lg, matC, { p: [0, 0, -3] });
  const crumb = b.part('crumb', hold, { label: 'Crumb', info: 'The soft inside. Yeast in the dough eats sugar and gives off carbon dioxide gas, which makes bubbles. The oven sets the bubbles into thousands of small holes, and the heat makes the stretchy protein, gluten, firm.' });
  b.add(crumb, G.extrudeB(scaled(0.93), 11.5, { bevel: 0.5 }), b.std('#f3e2b4', { rough: 0.9, double: true, name: 'crumb' }), { p: [0, 0, -3] });
  const sc = b.part('scoring', hold, { label: 'Scoring cuts', info: 'Cuts made across the top of the dough before baking. As the loaf swells in the oven the cuts open, and let it grow without splitting the crust in a random place. They are also a baker\'s mark.' });
  b.add(sc, G.merge([-7, -3.8, -0.6].map((z) => G.box(4.4, 0.4, 0.8).rotateY(0.9).translate(0, 11.02, z))), b.std('#e9c37a', { rough: 0.85, name: 'score' }));

  const slices = [];
  for (let i = 0; i < 4; i++) {
    const z = 3.9 + i * 1.75;
    const s = b.moving(`slice_${i + 1}`, hold, { at: [0, 0, z], label: `Slice ${i + 1}`, info: 'A slice about 1.5 cm thick. The faces show the crumb and the rim is the crust. A slice of bread is mostly starch, with some protein, and it is about a third water.' });
    const g = G.extrudeB(HALF, 1.55, { bevel: 0.25 });
    paint(g);
    b.add(s.part, g, matC, { p: [0, 0, z] });
    slices.push(s.pivot);
  }
  b.clip('cut_slices', slices.map((p, i) => ({ node: p, move: [[0, [0, 0, 0]], [0.5 + i * 0.3, [0, 0, 0]], [1.8 + i * 0.3, [0, 0, 1.2 + i * 3.4]]], rotate: [[0, [0, 0, 0]], [0.5 + i * 0.3, [0, 0, 0]], [1.8 + i * 0.3, [-0.12 * i, 0, 0]]] })));
}

const shell = ['part_crust', 'part_crumb', 'part_scoring'];
export const actions = [
  { id: 'cut_slices', label: 'Cut slices', description: 'The four slices move away from the loaf one after the other, to show the pale crumb on the faces and the brown crust round the edge.', parts: ['part_slice_1', 'part_slice_2', 'part_slice_3', 'part_slice_4'], durationSec: 3.6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the loaf in half', description: 'Cuts the loaf in half from end to end to show the thin crust and the soft crumb inside.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
