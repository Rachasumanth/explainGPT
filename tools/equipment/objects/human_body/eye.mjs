import { noise3 } from '../../kit.mjs';

// Human eyeball on a stand, one unit is a millimetre (a real eye is about 24 mm across). The front faces +Z.
export const meta = {
  grade: '6-8',
  unit: 0.001,
  description: 'A human eye with its cornea, iris, lens, jelly-filled middle, retina and optic nerve. Open it up, dilate the pupil, change focus and follow the light from the front to the retina.',
};

const C = 22;
const FRONT = [Math.PI / 2, 0, 0];

export async function build(b) {
  const { G } = b;
  const nz = noise3(23);
  const root = b.root;

  const stand = b.part('stand', root, { label: 'Stand', info: 'A base that holds the model upright.', fixed: true });
  b.add(stand, G.rcyl(16, 3, 0.8, 40), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 1.5, 0] });
  b.add(stand, G.profile([[3.4, 3], [2.2, 10], [2.0, C - 12]], { seg: 20, smooth: 2 }), 'steel');
  b.add(stand, G.rcyl(7, 1.4, 0.4, 24), 'steel', { p: [0, C - 12.6, 0] });

  const eye = b.group('', root, { p: [0, C, 0] });

  // Outer coat: white of the eye with a few fine red vessels
  const sclera = b.part('sclera', eye, { label: 'Sclera', info: 'The tough white outer coat. It holds the shape of the eye and the muscles pull on it to move the eye.' });
  // A sphere with a round opening in front, where the cornea sits
  const sph = G.at(G.profile(Array.from({ length: 40 }, (_, i) => { const t = 0.66 + (i / 39) * (Math.PI - 0.66); return [12 * Math.sin(t), 12 * Math.cos(t)]; }), { seg: 48 }), { r: FRONT });
  b.add(sclera, sph, b.std('#ffffff', { rough: 0.5, coat: 0.25, double: true, name: 'sclera' }));

  const cornea = b.part('cornea', eye, { label: 'Cornea', info: 'The clear window at the front. It does most of the bending of light, about two thirds of the focusing.' });
  const arc = Array.from({ length: 12 }, (_, i) => { const t = (i / 11) * 0.7; return [7.8 * Math.sin(t), 4.5 + 7.8 * Math.cos(t)]; });
  b.add(cornea, G.at(G.profile(arc, { seg: 40 }), { r: FRONT }), b.std('#dff0f8', { alpha: 0.22, rough: 0.03, coat: 1, double: true, name: 'cornea' }));

  // Inner layers
  const retina = b.part('retina', eye, { label: 'Retina', info: 'A layer of light-sensing cells at the back. It turns light into nerve signals. The image on it is upside down, and the brain turns it back.' });
  const hemi = G.profile(Array.from({ length: 14 }, (_, i) => { const t = (i / 13) * 1.9; return [11.4 * Math.sin(t), 11.4 * Math.cos(t)]; }), { seg: 36 });
  G.paint(hemi, (x, y, z) => { const v = nz(x * 0.7, y * 0.7, z * 0.7) * 0.5 + 0.5; return [0.8 + v * 0.1, 0.34 + v * 0.1, 0.22 + v * 0.06]; });
  b.add(retina, G.at(hemi, { r: [-Math.PI / 2, 0, 0] }), b.std('#ffffff', { rough: 0.5, coat: 0.3, double: true, name: 'retina' }));
  const vessels = b.part('retinal_vessels', eye, { label: 'Retinal vessels', info: 'Blood vessels that feed the retina. A doctor can look through the pupil and see them directly.' });
  const disc = [2.4, -1.2];
  const onSphere = (x, y) => { const z = -Math.sqrt(Math.max(1, 11.2 * 11.2 - x * x - y * y)); return [x, y, z]; };
  for (const [dx, dy] of [[3.6, 2.8], [5.0, -1.5], [2.2, -4.6], [4.0, 5.2], [0.4, -5.2], [4.6, 0.6]]) {
    const pts = [0, 0.35, 0.7, 1].map((t) => onSphere(disc[0] + (dx - 0) * t * 1.15 + Math.sin(t * 3) * 0.4, disc[1] + dy * t * 1.15));
    b.add(vessels, G.sweep(pts, 0.18, { seg: 10, radial: 5, caps: false }), b.std('#9e1c1c', { rough: 0.5, name: 'vessel' }));
  }
  const macula = b.part('macula', eye, { label: 'Macula', info: 'A small yellow patch of the retina straight behind the lens. Its centre, the fovea, sees the sharpest detail, which is what you use to read.' });
  b.add(macula, G.profile([[0, -11.15], [0.9, -11.12], [1.3, -11.0], [1.3, -10.98], [0.9, -11.1], [0, -11.13]].map(([r, z]) => [r, z]), { seg: 24, smooth: 2 }), b.std('#d6a432', { rough: 0.6, name: 'macula' }), { r: [-Math.PI / 2, 0, 0], p: [0, 0, 0] });
  b.add(macula, G.sphere(0.22, 10, 8), b.std('#6a3a14', { rough: 0.6 }), { p: [0, 0, -11.15] });

  const vitreous = b.part('vitreous', eye, { label: 'Vitreous humour', info: 'A clear jelly that fills most of the eyeball and keeps the shape of it. Light passes through it on the way to the retina.' });
  b.add(vitreous, G.sphere(10.6, 36, 24), b.std('#cfe9f5', { alpha: 0.2, rough: 0.05, double: true, name: 'vitreous' }), { s: [1, 1, 0.98], p: [0, 0, -0.4] });

  // Front chamber: iris with a pupil, lens, ciliary muscle
  const irisPivot = b.group('pivot_iris', eye, { p: [0, 0, 5.6] });
  const iris = b.part('iris', irisPivot, { label: 'Iris', info: 'The coloured ring. Its muscles open and close the pupil to let in more or less light.' });
  const ring = G.profile([[1.7, 0], [6.4, 0.2], [7.2, 0.1], [7.2, -0.3], [1.7, -0.3]], { seg: 48 });
  G.paint(ring, (x, y, z) => { const a = Math.atan2(z, x); const r = Math.hypot(x, z); const s = nz(Math.cos(a) * 3.2, Math.sin(a) * 3.2, r * 0.7) * 0.5 + 0.5; return mix([0.18, 0.4, 0.55], [0.55, 0.75, 0.85], s * (1 - (r - 1.7) / 6) + 0.1); });
  b.add(iris, G.at(ring, { r: FRONT }), b.std('#ffffff', { rough: 0.4, coat: 0.4, double: true, name: 'iris' }));
  b.add(iris, G.at(G.profile([[1.7, 0.05], [2.0, 0.05], [2.0, -0.35], [1.7, -0.35]], { seg: 36 }), { r: FRONT }), b.std('#14181f', { rough: 0.9, double: true, name: 'pupil_edge' }));

  const lens = b.moving('lens', eye, { at: [0, 0, 3.4], label: 'Lens', info: 'A clear disc that can change shape. It gets rounder to focus on near things and flatter for far things.' });
  b.add(lens.part, G.sphere(4.8, 32, 20), b.std('#f2eed0', { alpha: 0.5, rough: 0.05, coat: 0.6, double: true, name: 'lens' }), { p: [0, 0, 3.4], s: [1, 1, 0.45] });
  const ciliary = b.part('ciliary_body', eye, { label: 'Ciliary body', info: 'A ring of muscle that holds the lens by fine threads. When it tightens, the lens bulges so you can read.' });
  b.add(ciliary, G.at(G.profile([[6.6, 2.2], [9.0, 2.2], [9.4, 3.4], [9.4, 5.2], [7.4, 5.4], [6.4, 3.8]], { seg: 40, smooth: 2 }), { r: FRONT }), b.std('#3e2a2a', { rough: 0.7, double: true, name: 'ciliary' }));
  const threads = [];
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; threads.push(G.sweep([[Math.cos(a) * 6.8, Math.sin(a) * 6.8, 3.4], [Math.cos(a) * 5.0, Math.sin(a) * 5.0, 3.4]], 0.06, { seg: 2, radial: 4, caps: false })); }
  b.add(ciliary, G.merge(threads), b.std('#e6e0cc', { rough: 0.6, name: 'zonule' }));

  // Optic nerve and the eye muscles
  const nerve = b.part('optic_nerve', eye, { label: 'Optic nerve', info: 'A cable of about a million nerve fibres carrying the signals from the retina to the brain.' });
  b.add(nerve, G.sweep([[disc[0], disc[1], -10.8], [disc[0] + 1, disc[1] - 0.4, -17], [disc[0] + 3, disc[1] - 1, -26]], 2.2, { seg: 14, radial: 14 }), b.std('#e4d6b4', { rough: 0.5, coat: 0.3, name: 'nerve' }));
  const muscles = b.part('eye_muscles', eye, { label: 'Eye muscles', info: 'Six muscles turn the eye. Four of them, shown here, pull it up, down, left and right.' });
  for (const [ax, ay] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const pts = [-9.4, -4, 1.5, 5.2].map((z, i) => {
      const rr = Math.sqrt(Math.max(0, 12.5 * 12.5 - z * z));
      return [ax * rr, ay * rr, z];
    });
    b.add(muscles, G.sweep(pts, 0.7, { seg: 14, radial: 8 }), b.std('#a63a3a', { rough: 0.55, coat: 0.3, name: 'muscle' }));
  }

  // Ray bundle for the light-path action, collapsed at rest
  const rays = b.moving('light_rays', root, { at: [0, C, 14], label: 'Light rays', info: 'Light from a point in front enters through the cornea, is bent by the cornea and the lens, and meets again on the retina.' });
  const rayMat = b.std('#ffe680', { emissive: '#ffd24a', alpha: 0.7, rough: 1, name: 'ray' });
  for (const y of [-4.5, 0, 4.5]) {
    b.add(rays.part, G.sweep([[0, C + y * 2.6, 40], [0, C + y, 12], [0, C + y * 0.6, 3.4], [0, C - y * 0.0 + (y ? 0 : 0), C * 0 - 11.1]].map(([x, yy, z]) => [x, yy, z]), 0.2, { seg: 20, radial: 5 }), rayMat);
  }
  b.place(rays.pivot, { p: [0, C, 14], s: 0.001 });

  // ---- animations ----
  b.clip('pupil_dilate', [{ node: irisPivot, scale: [[0, [1, 1, 1]], [1.4, [1.9, 1.9, 1]]] }]);
  b.clip('focus_near', [
    { node: lens.pivot, scale: [[0, [1, 1, 1]], [0.9, [0.88, 0.88, 1.7]], [1.4, [0.88, 0.88, 1.7]]], move: [[0, [0, 0, 0]], [0.9, [0, 0, 0.5]], [1.4, [0, 0, 0.5]]] },
  ]);
  b.clip('trace_light', [{ node: rays.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.5, [1, 1, 1]]] }]);
}

function mix(a, c, t) { const k = Math.min(1, Math.max(0, t)); return a.map((v, i) => v + (c[i] - v) * k); }

const shell = ['part_sclera', 'part_retina', 'part_vitreous', 'part_cornea'];

export const actions = [
  { id: 'pupil_dilate', label: 'Dilate pupil', description: 'The iris opens the pupil wide, as in dim light. Reverse it to see the pupil close in bright light.', parts: ['part_iris'], durationSec: 1.4, loop: false, reversible: true },
  { id: 'focus_near', label: 'Focus near', description: 'The ciliary muscle tightens and the lens gets rounder, which is how the eye focuses on something close.', parts: ['part_lens', 'part_ciliary_body'], durationSec: 1.4, loop: false, reversible: true },
  { id: 'trace_light', label: 'Trace light', description: 'Three rays from an object in front enter the eye, bend at the cornea and lens and meet on the retina.', parts: ['part_light_rays', 'part_cornea', 'part_lens', 'part_retina'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the white of the eye, the retina and the jelly in the middle to show the lens, iris and the nerve at the back.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
