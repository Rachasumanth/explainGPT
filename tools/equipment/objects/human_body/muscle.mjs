import { boneBetween } from '../../bones.mjs';
import { displayStand, mix, pivotAt } from '../../anatomy.mjs';
import { noise3 } from '../../kit.mjs';

// The biceps and triceps of the right arm, one unit is a centimetre, with a muscle fibre and a sarcomere enlarged beside
// it. The arm hangs straight down, bending the elbow shortens the biceps and lengthens the triceps.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'An arm with the biceps and triceps on the upper arm bones, their tendons, a nerve and an artery, plus a magnified muscle fibre and a sarcomere. Bend the elbow, send the nerve signal, cut the muscle open and watch the filaments slide.',
};

const EY = 24; // height of the elbow
const BI = [0, 38, 4.6];
const TR = [0, 39.5, -4.2];

export async function build(b) {
  const { G } = b;
  const nz = noise3(37);
  const root = b.root;
  const bone = b.std('#ece3cc', { rough: 0.62, coat: 0.15, name: 'bone' });

  displayStand(b, { radius: 30, top: 4, x: 0, z: -9 });
  const rod = b.root;
  b.add(rod, G.cyl(0.9, 0.9, 40, 12), 'steel', { p: [0, 24, -9.2] });
  b.add(rod, G.sweep([[0, 44, -9.2], [0, 46, -6], [0, 46, -3.4]], 0.8, { seg: 6, radial: 8 }), 'steel');

  // The arm is turned a quarter turn so the elbow bends in the plane facing the camera.
  const A = b.group('', root, { r: [0, Math.PI / 2, 0] });
  // Bones
  const hum = b.part('humerus', A, { label: 'Humerus', info: 'The upper arm bone. The biceps and triceps both attach to the bones round it and pull on the forearm across the elbow.' });
  b.add(hum, boneBetween(G, [0, 55, 0], [0, EY + 1, 0], 1.7, 2.9), bone);
  b.add(hum, G.sphere(3.3, 20, 14), bone, { p: [0, 56.4, 0.6] });
  b.add(hum, G.at(G.rbox(5.8, 3.4, 4.0, 1.2, 2), {}), bone, { p: [0, EY + 0.4, 0] });
  b.add(hum, G.at(G.rbox(3.0, 2.2, 3.2, 0.6, 1), {}), bone, { p: [0, 61.6, -2.2], r: [0.5, 0, 0] });

  const fore = pivotAt(b, A, 'forearm', [0, EY, 0]);
  const arm = b.part('forearm', fore.inner, { label: 'Forearm bones', info: 'The radius and ulna. The biceps pulls on the radius, so when it shortens the forearm swings up and the hand comes to the shoulder, like a lever with the elbow as the pivot.' });
  b.add(arm, boneBetween(G, [0.8, EY - 1.2, 0.4], [1.0, 3, 0.5], 1.0, 1.6), bone);
  b.add(arm, boneBetween(G, [-1.2, EY - 0.8, -0.6], [-0.8, 3.4, -0.3], 0.9, 1.5), bone);
  b.add(arm, G.rbox(5.4, 3.6, 3.4, 1.0, 2), bone, { p: [0, 3.4, 0.3] });

  // Biceps, the muscle that bends the elbow: a spindle with a sheath, fascicles inside and a tendon at each end.
  const spindle = (c, r, len, pts, k) => G.sweep(pts.map(([x, y, z]) => [x, y, z]), (t) => r * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.02)) ** 0.7) * k, { seg: 24, radial: 24, caps: true });
  const biP = pivotAt(b, A, 'biceps', BI);
  const sheath = b.part('biceps', biP.inner, { label: 'Biceps', info: 'The muscle on the front of the upper arm. Its name means two heads, because it starts from two tendons on the shoulder blade. When it tightens it shortens and gets fatter, and bends the elbow.' });
  const bg = spindle(BI, 3.5, 22, [[0, 49.5, 3.6], [0, 41, 4.8], [0, 33, 4.8], [0, 28.2, 4.0]], 1);
  G.paint(bg, (x, y, z) => mix([0.7, 0.2, 0.2], [0.55, 0.13, 0.14], 0.5 + 0.5 * nz(x * 0.8, y * 0.8, z * 0.8)));
  b.add(sheath, bg, b.std('#ffffff', { rough: 0.5, coat: 0.25, double: true, name: 'muscle' }));
  const fas = b.part('fascicles', biP.inner, { label: 'Fascicles', info: 'Inside the muscle, the fibres lie in bundles called fascicles, each wrapped in a thin sheath. You can see them as the grain when you cut meat.' });
  const bundles = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 6) * Math.PI * 2;
    const ox = k === 6 ? 0 : Math.cos(a) * 1.5;
    const oz = k === 6 ? 0 : Math.sin(a) * 1.5;
    bundles.push(G.sweep([[ox * 0.4, 49.2, 3.7 + oz * 0.2], [ox, 41, 4.8 + oz], [ox, 33, 4.8 + oz], [ox * 0.4, 28.6, 4.1 + oz * 0.2]], (t) => 0.2 + 0.85 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.02)) ** 0.7, { seg: 20, radial: 12 }));
  }
  b.add(fas, G.merge(bundles), b.std('#d4574f', { rough: 0.45, coat: 0.3, name: 'fascicle' }));
  const tendons = b.part('biceps_tendons', A, { label: 'Upper tendons', info: 'Two strong white cords, the long head and the short head, that join the top of the biceps to the shoulder blade. A tendon does not stretch, so it passes the pull of the muscle straight on to the bone.' });
  const tmat = b.std('#efe9d8', { rough: 0.5, coat: 0.25, name: 'tendon' });
  b.add(tendons, G.sweep([[0.8, 50, 3.6], [1.4, 54, 3.4], [1.6, 60, -0.8]], (t) => 0.8 - 0.35 * t, { seg: 12, radial: 10 }), tmat);
  b.add(tendons, G.sweep([[-0.8, 50, 3.6], [-0.9, 55, 2.8], [-0.4, 61, -1.8]], (t) => 0.7 - 0.3 * t, { seg: 12, radial: 10 }), tmat);
  const lowP = pivotAt(b, A, 'lower_tendon', [0, 30, 4.2]);
  const low = b.part('lower_tendon', lowP.inner, { label: 'Lower tendon', info: 'A single thick tendon that joins the biceps to the radius just below the elbow. It is so strong that it can lift your whole body weight in a chin-up.' });
  b.add(low, G.sweep([[0, 30.4, 4.2], [0, 26, 3.8], [0.5, EY - 2.5, 3.0]], (t) => 0.8 - 0.2 * t, { seg: 12, radial: 10 }), tmat);

  const triP = pivotAt(b, A, 'triceps', TR);
  const tri = b.part('triceps', triP.inner, { label: 'Triceps', info: 'The muscle on the back of the upper arm, with three heads. It straightens the elbow. It works as a pair with the biceps: when one shortens, the other relaxes and lengthens.' });
  const tg = spindle(TR, 3.5, 22, [[0, 53, -2.6], [0, 45, -4.6], [0, 36, -4.4], [0, 28, -2.6]], 1.05);
  G.paint(tg, (x, y, z) => mix([0.62, 0.18, 0.18], [0.5, 0.12, 0.14], 0.5 + 0.5 * nz(x, y, z)));
  b.add(tri, tg, b.std('#ffffff', { rough: 0.5, coat: 0.25, double: true, name: 'muscle' }));
  b.add(tri, G.sweep([[0, 28.6, -2.6], [0, 26, -2.2], [0, EY + 0.2, -1.4]], 0.9, { seg: 6, radial: 10 }), tmat);

  const nerve = b.part('nerve', A, { label: 'Motor nerve', info: 'A nerve brings the command from the brain and spinal cord. It splits into branches that reach every fibre. A signal along it makes the muscle contract in a fraction of a second.' });
  const ymat = b.std('#f0cf3a', { rough: 0.5, coat: 0.3, name: 'nerve' });
  b.add(nerve, G.sweep([[-2.4, 62, 1], [-2.9, 54, 3.2], [-2.7, 46, 4.6], [-1.6, 40, 5.2]], 0.34, { seg: 20, radial: 8 }), ymat);
  for (const [dx, dy] of [[0.8, 4], [1.5, 0], [1.0, -4]]) b.add(nerve, G.sweep([[-1.6, 40, 5.2], [-0.4 + dx * 0.4, 40 + dy * 0.5, 6.0], [dx, 40 + dy, 5.6]], 0.14, { seg: 6, radial: 6 }), ymat);
  const artery = b.part('artery', A, { label: 'Brachial artery', info: 'The artery that feeds the arm. Working muscle needs a lot of oxygen and sugar, so the vessels inside it widen to let more blood in.' });
  b.add(artery, G.sweep([[2.4, 62, 1.5], [3.0, 52, 3.2], [3.0, 40, 3.6], [2.4, 30, 3.0], [1.8, EY - 1, 2.0]], 0.4, { seg: 24, radial: 8 }), b.std('#c4302f', { rough: 0.5, coat: 0.25, name: 'artery' }));

  // Enlarged muscle fibre: a long cell, cut across the end to show the myofibrils inside it.
  const FX = 22;
  const FY = 44;
  const fibre = b.part('muscle_fibre', root, { label: 'Muscle fibre', info: 'One muscle cell, thin as a hair but as long as the muscle, with many nuclei. It is packed with parallel threads, the myofibrils, whose repeating stripes give skeletal muscle the name striated.' });
  b.add(fibre, G.at(G.cyl(3.2, 3.2, 17, 24, true), { r: [0, 0, Math.PI / 2] }), b.std('#d9706a', { alpha: 0.5, rough: 0.3, coat: 0.5, double: true, name: 'sarcolemma' }), { p: [FX, FY, 0] });
  for (let k = 0; k < 7; k++) {
    const a = (k / 6) * Math.PI * 2;
    const oy = k === 6 ? 0 : Math.cos(a) * 1.6;
    const oz = k === 6 ? 0 : Math.sin(a) * 1.6;
    b.add(fibre, G.at(G.cyl(0.68, 0.68, 16.6, 12), { r: [0, 0, Math.PI / 2] }), b.std('#b8333a', { rough: 0.5, name: 'myofibril' }), { p: [FX, FY + oy, oz] });
    const bands = [];
    for (let i = -3; i <= 3; i++) bands.push(G.at(G.cyl(0.72, 0.72, 0.5, 12), { r: [0, 0, Math.PI / 2], p: [i * 2.2, oy, oz] }));
    b.add(fibre, G.merge(bands), b.std('#52161d', { rough: 0.5, name: 'band' }), { p: [FX, FY, 0] });
  }
  for (const x of [-5, 1, 6]) b.add(fibre, G.blob(0.5, { seed: x, amp: 0.1, ws: 8, hs: 6, squash: [1.8, 0.7, 0.7] }), b.std('#5a3a7a', { rough: 0.6, name: 'nucleus' }), { p: [FX + x, FY + 3.0, 0.6] });

  // Sarcomere: Z discs, thin actin filaments and thick myosin filaments with heads.
  const SXc = -22;
  const SYc = 44;
  const zl = pivotAt(b, root, 'z_left', [SXc - 6, SYc, 0]);
  const zr = pivotAt(b, root, 'z_right', [SXc + 6, SYc, 0]);
  const sarc = b.part('sarcomere', root, { label: 'Sarcomere', info: 'The unit of contraction, about two millionths of a metre long. Thin actin filaments are fixed to the Z discs at each end and thick myosin filaments sit in the middle. Myosin heads grab the actin and pull it, the filaments slide past each other and the Z discs move together. Millions of these shorten the whole muscle.' });
  const thin = b.std('#e8c34a', { rough: 0.5, name: 'actin' });
  const thick = b.std('#c0392b', { rough: 0.5, name: 'myosin' });
  for (const [zp, s] of [[zl, -1], [zr, 1]]) {
    b.add(zp.inner, G.at(G.rbox(0.5, 6.4, 5.2, 0.15, 1), {}), b.std('#5f5f6a', { rough: 0.6, name: 'z_disc' }), { p: [SXc + s * 6, SYc, 0] });
    for (const [oy, oz] of [[-2.2, -1.6], [0, -1.6], [2.2, -1.6], [-2.2, 1.6], [0, 1.6], [2.2, 1.6], [-1.1, 0], [1.1, 0]]) b.add(zp.inner, G.at(G.cyl(0.14, 0.14, 4.6, 6), { r: [0, 0, Math.PI / 2] }), thin, { p: [SXc + s * 3.6, SYc + oy, oz] });
  }
  for (const [oy, oz] of [[-1.1, -0.8], [1.1, -0.8], [-1.1, 0.8], [1.1, 0.8], [0, 0]]) {
    b.add(sarc, G.at(G.cyl(0.3, 0.3, 7, 8), { r: [0, 0, Math.PI / 2] }), thick, { p: [SXc, SYc + oy, oz] });
    const heads = [];
    for (let i = -2; i <= 2; i++) if (i) for (const sy of [-1, 1]) heads.push(G.at(G.sphere(0.2, 6, 5), { p: [i * 1.2, sy * 0.45, 0] }));
    b.add(sarc, G.merge(heads), thick, { p: [SXc, SYc + oy, oz] });
  }
  b.add(sarc, G.sphere(0.02, 4, 3), thick, { p: [SXc, SYc, 0] });

  // ---- animations
  const O = [0, 0, 0];
  b.clip('flex', [
    { node: fore.pivot, rotate: [[0, O], [1.6, [-1.9, 0, 0]]] },
    { node: biP.pivot, scale: [[0, [1, 1, 1]], [1.6, [1.22, 0.8, 1.22]]] },
    { node: lowP.pivot, rotate: [[0, O], [1.6, [0.8, 0, 0]]], scale: [[0, [1, 1, 1]], [1.6, [0.45, 0.45, 0.45]]] },
    { node: triP.pivot, scale: [[0, [1, 1, 1]], [1.6, [0.9, 1.1, 0.9]]] },
  ]);
  b.clip('sarcomere', [
    { node: zl.pivot, move: [[0, O], [1.2, [2.2, 0, 0]], [2.4, O]] },
    { node: zr.pivot, move: [[0, O], [1.2, [-2.2, 0, 0]], [2.4, O]] },
  ]);
}

