import { atomMat, networkStand, neighbourBonds, rodGeo, stickMat } from '../../chem.mjs';

// Zigzag carbon nanotube (10,0): a graphene sheet rolled into a tube about 8 angstroms across.
export const meta = {
  grade: '9-12',
  unit: 1e-10,
  description: 'A carbon nanotube: a sheet of carbon hexagons rolled into a hollow tube. It is hundreds of times stronger than steel for its weight and carries electricity along its length. Send electrons through it or look at the hollow core.',
};

const N = 10;
const A = 2.46;
const R = (N * A) / (2 * Math.PI);
const rings = [[0, 0], [0.71, 0.5], [2.13, 0.5], [2.84, 0]];
const pts = [];
for (let p = 0; p < 4; p++) for (const [z, half] of rings) for (let i = 0; i < N; i++) {
  const a = ((i + half) / N) * Math.PI * 2;
  pts.push([Math.cos(a) * R, p * 4.26 + z, Math.sin(a) * R]);
}
pts.push(...Array.from({ length: N }, (_, i) => [Math.cos((i / N) * Math.PI * 2) * R, 4 * 4.26, Math.sin((i / N) * Math.PI * 2) * R]));
const bonds = neighbourBonds(pts, 1.5);

export async function build(b) {
  const { G } = b;
  const { at } = networkStand(b, pts, { gap: 1.0 });
  const atoms = b.part('carbon_atoms', b.root, { label: 'Carbon atoms', info: 'Carbon atoms in a honeycomb that wraps round. This one has ten hexagons round its circumference. How the sheet is rolled decides whether the tube conducts like a metal or like a semiconductor.' });
  b.add(atoms, G.merge(at.map((p) => G.at(G.sphere(0.3, 10, 8), { p }))), atomMat(b));
  const sticks = b.part('bonds', b.root, { label: 'Bonds', info: 'Each carbon is bonded to three others, as in graphite. Those strong bonds along the tube are what make a nanotube so strong.' });
  b.add(sticks, G.merge(bonds.map(([i, j]) => rodGeo(at[i], at[j], 0.08, 6))), stickMat(b));
  const y0 = Math.min(...at.map((p) => p[1]));
  const y1 = Math.max(...at.map((p) => p[1]));
  const core = b.part('hollow_core', b.root, { label: 'Hollow core', info: 'The tube is empty inside, about one nanometre wide. Water, gases and even other molecules can be pushed through it.' });
  b.add(core, G.at(G.cyl(R - 0.5, R - 0.5, y1 - y0, 24, true), { p: [0, (y0 + y1) / 2, 0] }), b.std('#7fb8ff', { alpha: 0.28, rough: 0.2, double: true, name: 'core' }));
}

export const actions = [
  { id: 'conduct', label: 'Send electrons through', description: 'Electrons race along the length of the tube. Nanotubes carry current very well and may one day wire up tiny circuits.', parts: ['part_hollow_core', 'part_carbon_atoms'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_hollow_core', params: { speed: 0.4, path: [[0, 1.5e-10, 0], [0, 18.3e-10, 0]] } }] },
  { id: 'show_core', label: 'Hollow core', description: 'Highlights the hollow space down the middle of the tube.', parts: ['part_hollow_core'], durationSec: 2, loop: false, reversible: true, effects: [{ id: 'highlight_outline', part: 'part_hollow_core' }, { id: 'label_pop', part: 'part_hollow_core' }] },
];
