import { ELEMENTS, buildMolecule, rodGeo } from '../../chem.mjs';

// Water molecule, one unit is an angstrom. The bond angle is 104.5 degrees, which makes the molecule bent and polar.
export const meta = {
  grade: '6-8',
  unit: 1e-10,
  description: 'A water molecule: one oxygen and two hydrogens at 104.5 degrees. See the lone pairs and shared electrons, the partly charged ends, and how the hydrogens of one molecule reach for the oxygen of its neighbours.',
};

const OH = 0.9572;
const HALF = (104.5 / 2) * (Math.PI / 180);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const hx = OH * Math.sin(HALF);
  const hy = -OH * Math.cos(HALF);
  const m = buildMolecule(b, {
    atoms: [['O', 0, 0, 0], ['H', hx, hy, 0], ['H', -hx, hy, 0]],
    bonds: [[0, 1], [0, 2]],
    names: ['oxygen', 'hydrogen_1', 'hydrogen_2'],
    labels: ['Oxygen atom', 'Hydrogen atom 1', 'Hydrogen atom 2'],
    infos: { O: 'Oxygen pulls the shared electrons towards itself, so this end of the molecule is slightly negative.', H: 'Hydrogen shares its electron with oxygen but holds it loosely, so this end is slightly positive.' },
  });
  const { at } = m;
  const O = at[0];

  // Bonding electron pairs and the two lone pairs sitting on the far side of the oxygen.
  const shared = b.part('shared_electrons', root, { label: 'Shared electrons', info: 'Each O-H bond is a pair of electrons shared by the two atoms, drawn here as small blue dots on the bonds. They sit closer to the oxygen.' });
  for (const k of [1, 2]) {
    const p = at[k];
    b.add(shared, G.sphere(0.1, 14, 10), b.std('#4a8cff', { emissive: '#2a60d0', rough: 0.3, name: 'electron' }), { p: [O[0] + (p[0] - O[0]) * 0.38, O[1] + (p[1] - O[1]) * 0.38, 0.0] });
  }
  const lone = b.part('lone_pairs', root, { label: 'Lone pairs', info: 'Two pairs of electrons on the oxygen that are not shared. They repel the bonds and push the hydrogens together, which is why the molecule is bent and not straight.' });
  for (const s of [-1, 1]) b.add(lone, G.blob(0.36, { seed: 4, amp: 0.04, ws: 18, hs: 12, squash: [0.75, 1.15, 0.75] }), b.std('#6aa8ff', { alpha: 0.55, rough: 0.2, double: true, name: 'lone_pair' }), { p: [O[0], O[1] + 0.62, O[2] + s * 0.5], r: [s * 0.5, 0, 0] });

  // Partial charges as text.
  const ch = b.part('partial_charges', root, { label: 'Partial charges', info: 'The oxygen end is slightly negative and the hydrogen end is slightly positive. Water is polar, so it sticks to itself and dissolves salt and sugar.' });
  b.add(ch, G.text('-', { size: 0.9, depth: 0.08, weight: 0.13 }), b.std('#d6453d', { emissive: '#a02820', rough: 0.5, name: 'minus' }), { p: [O[0], O[1] + 1.15, 0.3] });
  for (const k of [1, 2]) b.add(ch, G.text('+', { size: 0.8, depth: 0.08, weight: 0.13 }), b.std('#3b73d1', { emissive: '#1f4fb0', rough: 0.5, name: 'plus' }), { p: [at[k][0] + (k === 1 ? 0.65 : -0.65), at[k][1] - 0.75, 0.3] });

  // Neighbour molecule that a hydrogen bond reaches, hidden until asked for.
  const pv = b.group('pivot_hbond', root, { p: [at[1][0], at[1][1], 0], s: 0.001 });
  const hb = b.part('hydrogen_bond', pv, { label: 'Hydrogen bond', info: 'A weak attraction between a hydrogen of one molecule and the oxygen of the next. It is about twenty times weaker than a covalent bond, but there are billions of them, and they give water its high boiling point and surface tension.' });
  const dir = [(at[1][0] - O[0]) / OH, (at[1][1] - O[1]) / OH, 0];
  const nO = [at[1][0] + dir[0] * 1.8, at[1][1] + dir[1] * 1.8, 0];
  const ang = Math.atan2(dir[1], dir[0]);
  const nH = [-1, 1].map((s) => [nO[0] + Math.cos(ang + Math.PI + s * HALF) * OH, nO[1] + Math.sin(ang + Math.PI + s * HALF) * OH, 0]);
  const rel = (p) => [p[0] - at[1][0], p[1] - at[1][1], p[2]];
  b.add(hb, G.sphere(ELEMENTS.O.r, 28, 18), b.std(ELEMENTS.O.color, { rough: 0.3, coat: 0.6, name: 'atom_O' }), { p: rel(nO) });
  for (const h of nH) {
    b.add(hb, G.sphere(ELEMENTS.H.r, 24, 16), b.std(ELEMENTS.H.color, { rough: 0.3, coat: 0.6, name: 'atom_H' }), { p: rel(h) });
    b.add(hb, rodGeo(rel(nO), rel(h), 0.1), b.std('#b9bec6', { rough: 0.35, metal: 0.4, name: 'bond' }));
  }
  const dots = [];
  for (let i = 0; i < 6; i++) {
    const t0 = 1.8 * (i / 6 + 0.02);
    const t1 = 1.8 * (i / 6 + 0.1);
    dots.push(rodGeo([dir[0] * t0, dir[1] * t0, 0], [dir[0] * t1, dir[1] * t1, 0], 0.03, 6));
  }
  b.add(hb, G.merge(dots), b.std('#f2cf2e', { emissive: '#c09a10', rough: 0.5, name: 'hbond' }));

  b.clip('hydrogen_bonds', [{ node: pv, scale: [[0, [0.001, 0.001, 0.001]], [0.9, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'vibrate', label: 'Vibrate', description: 'The two hydrogens swing back and forth along their bonds. A water molecule is never still.', parts: ['part_hydrogen_1', 'part_hydrogen_2', 'part_bonds'], durationSec: 0.6, loop: true, reversible: true },
  { id: 'show_cloud', label: 'Electron cloud', description: 'A translucent shell grows round the atoms to show the space the electrons fill. It is fatter at the oxygen end.', parts: ['part_electron_cloud'], durationSec: 0.8, loop: false, reversible: true },
  { id: 'hydrogen_bonds', label: 'Hydrogen bond', description: 'A second molecule appears and its oxygen is held by one of our hydrogens with a dotted hydrogen bond.', parts: ['part_hydrogen_bond', 'part_hydrogen_1'], durationSec: 0.9, loop: false, reversible: true },
  { id: 'polarity', label: 'Show polarity', description: 'Pulses the oxygen end, which is slightly negative, and the hydrogen ends, which are slightly positive.', parts: ['part_partial_charges', 'part_oxygen', 'part_hydrogen_1', 'part_hydrogen_2'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_partial_charges' }, { id: 'label_pop', part: 'part_oxygen' }] },
];
