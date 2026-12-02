import { rng } from '../../kit.mjs';
import { pivotAt } from '../../anatomy.mjs';

// A rod-shaped bacterium (E. coli like) lying along X, one unit is a micrometre (the real cell is about 2.5 long). The
// capsule, wall and membrane are shells, the cutaway shows the loop of DNA and the ribosomes in the cytoplasm.
export const meta = {
  grade: '6-8',
  unit: 1e-6,
  description: 'A rod-shaped bacterium with a slime capsule, cell wall, membrane, a loose loop of DNA, small plasmid rings, ribosomes, pili and a spinning flagellum. Make it swim, make it divide in two, and cut it open.',
};

const Y = 1.2;
const HL = 1.0;

// Stadium outline for a lathe: a cylinder of half-length hl with round ends, radius r.
const stadium = (r, hl) => {
  const pts = [[0, -hl - r]];
  for (let i = 1; i < 8; i++) { const a = (i / 8) * (Math.PI / 2); pts.push([Math.sin(a) * r, -hl - Math.cos(a) * r]); }
  pts.push([r, -hl], [r, hl]);
  for (let i = 7; i >= 1; i--) { const a = (i / 8) * (Math.PI / 2); pts.push([Math.sin(a) * r, hl + Math.cos(a) * r]); }
  pts.push([0, hl + r]);
  return pts;
};

