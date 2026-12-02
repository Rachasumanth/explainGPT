import { rng } from '../../kit.mjs';
import { pivotAt } from '../../anatomy.mjs';

// A coronavirus-like enveloped virus about to infect a cell, one unit is a nanometre (the virus is about 100 across).
// The envelope is the shell the cutaway opens. Below it a piece of the host cell membrane carries receptors.
export const meta = {
  grade: '6-8',
  unit: 1e-9,
  description: 'An enveloped virus with its spike proteins, fat envelope, membrane proteins, the coiled genome inside and a piece of host cell with receptors under it. Watch it dock on a receptor, release its genes into the cell, and cut it open.',
};

const R = 50;
const VY = 150;
const spikeAt = (i, n) => {
  const y = 1 - (2 * (i + 0.5)) / n;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.399963;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const virus = pivotAt(b, root, 'virus', [0, VY, 0]);

  const env = b.part('envelope', virus.inner, { label: 'Envelope', info: 'A skin of fat stolen from the cell that made the virus. Soap and alcohol dissolve it, which is why washing your hands works against this kind of virus.' });
  b.add(env, G.sphere(R, 40, 28), b.std('#e8c0a0', { alpha: 0.46, rough: 0.2, coat: 0.6, double: true, name: 'envelope' }), { p: [0, VY, 0] });

  // Spikes: a stalk with a bulb on top, about forty of them, pointing straight out.
  const spikes = b.part('spike_proteins', virus.inner, { label: 'Spike proteins', info: 'The crown that gives coronaviruses their name. Each spike has a tip shaped to fit a receptor on a human cell, like a key in a lock. Vaccines teach the body to recognise it.' });
  const sp = [];
  const N = 42;
  for (let i = 0; i < N; i++) {
    const [x, y, z] = spikeAt(i, N);
    const base = [x * (R - 4), VY + y * (R - 4), z * (R - 4)];
    const tip = [x * (R + 24), VY + y * (R + 24), z * (R + 24)];
    sp.push(G.sweep([base, tip], 3.2, { seg: 2, radial: 6 }));
    sp.push(G.at(G.blob(8.5, { seed: i, amp: 0.1, ws: 8, hs: 6, squash: [1, 1, 1] }), { p: [x * (R + 30), VY + y * (R + 30), z * (R + 30)] }));
  }
  b.add(spikes, G.merge(sp), b.std('#c8452e', { rough: 0.45, coat: 0.25, name: 'spike' }));

  const mem = b.part('membrane_proteins', virus.inner, { label: 'Membrane and envelope proteins', info: 'Smaller proteins set in the envelope. They hold the shape of the virus and help it assemble inside a host cell.' });
  const mp = [];
  for (let i = 0; i < 70; i++) {
    const [x, y, z] = spikeAt(i + 0.5, 70);
    mp.push(G.at(G.sphere(3.2, 6, 5), { p: [x * (R + 1), VY + y * (R + 1), z * (R + 1)] }));
  }
  b.add(mem, G.merge(mp), b.std('#d9a23a', { rough: 0.5, name: 'm_protein' }));

  // Genome: a long single strand of RNA wound up inside a protein coat
  const rnaP = pivotAt(b, root, 'genome', [0, VY, 0]);
  const rna = b.part('rna_genome', rnaP.inner, { label: 'RNA genome', info: 'A single strand of RNA, about 30,000 letters long, one of the longest of any RNA virus. It is the set of instructions the virus needs to make copies of itself.' });
  const rand = rng('rna');
  const coil = Array.from({ length: 90 }, (_, i) => { const t = i / 89; const a = t * Math.PI * 14; const r = 21 * Math.sin(t * Math.PI) ** 0.5; return [Math.cos(a) * r * Math.cos(t * 9), VY + (t - 0.5) * 44 + Math.sin(a * 2) * 4, Math.sin(a) * r * Math.cos(t * 9) + (rand() - 0.5) * 2]; });
  b.add(rna, G.sweep(coil, 2.2, { seg: 200, radial: 6 }), b.std('#2f7fc4', { rough: 0.5, coat: 0.3, name: 'rna' }));
  const nc = b.part('nucleocapsid', rnaP.inner, { label: 'Nucleocapsid', info: 'Many copies of one protein that coat the RNA like beads on a string. They protect the genome and pack it into the small space inside.' });
  const beads = [];
  for (let i = 3; i < 87; i += 2) { const p = coil[i]; beads.push(G.at(G.sphere(4.2, 7, 5), { p })); }
  b.add(nc, G.merge(beads), b.std('#8ec6e8', { alpha: 0.85, rough: 0.35, coat: 0.4, name: 'n_protein' }));

  // Host cell surface under the virus, with receptors that the spikes fit
  const host = b.part('host_cell_membrane', root, { label: 'Host cell membrane', info: 'The surface of a lung cell. It is a double layer of fat with proteins set in it, and some of these proteins are the doorways the virus uses.' });
  const slab = G.rbox(280, 28, 200, 6, 3);
  b.add(host, slab, b.std('#f2b79a', { rough: 0.5, coat: 0.25, name: 'host' }), { p: [0, 14, 0] });
  const heads = [];
  for (let i = 0; i < 26; i++) heads.push(G.at(G.sphere(5.5, 8, 6), { p: [-110 + (i * 53) % 220, 28 + (i % 3) * 1.5, -75 + (i * 37) % 150], s: [1, 0.55, 1] }));
  b.add(host, G.merge(heads), b.std('#f0cf9a', { rough: 0.5, name: 'lipid' }));
  const rec = b.part('receptors', root, { label: 'Receptors', info: 'Proteins on the cell surface with a groove that the spike tip fits into. The virus can only infect cells that carry a receptor it can bind to, which is why each virus attacks only certain cell types.' });
  const rg = [];
  const rcv = [[0, 0], [70, 30], [-72, 38], [-30, -56], [38, -60], [104, -30], [-104, -4], [10, 70]];
  rcv.forEach(([x, z], i) => {
    rg.push(G.sweep([[x, 26, z], [x, 45, z]], 3.6, { seg: 2, radial: 6 }));
    rg.push(G.at(G.blob(8, { seed: i + 3, amp: 0.1, ws: 8, hs: 6, squash: [1, 1.1, 1] }), { p: [x - 2, 52, z] }));
    rg.push(G.at(G.blob(8, { seed: i + 13, amp: 0.1, ws: 8, hs: 6, squash: [1, 1.1, 1] }), { p: [x + 5, 52, z] }));
  });
  b.add(rec, G.merge(rg), b.std('#3fa0b4', { rough: 0.45, coat: 0.3, name: 'receptor' }));

  // ---- animations: the virus sinks until its lowest spike meets the central receptor, then the RNA leaves through the membrane.
  const O = [0, 0, 0];
  const down = [0, -(VY - 52 - R - 30) + 14, 0];
  b.clip('attach', [{ node: virus.pivot, move: [[0, O], [2.2, down]], rotate: [[0, O], [1.1, [0.1, 0.3, 0.08]], [2.2, O]] }]);
  b.clip('infect', [
    { node: virus.pivot, move: [[0, O], [1.6, down], [5, down]] },
    { node: rnaP.pivot, move: [[0, O], [1.6, O], [2.4, [0, -22, 0]], [4, [0, -95, 0]], [5, [0, -118, 0]]], scale: [[0, [1, 1, 1]], [2.4, [1, 1, 1]], [4, [0.7, 0.7, 0.7]], [5, [0.5, 0.5, 0.5]]] },
  ]);
  b.clip('wiggle', [{ node: virus.pivot, rotate: [[0, O], [1, [0.12, 0.5, 0.08]], [2, [-0.08, 1, -0.08]], [3, [0, 1.6, 0]]] }]);
}

const shell = ['part_envelope'];

export const actions = [
  { id: 'attach', label: 'Dock on a cell', description: 'The virus drifts down and a spike fits into a receptor on the cell surface. This is the first step of an infection.', parts: ['part_spike_proteins', 'part_receptors'], durationSec: 2.2, loop: false, reversible: true },
  { id: 'infect', label: 'Infect the cell', description: 'After docking, the envelope fuses with the cell and the RNA genome slips inside, where the cell will read it and start to make new viruses.', parts: ['part_rna_genome', 'part_nucleocapsid', 'part_host_cell_membrane'], durationSec: 5, loop: false, reversible: true },
  { id: 'wiggle', label: 'Tumble', description: 'The virus turns slowly so every side can be seen, as it drifts about in the fluid outside cells.', parts: ['part_envelope', 'part_spike_proteins'], durationSec: 3, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the envelope to show the nucleocapsid and the RNA genome coiled inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
