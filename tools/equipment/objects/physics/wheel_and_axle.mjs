// Windlass: a large wheel on a small axle lifts a bucket, metres.
export const meta = { grade: '6-8', description: 'A well-style windlass: a big wheel fixed to a thin drum, with a rope and a bucket. Turn the wheel and the bucket rises, because a small push on the big wheel gives a large pull on the rope.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const frame = b.part('frame', root, { label: 'Frame', info: 'Two wooden uprights and a base that hold the axle.', fixed: true });
  b.add(frame, G.rbox(0.36, 0.02, 0.2, 0.004), 'woodDark', { p: [0, 0.01, 0] });
  for (const s of [-1, 1]) b.add(frame, G.rbox(0.02, 0.3, 0.03, 0.004), 'woodDark', { p: [0, 0.17, s * 0.075] });
  const turn = b.group('pivot_turn', root, { p: [0, 0.3, 0] });
  const axle = b.part('axle', turn, { label: 'Axle drum', info: 'A narrow drum the rope winds onto. A small radius means a small distance for the rope, so the lift is easy.' });
  b.add(axle, G.at(G.cyl(0.02, 0.02, 0.12, 20), { r: [Math.PI / 2, 0, 0] }), 'wood');
  b.add(axle, G.at(G.cyl(0.006, 0.006, 0.19, 10), { r: [Math.PI / 2, 0, 0] }), 'steel');
  const wheel = b.part('wheel', turn, { label: 'Wheel', info: 'A big wheel rigidly joined to the drum. Pushing its rim over a long distance moves the rope a short distance with a strong force.' });
  b.add(wheel, G.at(G.torus(0.12, 0.007, 8, 48), { p: [0, 0, 0.07] }), 'wood');
  for (let i = 0; i < 8; i++) b.add(wheel, G.box(0.115, 0.006, 0.006), 'wood', { p: [Math.cos((i / 8) * Math.PI) * 0.0, 0, 0.07], r: [0, 0, (i / 8) * Math.PI] });
  b.add(wheel, G.cyl(0.012, 0.012, 0.02, 14), 'brass', { p: [0, 0, 0.07], r: [Math.PI / 2, 0, 0] });
  b.add(wheel, G.cyl(0.006, 0.006, 0.04, 8), 'steel', { p: [0.118, 0.0, 0.07 + 0.02], r: [Math.PI / 2, 0, 0] });
  const load = b.moving('bucket', root, { at: [0, 0.2, -0.03], label: 'Bucket and rope', info: 'The load. The rope winds onto the drum as the wheel turns, and the bucket rises.' });
  b.add(load.part, G.cyl(0.0015, 0.0015, 0.18, 6), b.std('#d8c08a', { rough: 0.9, name: 'rope' }), { p: [0, 0.2, -0.03] });
  b.add(load.part, G.profile([[0.0, 0.0], [0.032, 0.0], [0.04, 0.05], [0.0, 0.05]], { seg: 24 }), b.std('#7a5a3a', { rough: 0.7, double: true, name: 'bucket' }), { p: [0, 0.075, -0.03] });
  b.add(load.part, G.torus(0.036, 0.0015, 6, 24), 'steel', { p: [0, 0.126, -0.03], r: [Math.PI / 2, 0, 0] });
  const T = 4;
  b.clip('crank', [{ node: turn, rotate: Array.from({ length: 9 }, (_, k) => [(k / 8) * T, [0, 0, (k / 8) * Math.PI * 2]]) }, { node: load.pivot, move: [[0, [0, 0, 0]], [T, [0, 0.0 + 0.0, 0]]].map(([t]) => [t, [0, (t / T) * 0.126, 0]]) }]);
}

export const actions = [{ id: 'crank', label: 'Turn the wheel', description: 'The wheel makes one full turn, the rope winds onto the drum and the bucket rises by the drum\'s circumference, 12.6 centimetres.', parts: ['part_wheel', 'part_axle', 'part_bucket'], durationSec: 4, loop: false, reversible: true }];
