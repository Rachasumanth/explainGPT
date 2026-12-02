import { plate } from '../../recipes.mjs';

// A concave lens in a holder on a rail with three parallel rays, metres. The lens is a biconcave one with a focal length of 12 cm. The
// focus is virtual, on the same side as the light comes from, and is drawn with dashed lines behind the lens.
export const meta = {
  grade: '6-8',
  description: 'A concave lens on a holder with three parallel rays. The lens bends the rays apart so that they spread out, but seem to come from one point behind the lens, the virtual focus. Shine the rays, show the dashed lines back to the focus.',
};

const Y = 0.075;
const F = 0.12;

export async function build(b) {
  const { G } = b;
  plate(b, b.root, 'rail', 0.56, 0.05, 0.014, 'aluminium', { label: 'Rail', info: 'A metal rail with a centimetre scale on which the lens slides.' });
  const holder = b.part('holder', b.root, { label: 'Lens holder', info: 'A clamp that keeps the lens upright.', fixed: true });
  b.add(holder, G.rbox(0.04, 0.016, 0.034, 0.004), 'iron', { p: [0, 0.022, 0] });
  b.add(holder, G.cyl(0.004, 0.004, 0.026, 8), 'steel', { p: [0, 0.042, 0] });
  b.add(holder, G.at(G.profile([[0.052, -0.004], [0.058, -0.004], [0.058, 0.004], [0.052, 0.004]], { seg: 40 }), { r: [0, 0, Math.PI / 2] }), 'black', { p: [0, Y, 0] });
  const lens = b.part('lens', b.root, { label: 'Concave lens', info: 'Thinner in the middle than at the edge, a shape like an hourglass seen from the side. Light that goes through is bent outward, away from the middle, so a concave lens is also called a diverging lens. Glasses for short sight use it.' });
  b.add(lens, G.at(G.profile([[0, -0.0012], [0.02, -0.0022], [0.04, -0.0042], [0.05, -0.0062], [0.05, 0.0062], [0.04, 0.0042], [0.02, 0.0022], [0, 0.0012]], { seg: 40, smooth: 2 }), { r: [0, 0, Math.PI / 2] }), b.std('#d8ecf8', { alpha: 0.35, rough: 0.02, coat: 1, double: true, name: 'lens_glass' }), { p: [0, Y, 0] });
  const axis = b.part('optical_axis', b.root, { label: 'Optical axis', info: 'The straight line through the middle of the lens, at right angles to it. A ray that travels along it is not bent. The rays are drawn parallel to it.' });
  b.add(axis, G.box(0.52, 0.0006, 0.0006), b.std('#8a8e96', { rough: 0.6, name: 'axis' }), { p: [0, Y, 0] });
  const vf = b.moving('virtual_focus', b.root, { at: [-F, Y, 0], label: 'Virtual focus (F)', info: 'The point the spread-out rays seem to come from, 12 cm behind the lens, the focal length. They do not really pass through it, which is why it is called virtual: if you put a screen there, nothing would be seen on it. For a concave lens the focal length is counted as negative.' });
  b.add(vf.part, G.sphere(0.0045, 10, 8), b.std('#ffe14d', { emissive: '#ffcf1a', name: 'focus' }), { p: [-F, Y, 0] });
  b.add(vf.part, G.at(G.torus(0.009, 0.0007, 6, 24), { r: [0, 0, 0] }), b.std('#ffe14d', { emissive: '#ffcf1a', name: 'focus' }), { p: [-F, Y, 0] });
  b.place(vf.pivot, { p: [-F, Y, 0], s: 0.001 });

  const rays = b.moving('rays', b.root, { at: [-0.2, Y, 0], label: 'Rays', info: 'Three rays parallel to the axis. At the lens each is bent away from the axis, the one at the top upward and the one at the bottom downward, and the centre one goes straight on. The three leave as if they had come from the virtual focus.' });
  const mat = b.std('#ffe680', { emissive: '#ffd24a', rough: 1, name: 'ray' });
  for (const dy of [-0.03, 0, 0.03]) b.add(rays.part, G.sweep([[-0.24, Y + dy, 0], [0, Y + dy, 0], [0.2, Y + dy * (1 + 0.2 / F), 0]], 0.0013, { seg: 8, radial: 6 }), mat);
  b.place(rays.pivot, { p: [-0.2, Y, 0], s: 0.001 });
  const virt = b.moving('virtual_rays', b.root, { at: [0, Y, 0], label: 'Dashed lines back to the focus', info: 'Dashes that go from the lens back to the virtual focus, along the lines the spread-out rays seem to come from. The eye sees the rays as if they came from this point, and so sees things through a concave lens as smaller and nearer.' });
  for (const dy of [-0.03, 0.03]) for (let i = 0; i < 8; i++) { const t0 = i / 8; const t1 = (i + 0.55) / 8; b.add(virt.part, G.sweep([[-F * t0, Y + dy * (1 - t0), 0], [-F * t1, Y + dy * (1 - t1), 0]], 0.0008, { seg: 1, radial: 5 }), b.std('#a8aab0', { rough: 0.9, name: 'dash' })); }
  b.place(virt.pivot, { p: [0, Y, 0], s: 0.001 });
  b.clip('diverge_light', [{ node: rays.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1, [1, 1, 1]]] }]);
  b.clip('show_virtual', [{ node: virt.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }, { node: vf.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'diverge_light', label: 'Shine the rays', description: 'Three parallel rays hit the lens, and leave it spread out, each bent away from the axis, except for the one in the middle.', parts: ['part_rays', 'part_lens'], durationSec: 1, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_virtual', label: 'Show the virtual focus', description: 'Dashed lines appear that trace the spread-out rays backwards through the lens to one point, the virtual focus, 12 cm behind it.', parts: ['part_virtual_rays', 'part_virtual_focus'], durationSec: 0.8, loop: false, reversible: true, params: { clipLoop: false } },
];
