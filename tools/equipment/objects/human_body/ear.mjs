import { noise3 } from '../../kit.mjs';
import { displayStand, mix } from '../../anatomy.mjs';

// The human ear in a slice of the skull, one unit is a centimetre. The outer ear is on the left, sound travels along the
// ear canal to the drum, across three small bones and into the snail-shaped cochlea. The skull bone is a shell the
// cutaway opens.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'The ear in a block of skull bone: outer ear, ear canal, eardrum, the three tiny bones, the cochlea, the balance canals, the auditory nerve and the tube to the throat. Play sound through it, cut it open and see what keeps you balanced.',
};

const Y = 9;

export async function build(b) {
  const { G } = b;
  const nz = noise3(52);
  const root = b.root;

  displayStand(b, { radius: 9, top: 2.4, x: 5, z: 0 });

  // Skull bone: a shell with a lining, so the cutaway opens it and shows the hollow spaces.
  const bone = b.part('temporal_bone', root, { label: 'Temporal bone', info: 'The part of the skull that surrounds the middle and inner ear. It is one of the hardest bones in the body, which protects the delicate parts inside.' });
  const boneGeo = G.blob(1, { seed: 6, amp: 0.025, ws: 36, hs: 24, squash: [6.2, 4.6, 4.4] });
  G.paint(boneGeo, (x, y, z) => mix([0.9, 0.84, 0.7], [0.74, 0.66, 0.52], Math.max(0, nz(x * 1.4, y * 1.4, z * 1.4)) * 0.8));
  b.add(bone, boneGeo, b.std('#ffffff', { rough: 0.5, alpha: 0.2, coat: 0.5, double: true, name: 'bone' }), { p: [5.9, Y - 0.4, -0.3] });
  // The back wall of the skull block is opaque, so the structures read against it.
  const half = G.profile(Array.from({ length: 21 }, (_, i) => { const t = (i / 20) * Math.PI; return [Math.sin(t), Math.cos(t)]; }), { seg: 24, phiStart: Math.PI / 2, phiLen: Math.PI });
  b.add(bone, G.at(half, { s: [5.9, 4.3, 4.1] }), b.std('#d9c3a0', { rough: 0.8, double: true, name: 'bone_inside' }), { p: [5.9, Y - 0.4, -0.3] });

  // Outer ear: a bent plate with a rim, a bowl and a lobe.
  const flare = b.group('', root, { p: [-7.5, Y, 0], r: [0, 1.0, 0] });
  const flat = b.group('', flare, { p: [7.5, -Y, 0] });
  const pinna = b.part('pinna', flat, { label: 'Outer ear', info: 'The visible part of the ear. Its folds catch sound and funnel it into the canal, and help you tell if a sound is in front, behind, above or below.' });
  const outline = [[0, 3], [1.2, 2.9], [2.1, 1.9], [2.3, 0.5], [1.8, -1.0], [1.5, -2.2], [0.7, -3.0], [-0.4, -3.1], [-0.9, -2.3], [-1.0, -1.2], [-1.6, -0.4], [-1.6, 1.0], [-1.0, 2.2]];
  const skin = b.mat('skin');
  b.add(pinna, G.at(G.extrudeB(outline, 0.55, { bevel: 0.2 }), { r: [0, Math.PI / 2, 0] }), skin, { p: [-7.9, Y + 0.3, 0.3] });
  const rim = outline.map(([u, v]) => [-7.55, Y + 0.3 + v * 0.9, 0.3 - u * 0.9]);
  b.add(pinna, G.sweep(rim, 0.22, { seg: 40, radial: 8, closed: true }), skin);
  b.add(pinna, G.at(G.hemi(1.25, 20, 8), { r: [0, 0, Math.PI / 2], s: [0.6, 1, 1.15] }), b.std('#c9806c', { rough: 0.55, coat: 0.2, double: true, name: 'concha' }), { p: [-7.7, Y + 0.1, 0.1] });
  b.add(pinna, G.sweep([[-7.6, Y + 1.8, 0.8], [-7.6, Y + 0.4, 0.5], [-7.6, Y - 0.4, 0.9], [-7.6, Y - 1.6, 0.8]], 0.2, { seg: 12, radial: 8 }), skin);

  const canal = b.part('ear_canal', root, { label: 'Ear canal', info: 'A tube about two and a half centimetres long. Wax and fine hairs in it catch dust and keep the eardrum clean.' });
  b.add(canal, G.sweep([[-7.4, Y, 0], [-5.4, Y + 0.2, 0.15], [-3.2, Y - 0.15, -0.1], [-0.3, Y, 0]], 0.58, { seg: 14, radial: 14, caps: false }), b.std('#e0a38f', { rough: 0.5, double: true, name: 'canal' }));

  // Eardrum: a thin cone that points into the ear. It moves, so it gets a pivot.
  const drum = b.moving('eardrum', root, { at: [0, Y, 0], label: 'Eardrum', info: 'A thin tight skin, about the size of a fingernail. Sound waves make it vibrate, and the bones behind it pick up that movement.' });
  b.add(drum.part, G.at(G.profile([[0, 0.14], [0.35, 0.07], [0.78, 0]], { seg: 28, smooth: 3 }), { r: [0, 0, -Math.PI / 2] }), b.std('#d9c9c4', { alpha: 0.85, rough: 0.35, coat: 0.4, double: true, name: 'drum' }), { p: [0.05, Y, 0] });

  // Ossicles
  const boneMat = b.std('#efe5cf', { rough: 0.5, coat: 0.2, name: 'ossicle' });
  const mal = b.moving('malleus', root, { at: [1.1, Y + 1.0, 0], label: 'Malleus (hammer)', info: 'The first of three tiny bones. Its handle is fixed to the eardrum and moves with it.' });
  b.add(mal.part, G.sweep([[0.15, Y - 0.1, 0], [0.5, Y + 0.5, 0], [1.1, Y + 1.0, 0]], (t) => 0.2 - 0.06 * t, { seg: 8, radial: 8 }), boneMat);
  b.add(mal.part, G.blob(0.5, { seed: 3, amp: 0.05, ws: 14, hs: 10 }), boneMat, { p: [1.25, Y + 1.1, 0] });
  const inc = b.moving('incus', root, { at: [1.5, Y + 1.0, 0], label: 'Incus (anvil)', info: 'The middle bone. It passes the movement from the hammer to the stirrup.' });
  b.add(inc.part, G.blob(0.55, { seed: 5, amp: 0.05, ws: 14, hs: 10, squash: [1, 0.9, 0.9] }), boneMat, { p: [1.75, Y + 1.1, 0] });
  b.add(inc.part, G.sweep([[1.75, Y + 0.9, 0], [2.0, Y + 0.4, 0], [2.2, Y - 0.1, 0]], (t) => 0.2 - 0.07 * t, { seg: 8, radial: 8 }), boneMat);
  b.add(inc.part, G.sweep([[1.55, Y + 1.1, 0], [1.35, Y + 1.5, 0]], 0.15, { seg: 3, radial: 6 }), boneMat);
  const sta = b.moving('stapes', root, { at: [2.3, Y - 0.2, 0], label: 'Stapes (stirrup)', info: 'The smallest bone in the body, about three millimetres long. Its flat base pushes on the oval window of the cochlea.' });
  b.add(sta.part, G.at(G.torus(0.36, 0.09, 6, 16, Math.PI), { r: [0, Math.PI / 2, 0] }), boneMat, { p: [2.55, Y - 0.15, 0] });
  b.add(sta.part, G.at(G.torus(0.2, 0.09, 6, 16, Math.PI), { r: [0, Math.PI / 2, 0] }), boneMat, { p: [2.55, Y - 0.15, 0] });
  b.add(sta.part, G.at(G.rcyl(0.3, 0.06, 0.02, 14), { r: [0, 0, Math.PI / 2], s: [1, 1, 0.8] }), boneMat, { p: [2.9, Y - 0.2, 0] });

  // Cochlea: a spiral tube of two and a half turns, with the sensing duct in pink.
  const cochlea = b.part('cochlea', root, { label: 'Cochlea', info: 'A spiral tube the size of a pea, filled with fluid. Thousands of tiny hairs along it sense the vibrations and turn them into nerve signals. Hairs near the start sense high pitches, hairs at the tip sense low ones.' });
  const CX = [6.0, Y - 1.2, 1.1];
  const spiral = (k) => Array.from({ length: 48 }, (_, i) => {
    const t = i / 47;
    const a = t * Math.PI * 5 - 0.4;
    const r = (1.55 - 1.0 * t) * k;
    return [Math.cos(a) * r, t * 1.9, Math.sin(a) * r];
  });
  b.add(cochlea, G.at(G.sweep(spiral(1), (t) => 0.5 - 0.22 * t, { seg: 80, radial: 12 }), { r: [Math.PI / 2, 0, 0] }), b.std('#ecd6a4', { alpha: 0.75, rough: 0.3, coat: 0.5, double: true, name: 'cochlea' }), { p: CX });
  b.add(cochlea, G.at(G.sweep(spiral(1), (t) => 0.2 - 0.1 * t, { seg: 80, radial: 8 }), { r: [Math.PI / 2, 0, 0] }), b.std('#d6607a', { rough: 0.5, name: 'duct' }), { p: CX });

  const sc = b.part('semicircular_canals', root, { label: 'Semicircular canals', info: 'Three fluid-filled loops at right angles to each other. When your head turns, the fluid lags behind and bends tiny hairs, which tells the brain about the movement. This is how you keep your balance.' });
  const SC = [6.4, Y + 2.7, -0.9];
  const loop = b.std('#e8d3a6', { alpha: 0.8, rough: 0.35, coat: 0.4, double: true, name: 'canal_loop' });
  [[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0]].forEach((r, i) => {
    b.add(sc, G.at(G.torus(1.35, 0.17, 8, 36, Math.PI * 1.75), { r }), loop, { p: [SC[0] + [0, 0, 0.1][i], SC[1] + (i === 1 ? -0.8 : 0), SC[2]] });
    b.add(sc, G.sphere(0.3, 10, 8), loop, { p: [SC[0] + (i === 0 ? 1.35 : i === 1 ? 1.35 : 0.1), SC[1] + (i === 1 ? -0.8 : i === 2 ? 0 : 0), SC[2] + (i === 2 ? 1.35 : 0)] });
  });
  b.add(sc, G.blob(0.75, { seed: 8, amp: 0.04, ws: 14, hs: 10 }), loop, { p: [5.4, Y + 1.3, -0.4] });

  const nerve = b.part('auditory_nerve', root, { label: 'Auditory nerve', info: 'Carries the signals from the cochlea and the balance organs to the brain, which turns them into what you hear.' });
  const nMat = b.std('#f0d56a', { rough: 0.45, coat: 0.3, name: 'nerve' });
  b.add(nerve, G.sweep([[6.4, Y - 0.2, 0.6], [8.2, Y + 0.5, 0.2], [10.9, Y + 0.9, -0.5]], 0.5, { seg: 12, radial: 12 }), nMat);
  b.add(nerve, G.sweep([[5.6, Y + 1.3, -0.4], [7.0, Y + 0.9, -0.2], [8.4, Y + 0.6, 0]], 0.22, { seg: 8, radial: 8 }), nMat);

  const eust = b.part('eustachian_tube', root, { label: 'Eustachian tube', info: 'A narrow tube from the middle ear to the back of the throat. It lets air in so the pressure on both sides of the eardrum stays equal, which is why your ears pop on a plane or a hill.' });
  b.add(eust, G.sweep([[2.4, Y - 0.9, 0.2], [4.0, Y - 2.8, 1.3], [6.4, Y - 5.2, 2.6]], (t) => 0.3 + 0.22 * t, { seg: 12, radial: 12, caps: false }), b.std('#d8a39a', { rough: 0.5, double: true, name: 'eustachian' }));

  // ---- animations
  const T = 0.5;
  const wob = (amp) => [[0, [0, 0, 0]], [T / 4, [0, 0, amp]], [T / 2, [0, 0, 0]], [(3 * T) / 4, [0, 0, -amp]], [T, [0, 0, 0]]];
  b.clip('vibrate', [
    { node: drum.pivot, move: [[0, [0, 0, 0]], [T / 4, [0.1, 0, 0]], [T / 2, [0, 0, 0]], [(3 * T) / 4, [-0.06, 0, 0]], [T, [0, 0, 0]]] },
    { node: mal.pivot, rotate: wob(0.09) },
    { node: inc.pivot, rotate: wob(-0.08) },
    { node: sta.pivot, move: [[0, [0, 0, 0]], [T / 4, [0.06, 0, 0]], [T / 2, [0, 0, 0]], [(3 * T) / 4, [-0.04, 0, 0]], [T, [0, 0, 0]]] },
  ]);
}