const P = (pts) => pts.map(([x, y, z]) => [x * 0.01, y * 0.01, z * 0.01]);
const SIGNAL = P([[-2.4, 62, 1], [-2.9, 54, 3.2], [-2.7, 46, 4.6], [-1.6, 40, 5.2], [-0.2, 40, 5.8], [0.5, 34, 4.8]]);
const shell = ['part_biceps', 'part_triceps'];

export const actions = [
  { id: 'flex', label: 'Bend the elbow', description: 'The biceps shortens and bulges, its tendon pulls the forearm up about the elbow and the triceps on the back relaxes and stretches. Reverse it to straighten the arm.', parts: ['part_biceps', 'part_triceps', 'part_forearm', 'part_lower_tendon'], durationSec: 1.6, loop: false, reversible: true },
  { id: 'nerve_signal', label: 'Nerve signal', description: 'Dots run down the motor nerve from the spinal cord into the biceps, the command that tells it to contract.', parts: ['part_nerve', 'part_biceps'], durationSec: 2.2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_nerve', params: { path: SIGNAL, speed: 0.16 } }] },
  { id: 'sarcomere', label: 'Slide the filaments', description: 'In the enlarged sarcomere the thick and thin filaments slide past each other and the Z discs move together, which is how a muscle shortens.', parts: ['part_sarcomere'], durationSec: 2.4, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the sheath of the biceps and the triceps to show the bundles of fibres inside.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
