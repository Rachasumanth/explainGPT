import { pivotAt } from '../../anatomy.mjs';

// A mitochondrion cut lengthways, one unit is a micrometre (a real one is about 1.5 long). Two membranes, the folded inner
// one carries the ATP synthase machines. The shell parts are the two membranes.
export const meta = {
  grade: '6-8',
  unit: 1e-6,
  description: 'A mitochondrion with its smooth outer membrane, the folded inner membrane and its cristae, the matrix with its own DNA and ribosomes, and the ATP synthase machines on the folds. Cut it open, watch the electrons and protons move and the ATP being made.',
};

const Y = 0.55;
const L = 1.2;
const stadium = (r, hl, k = 1) => {
  const pts = [[0, -hl - r * k]];
  for (let i = 1; i < 9; i++) { const a = (i / 9) * (Math.PI / 2); pts.push([Math.sin(a) * r, -hl - Math.cos(a) * r * k]); }
  pts.push([r, -hl + 0.02], [r, hl - 0.02]);
  for (let i = 8; i >= 1; i--) { const a = (i / 9) * (Math.PI / 2); pts.push([Math.sin(a) * r, hl + Math.cos(a) * r * k]); }
  pts.push([0, hl + r * k]);
  return pts;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const turn = { r: [0, 0, Math.PI / 2], p: [0, Y, 0] };
  const body = pivotAt(b, root, 'body', [0, Y, 0]);

  const outer = b.part('outer_membrane', body.inner, { label: 'Outer membrane', info: 'A smooth skin with many pores that lets small molecules through freely. It separates the mitochondrion from the rest of the cell.' });
  b.add(outer, G.profile(stadium(0.5, L * 0.5), { seg: 32 }), b.std('#f0b27a', { alpha: 0.4, rough: 0.25, coat: 0.5, double: true, name: 'outer' }), turn);
  const inner = b.part('inner_membrane', body.inner, { label: 'Inner membrane', info: 'A second membrane, folded many times to get more surface. It holds the chain of proteins that use oxygen to make energy. It lets almost nothing through unless a special protein carries it.' });
  b.add(inner, G.profile(stadium(0.42, L * 0.5 - 0.02), { seg: 32 }), b.std('#d9604a', { alpha: 0.5, rough: 0.25, coat: 0.5, double: true, name: 'inner' }), turn);

  // Cristae: partial discs growing in from the inner membrane, from alternate sides.
  const cr = b.part('cristae', body.inner, { label: 'Cristae', info: 'The folds of the inner membrane. More folds mean more room for the energy-making machinery, so cells that need a lot of energy, such as heart muscle, have mitochondria with many cristae.' });
  const xs = [-0.7, -0.42, -0.14, 0.14, 0.42, 0.7];
  xs.forEach((x, i) => {
    const disc = G.profile([[0.02, 0.025], [0.4, 0.025], [0.42, 0], [0.4, -0.025], [0.02, -0.025]], { seg: 24, phiStart: i % 2 ? 0.9 : 0.9 + Math.PI, phiLen: Math.PI * 1.2 });
    b.add(cr, disc, b.std('#c4402e', { rough: 0.45, coat: 0.3, double: true, name: 'crista' }), { p: [x, Y, 0], r: [0, Math.PI / 2 * 0 + 0, Math.PI / 2] });
  });
  // The discs above lie in the XZ plane, so turn each so it stands across the length (normal along X).
  const mat = b.std('#e8c9a0', { alpha: 0.2, rough: 0.5, double: true, name: 'matrix' });
  const matrix = b.part('matrix', body.inner, { label: 'Matrix', info: 'The thick fluid inside the inner membrane. The reactions of the citric acid cycle happen here, breaking down food molecules and giving off carbon dioxide.' });
  b.add(matrix, G.profile(stadium(0.4, L * 0.5 - 0.03), { seg: 24 }), mat, turn);

  const atp = b.part('atp_synthase', body.inner, { label: 'ATP synthase', info: 'A tiny rotary motor. Protons flowing back through it turn a shaft, like water turning a mill wheel, and that turning joins a phosphate onto ADP to make ATP, the energy currency of the cell. Each one makes about a hundred ATP a second.' });
  const lol = [];
  xs.forEach((x, i) => {
    for (let k = 0; k < 7; k++) {
      const a = (i % 2 ? 0 : Math.PI) + 1.6 + k * 0.4 + (i % 2 ? 0 : 0);
      const ry = Math.cos(a) * 0.42;
      const rz = Math.sin(a) * 0.42;
      lol.push(G.sweep([[x + 0.03, Y + ry * 0.97, rz * 0.97], [x + 0.03, Y + ry * 0.8, rz * 0.8]], 0.012, { seg: 2, radial: 5 }));
      lol.push(G.at(G.sphere(0.034, 7, 5), { p: [x + 0.03, Y + ry * 0.74, rz * 0.74] }));
    }
  });
  b.add(atp, G.merge(lol), b.std('#f2d34a', { rough: 0.5, coat: 0.25, name: 'atp_synthase' }));

  const dna = b.part('mitochondrial_dna', body.inner, { label: 'Mitochondrial DNA', info: 'A small ring of DNA with 37 genes, inherited only from the mother. It is left over from when mitochondria were free-living bacteria that moved into early cells about two billion years ago.' });
  b.add(dna, G.at(G.torus(0.09, 0.012, 5, 18), { r: [0.5, 0.3, 0] }), b.std('#2a6fd0', { rough: 0.5, name: 'mtdna' }), { p: [-0.25, Y - 0.12, 0.1] });
  b.add(dna, G.at(G.torus(0.07, 0.012, 5, 18), { r: [1.2, 0.2, 0] }), b.std('#2a6fd0', { rough: 0.5, name: 'mtdna' }), { p: [0.4, Y + 0.1, -0.1] });
  const ribo = b.part('ribosomes', body.inner, { label: 'Ribosomes', info: 'Mitochondria make some of their own proteins with ribosomes that are smaller than the ones in the rest of the cell, like those of bacteria.' });
  const dots = [];
  for (let i = 0; i < 22; i++) dots.push(G.at(G.sphere(0.022, 5, 4), { p: [-0.9 + (i * 0.37) % 1.8, Y + Math.sin(i * 2.3) * 0.2, Math.cos(i * 1.7) * 0.2] }));
  b.add(ribo, G.merge(dots), b.std('#2f4b8a', { rough: 0.6, name: 'ribosome' }));

  b.clip('flex', [{ node: body.pivot, scale: [[0, [1, 1, 1]], [1.2, [1.12, 0.94, 0.94]], [2.4, [1, 1, 1]], [3.6, [0.92, 1.05, 1.05]], [4.8, [1, 1, 1]]] }]);
}

