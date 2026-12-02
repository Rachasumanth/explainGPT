import { plate } from '../../recipes.mjs';

// Mass on a spring with a ruler behind it, metres.
export const meta = {
  grade: '9-12',
  description: 'A brass mass hanging from a coil spring on a stand, with a ruler beside it. Pull it down and it bounces up and down at a steady rate.',
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'base', 0.28, 0.18, 0.016, 'iron', { label: 'Base', info: 'A heavy iron base.' });
  const stand = b.part('bracket', root, { label: 'Stand and bracket', info: 'A rod with an arm that holds the top of the spring.', fixed: true });
  b.add(stand, G.cyl(0.007, 0.007, 0.5, 12), 'steel', { p: [-0.09, 0.266, 0] });
  b.add(stand, G.at(G.cyl(0.005, 0.005, 0.13, 10), { r: [0, 0, Math.PI / 2] }), 'steel', { p: [-0.03, 0.52, 0] });
  b.add(stand, G.rbox(0.02, 0.01, 0.02, 0.003), 'iron', { p: [0.03, 0.512, 0] });
  const ruler = b.part('ruler', root, { label: 'Ruler', info: 'A centimetre scale to read how far the mass moves.', fixed: true });
  b.add(ruler, G.rbox(0.03, 0.4, 0.004, 0.001), b.std('#f2cf2e', { rough: 0.5 }), { p: [0.085, 0.31, -0.03] });
  const marks = [];
  for (let i = 0; i <= 40; i++) marks.push(G.at(G.box(i % 5 === 0 ? 0.014 : 0.008, 0.0006, 0.0006), { p: [0.085 - 0.007 + (i % 5 === 0 ? 0 : 0.003), 0.11 + i * 0.01, -0.0275] }));
  b.add(ruler, G.merge(marks), 'black');
  [0, 10, 20, 30, 40].forEach((n) => b.add(ruler, G.text(String(n), { size: 0.007, depth: 0.0005, weight: 0.001, align: 'right' }), 'black', { p: [0.075, 0.1065 + n * 0.01, -0.0275] }));

  const top = 0.508;
  const spring = b.group('pivot_spring', root, { p: [0.03, top, 0] });
  const coil = b.part('spring', spring, { label: 'Spring', info: 'A steel coil. It pulls back with a force in proportion to how far it is stretched, which is Hooke\'s law.' });
  b.add(coil, G.sweep(Array.from({ length: 80 }, (_, k) => { const t = k / 79; return [Math.cos(t * 16 * Math.PI * 2) * 0.012, -t * 0.2, Math.sin(t * 16 * Math.PI * 2) * 0.012]; }), 0.0012, { seg: 160, radial: 5, caps: false }), 'steel');
  const mass = b.group('pivot_mass', root, { p: [0, 0, 0] });
  const m = b.part('mass', mass, { label: 'Mass', info: 'A brass cylinder. A bigger mass makes the bounce slower.' });
  b.add(m, G.rcyl(0.022, 0.05, 0.004, 28), 'brass', { p: [0.03, top - 0.2 - 0.03, 0] });
  b.add(m, G.torus(0.006, 0.0015, 6, 12), 'steel', { p: [0.03, top - 0.2 + 0.003, 0], r: [Math.PI / 2, 0, 0] });
  const T = 1.4;
  const dy = (k) => -0.06 * Math.cos((k / 8) * Math.PI * 2) + 0.06;
  const ks = Array.from({ length: 9 }, (_, k) => k);
  b.clip('bounce', [
    { node: mass, move: ks.map((k) => [(k / 8) * T, [0, -dy(k) * 1, 0]]) },
    { node: spring, scale: ks.map((k) => [(k / 8) * T, [1, 1 + dy(k) / 0.2, 1]]) },
  ]);
}

export const actions = [
  { id: 'bounce', label: 'Bounce', description: 'The mass is pulled down 12 centimetres and let go. It moves up and down about once every second and a half.', parts: ['part_mass', 'part_spring'], durationSec: 1.4, loop: true, reversible: true },
];
