import { plate } from '../../recipes.mjs';

// Equal-arm balance with two pans, metres.
export const meta = { grade: '3-5', description: 'An equal-arm balance with a pan on each side, one holding a brass weight and one an apple-sized ball. Watch the beam rock until both sides weigh the same.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'base', 0.34, 0.16, 0.02, 'woodDark', { label: 'Base', info: 'A wooden base.' });
  const pillar = b.part('pillar', root, { label: 'Pillar', info: 'The upright that the beam turns on.', fixed: true });
  b.add(pillar, G.profile([[0.012, 0.02], [0.014, 0.05], [0.007, 0.15], [0.01, 0.2]], { seg: 20, smooth: 3 }), 'brass');
  const pv = b.group('pivot_beam', root, { p: [0, 0.2, 0] });
  const beam = b.part('beam', pv, { label: 'Beam', info: 'Two equal arms. When the masses are equal, the beam stays level.' });
  b.add(beam, G.rbox(0.3, 0.007, 0.012, 0.002), 'brass', { p: [0, 0, 0] });
  b.add(beam, G.extrudeB([[0, 0.02], [0.004, 0], [0, -0.005], [-0.004, 0]], 0.003, { bevel: 0.0005 }), 'steel', { p: [0, 0.0, 0.0] });
  for (const s of [-1, 1]) {
    const pan = b.part(s < 0 ? 'left_pan' : 'right_pan', pv, { label: s < 0 ? 'Left pan' : 'Right pan', info: s < 0 ? 'Holds the brass weight.' : 'Holds the ball.' });
    const x = s * 0.15;
    for (const dz of [-1, 1]) for (const dx of [-1, 1]) b.add(pan, G.sweep([[x, 0, 0], [x + dx * 0.035, -0.09, dz * 0.01]], 0.0006, { seg: 2, radial: 4 }), 'steel');
    b.add(pan, G.profile([[0.0, -0.095], [0.045, -0.092], [0.05, -0.085]], { seg: 28, smooth: 2 }), 'brass', { p: [x, 0, 0] });
    if (s < 0) b.add(pan, G.rcyl(0.014, 0.03, 0.004, 18), 'chrome', { p: [x, -0.078, 0] });
    else b.add(pan, G.sphere(0.03, 22, 16), b.std('#d6453d', { rough: 0.4, coat: 0.6, name: 'ball' }), { p: [x, -0.062, 0] });
  }
  const T = 3;
  b.clip('balance', [{ node: pv, rotate: [[0, [0, 0, 0.18]], [0.8, [0, 0, -0.1]], [1.5, [0, 0, 0.05]], [2.2, [0, 0, -0.02]], [T, [0, 0, 0]]] }]);
}

export const actions = [{ id: 'balance', label: 'Let it settle', description: 'The beam starts tipped to one side and rocks to a standstill, level.', parts: ['part_beam', 'part_left_pan', 'part_right_pan'], durationSec: 3, loop: false, reversible: true }];
