import { branchTree, pivotAt } from '../../anatomy.mjs';

// A nerve cell lying on a plate, one unit is a micrometre (the real cell is far longer than this, the axon is
// shortened). The impulse enters through the dendrites on the left, runs along the axon and leaves at the terminals, where
// it crosses a synapse to the next cell on the right.
export const meta = {
  grade: '6-8',
  unit: 1e-6,
  description: 'A neuron with its cell body, nucleus, branching dendrites, a long axon wrapped in myelin, the gaps between the wraps and the terminals, and a magnified synapse to the next cell. Send an impulse down it and watch the chemical message cross the gap.',
};

const Y = 46;
const SX = -62;

const capsule = (r, hl) => {
  const pts = [[0, -hl - r]];
  for (let i = 1; i < 7; i++) { const a = (i / 7) * (Math.PI / 2); pts.push([Math.sin(a) * r, -hl - Math.cos(a) * r * 0.8]); }
  pts.push([r, -hl], [r, hl]);
  for (let i = 6; i >= 1; i--) { const a = (i / 7) * (Math.PI / 2); pts.push([Math.sin(a) * r, hl + Math.cos(a) * r * 0.8]); }
  pts.push([0, hl + r]);
  return pts;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('plate', root, { label: 'Plate', info: 'A plate that holds the model.', fixed: true });
  b.add(base, G.rbox(190, 2, 60, 1.2, 2), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [18, 1, 0] });
  for (const x of [-52, -10, 30, 70]) b.add(base, G.cyl(0.8, 0.9, Y - 2, 8), b.std('#c8d4dc', { alpha: 0.5, rough: 0.2, name: 'post' }), { p: [x, 2 + (Y - 2) / 2, -5] });

  const soma = b.part('cell_body', root, { label: 'Cell body (soma)', info: 'The main part of the cell. It holds the nucleus and the machinery that keeps the neuron alive, and it adds up all the signals that arrive through the dendrites.' });
  b.add(soma, G.blob(15, { seed: 3, amp: 0.08, ws: 28, hs: 20, squash: [1.05, 0.95, 0.9] }), b.std('#d6a0e6', { alpha: 0.62, rough: 0.3, coat: 0.5, double: true, name: 'soma' }), { p: [SX, Y, 0] });
  const nuc = b.part('nucleus', root, { label: 'Nucleus', info: 'Holds the DNA. A neuron stops dividing early in life, which is why damaged nerve cells are so hard to replace.' });
  b.add(nuc, G.sphere(6.4, 20, 14), b.std('#7a3fa0', { alpha: 0.9, rough: 0.4, coat: 0.3, name: 'nucleus' }), { p: [SX - 1, Y + 0.5, 0] });
  b.add(nuc, G.sphere(1.9, 10, 8), b.std('#3b1a50', { rough: 0.6, name: 'nucleolus' }), { p: [SX - 1.5, Y + 1, 3.6] });

  const dend = b.part('dendrites', root, { label: 'Dendrites', info: 'Branching fibres that look like the roots of a tree. They collect signals from thousands of other neurons, each through its own synapse.' });
  const dm = b.std('#c585d8', { rough: 0.5, coat: 0.25, name: 'dendrite' });
  [[-1, 0.5, 0.2], [-0.6, 1, -0.3], [-0.7, -0.9, 0.3], [-0.2, 1, 0.6], [-0.3, -1, -0.5], [-1, -0.1, -0.6]].forEach((d, i) => {
    const n = Math.hypot(...d);
    const dir = d.map((v) => v / n);
    b.add(dend, G.merge(branchTree(G, { from: [SX + dir[0] * 13, Y + dir[1] * 13, dir[2] * 13], dir, len: 15, r: 2.7, depth: 3, spread: 0.65, shrink: 0.72, thin: 0.66, seed: 30 + i, radial: 6, seg: 5, minR: 0.3 })), dm);
  });

  const AX0 = SX + 15;
  const axon = b.part('axon', root, { label: 'Axon', info: 'A single long fibre that carries the signal away from the cell body. In a human, the axon of a motor neuron can be more than a metre long, reaching from the spine to the foot.' });
  const axPts = [[AX0 - 3, Y, 0], [AX0 + 10, Y + 1.4, 0], [AX0 + 30, Y - 1.2, 0], [AX0 + 52, Y + 1, 0], [AX0 + 72, Y, 0]];
  b.add(axon, G.sweep(axPts, (t) => 2.4 - 0.9 * t, { seg: 40, radial: 10 }), b.std('#e8c2f2', { rough: 0.5, coat: 0.25, name: 'axon' }));
  b.add(axon, G.cone(4, 8, 14), b.std('#d6a0e6', { rough: 0.5, name: 'hillock' }), { p: [SX + 16.5, Y, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 1] });

  const my = b.part('myelin_sheath', root, { label: 'Myelin sheath', info: 'A fatty wrapping made by other cells, wound round the axon like tape. It insulates the fibre, so the signal jumps along it ten times faster than it could on a bare axon. In multiple sclerosis the body attacks its own myelin.' });
  const sheath = [];
  const curveY = (x) => { const t = (x - (AX0 - 3)) / 75; return Y + Math.sin(t * 6.2) * 0.9; };
  const segs = [];
  for (let i = 0; i < 5; i++) segs.push(AX0 + 6 + i * 14.6);
  segs.forEach((x, i) => sheath.push(G.at(G.profile(capsule(4.6 - i * 0.18, 4.8), { seg: 22 }), { p: [x, curveY(x), 0], r: [0, 0, Math.PI / 2] })));
  b.add(my, G.merge(sheath), b.std('#f7f3d8', { rough: 0.5, coat: 0.25, name: 'myelin' }));
  const nodes = b.part('nodes_of_ranvier', root, { label: 'Nodes of Ranvier', info: 'The short bare gaps between the myelin sections. The nerve impulse is renewed at each node and seems to leap from one to the next, which is called saltatory conduction.' });
  const ng = [];
  for (let i = 0; i < 4; i++) ng.push(G.at(G.torus(2.1, 0.45, 6, 16), { p: [segs[i] + 7.3, curveY(segs[i] + 7.3), 0], r: [0, Math.PI / 2, 0] }));
  b.add(nodes, G.merge(ng), b.std('#e8a43c', { rough: 0.5, name: 'node' }));

  const TX = AX0 + 72;
  const term = b.part('axon_terminals', root, { label: 'Axon terminals', info: 'The end of the axon splits into small branches that each finish in a swollen bulb. The bulbs hold bags of chemical messengers, the neurotransmitters.' });
  const tm = b.std('#d68ae6', { rough: 0.5, coat: 0.25, name: 'terminal' });
  for (const [dy, dz] of [[6, 0], [-6, 0], [0, 5], [0, -5]]) {
    b.add(term, G.sweep([[TX, Y, 0], [TX + 5, Y + dy * 0.6, dz * 0.6], [TX + 9, Y + dy, dz]], 1.0, { seg: 8, radial: 8 }), tm);
    b.add(term, G.sphere(2.6, 12, 9), tm, { p: [TX + 11, Y + dy, dz] });
  }
  // Synapse, enlarged: the main terminal on the left, the receiving cell on the right, vesicles and receptors.
  const SYN = [TX + 34, Y, 0];
  const syn = b.part('synapse', root, { label: 'Synapse', info: 'The meeting point of two neurons. They do not touch: there is a gap about 20 nanometres wide. The first cell releases chemical messengers into it, and they fit into receptors on the second cell and start its own signal.' });
  b.add(syn, G.blob(9, { seed: 3, amp: 0.05, ws: 18, hs: 12, squash: [1.1, 1, 1] }), b.std('#d68ae6', { alpha: 0.6, rough: 0.3, coat: 0.5, double: true, name: 'bulb' }), { p: [SYN[0] - 2, Y, 0] });
  b.add(syn, G.sweep([[SYN[0] + 16, Y + 14, 0], [SYN[0] + 12, Y + 5, 0], [SYN[0] + 12, Y - 5, 0], [SYN[0] + 16, Y - 14, 0]], 6, { seg: 14, radial: 14, caps: true }), b.std('#9ad0f2', { alpha: 0.55, rough: 0.3, coat: 0.5, double: true, name: 'next_cell' }));
  const ves = [];
  [[-6, 3, 2], [-5, -3, -3], [-9, 1, -2], [-1, 5, 1], [-3, -5, 2], [-8, 5, 3]].forEach(([dx, dy, dz]) => ves.push(G.at(G.sphere(1.4, 8, 6), { p: [SYN[0] + dx, Y + dy, dz] })));
  b.add(syn, G.merge(ves), b.std('#f2c04a', { alpha: 0.85, rough: 0.3, coat: 0.5, name: 'vesicle' }));
  const rec = [];
  for (const dy of [-5, -2.5, 0, 2.5, 5]) rec.push(G.at(G.sphere(0.9, 7, 5), { p: [SYN[0] + 7.6, Y + dy, (dy * 7) % 3] }));
  b.add(syn, G.merge(rec), b.std('#2f8fc4', { rough: 0.5, name: 'receptor' }));
  const nt = pivotAt(b, root, 'messengers', [SYN[0] + 5, Y, 0]);
  const part = b.part('neurotransmitters', nt.inner, { label: 'Neurotransmitters', info: 'The chemical messengers. They cross the gap in a thousandth of a second and then are broken down or taken back up, so each signal is short and sharp.' });
  const dots = [];
  for (let i = 0; i < 14; i++) dots.push(G.at(G.sphere(0.5, 6, 5), { p: [SYN[0] + 4.5 + (i % 3) * 0.9, Y + Math.sin(i * 1.9) * 5, Math.cos(i * 2.3) * 3.5] }));
  b.add(part, G.merge(dots), b.std('#ffd24a', { emissive: '#ffb400', rough: 0.5, name: 'transmitter' }));
  b.place(nt.pivot, { p: [SYN[0] + 5, Y, 0], s: 0.001 });

  const O = [0, 0, 0];
  b.clip('release', [{ node: nt.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.3, [1, 1, 1]], [2.2, [1, 1, 1]], [2.6, [0.001, 0.001, 0.001]]], move: [[0, O], [0.3, O], [2.2, [3.4, 0, 0]], [2.6, [3.4, 0, 0]]] }]);
}

