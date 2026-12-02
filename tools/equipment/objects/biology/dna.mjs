import { pivotAt } from '../../anatomy.mjs';

// A stretch of DNA, one unit is a nanometre (the double helix is 2 nm wide, 3.4 nm per turn, ten base pairs per turn). The
// top half can unzip into two strands that each pick up new bases, which is how the molecule copies itself.
export const meta = {
  grade: '6-8',
  unit: 1e-9,
  description: 'A double helix with its two sugar-phosphate backbones and base pairs coloured by type. A pairs with T and G with C. Unzip the top half and watch each strand collect new bases to make two identical molecules.',
};

const N = 34;
const STEP = 0.34;
const R = 1.0;
const OFF = 2.5;
const SPLIT = 18;
const Y0 = 1.2;
const SEQ = 'ATGCCGTAAGCTTGACCGATGGCATTCGAGCATG';
const PAIR = { A: 'T', T: 'A', G: 'C', C: 'G' };
const COL = { A: '#e0503a', T: '#3a78d6', G: '#e8c53a', C: '#46a85a' };
const NAME = { A: 'adenine', T: 'thymine', G: 'guanine', C: 'cytosine' };
const LABEL = { A: 'Adenine (A)', T: 'Thymine (T)', G: 'Guanine (G)', C: 'Cytosine (C)' };
const INFO = {
  A: 'One of the four letters of the code. It always pairs with thymine, joined by two weak hydrogen bonds.',
  T: 'Pairs only with adenine. RNA uses a different letter, uracil, in its place.',
  G: 'Pairs only with cytosine, joined by three hydrogen bonds, which makes G-C pairs a little stronger than A-T pairs.',
  C: 'Pairs only with guanine. The order of the four letters along the strand is the genetic code.',
};

