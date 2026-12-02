import { noise3 } from '../../kit.mjs';

// Animal cell, one unit is a micrometre (a real cell is about 20 micrometres across). Membrane is the only shell.
export const meta = {
  grade: '6-8',
  unit: 1e-6,
  description: 'An animal cell with a membrane, nucleus, mitochondria, endoplasmic reticulum, Golgi, lysosomes and a pair of centrioles. Cut it open, see how the cell makes energy and watch the cytoplasm move.',
};

const C = [0, 12, 0];
const MITO = [[-5.5, 6, 3], [4.5, 7, 5], [6.5, 13, -2], [-6.5, 15, -3], [1, 18, 4]];

export async function build(b) {
  const { G } = b;
  const nz = noise3(8);
  const root = b.root;
  const membrane = b.part('cell_membrane', root, { label: 'Cell membrane', info: 'A thin flexible skin of fat molecules. It lets the cell change shape and decides what goes in and out. Animal cells have no cell wall.' });
  const skin = G.blob(1, { seed: 3, amp: 0.05, freq: 1.4, ws: 40, hs: 28, squash: [11, 10.6, 10] });
  b.add(membrane, skin, b.std('#f2b5b0', { alpha: 0.26, rough: 0.2, coat: 0.5, double: true, name: 'membrane' }), { p: C });
  const nucleus = b.part('nucleus', root, { label: 'Nucleus', info: 'The control centre. It holds the DNA, which carries the instructions for the cell, inside a double membrane with pores.' });
  b.add(nucleus, G.blob(3.7, { seed: 4, amp: 0.02, ws: 28, hs: 20 }), b.std('#c88cd8', { alpha: 0.4, rough: 0.2, coat: 0.4, double: true, name: 'envelope' }), { p: [1.2, 12.8, 0.6] });
  const chrom = G.blob(2.7, { seed: 5, amp: 0.25, freq: 2.4, ws: 22, hs: 14 });
  G.paint(chrom, (x, y, z) => (nz(x, y, z) > 0.1 ? [0.45, 0.2, 0.55] : [0.72, 0.5, 0.8]));
  b.add(nucleus, chrom, b.std('#ffffff', { rough: 0.6, name: 'chromatin' }), { p: [1.2, 12.8, 0.6] });
  b.add(nucleus, G.sphere(1.0, 14, 10), b.std('#3a1f4a', { rough: 0.6, name: 'nucleolus' }), { p: [2.2, 13.4, 2.4] });

  const mito = b.part('mitochondria', root, { label: 'Mitochondria', info: 'The powerhouses. They release energy from food using oxygen. Their folded inner membrane gives a large surface for the work.' });
  const mitoPivots = MITO.map(([x, y, z], i) => {
    const pv = b.group(`pivot_mitochondrion_${i}`, mito, { p: [x, y, z] });
    b.add(pv, G.sweep([[-1.5, 0, 0], [0, 0.45, 0], [1.5, 0, 0]], 0.82, { seg: 10, radial: 12 }), b.std('#f2a23a', { alpha: 0.55, rough: 0.2, coat: 0.5, double: true, name: 'mitochondrion' }), { r: [0, i * 1.2, 0.3 * i] });
    b.add(pv, G.sweep([[-1.3, -0.1, 0.2], [-0.8, 0.45, -0.2], [-0.3, -0.1, 0.2], [0.2, 0.45, -0.2], [0.7, -0.1, 0.2], [1.2, 0.4, -0.2]], 0.1, { seg: 20, radial: 5 }), b.std('#a8431a', { name: 'cristae' }), { r: [0, i * 1.2, 0.3 * i] });
    return pv;
  });
  const er = b.part('endoplasmic_reticulum', root, { label: 'Endoplasmic reticulum', info: 'Folded sacs wrapped round the nucleus. The rough part has ribosomes on it and makes proteins, the smooth part makes fats.' });
  for (let i = 0; i < 5; i++) b.add(er, G.profile([[1.4, 0], [4.6, 0.1], [4.6, -0.1], [1.4, -0.2]], { seg: 20, phiStart: 0.3 + i * 0.12, phiLen: 3.6 }), b.std(i < 3 ? '#e6a1b6' : '#b9d4a6', { rough: 0.45, coat: 0.3, double: true, name: i < 3 ? 'rough_er' : 'smooth_er' }), { p: [-2.4, 8.6 + i * 1.0, -3], r: [0.2 * i, 0.1, 0.1] });
  const golgi = b.part('golgi', root, { label: 'Golgi apparatus', info: 'A stack of flat sacs that finishes and sorts proteins and sends them off in small bubbles.' });
  for (let i = 0; i < 5; i++) b.add(golgi, G.profile([[0.1, 0], [2.0 - i * 0.15, 0.15], [2.3 - i * 0.15, 0.3], [2.0 - i * 0.15, 0.1]], { seg: 20, smooth: 3, phiStart: 0.4, phiLen: 5.2 }), b.std('#d9a6e3', { rough: 0.5, coat: 0.25, double: true, name: 'golgi' }), { p: [-6.2, 13 + i * 0.6, 4], r: [1.2, 0.3, 0.3] });
  const lyso = b.part('lysosomes', root, { label: 'Lysosomes', info: 'Small bags of digestive enzymes. They break down worn-out parts and food so the pieces can be reused.' });
  for (const [x, y, z] of [[5.5, 10.5, 2], [-3.5, 17, 4], [6.6, 16.5, 3]]) b.add(lyso, G.sphere(0.65, 12, 9), b.std('#7bc86a', { alpha: 0.75, rough: 0.3, name: 'lysosome' }), { p: [x, y, z] });
  const cent = b.part('centrioles', root, { label: 'Centrioles', info: 'A pair of tiny tubes at right angles. They help to pull the chromosomes apart when the cell divides.' });
  for (const [dx, rot] of [[0, 0], [1.1, Math.PI / 2]]) b.add(cent, G.at(G.rcyl(0.38, 1.4, 0.05, 12), { r: [rot, 0, 0] }), b.std('#4a6aa0', { rough: 0.5, name: 'centriole' }), { p: [-0.5 + dx, 17, -2.5] });
  const ribo = b.part('ribosomes', root, { label: 'Ribosomes', info: 'Tiny machines that build proteins from the instructions the nucleus sends. Some float free, some sit on the reticulum.' });
  const dots = [];
  for (let i = 0; i < 60; i++) { const a = i * 2.39996; const r = 3 + (i % 9); dots.push(G.at(G.sphere(0.17, 5, 4), { p: [Math.cos(a) * r * 0.9, 12 + Math.sin(i * 1.7) * 7, Math.sin(a) * r * 0.9] })); }
  b.add(ribo, G.merge(dots), b.std('#2f4b8a', { rough: 0.6, name: 'ribosome' }));

  const T = 8;
  const drift = (i, amp) => Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI * 2 + i; return [(k / 8) * T, [Math.cos(a) * amp - Math.cos(i) * amp, Math.sin(a * 2) * amp * 0.5 - Math.sin(i * 2) * amp * 0.5, Math.sin(a) * amp - Math.sin(i) * amp]]; });
  b.clip('cytoplasmic_streaming', mitoPivots.map((n, i) => ({ node: n, move: drift(i, 1.2) })));
}

const shell = ['part_cell_membrane'];
export const actions = [
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the front of the membrane so the organelles inside can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
  { id: 'respiration', label: 'Respiration', description: 'The mitochondria glow while they release energy from food.', parts: ['part_mitochondria'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_mitochondria' }] },
  { id: 'cytoplasmic_streaming', label: 'Streaming', description: 'The cytoplasm flows and carries the mitochondria in slow loops.', parts: ['part_mitochondria'], durationSec: 2, loop: true, reversible: true },
];
