// A new HB pencil lying on its side, one unit is a centimetre: 18 cm long and 0.7 cm across the flats. It is written standing up and then laid down.
// A real pencil has a core of 2 mm.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A yellow hexagonal pencil with a sharpened tip, a graphite core all the way along, a metal band and a pink eraser. Roll it, light up the graphite core, or cut it along its length.',
};

export async function build(b) {
  const { G } = b;
  const spin = b.group('pivot_spin', b.root, { p: [0, 0.465, 0] });
  const lay = b.group('', spin, { p: [-9, 0, 0], r: [0, 0, -Math.PI / 2] });
  const body = b.part('body', lay, { label: 'Wood body', info: 'A hexagonal barrel of cedar or similar soft wood, painted yellow. The six flat sides stop it rolling off a desk and give fingers a grip. The wood is cut in two halves, with a groove for the core, and glued back together.' });
  b.add(body, G.prism(6, 0.4, 13.1), b.std('#f0c21c', { rough: 0.55, name: 'pencil_paint' }), { p: [0, 9.15, 0] });
  b.add(body, G.text('HB 2', { size: 0.34, depth: 0.03, weight: 0.06 }).rotateZ(Math.PI / 2).rotateY(-Math.PI / 2), b.std('#2a2a2e', { rough: 0.6, name: 'print' }), { p: [-0.35, 9.5, 0] });
  const tip = b.part('sharpened_wood', lay, { label: 'Sharpened wood', info: 'The cone of bare wood left by the sharpener. A blade cuts away the wood and a little of the core, to leave the point. The pale colour is the real wood under the paint.' });
  b.add(tip, G.profile([[0.34, 15.7], [0.2, 16.9], [0.1, 17.5]], { seg: 20 }), b.std('#e8c288', { rough: 0.8, name: 'wood' }));
  const core = b.part('graphite', lay, { label: 'Graphite core', info: 'The writing part: graphite, a soft grey form of carbon, mixed with clay and baked. The more clay, the harder the pencil: H is hard and B is soft and dark. Graphite is made of flat layers that slide off on to the paper as you write.' });
  b.add(core, G.cyl(0.14, 0.14, 15.4, 12), b.std('#3a3d44', { rough: 0.6, name: 'graphite' }), { p: [0, 9.7, 0] });
  b.add(core, G.profile([[0.14, 17.2], [0.05, 17.62], [0, 17.7]], { seg: 12 }), b.std('#3a3d44', { rough: 0.6, name: 'graphite' }));
  const fe = b.part('ferrule', lay, { label: 'Metal band (ferrule)', info: 'A band of thin aluminium that holds the eraser on. The ridges are pressed in to grip it.' });
  b.add(fe, G.cyl(0.42, 0.42, 1.1, 16), b.std('#c4c9d0', { metal: 0.8, rough: 0.45, name: 'ferrule' }), { p: [0, 2.15, 0] });
  b.add(fe, G.merge([1.8, 2.15, 2.5].map((y) => G.torus(0.42, 0.04, 5, 16).rotateX(Math.PI / 2).translate(0, y - 0.0, 0))), b.std('#a4a9b0', { metal: 0.8, rough: 0.55, name: 'ferrule_ridge' }));
  const er = b.part('eraser', lay, { label: 'Eraser', info: 'A plug of soft rubber mixed with fine grit. Rubbing it on paper lifts the graphite off as a crumb, which is why the rubbings are crumbly. Real eraser rubber is synthetic.' });
  b.add(er, G.profile([[0, 0], [0.28, 0.02], [0.36, 0.2], [0.36, 1.6], [0.0, 1.6]], { seg: 16, smooth: 1 }), b.std('#e8888c', { rough: 0.9, name: 'eraser' }));
  b.clip('roll', [{ node: spin, rotate: [[0, [0, 0, 0]], [1.2, [Math.PI, 0, 0]], [2.4, [Math.PI * 2, 0, 0]]] }]);
}

const shell = ['part_body', 'part_sharpened_wood'];
export const actions = [
  { id: 'roll', label: 'Roll the pencil', description: 'The pencil turns one full turn about its length, to show that it has six flat sides, the print on one of them and the round eraser.', parts: ['part_body', 'part_eraser'], durationSec: 2.4, loop: true, reversible: true },
  { id: 'show_core', label: 'Light up the core', description: 'The graphite core glows. It runs the whole length of the pencil inside the wood, from the eraser end to the tip.', parts: ['part_graphite'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_graphite' }] },
  { id: 'cutaway', label: 'Cut the pencil along its length', description: 'Cuts the wood in half along the length to show the thin graphite core in the middle.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