const P = (pts) => pts.map(([x, y, z]) => [x * 0.01, (Y + y) * 0.01, z * 0.01]);
const SOUND = P([[-11, 0.2, 0], [-7.4, 0, 0], [-5.4, 0.2, 0.15], [-3.2, -0.15, -0.1], [-0.3, 0, 0], [0.5, 0.3, 0], [1.2, 1.0, 0], [1.8, 1.0, 0], [2.2, -0.1, 0], [2.9, -0.2, 0], [5.4, -1.6, 0.9], [6.2, -1.8, 1.4], [6.4, -1.2, 0.8], [6.0, -0.6, 0.8]]);
const shell = ['part_temporal_bone', 'part_ear_canal'];

export const actions = [
  { id: 'vibrate', label: 'Vibrate', description: 'A sound wave makes the eardrum shake, and the hammer, anvil and stirrup rock in turn, making the movement bigger on the way to the cochlea.', parts: ['part_eardrum', 'part_malleus', 'part_incus', 'part_stapes'], durationSec: 0.5, loop: true, reversible: true },
  { id: 'sound_path', label: 'Follow the sound', description: 'Dots follow a sound from the outer ear down the canal, over the three bones and round the spiral of the cochlea.', parts: ['part_ear_canal', 'part_cochlea'], durationSec: 2.5, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_ear_canal', params: { path: SOUND, speed: 0.1 } }] },
  { id: 'balance', label: 'Balance', description: 'The three loops of the balance organ glow. Each one senses turning in a different direction.', parts: ['part_semicircular_canals'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_semicircular_canals' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the skull bone and the ear canal to show the middle ear, the cochlea and the balance canals inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
