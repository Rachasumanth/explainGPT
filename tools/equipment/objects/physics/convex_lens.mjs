import { plate } from '../../recipes.mjs';

// Convex lens in a holder with three rays meeting at the focus, metres.
export const meta = {
  grade: '6-8',
  description: 'A convex lens on a holder with three parallel rays. The lens bends them so they all cross at one point, the focus.',
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'rail', 0.5, 0.05, 0.014, 'aluminium', { label: 'Rail', info: 'A metal rail with a centimetre scale.' });
  const holder = b.part('holder', root, { label: 'Lens holder', info: 'A clamp that keeps the lens upright.', fixed: true });
  b.add(holder, G.rbox(0.04, 0.016, 0.034, 0.004), 'iron', { p: [0, 0.022, 0] });
  b.add(holder, G.profile([[0.052, -0.004], [0.058, -0.004], [0.058, 0.004], [0.052, 0.004]], { seg: 40 }), 'black', { p: [0, 0.075, 0], r: [0, 0, Math.PI / 2] });
  b.add(holder, G.cyl(0.004, 0.004, 0.026, 8), 'steel', { p: [0, 0.042, 0] });
  const lens = b.part('lens', root, { label: 'Convex lens', info: 'Thicker in the middle than at the edge. Light going through is bent towards the middle.' });
  b.add(lens, G.at(G.profile([[0, -0.005], [0.03, -0.0027, 1], [0.05, 0.0], [0.03, 0.0027], [0, 0.005]].map(([r, y]) => [r, y]), { seg: 40, smooth: 3 }), { r: [0, 0, 0] }), b.std('#d8ecf8', { alpha: 0.35, rough: 0.02, coat: 1, double: true, name: 'lens_glass' }), { p: [0, 0.075, 0], r: [0, 0, Math.PI / 2] });
  const focus = b.part('focal_point', root, { label: 'Focal point', info: 'The spot where parallel rays meet. Its distance from the lens is the focal length.' });
  b.add(focus, G.sphere(0.004, 10, 8), b.std('#ffe14d', { emissive: '#ffcf1a', name: 'focus' }), { p: [0.14, 0.075, 0] });
  const rays = b.moving('rays', root, { at: [-0.1, 0.075, 0], label: 'Rays', info: 'Three rays parallel to the axis. Each bends at the lens and passes through the focal point.' });
  for (const dy of [-0.03, 0, 0.03]) b.add(rays.part, G.sweep([[-0.2, 0.075 + dy, 0], [0, 0.075 + dy, 0], [0.14, 0.075, 0], [0.22, 0.075 - dy * 1.5, 0]], 0.0013, { seg: 12, radial: 6 }), b.std('#ffe680', { emissive: '#ffd24a', rough: 1, name: 'ray' }));
  b.place(rays.pivot, { p: [-0.1, 0.075, 0], s: 0.001 });
  b.clip('focus_light', [{ node: rays.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'focus_light', label: 'Focus light', description: 'Three parallel rays hit the lens, bend, and cross at the focal point.', parts: ['part_rays', 'part_lens', 'part_focal_point'], durationSec: 1, loop: true, reversible: true, params: { clipLoop: false } },
];
