import { atomMat, networkStand, neighbourBonds, rodGeo, stickMat } from '../../chem.mjs';

// Buckminsterfullerene, C60: sixty carbons on twelve pentagons and twenty hexagons, like a football.
export const meta = {
  grade: '9-12',
  unit: 1e-10,
  description: 'A buckyball, C60: sixty carbon atoms in a hollow ball of twelve pentagons and twenty hexagons, the pattern of a football. Cut it open to find the hollow inside, where an atom of another element can be trapped.',
};

const PHI = (1 + Math.sqrt(5)) / 2;
const base = [[0, 1, 3 * PHI], [1, 2 + PHI, 2 * PHI], [PHI, 2, 2 * PHI + 1]];
const pts = [];
const add = (p) => { if (!pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-6)) pts.push(p); };
for (const [a, bb, c] of base) for (const sa of [1, -1]) for (const sb of [1, -1]) for (const sc of [1, -1]) {
  const p = [a * sa, bb * sb, c * sc];
  add(p); add([p[1], p[2], p[0]]); add([p[2], p[0], p[1]]);
}
const K = 0.71;
const P = pts.map((p) => p.map((v) => v * K));
const bonds = neighbourBonds(P, 1.55);

export async function build(b) {
  const { G } = b;
  const { at } = networkStand(b, P, { gap: 1.2 });
  const cy = (Math.max(...at.map((p) => p[1])) + Math.min(...at.map((p) => p[1]))) / 2;
  const spin = b.group('pivot_ball', b.root, { p: [0, cy, 0] });
  const rel = at.map((p) => [p[0], p[1] - cy, p[2]]);
  const atoms = b.part('carbon_atoms', spin, { label: 'Carbon atoms', info: 'Sixty carbons. Each is bonded to three others, in a pentagon and two hexagons, which curls the sheet into a ball.' });
  b.add(atoms, G.merge(rel.map((p) => G.at(G.sphere(0.36, 12, 8), { p }))), atomMat(b));
  const sticks = b.part('bonds', spin, { label: 'Bonds', info: 'Ninety bonds. The twelve pentagons are what make the sheet curve. A flat sheet of hexagons only, like graphite, would not close.' });
  b.add(sticks, G.merge(bonds.map(([i, j]) => rodGeo(rel[i], rel[j], 0.09, 6))), stickMat(b));
  const shell = b.part('cage_surface', spin, { label: 'Cage surface', info: 'The outside of the ball. The cage is about seven angstroms across, and the inside is hollow.' });
  b.add(shell, G.sphere(3.75, 28, 18), b.std('#7fb8ff', { alpha: 0.2, rough: 0.2, double: true, name: 'cage' }));
  const inner = b.moving('trapped_atom', spin, { at: [0, 0, 0], label: 'Trapped atom', info: 'Atoms of other elements can be shut inside a fullerene. The cage protects them, which is being studied for carrying medicines and for storing hydrogen.' });
  b.add(inner.part, G.sphere(0.9, 18, 12), b.std('#3b73d1', { emissive: '#1f4fb0', rough: 0.3, coat: 0.5, name: 'trapped' }));
  b.clip('spin', [{ node: spin, rotate: Array.from({ length: 13 }, (_, k) => [(k / 12) * 8, [0, (k / 12) * Math.PI * 2, 0]]) }]);
  b.clip('rattle', [{ node: inner.pivot, move: [[0, [0, 0, 0]], [0.5, [1.2, 0.6, -0.8]], [1, [-1.0, -0.8, 0.8]], [1.5, [0.4, 1.1, 0.9]], [2, [0, 0, 0]]] }]);
}

const shell = ['part_cage_surface', 'part_carbon_atoms', 'part_bonds'];
export const actions = [
  { id: 'spin', label: 'Turn the ball', description: 'The ball turns so all twelve pentagons and twenty hexagons pass in front of you.', parts: ['part_carbon_atoms', 'part_bonds'], durationSec: 8, loop: true, reversible: true },
  { id: 'rattle', label: 'Rattle the trapped atom', description: 'The atom inside bounces around the hollow centre of the cage.', parts: ['part_trapped_atom'], durationSec: 2, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the ball in half so the hollow inside and the atom caught in it are visible.', parts: [...shell, 'part_trapped_atom'], params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