const P = (pts) => pts.map(([x, y, z]) => [x * 1, y * 1, z * 1]);
const CHAIN = P([[-0.9, Y + 0.38, 0.1], [-0.5, Y + 0.34, 0.1], [-0.1, Y + 0.38, 0.1], [0.3, Y + 0.34, 0.1], [0.9, Y + 0.38, 0.1]]).map(([x, y, z]) => [x * 1e-6 * 1e0, y * 1e-6, z * 1e-6]);
const shell = ['part_outer_membrane', 'part_inner_membrane'];

export const actions = [
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the two membranes to show the cristae, the matrix, the DNA and the ATP synthase machines inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
  { id: 'make_atp', label: 'Make ATP', description: 'The ATP synthase machines light up. Protons rush back through them and each turn of the motor makes a new ATP molecule.', parts: ['part_atp_synthase', 'part_cristae'], durationSec: 1.4, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_atp_synthase' }] },
  { id: 'electron_flow', label: 'Electron transport', description: 'Electrons are passed along the chain of proteins in the inner membrane. Each step pumps protons across it, which stores up energy like water behind a dam.', parts: ['part_inner_membrane', 'part_cristae'], durationSec: 2.2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_inner_membrane', params: { path: CHAIN.map(([x, y, z]) => [x, y, z]), speed: 0.12 } }] },
  { id: 'flex', label: 'Change shape', description: 'Mitochondria are not fixed in shape: they stretch, squeeze, split and join up inside a living cell.', parts: ['part_outer_membrane', 'part_inner_membrane'], durationSec: 4.8, loop: true, reversible: true },
];
