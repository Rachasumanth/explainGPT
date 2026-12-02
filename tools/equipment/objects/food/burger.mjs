import { noise3 } from '../../kit.mjs';
import { mixc } from '../../animalkit.mjs';

// A cheeseburger, one unit is a centimetre: 11 cm wide and 6.2 cm tall without the top bun. Each layer is its own part, so the
// stack can be pulled apart. The sesame seeds are 36, a real bun has hundreds.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A cheeseburger with a sesame bun, sauce, lettuce, tomato slices, a beef patty, melted cheese, pickles and onion rings. Pull the stack apart to see every layer, or cut it in half.',
};

const TOP = [[0, 0], [5.2, 0], [5.6, 0.8], [5.6, 2.4], [4.9, 4], [3.2, 5.2], [1.5, 5.7], [0, 5.8]];
const yAt = (r) => { for (let i = TOP.length - 1; i > 0; i--) { const [r1, y1] = TOP[i - 1]; const [r0, y0] = TOP[i]; if (r >= Math.min(r0, r1) && r <= Math.max(r0, r1) && r0 !== r1) return y0 + ((y1 - y0) * (r - r0)) / (r1 - r0); } return 5.8; };

export async function build(b) {
  const { G } = b;
  const nz = noise3(73);
  const layers = [];
  const layer = (name, label, info, y, fn) => {
    const m = b.moving(name, b.root, { at: [0, y, 0], label, info });
    fn(m.part);
    layers.push({ pivot: m.pivot, i: layers.length });
    return m;
  };
  const bun = (g, light) => G.paint(g, (x, y) => mixc([0.8, 0.5, 0.2], [0.93, 0.7, 0.34], light ? 0.6 : Math.min(1, y / 5)));
  layer('bun_bottom', 'Bottom bun', 'The base of the burger. A soft bun of wheat flour, with a crumb that soaks up the juices so the bottom does not go soggy. It is often toasted to make a firm surface.', 0, (p) => {
    const g = G.profile([[0, 0], [4.7, 0], [5.3, 0.5], [5.4, 1.4], [4.9, 2.2], [0, 2.3]], { seg: 32, smooth: 2 });
    bun(g, true);
    b.add(p, g, b.std('#ffffff', { rough: 0.85, double: true, name: 'bun' }));
  });
  layer('sauce', 'Sauce', 'A spoonful of sauce, here ketchup and mayonnaise. It adds sweetness, acid and fat, and helps the layers stick together.', 2.3, (p) => b.add(p, G.rcyl(4.6, 0.3, 0.12, 28), b.std('#d0442a', { rough: 0.6, name: 'sauce' }), { p: [0, 2.45, 0] }));
  layer('lettuce', 'Lettuce', 'A crisp leaf of lettuce, which is mostly water and fibre. It adds crunch and keeps the wet tomato off the bun.', 2.6, (p) => {
    const g = G.displace(G.profile([[0, 2.7], [5.2, 2.75], [6.0, 3.1], [6.2, 3.4]], { seg: 48, smooth: 2 }), (x, y, z) => Math.sin(Math.atan2(z, x) * 9) * 0.4 * (Math.hypot(x, z) / 6));
    G.paint(g, (x, y, z) => mixc([0.3, 0.62, 0.2], [0.62, 0.8, 0.3], Math.hypot(x, z) / 6.3));
    b.add(p, g, b.std('#ffffff', { rough: 0.7, double: true, name: 'lettuce' }));
  });
  layer('tomato', 'Tomato', 'Two slices of tomato. The jelly round the seeds is sour and the flesh is sweet. Tomato is a fruit, even though it is eaten like a vegetable.', 3.2, (p) => {
    for (const [x, z] of [[-2.2, 0.6], [2.4, -0.7]]) {
      b.add(p, G.rcyl(2.7, 0.45, 0.15, 24), b.std('#d83c2a', { rough: 0.55, name: 'tomato' }), { p: [x, 3.45, z] });
      b.add(p, G.merge([0, 1, 2, 3, 4].map((k) => G.sphere(0.2, 6, 4).translate(Math.cos(k * 1.26) * 1.2, 0, Math.sin(k * 1.26) * 1.2))), b.std('#f0d890', { rough: 0.6, name: 'tomato_seed' }), { p: [x, 3.69, z] });
    }
  });
  layer('patty', 'Beef patty', 'A disc of minced beef, grilled until it is brown. The dark crust forms in the Maillard reaction, as sugars and proteins react in the heat. It shrinks as the fat and water cook out.', 3.7, (p) => {
    const g = G.displace(G.rcyl(5.4, 1.5, 0.45, 32), (x, y, z) => 0.18 * nz(x * 0.9, y * 0.9, z * 0.9));
    G.paint(g, (x, y, z) => { const grill = Math.abs(Math.sin((x + z) * 1.1)) > 0.93 && y > 0 ? 0.25 : 0; return mixc([0.5 - grill, 0.28 - grill, 0.15], [0.36, 0.2, 0.12], 0.5 + nz(x, y, z) * 0.6); });
    b.add(p, g, b.std('#ffffff', { rough: 0.8, name: 'patty' }), { p: [0, 4.45, 0] });
  });
  layer('cheese', 'Cheese', 'A slice of processed cheese, which melts smoothly over the hot patty and droops at the corners. Emulsifier salts in it keep the fat and water from separating.', 5.2, (p) => {
    b.add(p, G.rbox(8.6, 0.22, 8.6, 0.05), b.std('#f2b02a', { rough: 0.6, name: 'cheese' }), { p: [0, 5.35, 0], r: [0, Math.PI / 4, 0] });
    for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2; b.add(p, G.rbox(1.9, 0.2, 1.9, 0.05), b.std('#f2b02a', { rough: 0.6, name: 'cheese' }), { p: [Math.cos(a) * 5.1, 5.0, Math.sin(a) * 5.1], r: [Math.sin(a) * 0.5, Math.PI / 4, -Math.cos(a) * 0.5] }); }
  });
  layer('pickles', 'Pickles', 'Three slices of cucumber pickled in vinegar, salt and spices. Vinegar stops bacteria growing and makes them sour and crunchy.', 5.5, (p) => b.add(p, G.merge([[-1.8, 0.4], [1.7, 1.1], [0.2, -1.8]].map(([x, z]) => G.rcyl(1.5, 0.16, 0.05, 18).translate(x, 5.7, z))), b.std('#6f9a2e', { rough: 0.6, name: 'pickle' })));
  layer('onion', 'Onion rings', 'Thin rings of raw onion. They are sharp and crisp, and they sting the eyes when cut because they give off a gas that turns to a weak acid in the tears.', 5.7, (p) => b.add(p, G.merge([[2.8, 0.55], [1.8, 0.55], [0.9, 0.5]].map(([r, w], i) => G.torus(r, 0.18, 6, 28).rotateX(Math.PI / 2).translate(0.4 * i - 0.3, 5.95 + i * 0.03, 0.3 * i))), b.std('#eadbe4', { rough: 0.6, name: 'onion' })));
  layer('bun_top', 'Top bun', 'The domed lid with sesame seeds. The shine is an egg wash, brushed on before baking, and the seeds are small seeds of the sesame plant, rich in oil.', 6.1, (p) => {
    const g = G.profile(TOP, { seg: 36, smooth: 2 });
    bun(g, false);
    b.add(p, g, b.std('#ffffff', { rough: 0.7, coat: 0.2, double: true, name: 'bun' }), { p: [0, 6.1, 0] });
    const seeds = Array.from({ length: 36 }, (_, i) => { const a = i * 2.4; const r = 0.6 + ((i * 11) % 36) * 0.125; return G.at(G.sphere(0.2, 6, 4), { p: [Math.cos(a) * r, 6.1 + yAt(r) + 0.05, Math.sin(a) * r], s: [1.2, 0.55, 0.7], r: [0, a, 0] }); });
    b.add(p, G.merge(seeds), b.std('#f2e6c0', { rough: 0.7, name: 'sesame' }));
  });
  b.clip('stack_out', layers.map(({ pivot, i }) => ({ node: pivot, move: [[0, [0, 0, 0]], [0.3, [0, 0, 0]], [1.8, [0, i * 2.4, 0]]] })));
}

const all = ['bun_bottom', 'sauce', 'lettuce', 'tomato', 'patty', 'cheese', 'pickles', 'onion', 'bun_top'].map((n) => `part_${n}`);
export const actions = [
  { id: 'stack_out', label: 'Pull the stack apart', description: 'Each layer rises above the one below, so the nine layers can be named from the bottom bun up to the top bun with its sesame seeds.', parts: all, durationSec: 1.8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the burger in half', description: 'Cuts every layer in half from top to bottom, to show how the bun, the sauce, the vegetables, the patty and the cheese are stacked.', parts: all, params: { shell: all, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
