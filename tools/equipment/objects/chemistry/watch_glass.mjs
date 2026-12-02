// Watch glass with crystals and a spatula, metres.
export const meta = { grade: '3-5', description: 'A curved watch glass dish holding a few blue crystals, with a steel spatula beside it. It is used to hold a small sample, to look at it, or to cover a beaker. Scoop crystals onto it with the spatula.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const ring = b.part('stand', root, { label: 'Cork ring', info: 'A ring that stops the curved glass rocking on the bench.', fixed: true });
  b.add(ring, G.at(G.torus(0.025, 0.007, 8, 28), { r: [Math.PI / 2, 0, 0] }), 'cork', { p: [0, 0.007, 0] });
  const glass = b.part('glass', root, { label: 'Watch glass', info: 'A shallow dish of glass curved like the glass of an old watch. It is cheap, and good for a small amount of a solid or a few drops of liquid.' });
  b.add(glass, G.profile([[0, 0.012], [0.02, 0.014], [0.045, 0.026], [0.058, 0.038], [0.06, 0.04]], { seg: 40, smooth: 2 }), b.mat('glass!'), { p: [0, 0.0, 0] });
  const cr = b.part('crystals', root, { label: 'Crystals', info: 'Copper sulfate crystals, blue because of the water locked in them.' });
  const cs = [];
  for (let i = 0; i < 9; i++) { const a = i * 2.4; const r = 0.02 * Math.sqrt((i + 0.5) / 9); cs.push(G.at(G.rbox(0.011, 0.009, 0.01, 0.002), { p: [Math.cos(a) * r, 0.0145 + 0.0045, Math.sin(a) * r], r: [0.2, i, 0.3] })); }
  b.add(cr, G.merge(cs), b.std('#2f6fe0', { alpha: 0.9, rough: 0.1, coat: 0.5, name: 'cuso4' }));
  const sp = b.moving('spatula', root, { at: [0.12, 0.03, 0], label: 'Spatula', info: 'A steel spoon-blade. It lifts a small amount of solid without touching it with fingers.' });
  b.add(sp.part, G.rbox(0.13, 0.002, 0.008, 0.001), 'steel', { p: [0.16, 0.036, 0] });
  b.add(sp.part, G.rbox(0.03, 0.002, 0.014, 0.001), 'steel', { p: [0.08, 0.036, 0] });
  b.add(sp.part, G.rbox(0.07, 0.012, 0.014, 0.004), b.std('#d6453d', { rough: 0.6, name: 'handle' }), { p: [0.26, 0.04, 0] });
  b.place(sp.pivot, { p: [0.12, 0.03, 0] });
  b.clip('scoop', [{ node: sp.pivot, move: [[0, [0, 0, 0]], [0.8, [-0.06, -0.012, 0]], [1.4, [-0.06, -0.012, 0]], [2.2, [0, 0, 0]]], rotate: [[0, [0, 0, 0]], [0.8, [0, 0, 0.15]], [1.4, [0, 0, 0.15]], [2.2, [0, 0, 0]]] }]);
}

export const actions = [{ id: 'scoop', label: 'Take a sample', description: 'The spatula dips to the crystals, lifts a few and comes back.', parts: ['part_spatula', 'part_crystals', 'part_glass'], durationSec: 2.2, loop: false, reversible: true }];
