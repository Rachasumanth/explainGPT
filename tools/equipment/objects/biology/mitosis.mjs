import { rng } from '../../kit.mjs';
import { pivotAt } from '../../anatomy.mjs';

// The stages of mitosis side by side on a tray, one unit is a micrometre (a real animal cell is about 20 across). Four
// chromosomes in two colours stand for the full set. Interphase, prophase, metaphase, anaphase, telophase and cytokinesis.
export const meta = {
  grade: '6-8',
  unit: 1e-6,
  description: 'Six cells in a row show how one cell divides into two identical cells: interphase, prophase, metaphase, anaphase, telophase and cytokinesis, with the chromosomes in two colours and the spindle fibres. Step through the stages, watch the chromatids pull apart and the cell pinch in two.',
};

const R = 8.5;
const X = [-60, -36, -12, 12, 36, 60];
const Y = 15;
const REDC = '#d63a3a';
const BLUEC = '#3a6ad6';
const mem = (b, parent, at, s = [1, 1, 1]) => b.add(parent, b.G.sphere(R, 28, 20), b.std('#f2b6b0', { alpha: 0.22, rough: 0.2, coat: 0.5, double: true, name: 'cell' }), { p: at, s });

// X-shaped chromosome: two sister chromatids joined at the middle. `a` turns it.
const xChrom = (G, c, a, k = 1) => G.merge([
  G.sweep([[-0.9 * k, -1.6 * k, 0], [0, 0, 0], [0.9 * k, 1.6 * k, 0]], 0.42 * k, { seg: 6, radial: 8 }),
  G.sweep([[0.9 * k, -1.6 * k, 0], [0, 0, 0], [-0.9 * k, 1.6 * k, 0]], 0.42 * k, { seg: 6, radial: 8 }),
]);
const chromatid = (G, k = 1) => G.sweep([[-0.5 * k, -1.7 * k, 0], [0, 0, 0], [0.5 * k, 1.7 * k, 0]], 0.42 * k, { seg: 6, radial: 8 });

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const tray = b.part('tray', root, { label: 'Tray', info: 'A tray that holds the six cells.', fixed: true });
  b.add(tray, G.rbox(150, 2, 30, 1, 2), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 1, 0] });
  const mat = [b.std(REDC, { rough: 0.35, coat: 0.4, name: 'chrom_a' }), b.std(BLUEC, { rough: 0.35, coat: 0.4, name: 'chrom_b' })];
  const fibre = b.std('#f2e6a0', { rough: 0.5, name: 'spindle' });
  const cen = b.std('#f09a2a', { rough: 0.5, coat: 0.3, name: 'centrosome' });
  const rand = rng('mitosis');
  const stages = [
    ['interphase', 'Interphase', 'The cell grows and copies its DNA. The DNA is loose, as chromatin inside the nucleus, so the chromosomes cannot be seen yet. This is where the cell spends most of its life.'],
    ['prophase', 'Prophase', 'The DNA coils up tightly into chromosomes, each now two identical copies, the sister chromatids, joined in the middle. The nuclear envelope breaks down and the spindle starts to form between the two centrosomes.'],
    ['metaphase', 'Metaphase', 'The chromosomes line up along the middle of the cell, the equator. Spindle fibres from both poles are attached to the middle of every chromosome.'],
    ['anaphase', 'Anaphase', 'The spindle fibres shorten and pull the sister chromatids apart. Each one is now a chromosome of its own and moves to an opposite end of the cell.'],
    ['telophase', 'Telophase', 'The chromosomes reach the poles and unwind, a new nuclear envelope forms round each set, and the spindle breaks down. The cell is now stretched with two nuclei.'],
    ['cytokinesis', 'Cytokinesis', 'The cell membrane pinches in at the middle, and the cell splits into two daughter cells, each with the same DNA as the original, and about half the cytoplasm.'],
  ];
  const parts = stages.map(([id, label, info], i) => ({ part: b.part(id, root, { label, info }), x: X[i] }));
  const P = (i) => parts[i].part;
  const pos = (i, y = 0, z = 0) => [X[i], Y + y, z];
  const chr = (parent, i, k, y, z, rot, color, single = false, ax = 0) => b.add(parent, single ? chromatid(G, k) : xChrom(G, 0, 0, k), mat[color], { p: [X[i] + ax, Y + y, z], r: rot });
  const set = [[-2.4, 1.2, 0, 0], [2.2, -0.6, 1, 0.5], [-0.6, -2.4, 0, 1.1], [1.2, 2.4, 1, 2.1]];

  // interphase
  mem(b, P(0), pos(0));
  b.add(P(0), G.blob(4.2, { seed: 3, amp: 0.04, ws: 20, hs: 14 }), b.std('#c88cd8', { alpha: 0.4, rough: 0.2, coat: 0.5, double: true, name: 'nucleus' }), { p: pos(0) });
  const mess = [];
  for (let k = 0; k < 5; k++) { const pts = Array.from({ length: 14 }, (_, j) => [X[0] + (rand() - 0.5) * 5.4, Y + (rand() - 0.5) * 5.4, (rand() - 0.5) * 5.4]); mess.push(G.sweep(pts, 0.12, { seg: 30, radial: 4 })); }
  b.add(P(0), G.merge(mess), b.std('#7a2f90', { rough: 0.6, name: 'chromatin' }));
  b.add(P(0), G.sphere(1.0, 10, 8), b.std('#3a1f4a', { rough: 0.6, name: 'nucleolus' }), { p: [X[0] + 1.4, Y + 1, 1.8] });
  for (const dx of [0, 0.9]) b.add(P(0), G.at(G.cyl(0.22, 0.22, 1.1, 8), { r: [dx ? 1.57 : 0, 0, 0] }), cen, { p: [X[0] + 6 + dx * 0.5, Y + 0.6 + dx * 0.3, 1] });

  // prophase
  mem(b, P(1), pos(1));
  b.add(P(1), G.blob(4.6, { seed: 3, amp: 0.04, ws: 18, hs: 12 }), b.std('#c88cd8', { alpha: 0.16, rough: 0.2, double: true, name: 'envelope' }), { p: pos(1) });
  set.forEach(([x, y, c, a], i) => chr(P(1), 1, 1, y, x * 0.8, [a, a * 0.7, a], c));
  for (const s of [-1, 1]) {
    b.add(P(1), G.sphere(0.65, 10, 8), cen, { p: pos(1, s * 6.2) });
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; b.add(P(1), G.sweep([[X[1], Y + s * 6.2, 0], [X[1] + Math.cos(a) * 1.2, Y + s * (6.2 - 1.0), Math.sin(a) * 1.2], [X[1] + Math.cos(a) * 2.3, Y + s * (6.2 - 1.8), Math.sin(a) * 2.3]], 0.04, { seg: 4, radial: 3 }), fibre); }
  }

  // metaphase: chromosomes on the equator, fibres from both poles
  mem(b, P(2), pos(2));
  set.forEach(([x, , c, a], i) => { const px = x * 1.1; const pz = set[(i + 1) % 4][0] * 0.9; chr(P(2), 2, 1, 0, pz, [0, a, 0], c, false, px); });
  for (const s of [-1, 1]) {
    b.add(P(2), G.sphere(0.7, 10, 8), cen, { p: pos(2, s * 7.2) });
    set.forEach(([x], i) => { const px = x * 1.1; const pz = set[(i + 1) % 4][0] * 0.9; b.add(P(2), G.sweep([[X[2], Y + s * 7.2, 0], [X[2] + px * 0.6, Y + s * 3.5, pz * 0.6], [X[2] + px, Y + s * 0.5, pz]], 0.045, { seg: 8, radial: 3 }), fibre); });
  }

  // anaphase: chromatids moving to the poles in a V shape, cell a little longer
  mem(b, P(3), pos(3), [1, 1.18, 1]);
  for (const s of [-1, 1]) {
    set.forEach(([x, , c, a], i) => { const px = x * 0.9; const pz = set[(i + 1) % 4][0] * 0.8; b.add(P(3), G.sweep([[X[3] + px, Y + s * 4.2 + s * 1.7, pz + 0.3], [X[3] + px, Y + s * 4.2, pz]], 0.42, { seg: 3, radial: 8 }), mat[c]); b.add(P(3), G.sweep([[X[3] + px, Y + s * 4.2, pz], [X[3] + px, Y + s * 7.4, pz]], 0.04, { seg: 2, radial: 3 }), fibre); });
    b.add(P(3), G.sphere(0.7, 10, 8), cen, { p: pos(3, s * 8.6) });
  }
  // telophase: two nuclei, cell stretched and starting to waist
  b.add(P(4), G.profile([[0, -11], [4.6, -10], [7.6, -6], [7.2, -2.6], [5.2, -0.6], [5.0, 0], [5.2, 0.6], [7.2, 2.6], [7.6, 6], [4.6, 10], [0, 11]], { seg: 28, smooth: 3 }), b.std('#f2b6b0', { alpha: 0.22, rough: 0.2, coat: 0.5, double: true, name: 'cell' }), { p: pos(4) });
  for (const s of [-1, 1]) {
    b.add(P(4), G.blob(3.1, { seed: 5, amp: 0.05, ws: 16, hs: 12 }), b.std('#c88cd8', { alpha: 0.4, rough: 0.2, coat: 0.5, double: true, name: 'nucleus' }), { p: pos(4, s * 5.6) });
    const mess2 = [];
    for (let k = 0; k < 3; k++) { const pts = Array.from({ length: 12 }, () => [X[4] + (rand() - 0.5) * 3.4, Y + s * 5.6 + (rand() - 0.5) * 3.4, (rand() - 0.5) * 3.4]); mess2.push(G.sweep(pts, 0.14, { seg: 24, radial: 4 })); }
    b.add(P(4), G.merge(mess2), b.std('#7a2f90', { rough: 0.6, name: 'chromatin' }));
    b.add(P(4), G.sphere(0.6, 10, 8), cen, { p: pos(4, s * 9.6) });
  }
  // cytokinesis: the two daughter cells, each on its own pivot so they can move apart
  const halves = [-1, 1].map((s) => pivotAt(b, P(5), s < 0 ? 'daughter_low' : 'daughter_high', [X[5], Y + s * 6.4, 0]));
  halves.forEach((h, i) => {
    const s = i ? 1 : -1;
    b.add(h.inner, G.at(G.profile([[0, -6.2], [3.8, -5.6], [5.8, -2.6], [5.8, 2], [4.4, 5], [1.6, 6.2], [0, 6.3]], { seg: 24, smooth: 3 }), { s: [1, 1, 1] }), b.std('#f2b6b0', { alpha: 0.24, rough: 0.2, coat: 0.5, double: true, name: 'cell' }), { p: [X[5], Y + s * 6.4, 0], r: [s > 0 ? Math.PI : 0, 0, 0] });
    b.add(h.inner, G.blob(2.8, { seed: 5, amp: 0.05, ws: 16, hs: 12 }), b.std('#c88cd8', { alpha: 0.45, rough: 0.2, coat: 0.5, double: true, name: 'nucleus' }), { p: [X[5], Y + s * 6.8, 0] });
    b.add(h.inner, G.sphere(0.6, 10, 8), cen, { p: [X[5] + 2.8, Y + s * 5.4, 1.2] });
  });

  // A ring that marks the stage being talked about, hidden at rest
  const ring = b.moving('marker', root, { at: [X[0], Y - 8.4, 0], label: 'Stage marker', info: 'A ring that moves along the tray to the stage being described.' });
  b.add(ring.part, G.torus(R + 2.6, 0.5, 8, 40), b.std('#ffd24a', { emissive: '#ffb400', rough: 0.5, name: 'marker' }), { p: [X[0], Y - 8.4, 0], r: [Math.PI / 2, 0, 0] });
  b.place(ring.pivot, { p: [X[0], Y - 8.4, 0], s: 0.001 });
  const step = (i) => [X[i] - X[0], 0, 0];
  const S = 0.001;
  b.clip('tour', [{
    node: ring.pivot,
    scale: [[0, [S, S, S]], [0.3, [1, 1, 1]], [10.7, [1, 1, 1]], [11, [S, S, S]]],
    move: [0, 1, 2, 3, 4, 5].flatMap((i) => [[0.3 + i * 2, step(i)], [0.3 + i * 2 + 1.6, step(i)]]).concat([[11, step(5)]]).map(([t, v]) => [t, v]),
  }]);
  b.clip('split', [
    { node: halves[0].pivot, move: [[0, [0, 3, 0]], [2.5, [0, -1, 0]]] },
    { node: halves[1].pivot, move: [[0, [0, -3, 0]], [2.5, [0, 1, 0]]] },
  ]);
}

const stagesAll = ['part_interphase', 'part_prophase', 'part_metaphase', 'part_anaphase', 'part_telophase', 'part_cytokinesis'];
export const actions = [
  { id: 'tour', label: 'Step through the stages', description: 'A ring moves along the tray from one stage to the next, in order: interphase, prophase, metaphase, anaphase, telophase and cytokinesis.', parts: ['part_marker', ...stagesAll], durationSec: 11, loop: false, reversible: true },
  { id: 'split', label: 'Pinch in two', description: 'The last cell pinches in the middle and the two daughter cells move apart. Each has a full copy of the DNA.', parts: ['part_cytokinesis'], durationSec: 2.5, loop: false, reversible: true },
  { id: 'chromosomes', label: 'Show the chromosomes', description: 'The cells in the middle stages glow, where the chromosomes are visible as they are copied, lined up and pulled apart.', parts: ['part_prophase', 'part_metaphase', 'part_anaphase'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_prophase' }, { id: 'glow_pulse', part: 'part_metaphase' }, { id: 'glow_pulse', part: 'part_anaphase' }] },
];
