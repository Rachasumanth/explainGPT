// A human chromosome at metaphase, true size, one unit is a micrometre: about 5 micrometres long and 1.4 wide, two sister
// chromatids joined at the centromere, held by spindle fibres between the two poles of the cell. The spindle poles are drawn
// 8 micrometres apart, closer than a real cell's 10 to 20. The chain of beads is drawn about 10 times bigger than it should be.
export const meta = {
  grade: '9-12',
  unit: 1e-6,
  description: 'A human chromosome at metaphase, with its two sister chromatids joined at the centromere, the short and long arms, the banding, the telomeres, kinetochores and spindle fibres. Cut the chromatids open to see the coiled chromatin, and pull the chromatids apart as in anaphase.',
};

const CY = 9;
const bandsAt = (y) => 0.5 + 0.5 * Math.sin(y * 4.2) * Math.cos(y * 1.3 + 0.6);

export async function build(b) {
  const { G } = b;
  const st = b.part('stand', b.root, { label: 'Stand', info: 'A base and a post that hold the model. In a cell the chromosomes lie in the middle of the spindle.', fixed: true });
  b.add(st, G.rcyl(14, 0.6, 0.2, 40), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 0.3, 0] });
  b.add(st, G.cyl(0.18, 0.22, CY - 4.4, 10), 'steel', { p: [-0, 0.6 + (CY - 4.4 - 0.6) / 2, -1.6] });

  const mid = b.group('pivot_chromosome', b.root, { p: [0, CY, 0] });
  // A chromatid: a thick tube from the tip of the short arm through the centromere to the end of the long arm.
  const path = (s) => [[s * 0.55, 1.5, 0], [s * 0.45, 0.8, 0], [s * 0.3, 0.0, 0], [s * 0.45, -1.1, 0], [s * 0.7, -2.4, 0], [s * 0.85, -3.5, 0]];
  const arms = (s) => G.sweep(path(s), (t) => (t < 0.2 ? 0.33 + t * 0.4 : t > 0.35 && t < 0.5 ? 0.3 + (0.5 - Math.abs(t - 0.42)) * 0.1 : 0.4), { seg: 40, radial: 14 });
  const build1 = (s, id, label, info, tint) => {
    const mv = b.moving(id, mid, { at: [s * 0.3, 0, 0], label, info });
    const g = arms(s);
    G.paint(g, (x, y, z) => { const k = bandsAt(y); return [tint[0] * (0.75 + 0.25 * k), tint[1] * (0.65 + 0.35 * k), tint[2] * (0.75 + 0.25 * k)]; });
    b.add(mv.part, g, b.std('#ffffff', { rough: 0.5, coat: 0.3, double: true, name: `chromatid_${s}` }));
    b.add(mv.part, G.sphere(0.4, 12, 8), b.std('#8a5aa8', { rough: 0.5, name: 'telomere' }), { p: [s * 0.55, 1.62, 0] });
    b.add(mv.part, G.sphere(0.43, 12, 8), b.std('#8a5aa8', { rough: 0.5, name: 'telomere' }), { p: [s * 0.85, -3.62, 0] });
    return mv;
  };
  const A = build1(-1, 'chromatid_a', 'Sister chromatid (left)', 'One of the two identical copies of the chromosome, made when the DNA was copied before the cell divided. Each is a single, very long DNA molecule, about 4 cm if it were stretched, packed into a rod 5 micrometres long, 8,000 times shorter. The two stay joined until anaphase.', [0.55, 0.38, 0.68]);
  const B = build1(1, 'chromatid_b', 'Sister chromatid (right)', 'The second copy. It has exactly the same genes as the first, in the same order, so that when they are pulled apart each new cell gets a full set. A chromosome has this X shape only for a short time during cell division, at other times it is a thin thread.', [0.5, 0.34, 0.64]);

  const cen = b.part('centromere', mid, { label: 'Centromere', info: 'The pinched waist where the two chromatids are held together. Its DNA is a special repeating sequence, and a ring of protein, cohesin, glues the chromatids here until anaphase. Its place divides each chromosome into a short arm, called p, and a long arm, called q.' });
  b.add(cen, G.sphere(0.34, 12, 8), b.std('#4a2a68', { rough: 0.5, coat: 0.3, name: 'centromere' }), { p: [0, 0, 0], s: [1.4, 1, 1] });

  const sa = b.part('short_arm', mid, { label: 'Short arm (p)', info: 'The upper arm above the centromere, called p from the French "petit". It is the shorter of the two arms. In this chromosome the arm holds fewer genes than the long arm.' });
  b.add(sa, G.at(G.torus(0.6, 0.03, 4, 18, Math.PI), { r: [0, 0, 0], p: [0, 1.5, 0] }), b.std('#f2cf2e', { emissive: '#c89a10', rough: 0.5, name: 'arm_mark' }), { p: [0, 0.15, 0.9] });
  const la = b.part('long_arm', mid, { label: 'Long arm (q)', info: 'The lower arm below the centromere, called q simply because it follows p in the alphabet. It carries more genes. Doctors name places on a chromosome by the arm and the band number, such as 7q31, the place of the cystic fibrosis gene.' });
  b.add(la, G.at(G.torus(0.6, 0.03, 4, 18, Math.PI), { p: [0, -1.8, 0.9] }), b.std('#f2cf2e', { emissive: '#c89a10', rough: 0.5, name: 'arm_mark' }));

  const kin = b.part('kinetochores', mid, { label: 'Kinetochores', info: 'A disc of protein built on each side of the centromere. It is the grip for the spindle fibres: each chromatid has one, facing one pole. The fibres pull on it and shorten, which drags the chromatids apart. A cell checks that every kinetochore has a fibre before it goes ahead.' });
  for (const s of [-1, 1]) b.add(kin, G.cyl(0.38, 0.38, 0.12, 16), b.std('#e08a3a', { rough: 0.5, coat: 0.25, name: 'kinetochore' }), { p: [s * 0.78, 0, 0], r: [0, 0, Math.PI / 2] });

  const sp = b.part('spindle_fibres', b.root, { label: 'Spindle fibres', info: 'Hollow rods of the protein tubulin, called microtubules, that run from each of the two poles of the cell (centrosomes) to the kinetochores. They grow and shrink: when they shorten they pull the chromatids to opposite poles. About 20 fibres join each kinetochore, only a few are drawn.' });
  for (const s of [-1, 1]) {
    const fibres = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; fibres.push(G.tube([[s * 0.82, CY, 0], [s * 4.4, CY + Math.cos(a) * 0.6, Math.sin(a) * 0.6], [s * 8.2, CY + Math.cos(a) * 0.3, Math.sin(a) * 0.3]], 0.05, 20, 4)); }
    b.add(sp, G.merge(fibres), b.std('#7ab8e8', { rough: 0.5, name: 'microtubule' }));
    b.add(sp, G.sphere(0.7, 14, 10), b.std('#5a8ac8', { rough: 0.5, coat: 0.3, name: 'centrosome' }), { p: [s * 8.4, CY, 0] });
  }

  const chromatin = b.part('chromatin_coil', mid, { label: 'Coiled chromatin', info: 'Inside each chromatid the DNA is packed in levels. It winds twice round bundles of histone protein (beads), the beads coil into a 30 nanometre fibre, which makes loops, and the loops fold into the rod. Seen cut open, the chromatid is a coil of fibre. This is how 2 metres of DNA fits in a nucleus of 6 micrometres.' });
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 90; i++) { const y = -3.3 + (i / 90) * 4.6; const a = i * 0.75; const cx = s * (0.45 + 0.1 * Math.sin(y * 0.7)); pts.push([cx + Math.cos(a) * 0.17, y, Math.sin(a) * 0.17]); }
    b.add(chromatin, G.tube(pts, 0.04, 90, 4), b.std('#d8c0f0', { emissive: '#6a4a98', rough: 0.5, name: 'fibre' }));
  }

  const beads = b.part('nucleosome_beads', b.root, { label: 'DNA on beads (enlarged)', info: 'The first level of packing, drawn about 10 times too big beside the chromosome. A stretch of DNA, about 147 base pairs, wraps nearly twice round a core of eight histone proteins, making a bead called a nucleosome, 11 nm wide. A string of beads, joined by DNA, looks like beads on a thread.' });
  for (let i = 0; i < 5; i++) {
    const x = 6 + i * 1.3 - 4;
    const p = [x, 1.4 + Math.sin(i * 1.4) * 0.5, 3.8];
    b.add(beads, G.sphere(0.5, 14, 10), b.std('#4a78c8', { rough: 0.5, coat: 0.25, name: 'histone' }), { p });
    b.add(beads, G.at(G.torus(0.52, 0.09, 6, 22), { r: [0.3, 1.1, 0] }), b.std('#e86a3a', { rough: 0.5, name: 'dna' }), { p });
    b.add(beads, G.at(G.torus(0.52, 0.09, 6, 22), { r: [0.3, 1.1, 0] }), b.std('#e86a3a', { rough: 0.5, name: 'dna' }), { p: [p[0] + 0.12, p[1] + 0.12, p[2]] });
    if (i < 4) b.add(beads, G.tube([p, [p[0] + 0.65, p[1] + Math.sin((i + 1) * 1.4) * 0.25 - Math.sin(i * 1.4) * 0.25 + 0.0, p[2] + 0.3], [x + 1.3, 1.4 + Math.sin((i + 1) * 1.4) * 0.5, 3.8]], 0.08, 8, 5), b.std('#e86a3a', { rough: 0.5, name: 'dna' }));
  }

  // Anaphase: the chromatids part and the V's point at the centromere.
  b.clip('anaphase', [
    { node: A.pivot, move: [[0, [0, 0, 0]], [1, [0, 0, 0]], [3.5, [-3.4, 0, 0]], [5, [-3.4, 0, 0]]], rotate: [[0, [0, 0, 0]], [1, [0, 0, 0]], [3.5, [0, 0, 0.45]], [5, [0, 0, 0.45]]] },
    { node: B.pivot, move: [[0, [0, 0, 0]], [1, [0, 0, 0]], [3.5, [3.4, 0, 0]], [5, [3.4, 0, 0]]], rotate: [[0, [0, 0, 0]], [1, [0, 0, 0]], [3.5, [0, 0, -0.45]], [5, [0, 0, -0.45]]] },
  ]);
}

const shell = ['part_chromatid_a', 'part_chromatid_b'];
export const actions = [
  { id: 'anaphase', label: 'Pull the chromatids apart', description: 'The glue at the centromere lets go and the spindle fibres shorten, dragging the sister chromatids to opposite poles with the centromere leading and the arms trailing in a V. Each new cell now gets one complete copy.', parts: ['part_chromatid_a', 'part_chromatid_b', 'part_centromere', 'part_kinetochores'], durationSec: 5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Open the chromatids', description: 'Cuts both chromatids in half along their length to show the coiled fibre of chromatin inside each one.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'spindle_glow', label: 'Spindle pulls', description: 'The spindle fibres and kinetochores glow, to show the tug of war between the two poles that holds the chromosome in the middle of the cell.', parts: ['part_spindle_fibres', 'part_kinetochores'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_spindle_fibres' }] },
];
