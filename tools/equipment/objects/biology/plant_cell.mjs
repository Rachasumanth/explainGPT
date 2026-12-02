import { noise3 } from '../../kit.mjs';

// Plant cell, one unit is a micrometre (a real cell is about 60 micrometres long). The cell wall and membrane are
// translucent shells, so the cutaway and the explode show the organelles inside.
export const meta = {
  grade: '6-8',
  unit: 1e-6,
  description: 'A plant cell with its wall, membrane, big central vacuole, nucleus, chloroplasts, mitochondria, endoplasmic reticulum and Golgi. Cut it open, watch it make food from light, and see the cytoplasm stream.',
};

const CHLOROPLASTS = [[-24, 10, 13], [-12, 6, 15], [4, 6, 16], [20, 9, 12], [-25, 30, 12], [-14, 34, 15], [2, 34, 15], [22, 32, 14]];
const MITO = [[-8, 6, -10], [12, 7, -8], [-24, 22, -9], [24, 27, -6], [-4, 34, -12]];

export async function build(b) {
  const { G } = b;
  const nz = noise3(3);
  const root = b.root;
  const glassy = (color, alpha, rough = 0.2) => b.std(color, { alpha, rough, double: true, coat: 0.3, name: 'membrane' });
  const C = [0, 21, 0];

  const wall = b.part('cell_wall', root, { label: 'Cell wall', info: 'A stiff coat of cellulose outside the membrane. It gives the plant cell its box shape and stops it bursting when it takes in water.' });
  const w = G.rbox(62, 42, 42, 6, 4);
  G.paint(w, (x, y, z) => { const n = nz(x * 0.2, y * 0.2, z * 0.2) * 0.5 + 0.5; return [0.55 + n * 0.1, 0.72 + n * 0.1, 0.45]; });
  b.add(wall, w, b.std('#ffffff', { alpha: 0.32, rough: 0.35, coat: 0.4, double: true, name: 'wall' }), { p: C });
  const membrane = b.part('cell_membrane', root, { label: 'Cell membrane', info: 'A thin skin made of two layers of fat molecules. It decides what gets in and out of the cell.' });
  b.add(membrane, G.rbox(58, 38, 38, 5, 4), glassy('#9fc4e8', 0.2), { p: C });

  const vacuole = b.part('central_vacuole', root, { label: 'Central vacuole', info: 'A big sac of water, sugar and salts that takes up most of the cell. Its pressure keeps the cell firm, which keeps a plant upright.' });
  b.add(vacuole, G.blob(1, { seed: 12, amp: 0.04, ws: 36, hs: 24, squash: [17, 11, 11] }), b.std('#6fb7e8', { alpha: 0.5, rough: 0.12, coat: 0.5, double: true, name: 'vacuole' }), { p: [-4, 20, 0] });

  // Nucleus: two envelope layers with pores, chromatin and a nucleolus
  const nucleus = b.part('nucleus', root, { label: 'Nucleus', info: 'The control centre. It holds the DNA, the instructions for building the whole plant, inside a double membrane.' });
  b.add(nucleus, G.blob(7.6, { seed: 5, amp: 0.02, ws: 32, hs: 22 }), b.std('#c88cd8', { alpha: 0.4, rough: 0.2, coat: 0.4, double: true, name: 'envelope' }), { p: [17, 24, 7] });
  const chromatin = G.blob(5.6, { seed: 6, amp: 0.25, freq: 2.5, ws: 24, hs: 16 });
  G.paint(chromatin, (x, y, z) => (nz(x, y, z) > 0.1 ? [0.45, 0.2, 0.55] : [0.7, 0.45, 0.78]));
  b.add(nucleus, chromatin, b.std('#ffffff', { rough: 0.6, name: 'chromatin' }), { p: [17, 24, 7] });
  b.add(nucleus, G.sphere(2.1, 16, 12), b.std('#3a1f4a', { rough: 0.6, name: 'nucleolus' }), { p: [18.5, 25, 9.5] });
  const pores = [];
  for (let i = 0; i < 14; i++) { const a = Math.acos(1 - (2 * (i + 0.5)) / 14); const t = i * 2.4; pores.push(G.at(G.torus(0.7, 0.2, 5, 10), { p: [17 + 7.7 * Math.sin(a) * Math.cos(t), 24 + 7.7 * Math.cos(a), 7 + 7.7 * Math.sin(a) * Math.sin(t)], r: [a, t, 0] })); }
  b.add(nucleus, G.merge(pores), b.std('#5a3a70', { rough: 0.5, name: 'pores' }));

  // Chloroplasts and mitochondria sit in small pivots so the cytoplasm can carry them round
  const chl = b.part('chloroplasts', root, { label: 'Chloroplasts', info: 'Green discs where photosynthesis happens. Chlorophyll in the stacks of discs catches light, and the cell uses its energy to turn water and carbon dioxide into sugar and oxygen.' });
  const chlPivots = CHLOROPLASTS.map(([x, y, z], i) => {
    const pv = b.group(`pivot_chloroplast_${i}`, chl, { p: [x, y, z] });
    b.add(pv, G.sphere(1, 24, 16), b.std('#4fa84a', { alpha: 0.55, rough: 0.2, coat: 0.5, double: true, name: 'chloroplast' }), { s: [4.6, 2.4, 3], r: [0, i * 0.7, 0] });
    for (const dz of [-1.1, 0, 1.1]) for (let k = 0; k < 4; k++) b.add(pv, G.cyl(0.78, 0.78, 0.2, 12), b.std('#1f6a2a', { rough: 0.5, name: 'grana' }), { p: [dz * 1.3 * Math.cos(i * 0.7), -0.55 + k * 0.35, -dz * 1.3 * Math.sin(i * 0.7)] });
    return pv;
  });
  const mito = b.part('mitochondria', root, { label: 'Mitochondria', info: 'The powerhouses. They break down sugar with oxygen and capture the energy in a form the cell can spend. The folds inside give a bigger surface to work on.' });
  const mitoPivots = MITO.map(([x, y, z], i) => {
    const pv = b.group(`pivot_mitochondrion_${i}`, mito, { p: [x, y, z] });
    b.add(pv, G.sweep([[-2.4, 0, 0], [0, 0.7, 0], [2.4, 0, 0]], 1.35, { seg: 10, radial: 12 }), b.std('#f2a23a', { alpha: 0.55, rough: 0.2, coat: 0.5, double: true, name: 'mitochondrion' }), { r: [0, i * 1.1, 0] });
    b.add(pv, G.sweep([[-2.1, -0.2, 0.3], [-1.4, 0.7, -0.3], [-0.7, -0.2, 0.3], [0, 0.8, -0.3], [0.7, -0.2, 0.3], [1.4, 0.7, -0.3], [2.1, -0.2, 0.3]], 0.17, { seg: 24, radial: 5 }), b.std('#a8431a', { rough: 0.5, name: 'cristae' }), { r: [0, i * 1.1, 0] });
    return pv;
  });

  // Endoplasmic reticulum with ribosomes, and the Golgi stack
  const er = b.part('endoplasmic_reticulum', root, { label: 'Endoplasmic reticulum', info: 'A maze of flat folded sacs next to the nucleus. Proteins are built on its surface and folded inside.' });
  for (let i = 0; i < 5; i++) {
    const sheet = G.profile([[2, 0], [7.8, 0.15, 1], [7.8, -0.15], [2, -0.3]].map(([r, y]) => [r, y]), { seg: 20, phiStart: 0.4 + i * 0.1, phiLen: 3.8 });
    b.add(er, sheet, b.std('#e6a1b6', { rough: 0.45, coat: 0.3, double: true, name: 'er' }), { p: [18, 14 + i * 1.5, -3 + (i % 2) * 0.6], r: [0.15 * i, 0, 0.1 * (i % 3)] });
  }
  const ribo = b.part('ribosomes', root, { label: 'Ribosomes', info: 'Tiny machines that read an instruction from the nucleus and join amino acids into a protein. Some are free in the cell, some sit on the reticulum.' });
  const dots = [];
  for (let i = 0; i < 70; i++) { const a = i * 2.39996; const rr = 4 + (i % 7) * 0.6; dots.push(G.at(G.sphere(0.32, 6, 5), { p: [18 + Math.cos(a) * rr, 14.2 + (i % 5) * 1.5 + 0.35, -3 + Math.sin(a) * rr * 0.8] })); }
  for (let i = 0; i < 40; i++) dots.push(G.at(G.sphere(0.3, 6, 5), { p: [-26 + ((i * 53) % 52), 4 + ((i * 29) % 34), -15 + ((i * 17) % 22)] }));
  b.add(ribo, G.merge(dots), b.std('#2f4b8a', { rough: 0.6, name: 'ribosome' }));
  const golgi = b.part('golgi', root, { label: 'Golgi apparatus', info: 'A stack of flat sacs that sorts and packs proteins and cell-wall material into little bubbles and sends them where they are needed.' });
  for (let i = 0; i < 5; i++) {
    b.add(golgi, G.profile([[0.1, 0], [3.4 - i * 0.28, 0.25], [3.9 - i * 0.28, 0.5], [3.4 - i * 0.28, 0.2]], { seg: 20, smooth: 3, phiStart: 0.4, phiLen: 5.2 }), b.std('#d9a6e3', { rough: 0.5, coat: 0.25, double: true, name: 'golgi' }), { p: [-22, 18 + i * 1.1, -4], r: [1.2, 0.3, 0.3] });
    for (const k of [0, 2.2, 4.1]) b.add(golgi, G.sphere(0.45, 8, 6), b.std('#d9a6e3', { rough: 0.5, name: 'vesicle' }), { p: [-22 + Math.cos(k) * 4.7, 18 + i * 1.1 - 0.4, -4 + Math.sin(k) * 2.2] });
  }

  // ---- animations ----
  const T = 8;
  const drift = (i, amp) => Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI * 2 + i; return [(k / 8) * T, [Math.cos(a) * amp - Math.cos(i) * amp, Math.sin(a * 2) * amp * 0.5 - Math.sin(i * 2) * amp * 0.5, Math.sin(a) * amp - Math.sin(i) * amp]]; });
  b.clip('cytoplasmic_streaming', [...chlPivots.map((n, i) => ({ node: n, move: drift(i, 2.2) })), ...mitoPivots.map((n, i) => ({ node: n, move: drift(i + 3, 2.6) }))]);
}

const shell = ['part_cell_wall', 'part_cell_membrane'];
export const actions = [
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the cell wall and the membrane so the organelles can be seen from the front.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'photosynthesis', label: 'Photosynthesis', description: 'Light reaches the chloroplasts, which glow as they make sugar, and bubbles of oxygen rise away.', parts: ['part_chloroplasts'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'light_ray', part: 'part_chloroplasts' }, { id: 'glow_pulse', part: 'part_chloroplasts' }, { id: 'bubble_rise', part: 'part_chloroplasts', params: { scale: 0.5 } }] },
  { id: 'respiration', label: 'Respiration', description: 'The mitochondria glow while they release energy from sugar.', parts: ['part_mitochondria'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_mitochondria' }] },
  { id: 'cytoplasmic_streaming', label: 'Streaming', description: 'The jelly of the cytoplasm flows and carries the chloroplasts and mitochondria in slow loops.', parts: ['part_chloroplasts', 'part_mitochondria'], durationSec: 2, loop: true, reversible: true },
];
