import { ELEMENTS, rodGeo } from '../../chem.mjs';

// Sodium chloride crystal, four ions on a side, one unit is an angstrom. Every sodium has six chlorides round it and
// every chloride has six sodiums. Push one layer sideways and like charges meet, which is why salt crystals snap.
export const meta = {
  grade: '9-12',
  unit: 1e-10,
  description: 'A small block of table salt: sodium ions (purple) and chloride ions (green) in a cubic lattice. Cut it open to see the ions inside, outline one unit cell, or slide the top layer and watch like charges push the crystal apart.',
};

const D = 2.82;
const N = 4;
const Y0 = 2.0;
const RNA = 0.85;
const RCL = 1.22;
const P = (i, j, k) => [(i - (N - 1) / 2) * D, Y0 + j * D, (k - (N - 1) / 2) * D];
const isNa = (i, j, k) => (i + j + k) % 2 === 1;
const inner = (i, j, k) => i >= 1 && i <= 2 && k >= 1 && k <= 2 && j >= 1 && j <= 2;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Base', info: 'A plate that holds the model. A real crystal is made of billions of ions in every direction.', fixed: true });
  b.add(base, G.rbox(13.5, 0.5, 13.5, 0.12), 'iron', { p: [0, 0.25, 0] });

  const sph = (na) => G.sphere(na ? RNA : RCL, 18, 12);
  const mats = { na: b.std(ELEMENTS.Na.color, { rough: 0.3, coat: 0.6, name: 'sodium_ion' }), cl: b.std(ELEMENTS.Cl.color, { rough: 0.3, coat: 0.6, name: 'chloride_ion' }) };
  const stick = b.std('#c8ccd2', { rough: 0.4, metal: 0.4, name: 'ionic_bond' });

  const outerNa = b.part('outer_sodium', root, { label: 'Sodium ions on the surface', info: 'Sodium has given away one electron, so each ion is positive (Na+) and small. The ones on the surface have fewer neighbours than the ones inside.' });
  const outerCl = b.part('outer_chloride', root, { label: 'Chloride ions on the surface', info: 'Chlorine has taken one electron, so each ion is negative (Cl-) and larger than a sodium ion.' });
  const innerIons = b.part('inner_ions', root, { label: 'Ions inside the crystal', info: 'The ions in the middle have all six neighbours. Each sodium sits between six chlorides and each chloride between six sodiums, which is called six-fold coordination.' });
  const top = b.moving('top_layer', root, { at: [0, P(0, 3, 0)[1], 0], label: 'Top layer', info: 'The top layer of sixteen ions. It can slide sideways over the layer below.' });

  const bonds = { outer: [], inner: [], joint: [] };
  const groups = { na: { outer: [], inner: [], top: [] }, cl: { outer: [], inner: [], top: [] } };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
    const key = isNa(i, j, k) ? 'na' : 'cl';
    const g = G.at(sph(key === 'na'), { p: P(i, j, k) });
    (j === 3 ? groups[key].top : inner(i, j, k) ? groups[key].inner : groups[key].outer).push(g);
    for (const [di, dj, dk] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
      const [a, c, e] = [i + di, j + dj, k + dk];
      if (a >= N || c >= N || e >= N) continue;
      const rod = rodGeo(P(i, j, k), P(a, c, e), 0.1, 6);
      if (j === 3 && c === 3) continue;
      if (c === 3) bonds.joint.push(rod);
      else if (inner(i, j, k) && inner(a, c, e)) bonds.inner.push(rod);
      else bonds.outer.push(rod);
    }
  }
  const add = (parent, list, key) => { if (list.length) b.add(parent, G.merge(list), mats[key]); };
  add(outerNa, groups.na.outer, 'na'); add(outerCl, groups.cl.outer, 'cl');
  add(innerIons, groups.na.inner, 'na'); add(innerIons, groups.cl.inner, 'cl');
  add(top.part, groups.na.top, 'na'); add(top.part, groups.cl.top, 'cl');
  // Bonds in the top layer move with it, the ones between the layers sit in their own pivot so they can vanish.
  const topBonds = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) {
    if (i + 1 < N) topBonds.push(rodGeo(P(i, 3, k), P(i + 1, 3, k), 0.1, 6));
    if (k + 1 < N) topBonds.push(rodGeo(P(i, 3, k), P(i, 3, k + 1), 0.1, 6));
  }
  b.add(top.part, G.merge(topBonds), stick);
  const lat = b.part('bonds', root, { label: 'Ionic bonds', info: 'The sticks mark the pull between opposite charges. An ionic bond is an attraction between ions, not a pair of shared electrons.' });
  b.add(lat, G.merge(bonds.outer), stick);
  const innerB = b.part('inner_bonds', root, { label: 'Inner bonds', info: 'The bonds between the ions inside the crystal.' });
  b.add(innerB, G.merge(bonds.inner), stick);
  const jy = (P(0, 2, 0)[1] + P(0, 3, 0)[1]) / 2;
  const jointPv = b.group('pivot_joint', root, { p: [0, jy, 0] });
  const joint = b.part('layer_bonds', jointPv, { label: 'Bonds between layers', info: 'They break when the layer slides, because the ions are no longer opposite each other.' });
  b.add(joint, G.merge(bonds.joint), stick, { p: [0, -jy, 0] });

  // One unit cell: a cube through the ion centres, 2 ions on an edge.
  const cellPv = b.group('pivot_cell', root, { p: [0, P(0, 1, 0)[1] + D, 0], s: 0.001 });
  const cell = b.part('unit_cell', cellPv, { label: 'Unit cell', info: 'The smallest block that repeats to make the whole crystal. Stacking it in all three directions builds the lattice.' });
  const c0 = P(0, 1, 0);
  const cs = [0, 2].flatMap((x) => [0, 2].flatMap((y) => [0, 2].map((z) => [c0[0] + x * D, c0[1] + y * D - D, c0[2] + z * D])));
  const cellCenter = [c0[0] + D, c0[1], c0[2] + D];
  const cEdges = [];
  for (let a = 0; a < 8; a++) for (let c = a + 1; c < 8; c++) if ([1, 2, 4].includes(a ^ c)) cEdges.push(rodGeo(cs[a].map((v, i) => v - cellCenter[i]), cs[c].map((v, i) => v - cellCenter[i]), 0.14, 6));
  b.add(cell, G.merge(cEdges), b.std('#ffd24a', { emissive: '#ffb020', rough: 0.5, name: 'cell_edge' }));
  b.place(cellPv, { p: cellCenter, s: 0.001 });

  const off = [0.001, 0.001, 0.001];
  const slide = D;
  b.clip('shear', [
    { node: top.pivot, move: [[0, [0, 0, 0]], [0.6, [0, 0, 0]], [1.6, [slide, 0, 0]], [3.0, [slide, 0, 0]], [3.4, [slide * 1.04, 0.5, 0]], [3.8, [slide, 0, 0]], [4.4, [0, 0, 0]]] },
    { node: jointPv, scale: [[0, [1, 1, 1]], [0.6, [1, 1, 1]], [1.2, [1, 0.001, 1]], [3.8, [1, 0.001, 1]], [4.4, [1, 1, 1]]] },
  ]);
  b.clip('show_unit_cell', [{ node: cellPv, scale: [[0, off], [0.8, [1, 1, 1]]] }]);
}

const shell = ['part_outer_sodium', 'part_outer_chloride', 'part_bonds', 'part_top_layer'];
export const actions = [
  { id: 'shear', label: 'Slide a layer', description: 'The top layer slides sideways by one ion. Now sodium sits over sodium and chloride over chloride, like charges push apart and the crystal would crack. This is why salt is hard but brittle.', parts: ['part_top_layer', 'part_layer_bonds'], durationSec: 4.4, loop: false, reversible: true },
  { id: 'show_unit_cell', label: 'Unit cell', description: 'A gold cube outlines one unit cell, the repeating block of the lattice.', parts: ['part_unit_cell'], durationSec: 0.8, loop: false, reversible: true },
  { id: 'coordination', label: 'Six neighbours', description: 'Outlines the ions inside the crystal, where every sodium has six chlorides next to it and every chloride has six sodiums.', parts: ['part_inner_ions', 'part_inner_bonds'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'highlight_outline', part: 'part_inner_ions' }, { id: 'label_pop', part: 'part_inner_ions' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the crystal in half to show the eight ions in the middle with all their neighbours.', parts: [...shell, 'part_inner_ions'], params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
