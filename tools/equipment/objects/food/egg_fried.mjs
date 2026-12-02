
// A fried egg in a black frying pan, one unit is a centimetre: a pan 25 cm wide with a 17 cm handle, an egg 11 cm across. The egg
// is one moving part so it can be tossed and flipped.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A fried egg in a frying pan, with a glossy white, a bright orange yolk and a crisp brown edge, in a black pan with a wooden handle. Flip the egg over, or cut it through to see how thick the white and the yolk are.',
};

const outline = (k, n = 28) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; const r = 5.5 * k * (1 + 0.1 * Math.sin(a * 3 + 0.5) + 0.06 * Math.sin(a * 5 + 1.7) + 0.04 * Math.cos(a * 2)); return [Math.cos(a) * r, Math.sin(a) * r]; });

export async function build(b) {
  const { G } = b;
  const pan = b.part('pan', b.root, { label: 'Frying pan', info: 'A shallow iron or steel pan with a long wooden handle. The wide flat base spreads the heat, and the wooden handle stays cool enough to hold.', fixed: true });
  b.add(pan, G.profile([[0, 0], [10, 0], [10.4, 0.3], [12.3, 3.5], [12.8, 4.0], [12.4, 4.1], [10.1, 0.9], [0, 0.9]], { seg: 40, smooth: 2 }), b.std('#2a2d31', { metal: 0.4, rough: 0.55, double: true, name: 'pan_iron' }));
  b.add(pan, G.cyl(0.6, 0.6, 5, 10).rotateZ(Math.PI / 2).translate(14.6, 3.7, 0), b.std('#2a2d31', { metal: 0.4, rough: 0.55, name: 'pan_iron' }));
  b.add(pan, G.cyl(1.3, 1.2, 14, 14).rotateZ(Math.PI / 2).translate(24, 3.9, 0), 'woodDark');
  const oil = b.part('oil', b.root, { label: 'Oil film', info: 'A spoon of oil, or a knob of butter, that covers the pan. It carries heat into the egg, stops it sticking and makes the edge crisp. It spits when the water in the egg meets it.' });
  b.add(oil, G.cyl(8.6, 8.6, 0.06, 36), b.std('#d9b24a', { alpha: 0.5, rough: 0.35, double: true, name: 'oil' }), { p: [0, 0.95, 0] });

  const egg = b.moving('egg', b.root, { at: [0, 1.2, 0], label: 'Egg', info: 'The whole fried egg, which can be lifted and flipped with a spatula, with the yolk side up or down.' });
  const edge = b.part('crisp_edge', egg.part, { label: 'Crisp edge', info: 'Where the thin white meets the hot oil, it cooks quickly and puffs into a lacy brown edge. The brown colour is from the Maillard reaction, and it is crunchy.' });
  b.add(edge, G.extrudeB(outline(1.07), 0.2, { bevel: 0.06 }).rotateX(Math.PI / 2), b.std('#cf9a52', { rough: 0.75, name: 'egg_edge' }), { p: [0, 1.0, 0] });
  const white = b.part('egg_white', egg.part, { label: 'White', info: 'The white, called albumen, is 90 per cent water and 10 per cent protein. In the heat the proteins unfold and stick together, so it turns from clear and runny to white and firm.' });
  const wg = G.extrudeB(outline(1), 0.55, { bevel: 0.2 }).rotateX(Math.PI / 2);
  b.add(white, wg, b.std('#fbf9f1', { rough: 0.45, coat: 0.2, name: 'egg_white' }), { p: [0, 1.4, 0] });
  b.add(white, G.merge([[3.2, 2.4, 0.9], [-3.4, -1.2, 0.7], [1.2, -3.6, 0.6]].map(([x, z, r]) => G.at(G.blob(r, { seed: 5, amp: 0.05, ws: 10, hs: 8, squash: [1, 0.3, 1] }), { p: [x, 1.85, z] }))), b.std('#fffef8', { rough: 0.45, coat: 0.2, name: 'egg_white' }));
  const yolk = b.part('yolk', egg.part, { label: 'Yolk', info: 'The yolk holds the fat, most of the vitamins and the food for a chick, in a thin skin. It is orange from pigments in the hen\'s food. It sets later than the white, which is why a fried egg can have a runny yolk and a firm white.' });
  b.add(yolk, G.blob(1, { seed: 2, amp: 0.02, ws: 20, hs: 14, squash: [2.1, 1.25, 2.1] }), b.std('#f2a216', { rough: 0.5, coat: 0.25, name: 'yolk' }), { p: [-0.3, 2.0, 0.2] });

  b.clip('flip', [{ node: egg.pivot, move: [[0, [0, 0, 0]], [0.7, [0, 7, 0]], [1.4, [0, 0, 0]]], rotate: [[0, [0, 0, 0]], [0.7, [Math.PI, 0, 0]], [1.4, [Math.PI * 2, 0, 0]]] }]);
}

const shell = ['part_egg_white', 'part_yolk', 'part_crisp_edge'];
export const actions = [
  { id: 'flip', label: 'Flip the egg', description: 'The egg jumps up from the pan, turns right over in the air, and lands again, as when a cook flips an egg to cook the top.', parts: ['part_egg', 'part_yolk', 'part_egg_white'], durationSec: 1.4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the egg through', description: 'Cuts the egg in half through the yolk to show the thin white, the thick domed yolk and the crisp edge.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
