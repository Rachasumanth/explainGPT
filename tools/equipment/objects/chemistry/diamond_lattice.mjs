import { atomMat, networkStand, rodGeo, stickMat } from '../../chem.mjs';

// Diamond: every carbon is bonded to four others in a tetrahedron, in a repeating cubic cell 3.57 angstroms wide.
export const meta = {
  grade: '9-12',
  unit: 1e-10,
  description: 'A block of diamond lattice, two unit cells on a side. Every carbon is joined to four neighbours at the corners of a tetrahedron, in all directions, which makes diamond the hardest natural material. Outline a unit cell or light up one carbon with its four neighbours.',
};

const A = 3.567;
const pts = [];
const fcc = [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]];
for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) for (let k = 0; k <= 2; k++) {
  for (const f of fcc) for (const o of [[0, 0, 0], [0.25, 0.25, 0.25]]) {
    const p = [i + f[0] + o[0], j + f[1] + o[1], k + f[2] + o[2]].map((v) => v * A);
    if (p.every((v) => v <= 2 * A + 1e-6) && !pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 0.1)) pts.push(p);
  }
}
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1.6;
// Cutting a block out of the crystal leaves a few atoms with no neighbour inside it, so they are left out.
const kept = pts.filter((p) => pts.some((q) => q !== p && near(p, q)));
pts.length = 0;
pts.push(...kept);
const bonds = [];
for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (near(pts[i], pts[j])) bonds.push([i, j]);

export async function build(b) {
  const { G } = b;
  const { at } = networkStand(b, pts);
  const centre = pts.reduce((best, p, i) => (Math.hypot(p[0] - A, p[1] - A, p[2] - A) < Math.hypot(pts[best][0] - A, pts[best][1] - A, pts[best][2] - A) ? i : best), 0);
  const nb = new Set([centre, ...bonds.filter(([i, j]) => i === centre || j === centre).flat()]);
  const atoms = b.part('carbon_atoms', b.root, { label: 'Carbon atoms', info: 'Carbon atoms, each bonded to four others. In diamond the atoms are held in a rigid three-dimensional network with no free electrons, so it is very hard and does not conduct electricity.' });
  b.add(atoms, G.merge(at.filter((_, i) => !nb.has(i)).map((p) => G.at(G.sphere(0.34, 12, 8), { p }))), atomMat(b));
  const sticks = b.part('bonds', b.root, { label: 'Covalent bonds', info: 'Every stick is a strong covalent bond, a pair of shared electrons. Each atom has four, pointing to the corners of a tetrahedron, 109.5 degrees apart.' });
  b.add(sticks, G.merge(bonds.filter(([i, j]) => !(nb.has(i) && nb.has(j) && (i === centre || j === centre))).map(([i, j]) => rodGeo(at[i], at[j], 0.09, 6))), stickMat(b));
  const four = b.part('one_carbon_and_neighbours', b.root, { label: 'One carbon and its four neighbours', info: 'A single carbon with the four atoms it is bonded to. They form a small tetrahedron, and this unit repeats through the whole crystal.' });
  b.add(four, G.merge([...nb].map((i) => G.at(G.sphere(i === centre ? 0.42 : 0.34, 12, 8), { p: at[i] }))), b.std('#ffd24a', { emissive: '#e0a010', rough: 0.3, name: 'gold_atom' }));
  b.add(four, G.merge(bonds.filter(([i, j]) => i === centre || j === centre).map(([i, j]) => rodGeo(at[i], at[j], 0.12, 6))), b.std('#ffd24a', { emissive: '#e0a010', rough: 0.3, name: 'gold_bond' }));

  const cellPv = b.group('pivot_cell', b.root, { p: [0, 0, 0], s: 0.001 });
  const cell = b.part('unit_cell', cellPv, { label: 'Unit cell', info: 'The cube that repeats. Diamond has eight carbons in each cell and the cell is 3.57 angstroms wide, about a third of a billionth of a metre.' });
  const corner = (x, y, z) => [at[0][0] - pts[0][0] + x * A, at[0][1] - pts[0][1] + y * A, at[0][2] - pts[0][2] + z * A];
  const edges = [];
  for (const [x, y, z] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1]]) for (const [dx, dy, dz] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) if (x + dx <= 1 && y + dy <= 1 && z + dz <= 1 && (x === 0 || dx === 0) && (y === 0 || dy === 0) && (z === 0 || dz === 0)) edges.push(rodGeo(corner(x, y, z), corner(x + dx, y + dy, z + dz), 0.07, 6));
  b.add(cell, G.merge(edges), b.std('#ffd24a', { emissive: '#e0a010', rough: 0.5, name: 'cell_edge' }));
  b.clip('show_unit_cell', [{ node: cellPv, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'show_unit_cell', label: 'Unit cell', description: 'A gold cube outlines one unit cell, the smallest block of atoms that repeats to build the crystal.', parts: ['part_unit_cell'], durationSec: 0.8, loop: false, reversible: true },
  { id: 'show_tetrahedron', label: 'Four neighbours', description: 'One carbon and the four atoms it is bonded to glow. They sit at the corners of a tetrahedron, the shape that repeats all through diamond.', parts: ['part_one_carbon_and_neighbours'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_one_carbon_and_neighbours' }] },
];