const AX0 = SX + 15;
const P = (pts) => pts.map(([x, y, z = 0]) => [x * 1e-6, y * 1e-6, z * 1e-6]);
const IMPULSE = P([[SX - 40, Y + 12], [SX - 20, Y + 6], [SX - 4, Y], [AX0 + 10, Y + 1.4], [AX0 + 30, Y - 1.2], [AX0 + 52, Y + 1], [AX0 + 72, Y], [AX0 + 80, Y]]);
const shell = ['part_cell_body', 'part_myelin_sheath'];

export const actions = [
  { id: 'impulse', label: 'Send an impulse', description: 'A wave of electrical activity runs from the dendrites through the cell body and along the axon to the terminals.', parts: ['part_dendrites', 'part_axon', 'part_axon_terminals'], durationSec: 2.5, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_axon', params: { path: IMPULSE, speed: 0.12 } }, { id: 'glow_pulse', part: 'part_nodes_of_ranvier' }] },
  { id: 'release', label: 'Cross the synapse', description: 'The signal reaches the terminal, bags of messenger molecules empty into the gap and the molecules fit into receptors on the next cell.', parts: ['part_synapse', 'part_neurotransmitters'], durationSec: 2.6, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the cell body and the myelin sheath to show the nucleus and the axon wrapped inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
