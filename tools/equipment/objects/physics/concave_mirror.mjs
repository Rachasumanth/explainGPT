import { plate } from '../../recipes.mjs';

// A concave spherical mirror on a rail, metres. The radius of curvature is 40 cm, so the focal length is 20 cm. The mirror's depth
// is much more than a real small mirror needs, and the rays are drawn near the axis to be at a point focus.
export const meta = {
  grade: '9-12',
  description: 'A concave mirror on a rail with rays of light. Parallel rays reflect through one point, the focus, half way to the centre of curvature. An arrow in front of it makes an upside-down image, which you can show with two construction rays. Shine the rays, show the image.',
};

const Y = 0.1;
const XM = 0.26;
const RC = 0.4;
const FX = XM - RC / 2;
const sag = (r) => RC - Math.sqrt(RC * RC - r * r);

export async function build(b) {
  const { G } = b;
  plate(b, b.root, 'rail', 0.74, 0.06, 0.014, 'aluminium', { label: 'Rail', info: 'A metal rail with a centimetre scale on which the parts stand.' });
  const holder = b.part('holder', b.root, { label: 'Mirror holder', info: 'A block and a post that hold the mirror upright and facing the rays.', fixed: true });
  b.add(holder, G.rbox(0.05, 0.016, 0.05, 0.004), 'iron', { p: [XM + 0.03, 0.022, 0] });
  b.add(holder, G.cyl(0.005, 0.005, Y - 0.03, 8), 'steel', { p: [XM + 0.03, 0.03 + (Y - 0.03) / 2, 0] });
  const prof = Array.from({ length: 9 }, (_, i) => { const r = (i / 8) * 0.075; return [r + 0.0005, sag(r)]; });
  const mirror = b.part('mirror', b.root, { label: 'Concave mirror', info: 'A curved mirror whose silvered surface is on the inside of a part of a sphere, like the inside of a spoon. It reflects parallel rays so that they come together at a point. Used for the torch reflector, a telescope, a make-up mirror and a satellite dish.' });
  b.add(mirror, G.at(G.at(G.lathe(prof, 36), { r: [0, 0, Math.PI / 2] }), {}), b.std('#d9dde2', { metal: 1, rough: 0.06, double: true, name: 'mirror' }), { p: [XM, Y, 0] });
  b.add(mirror, G.at(G.torus(0.075, 0.003, 6, 40), { r: [0, Math.PI / 2, 0] }), 'iron', { p: [XM - sag(0.075), Y, 0] });
  const axis = b.part('optical_axis', b.root, { label: 'Principal axis', info: 'The line through the middle of the mirror and its centre of curvature. A ray along it comes back along itself.' });
  b.add(axis, G.box(0.62, 0.0006, 0.0006), b.std('#8a8e96', { rough: 0.6, name: 'axis' }), { p: [XM - 0.31, Y, 0] });
  const pts = b.part('key_points', b.root, { label: 'Focus and centre of curvature', info: 'F is the focus, where parallel rays meet, 20 cm in front of the mirror, half the radius of the sphere. C is the centre of curvature, the middle of the sphere the mirror is part of, 40 cm in front of the mirror. The focal length is half the radius of curvature, f = R / 2.' });
  b.add(pts, G.sphere(0.005, 10, 8), b.std('#ffe14d', { emissive: '#ffcf1a', name: 'focus' }), { p: [FX, Y, 0] });
  b.add(pts, G.sphere(0.005, 10, 8), b.std('#6ab0ff', { emissive: '#3a78d8', name: 'centre' }), { p: [XM - RC, Y, 0] });
  b.add(pts, G.text('F', { size: 0.014, depth: 0.001, weight: 0.002 }), b.std('#2a2e36', { rough: 0.6, name: 'label' }), { p: [FX, Y + 0.012, 0.0] });
  b.add(pts, G.text('C', { size: 0.014, depth: 0.001, weight: 0.002 }), b.std('#2a2e36', { rough: 0.6, name: 'label' }), { p: [XM - RC, Y + 0.012, 0.0] });

  const rays = b.moving('rays', b.root, { at: [-0.18, Y, 0], label: 'Parallel rays', info: 'Four rays parallel to the axis. Each hits the mirror and is reflected, making the same angle with the mirror\'s surface line, and all four meet at the focus F, and cross over there. For a spherical mirror this is exact only near the axis, and the rays far from it miss the focus a little, called spherical aberration.' });
  const mat = b.std('#ffe680', { emissive: '#ffd24a', rough: 1, name: 'ray' });
  for (const dy of [-0.05, -0.025, 0.025, 0.05]) { const x = XM - sag(Math.abs(dy)); b.add(rays.part, G.sweep([[-0.2, Y + dy, 0], [x, Y + dy, 0], [FX + (FX - x) * 0.0, Y, 0], [FX - (x - FX) * 0.5, Y - dy * 0.5, 0]], 0.0012, { seg: 6, radial: 6 }), mat); }
  b.place(rays.pivot, { p: [-0.18, Y, 0], s: 0.001 });

  const ob = b.part('object_arrow', b.root, { label: 'Object (arrow)', info: 'An arrow standing on the axis, 5 cm tall, placed 51 cm from the mirror, further than the centre of curvature. It is the thing whose image the mirror forms.' });
  const arrow = (x, h) => [G.box(0.003, Math.abs(h), 0.003).translate(x, Y + h / 2, 0), G.cone(0.006, 0.012 * Math.sign(h), 10).translate(x, Y + h + 0.006 * Math.sign(h), 0)];
  b.add(ob, G.merge(arrow(XM - 0.51, 0.05)), b.std('#d6453d', { rough: 0.4, coat: 0.4, name: 'object' }));
  const im = b.moving('image', b.root, { at: [XM - 0.329, Y, 0], label: 'Image (real, upside down)', info: 'The image formed by the mirror: 33 cm in front of it, between C and F, upside down and smaller than the object (about two thirds). It is a real image: light really goes through it, and a screen put there would show it. It is found by 1/f = 1/u + 1/v, which gives v = 33 cm.' });
  b.add(im.part, G.merge(arrow(XM - 0.329, -0.032)), b.std('#3b73d1', { emissive: '#1a40a0', rough: 0.4, name: 'image' }));
  b.place(im.pivot, { p: [XM - 0.329, Y, 0], s: 0.001 });
  const cr = b.moving('construction_rays', b.root, { at: [XM - 0.51, Y + 0.05, 0], label: 'Construction rays', info: 'Two easy rays from the tip of the arrow that show where the image is. One goes parallel to the axis, and is reflected through F. The other goes through F, and is reflected parallel to the axis. They meet at the tip of the image.' });
  const m2 = b.std('#ff8a3a', { emissive: '#d85a10', rough: 1, name: 'construction_ray' });
  b.add(cr.part, G.sweep([[XM - 0.51, Y + 0.05, 0], [XM - sag(0.05), Y + 0.05, 0], [XM - 0.329, Y - 0.032, 0]], 0.001, { seg: 6, radial: 5 }), m2);
  b.add(cr.part, G.sweep([[XM - 0.51, Y + 0.05, 0], [XM - sag(0.032), Y - 0.032 * 1.0, 0], [XM - 0.329, Y - 0.032, 0]], 0.001, { seg: 6, radial: 5 }), m2);
  b.place(cr.pivot, { p: [XM - 0.51, Y + 0.05, 0], s: 0.001 });
  b.clip('focus_light', [{ node: rays.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1, [1, 1, 1]]] }]);
  b.clip('show_image', [{ node: im.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }, { node: cr.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'focus_light', label: 'Focus the light', description: 'Four rays parallel to the axis hit the mirror, and bounce back so that all of them cross at the focus, 20 cm in front of it.', parts: ['part_rays', 'part_mirror', 'part_key_points'], durationSec: 1, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_image', label: 'Show the image', description: 'The upside-down image of the arrow appears between C and F, with two rays from the tip of the arrow that show how it is formed.', parts: ['part_image', 'part_construction_rays', 'part_object_arrow'], durationSec: 0.8, loop: false, reversible: true, params: { clipLoop: false } },
];