export async function build(b) {
  const { G } = b;
  const rand = rng('bacterium');
  const root = b.root;
  const turn = { r: [0, 0, Math.PI / 2], p: [0, Y, 0] };
  const stretch = pivotAt(b, root, 'stretch', [0, Y, 0]);

  const cap = b.part('capsule', stretch.inner, { label: 'Capsule', info: 'A sticky slime coat outside the wall. It protects the cell from drying out and from white blood cells, and helps it stick to surfaces.' });
  b.add(cap, G.profile(stadium(0.78, HL), { seg: 28 }), b.std('#c9e8d0', { alpha: 0.2, rough: 0.2, coat: 0.5, double: true, name: 'capsule' }), turn);
  const wall = b.part('cell_wall', stretch.inner, { label: 'Cell wall', info: 'A strong net of sugars and proteins, the peptidoglycan, that holds the shape and stops the cell bursting. Penicillin works by stopping bacteria from building it.' });
  b.add(wall, G.profile(stadium(0.62, HL), { seg: 28 }), b.std('#7cbf74', { alpha: 0.42, rough: 0.3, coat: 0.4, double: true, name: 'wall' }), turn);
  const mem = b.part('cell_membrane', stretch.inner, { label: 'Cell membrane', info: 'A thin skin of fat just inside the wall. It controls what goes in and out, and in bacteria it also does the job of the mitochondria and makes the energy.' });
  b.add(mem, G.profile(stadium(0.54, HL), { seg: 28 }), b.std('#f0d36a', { alpha: 0.4, rough: 0.25, coat: 0.5, double: true, name: 'membrane' }), turn);
  const cyt = b.part('cytoplasm', stretch.inner, { label: 'Cytoplasm', info: 'The jelly inside, mostly water, full of enzymes and food molecules. All the chemistry of the cell happens here.' });
  b.add(cyt, G.profile(stadium(0.5, HL), { seg: 24 }), b.std('#e8f4d6', { alpha: 0.2, rough: 0.5, double: true, name: 'cytoplasm' }), turn);

  // DNA: one long loop, tangled up in the middle of the cell (there is no nucleus), and two copies for the division.
  const loop = (cx, seed) => {
    const r = rng('nucleoid' + seed);
    const pts = Array.from({ length: 44 }, (_, i) => {
      const a = (i / 44) * Math.PI * 2;
      const k = 3 + (i % 5);
      return [cx + Math.cos(a * 2) * 0.42 + (r() - 0.5) * 0.18, Y + Math.sin(a * k) * 0.25 + (r() - 0.5) * 0.1, Math.sin(a * 2 + 0.7) * 0.3 + (r() - 0.5) * 0.12];
    });
    return G.sweep(pts, 0.022, { seg: 120, radial: 5, closed: true });
  };
  const dna = b.moving('nucleoid', root, { at: [0, Y, 0], label: 'Chromosome (nucleoid)', info: 'A single circular DNA molecule, about a thousand times longer than the cell, folded up into a tangle. It carries all the genes. It is not in a nucleus, which is what makes bacteria prokaryotes.' });
  b.add(dna.part, loop(0, 1), b.std('#d4582a', { rough: 0.4, coat: 0.3, name: 'dna' }));
  const dna2 = b.moving('copy_of_chromosome', root, { at: [0, Y, 0], label: 'Copy of the chromosome', info: 'Before dividing the cell copies its DNA, then each copy goes to one end so each daughter cell gets a full set.' });
  b.add(dna2.part, loop(0, 2), b.std('#e08a2a', { rough: 0.4, coat: 0.3, name: 'dna_copy' }));
  b.place(dna2.pivot, { p: [0, Y, 0], s: 0.001 });

  const pl = b.part('plasmids', root, { label: 'Plasmids', info: 'Small extra rings of DNA that carry spare genes, often for resisting antibiotics. Bacteria can pass them to each other.' });
  for (const [x, y, z, a] of [[0.7, Y - 0.2, 0.2, 0.4], [-0.75, Y + 0.18, -0.15, 1.2], [0.15, Y + 0.28, 0.3, 2]]) b.add(pl, G.torus(0.09, 0.016, 5, 16), b.std('#b03aa0', { rough: 0.4, name: 'plasmid' }), { p: [x, y, z], r: [a, a * 0.6, 0] });

  const ribo = b.part('ribosomes', root, { label: 'Ribosomes', info: 'Thousands of tiny machines that read genes and build proteins. A bacterium has about 20,000 of them, which is a large part of its dry weight.' });
  const dots = [];
  for (let i = 0; i < 120; i++) {
    const x = (rand() - 0.5) * 2.6;
    const rr = 0.42 * Math.sqrt(rand());
    const a = rand() * Math.PI * 2;
    if (Math.abs(x) < 0.45 && rr < 0.34) continue;
    if (Math.abs(x) > 1.0 + Math.sqrt(Math.max(0, 0.16 - rr * rr)) - 0.5) continue;
    dots.push(G.at(G.sphere(0.034, 5, 4), { p: [x, Y + Math.cos(a) * rr, Math.sin(a) * rr] }));
  }
  b.add(ribo, G.merge(dots), b.std('#2f4b8a', { rough: 0.6, name: 'ribosome' }));

  const pili = b.part('pili', root, { label: 'Pili', info: 'Short hairs on the surface. They help the cell stick to things, and a special long one, the sex pilus, joins two bacteria so they can pass DNA across.' });
  const hairs = [];
  for (let i = 0; i < 36; i++) {
    const x = (rand() * 2 - 1) * 1.3;
    const a = rand() * Math.PI * 2;
    const rr = 0.78;
    hairs.push(G.sweep([[x, Y + Math.cos(a) * rr * 0.9, Math.sin(a) * rr * 0.9], [x + 0.03, Y + Math.cos(a) * 1.0, Math.sin(a) * 1.0], [x + 0.08, Y + Math.cos(a) * 1.18, Math.sin(a) * 1.18]], 0.011, { seg: 3, radial: 4, caps: false }));
  }
  b.add(pili, G.merge(hairs), b.std('#8a8f6a', { rough: 0.6, name: 'pilus' }));

  // Flagellum: a rotating corkscrew driven by a motor in the wall, at the left end.
  const fl = b.moving('flagellum', root, { at: [-HL - 0.55, Y, 0], label: 'Flagellum', info: 'A long whip that is a rigid corkscrew turned by a tiny rotary motor in the wall, about a hundred turns a second. Spinning one way it pushes the cell forward, the other way it makes it tumble.' });
  const helix = Array.from({ length: 70 }, (_, i) => { const t = i / 69; const a = t * Math.PI * 2 * 4.5; const amp = 0.17 * Math.min(1, t * 6); return [-HL - 0.55 - t * 4.2, Y + Math.cos(a) * amp, Math.sin(a) * amp]; });
  b.add(fl.part, G.sweep(helix, 0.036, { seg: 120, radial: 6 }), b.std('#c4c88a', { rough: 0.4, coat: 0.3, name: 'flagellum' }));
  b.add(fl.part, G.at(G.cyl(0.07, 0.07, 0.35, 12), { r: [0, 0, Math.PI / 2] }), b.std('#6a6a76', { rough: 0.4, metal: 0.4, name: 'motor' }), { p: [-HL - 0.46, Y, 0] });
  for (const dx of [0, 0.12, 0.24]) b.add(fl.part, G.at(G.torus(0.1 + dx * 0.2, 0.025, 5, 14), { r: [0, Math.PI / 2, 0] }), b.std('#6a6a76', { rough: 0.4, metal: 0.4, name: 'motor' }), { p: [-HL - 0.68 + dx, Y, 0] });

  const sep = b.moving('septum', root, { at: [0, Y, 0], label: 'Dividing wall (septum)', info: 'When the cell is long enough a new wall grows inwards across the middle and pinches it into two daughter cells. This is called binary fission, and in good conditions it can happen every 20 minutes.' });
  b.add(sep.part, G.at(G.profile([[0.05, 0.06], [0.58, 0.07], [0.62, 0], [0.58, -0.07], [0.05, -0.06]], { seg: 26 }), { r: [0, 0, Math.PI / 2] }), b.std('#6bab63', { rough: 0.4, double: true, name: 'septum' }), { p: [0, Y, 0] });
  b.place(sep.pivot, { p: [0, Y, 0], s: 0.001 });

  // ---- animations
  const O = [0, 0, 0];
  b.clip('swim', [
    { node: fl.pivot, rotate: [[0, O], [0.5, [Math.PI, 0, 0]], [1, [Math.PI * 2, 0, 0]], [1.5, [Math.PI * 3, 0, 0]], [2, [Math.PI * 4, 0, 0]]] },
  ]);
  b.clip('divide', [
    { node: stretch.pivot, scale: [[0, [1, 1, 1]], [2.5, [1.9, 1, 1]], [3.5, [1.9, 1, 1]]] },
    { node: dna.pivot, move: [[0, O], [1.5, O], [2.5, [-0.85, 0, 0]], [3.5, [-0.85, 0, 0]]] },
    { node: dna2.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.2, [0.001, 0.001, 0.001]], [1.5, [1, 1, 1]], [3.5, [1, 1, 1]]], move: [[0, O], [1.5, O], [2.5, [0.85, 0, 0]], [3.5, [0.85, 0, 0]]] },
    { node: sep.pivot, scale: [[0, [0.001, 0.001, 0.001]], [2.4, [0.001, 0.001, 0.001]], [3.5, [1, 1, 1]]] },
  ]);
}

const shell = ['part_capsule', 'part_cell_wall', 'part_cell_membrane'];

export const actions = [
  { id: 'swim', label: 'Swim', description: 'The flagellum spins like a propeller and drives the bacterium forward.', parts: ['part_flagellum'], durationSec: 2, loop: true, reversible: true },
  { id: 'divide', label: 'Divide', description: 'The cell copies its DNA, stretches, the two copies move to opposite ends and a new wall grows across the middle. One cell becomes two.', parts: ['part_nucleoid', 'part_copy_of_chromosome', 'part_septum', 'part_cell_wall'], durationSec: 3.5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the capsule, wall and membrane to show the DNA, the plasmids and the ribosomes in the cytoplasm.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
