import { noise3 } from '../../kit.mjs';
import { mix, pivotAt } from '../../anatomy.mjs';
import { addChloroplast, bladeGeo, veinsGeo } from '../../plantparts.mjs';

// Photosynthesis shown on a leaf, one unit is a centimetre. Sun on the left, carbon dioxide and water going in, oxygen and
// glucose coming out, and a chloroplast enlarged on the right where it all happens.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A leaf in sunlight with the things that go in (light, carbon dioxide, water) and the things that come out (oxygen, glucose), the chemical equation, and an enlarged chloroplast. Shine the light, bring in the gas, pull up the water and make the sugar.',
};

const atom = (b, parent, at, r, color) => b.add(parent, b.G.sphere(r, 12, 9), b.std(color, { rough: 0.35, coat: 0.4, name: 'atom' }), { p: at });

export async function build(b) {
  const { G } = b;
  const nz = noise3(29);
  const root = b.root;
  const base = b.part('base', root, { label: 'Base', info: 'A plate that holds the model.', fixed: true });
  b.add(base, G.rbox(66, 1.6, 22, 0.6, 2), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 0.8, 0] });

  const sun = b.part('sun', root, { label: 'Sun', info: 'The source of the energy. Plants use only a small part of the sunlight, mostly the red and blue, and store it in sugar.' });
  b.add(sun, G.sphere(4.2, 24, 16), b.std('#ffd24a', { emissive: '#ffb21a', rough: 0.6, name: 'sun' }), { p: [-26, 36, -3] });
  const rays = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; rays.push(G.at(G.cone(0.7, 3, 6), { p: [-26 + Math.cos(a) * 6.4, 36 + Math.sin(a) * 6.4, -3], r: [0, 0, a - Math.PI / 2] })); }
  b.add(sun, G.merge(rays), b.std('#ffd24a', { emissive: '#ffb21a', rough: 0.6, name: 'sun' }));

  // Stem and leaf
  const stem = b.part('stem', root, { label: 'Stem', info: 'Carries water and minerals up from the roots in tubes called xylem, and carries the sugar made in the leaves down in tubes called phloem.' });
  b.add(stem, G.sweep([[-2, 1.6, 0], [-1.6, 8, 0], [-0.4, 14, 0.4], [0.8, 19, 0.6]], 0.8, { seg: 12, radial: 10 }), b.std('#7a5a36', { rough: 0.8, name: 'stem' }));
  const tilt = b.group('', root, { p: [0.8, 19, 0.6], r: [0.5, -0.5, -0.2] });
  const leaf = b.part('leaf', tilt, { label: 'Leaf', info: 'A solar panel that makes food. It is thin and flat to catch light, has pores to let gases in and out and veins to bring water in and take sugar away.' });
  const bg = bladeGeo(G, 24, 12, 0.3, { belly: 0.45 });
  G.paint(bg, (x, y, z) => mix([0.2, 0.55, 0.2], [0.13, 0.42, 0.17], 0.5 + 0.5 * nz(x * 0.3, y * 2, z * 0.3)));
  b.add(leaf, bg, b.std('#ffffff', { rough: 0.45, coat: 0.25, double: true, name: 'blade' }));
  b.add(leaf, veinsGeo(G, 24, 12, 0.3, 9), b.std('#9bd682', { rough: 0.45, name: 'vein' }));

  // Molecules
  const co2 = pivotAt(b, root, 'co2', [-6, 8, 6]);
  const co2p = b.part('carbon_dioxide', co2.inner, { label: 'Carbon dioxide', info: 'A gas in the air, only 0.04 percent of it. Each molecule has one carbon atom and two oxygen atoms. It enters the leaf through the pores and is the source of the carbon in the sugar.' });
  [[-8, 9, 6], [-11, 13, 8], [-4, 6, 8], [-13, 7, 4], [-6, 12, 3]].forEach(([x, y, z]) => { atom(b, co2p, [x, y, z], 0.95, '#4a4a52'); atom(b, co2p, [x - 1.7, y, z], 0.8, '#d6453d'); atom(b, co2p, [x + 1.7, y, z], 0.8, '#d6453d'); });
  const o2 = pivotAt(b, root, 'o2', [14, 12, 6]);
  const o2p = b.part('oxygen', o2.inner, { label: 'Oxygen', info: 'The waste gas of photosynthesis, and the gas we breathe. Plants give off oxygen through their leaf pores. Almost all the oxygen in the air was made this way.' });
  [[12, 11, 7], [16, 9, 6], [19, 13, 8], [14, 6, 8], [10, 15, 5]].forEach(([x, y, z]) => { atom(b, o2p, [x - 0.8, y, z], 0.85, '#d6453d'); atom(b, o2p, [x + 0.8, y, z], 0.85, '#d6453d'); });
  const water = pivotAt(b, root, 'water', [-2, 8, 0]);
  const wp = b.part('water', water.inner, { label: 'Water', info: 'Taken up by the roots and lifted all the way to the leaves, where each molecule is split to release its hydrogen and oxygen.' });
  [[-2.4, 4, 1.4], [-1.8, 7, 1.4], [-1.2, 10, 1.4], [-0.6, 13, 1.6], [0.2, 16, 1.8]].forEach(([x, y, z]) => { atom(b, wp, [x, y, z], 0.9, '#3a86d6'); atom(b, wp, [x + 0.75, y + 0.55, z], 0.5, '#e8f0ff'); atom(b, wp, [x - 0.75, y + 0.55, z], 0.5, '#e8f0ff'); });
  const glu = pivotAt(b, root, 'glucose', [20, 30, 0]);
  const gp = b.part('glucose', glu.inner, { label: 'Glucose', info: 'The sugar the leaf makes, C6H12O6. A ring of six carbon atoms with hydrogen and oxygen on it. The plant uses it for energy and builds starch, cellulose and everything else from it.' });
  const ring = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ring.push([20 + Math.cos(a) * 2.1, 30 + Math.sin(a) * 2.1, 0]); }
  b.add(gp, G.torus(2.1, 0.22, 6, 6), b.std('#d9d9e0', { rough: 0.5, name: 'ring' }), { p: [20, 30, 0], r: [0, 0, Math.PI / 6] });
  ring.forEach(([x, y, z], i) => { atom(b, gp, [x, y, z], i === 5 ? 0.8 : 0.6, i === 5 ? '#d6453d' : '#4a4a52'); const a = (i / 6) * Math.PI * 2; atom(b, gp, [x + Math.cos(a) * 1.3, y + Math.sin(a) * 1.3, 0], 0.5, '#d6453d'); });
  b.place(glu.pivot, { p: [20, 30, 0], s: 0.001 });

  // Chloroplast, enlarged
  const chl = b.part('chloroplast', root, { label: 'Chloroplast', info: 'The green structure inside a leaf cell, about the size of a bacterium. Stacks of discs, the grana, hold the chlorophyll and trap the light. The sugar is built in the fluid round them, the stroma.' });
  addChloroplast(b, chl, [27, 12, 4], 5, [0.2, 0.3, 0.1]);
  b.text(chl, 'CHLOROPHYLL', { size: 1.2, depth: 0.2, p: [27, 3.6, 8], mat: 'white' });

  const eq = b.part('equation', root, { label: 'Equation', info: 'Six carbon dioxide plus six water, with light, make one glucose and six oxygen.' });
  b.add(eq, G.rbox(50, 0.7, 5, 0.2, 1), b.std('#1f2a36', { rough: 0.6, name: 'board' }), { p: [-4, 2.0, 9.5], r: [-0.55, 0, 0] });
  b.text(eq, '6CO2 + 6H2O > C6H12O6 + 6O2', { size: 1.9, depth: 0.2, p: [-4, 2.55, 9.2], r: [-0.55, 0, 0], mat: 'white' });

  const O = [0, 0, 0];
  b.clip('gas_exchange', [
    { node: co2.pivot, move: [[0, [-3, 0, 0]], [1.6, O], [3.2, [9, 3, 0]]], scale: [[0, [1, 1, 1]], [2.6, [1, 1, 1]], [3.2, [0.001, 0.001, 0.001]]] },
    { node: o2.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.8, [0.001, 0.001, 0.001]], [2.1, [1, 1, 1]], [3.2, [1, 1, 1]]], move: [[0, [-8, -4, 0]], [1.8, [-8, -4, 0]], [3.2, [4, 2, 0]]] },
  ]);
  b.clip('make_glucose', [{ node: glu.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.2, [1, 1, 1]], [3, [1, 1, 1]]], move: [[0, [-6, -10, 0]], [1.2, [-6, -10, 0]], [3, [6, 6, 0]]] }]);
}