const pos = (i, strand) => {
  const a = i * ((Math.PI * 2) / 10) + (strand ? OFF : 0);
  return [Math.cos(a) * R, Y0 + i * STEP, Math.sin(a) * R];
};
const lerp = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Base', info: 'A plate that holds the model.', fixed: true });
  b.add(base, G.rbox(7, 0.5, 5, 0.2, 2), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 0.25, 0] });
  b.add(base, G.cyl(0.25, 0.3, 0.5, 12), 'steel', { p: [0, 0.75, 0] });

  const F = [0, Y0 + SPLIT * STEP, 0];
  const make = (name, label, info) => {
    const part = b.part(name, root, { label, info });
    const t1 = pivotAt(b, part, `${name}_s1`, F);
    const t2 = pivotAt(b, part, `${name}_s2`, F);
    return { part, bottom: part, top: [t1, t2] };
  };
  const backbone = make('sugar_phosphate_backbone', 'Sugar-phosphate backbone', 'The two long rails of the ladder, made of sugar and phosphate groups joined in a chain. They run in opposite directions and wind round each other in a right-handed spiral.');
  const kinds = {};
  for (const k of 'ATGC') kinds[k] = make(NAME[k], LABEL[k], INFO[k]);
  const hyd = make('hydrogen_bonds', 'Hydrogen bonds', 'Weak links between the paired bases. They are strong enough to hold the strands together but weak enough for the cell to pull them apart when it needs to read or copy the DNA.');
  const news = [pivotAt(b, root, 'new_strand_1', F), pivotAt(b, root, 'new_strand_2', F)];
  const newPart = b.part('new_bases', root, { label: 'New bases', info: 'Loose bases that match each exposed base on the opened strands. An enzyme, DNA polymerase, joins them into a new strand, so each of the two daughter molecules keeps one old strand and gets one new one.' });
  newPart.setTranslation([0, 0, 0]);
  const newTop = [pivotAt(b, newPart, 'nb1', F), pivotAt(b, newPart, 'nb2', F)];

  const bbMat = b.std('#8c93b8', { rough: 0.5, coat: 0.25, name: 'backbone' });
  const phMat = b.std('#e9a23a', { rough: 0.5, coat: 0.25, name: 'phosphate' });
  const bbPts = (s) => Array.from({ length: N + 1 }, (_, i) => pos(i, s));
  const sweepRange = (s, a, c) => {
    // finer spline points so the helix is round
    const pts = [];
    for (let i = a * 3; i <= c * 3; i++) {
      const u = i / 3;
      const ang = u * ((Math.PI * 2) / 10) + (s ? OFF : 0);
      pts.push([Math.cos(ang) * R, Y0 + u * STEP, Math.sin(ang) * R]);
    }
    return G.sweep(pts, 0.2, { seg: pts.length * 2, radial: 8 });
  };
  const phos = (s, a, c) => { const out = []; for (let i = a; i <= c; i++) out.push(G.at(G.sphere(0.3, 8, 6), { p: pos(i, s) })); return G.merge(out); };
  for (const s of [0, 1]) {
    b.add(backbone.part, sweepRange(s, 0, SPLIT), bbMat);
    b.add(backbone.part, phos(s, 0, SPLIT), phMat);
    b.add(backbone.top[s].inner, sweepRange(s, SPLIT, N), bbMat);
    b.add(backbone.top[s].inner, phos(s, SPLIT + 1, N), phMat);
  }

  // Each rung is two half bases that meet in the middle, one on each strand.
  const half = (i, s, kind) => {
    const p = pos(i, s);
    const q = pos(i, 1 - s);
    const m = lerp(p, q, 0.46);
    const m0 = lerp(p, q, 0.12);
    return G.merge([G.sweep([m0, m], kind === 'A' || kind === 'G' ? 0.2 : 0.16, { seg: 2, radial: 6 }), G.at(G.sphere(kind === 'A' || kind === 'G' ? 0.26 : 0.2, 8, 6), { p: m })]);
  };
  const collect = (rows) => { const m = new Map(); for (const [k, g, tgt] of rows) { const key = k + '|' + tgt; if (!m.has(key)) m.set(key, []); m.get(key).push(g); } return m; };
  const lowerRows = [];
  const upperRows = [];
  const hy = { low: [], top: [] };
  for (let i = 1; i < N; i++) {
    const k1 = SEQ[i % SEQ.length];
    const k2 = PAIR[k1];
    const dst = i < SPLIT ? lowerRows : upperRows;
    dst.push([k1, half(i, 0, k1), 0], [k2, half(i, 1, k2), 1]);
    const p = pos(i, 0); const q = pos(i, 1);
    const mid = lerp(p, q, 0.5);
    const n = k1 === 'G' || k1 === 'C' ? 3 : 2;
    for (let j = 0; j < n; j++) (i < SPLIT ? hy.low : hy.top).push(G.at(G.sphere(0.075, 5, 4), { p: lerp(mid, p, (j - (n - 1) / 2) * 0.1) }));
  }
  for (const [key, geos] of collect(lowerRows)) { const [k] = key.split('|'); b.add(kinds[k].part, G.merge(geos), b.std(COL[k], { rough: 0.35, coat: 0.4, name: NAME[k] })); }
  for (const [key, geos] of collect(upperRows)) { const [k, s] = key.split('|'); b.add(kinds[k].top[Number(s)].inner, G.merge(geos), b.std(COL[k], { rough: 0.35, coat: 0.4, name: NAME[k] })); }
  const wmat = b.std('#ffffff', { rough: 0.5, name: 'hbond' });
  b.add(hyd.part, G.merge(hy.low), wmat);
  b.add(hyd.top[0].inner, G.merge(hy.top), wmat);

  // New bases: for each opened rung a copy of the partner half joins the strand that lost it, drawn a little paler.
  const newRows = [[], []];
  for (let i = SPLIT; i < N; i++) {
    const k1 = SEQ[i % SEQ.length];
    const k2 = PAIR[k1];
    newRows[0].push(half(i, 1, k2));
    newRows[1].push(half(i, 0, k1));
  }
  for (const s of [0, 1]) b.add(newTop[s].inner, G.merge(newRows[s]), b.std(s ? '#9ad0ff' : '#ffd0a0', { rough: 0.35, coat: 0.4, name: `new_${s}` }));
  b.place(newTop[0].pivot, { p: F, s: 0.001 });
  b.place(newTop[1].pivot, { p: F, s: 0.001 });

  // ---- animations
  const O = [0, 0, 0];
  const A = 0.5;
  const open = (t0, t1) => [[0, O], [t0, O], [t1, [0, 0, A]]];
  const open2 = (t0, t1) => [[0, O], [t0, O], [t1, [0, 0, -A]]];
  const tracks = [];
  const all = (s) => [backbone, ...Object.values(kinds), hyd].map((p) => p.top[s].pivot);
  for (const n of all(0)) tracks.push({ node: n, rotate: open(0.3, 2) });
  for (const n of all(1)) tracks.push({ node: n, rotate: open2(0.3, 2) });
  b.clip('unzip', tracks);
  const rep = [];
  for (const n of all(0)) rep.push({ node: n, rotate: [[0, O], [0.3, O], [2, [0, 0, A]], [6, [0, 0, A]]] });
  for (const n of all(1)) rep.push({ node: n, rotate: [[0, O], [0.3, O], [2, [0, 0, -A]], [6, [0, 0, -A]]] });
  rep.push({ node: newTop[0].pivot, rotate: [[0, O], [0.3, O], [2, [0, 0, A]], [6, [0, 0, A]]], scale: [[0, [0.001, 0.001, 0.001]], [2.2, [0.001, 0.001, 0.001]], [5, [1, 1, 1]], [6, [1, 1, 1]]] });
  rep.push({ node: newTop[1].pivot, rotate: [[0, O], [0.3, O], [2, [0, 0, -A]], [6, [0, 0, -A]]], scale: [[0, [0.001, 0.001, 0.001]], [2.2, [0.001, 0.001, 0.001]], [5, [1, 1, 1]], [6, [1, 1, 1]]] });
  b.clip('replicate', rep);
  void news;
}

export const actions = [
  { id: 'unzip', label: 'Unzip', description: 'The hydrogen bonds between the bases break from the top and the two strands peel apart into a Y shape, as they do when the cell starts to copy or read the DNA.', parts: ['part_hydrogen_bonds', 'part_sugar_phosphate_backbone'], durationSec: 2, loop: false, reversible: true },
  { id: 'replicate', label: 'Copy the DNA', description: 'The strands unzip and each one collects matching new bases, A with T and G with C, so two identical molecules can form from one.', parts: ['part_new_bases', 'part_adenine', 'part_thymine', 'part_guanine', 'part_cytosine'], durationSec: 6, loop: false, reversible: true },
  { id: 'pairing', label: 'Base pairing', description: 'The hydrogen bonds between the base pairs glow: two for each A-T pair and three for each G-C pair.', parts: ['part_hydrogen_bonds'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_hydrogen_bonds' }] },
];