const cm = (pts) => pts.map(([x, y, z = 0]) => [x * 0.01, y * 0.01, z * 0.01]);
const WATER = cm([[-2, 2], [-1.8, 8], [-0.4, 14], [0.8, 19], [4, 24], [8, 28]]);

export const actions = [
  { id: 'light', label: 'Shine light', description: 'Rays of sunlight fall on the leaf and the chlorophyll in the chloroplasts catches their energy.', parts: ['part_sun', 'part_leaf'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'light_ray', part: 'part_sun' }, { id: 'glow_pulse', part: 'part_chloroplast' }] },
  { id: 'gas_exchange', label: 'Gas exchange', description: 'Carbon dioxide drifts in through the pores of the leaf and oxygen is released into the air.', parts: ['part_carbon_dioxide', 'part_oxygen'], durationSec: 3.2, loop: false, reversible: true },
  { id: 'water_up', label: 'Water up the stem', description: 'Dots rise through the stem and spread into the leaf: the water that the roots have taken up.', parts: ['part_water', 'part_stem'], durationSec: 2.4, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_stem', params: { path: WATER, speed: 0.09 } }] },
  { id: 'make_glucose', label: 'Make glucose', description: 'A sugar molecule forms and leaves the leaf. The plant stores the energy of the sunlight in it.', parts: ['part_glucose', 'part_chloroplast'], durationSec: 3, loop: false, reversible: true },
];
