import { vertebraGeo } from '../../bones.mjs';
import { displayStand, mix } from '../../anatomy.mjs';

// The human spine from the front, one unit is a centimetre. Twenty-four vertebrae in three sections with the discs
// between them, the sacrum below, and the spinal cord with its nerves running through the canal behind.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'The spine with its neck, chest and lower-back vertebrae, the discs between them, the sacrum, the spinal cord and the nerves that leave it. Twist it, open the front to see the cord, and send a signal down it.',
};

const Y0 = 98; // height of the lowest lumbar vertebra in the full skeleton, the model is shifted down by this
const BASE = 26;
const z = (y) => 2.2 * Math.cos(((y - 105) / 56) * Math.PI * 2);
const dz = (y) => ((-2.2 * Math.PI * 2) / 56) * Math.sin(((y - 105) / 56) * Math.PI * 2);
const ys = [
  ...Array.from({ length: 5 }, (_, i) => 98 + i * 3),
  ...Array.from({ length: 12 }, (_, i) => 113 + i * 2.4),
  ...Array.from({ length: 7 }, (_, i) => 142 + i * 2),
].map((y) => y - Y0 + BASE);
const zz = (y) => z(y + Y0 - BASE);
const slope = (y) => Math.atan(dz(y + Y0 - BASE));
const size = (i) => (i < 5 ? 1.55 - i * 0.02 : i < 17 ? 1.3 - (i - 5) * 0.015 + (i > 13 ? 0.1 : 0) : 1.0 - (i - 17) * 0.02);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const bone = b.std('#ece3cc', { rough: 0.62, coat: 0.15, name: 'bone' });

  displayStand(b, { radius: 18, top: 5, z: -9 });
  const stand = b.root;

  const section = (name, label, info, from, to, opts) => {
    const mid = (ys[from] + ys[to]) / 2;
    const sec = b.moving(name, stand, { at: [0, mid, zz(mid)], label, info });
    const geos = [];
    for (let i = from; i <= to; i++) geos.push(G.at(vertebraGeo(G, size(i), opts(i)), { p: [0, ys[i], zz(ys[i])], r: [slope(ys[i]), 0, 0] }));
    b.add(sec.part, G.merge(geos), bone);
    return sec;
  };
  const lumbar = section('lumbar_vertebrae', 'Lumbar vertebrae', 'Five big vertebrae in the lower back. They carry most of the weight of the body, so they are the thickest, and they are the ones most often hurt by lifting.', 0, 4, () => ({ spine: 0.8, wide: 1.15 }));
  const thoracic = section('thoracic_vertebrae', 'Thoracic vertebrae', 'Twelve vertebrae in the chest. Each one has a joint on its side for a rib, so together with the ribs they form the cage round the heart and lungs.', 5, 16, () => ({ spine: 1.5 }));
  const cervical = section('cervical_vertebrae', 'Cervical vertebrae', 'Seven small vertebrae in the neck. The top one, the atlas, holds up the skull like the globe on the shoulders of Atlas, and the one under it, the axis, lets you turn your head.', 17, 23, () => ({ spine: 0.9 }));

  const sacrum = b.part('sacrum', stand, { label: 'Sacrum and tailbone', info: 'Five vertebrae fused into one triangle of bone that wedges between the hip bones, with a few small fused bones, the coccyx or tailbone, below it.' });
  b.add(sacrum, G.at(G.extrudeB([[-4.6, 0], [4.6, 0], [3, -8], [0, -13], [-3, -8]], 3.4, { bevel: 0.9 }), { p: [0, ys[0] - 3.4, zz(ys[0]) - 0.6], r: [-0.3, 0, 0] }), bone);
  b.add(sacrum, G.cone(0.9, 3, 6), bone, { p: [0, ys[0] - 15, zz(ys[0]) - 3.3], r: [Math.PI + 0.15, 0, 0] });
  for (const s of [-1, 1]) b.add(sacrum, G.at(G.rbox(2.6, 6, 1.6, 0.5, 2), { p: [s * 5.2, ys[0] - 3.2, zz(ys[0]) - 1.6], r: [-0.3, 0, s * 0.3] }), bone);

  const discs = b.part('intervertebral_discs', stand, { label: 'Discs', info: 'A pad of tough gristle with a soft jelly centre between each pair of vertebrae. They absorb shocks and let the spine bend. A slipped disc is when the jelly pushes out and presses on a nerve.' });
  const dg = [];
  for (let i = 0; i < 23; i++) {
    const y = (ys[i] + ys[i + 1]) / 2;
    dg.push(G.at(G.rcyl(1.5 * size(i) * 0.95, 0.75, 0.25, 14), { p: [0, y, zz(y) + 0.7 * size(i)], r: [slope(y), 0, 0] }));
  }
  const dgeo = G.merge(dg);
  b.add(discs, dgeo, b.std('#6f93ad', { rough: 0.55, coat: 0.2, name: 'disc' }));

  const cord = b.part('spinal_cord', stand, { label: 'Spinal cord', info: 'A cable as thick as a finger, with a hundred billion nerve cells, that runs from the brain down the canal in the vertebrae. It ends around the first or second lumbar vertebra, and the nerves below it hang down like a horse tail, the cauda equina.' });
  const cp = (y) => [0, y, zz(y) - 0.65];
  const top = ys[23];
  const endY = ys[1];
  const path = Array.from({ length: 12 }, (_, i) => cp(top - (i / 11) * (top - endY)));
  b.add(cord, G.sweep(path, (t) => 0.62 - 0.17 * t, { seg: 40, radial: 12 }), b.std('#f1e7bd', { rough: 0.5, coat: 0.3, name: 'cord' }));
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    b.add(cord, G.sweep([cp(endY + 0.2), [Math.cos(a) * 0.3, endY - 3, zz(endY) - 0.9 + Math.sin(a) * 0.3], [Math.cos(a) * 0.5, ys[0] - 9 - k * 0.3, zz(ys[0]) - 2.5 + Math.sin(a) * 0.4]], 0.07, { seg: 6, radial: 4 }), b.std('#f1e7bd', { rough: 0.5, name: 'cauda' }));
  }
  const nerves = b.part('spinal_nerves', stand, { label: 'Spinal nerves', info: 'Thirty-one pairs of nerves leave the cord through gaps between the vertebrae. They carry commands out to the muscles and bring touch and pain signals back in.' });
  const ng = [];
  for (let i = 1; i < 24; i++) {
    const y = ys[i];
    for (const s of [-1, 1]) ng.push(G.sweep([[s * 0.6, y - 0.4, zz(y) - 0.65], [s * 2.3, y - 0.9, zz(y) - 0.2], [s * (5.5 + i * 0.12), y - 2.4, zz(y) + 0.5]], 0.12, { seg: 4, radial: 4, caps: false }));
  }
  b.add(nerves, G.merge(ng), b.std('#e9c43c', { rough: 0.5, name: 'nerve' }));

  // The sections twist about the axis of the spine, each a little more than the one below.
  const T = 3;
  const ang = (k) => [[0, [0, 0, 0]], [1, [0, k, 0]], [2, [0, -k, 0]], [T, [0, 0, 0]]];
  b.clip('twist', [{ node: lumbar.pivot, rotate: ang(0.1) }, { node: thoracic.pivot, rotate: ang(0.32) }, { node: cervical.pivot, rotate: ang(0.65) }]);
}

const P = (pts) => pts.map(([x, y, zv]) => [x * 0.01, y * 0.01, zv * 0.01]);
const SIGNAL = P(Array.from({ length: 10 }, (_, i) => { const y = ys[23] - (i / 9) * (ys[23] - ys[1]); return [0, y, zz(y) - 0.65]; }));
const shell = ['part_cervical_vertebrae', 'part_thoracic_vertebrae', 'part_lumbar_vertebrae', 'part_sacrum', 'part_intervertebral_discs'];

export const actions = [
  { id: 'twist', label: 'Twist', description: 'Each section turns a bit more than the one below, the way you turn your upper body to look behind you.', parts: ['part_lumbar_vertebrae', 'part_thoracic_vertebrae', 'part_cervical_vertebrae'], durationSec: 3, loop: false, reversible: true },
  { id: 'cutaway', label: 'Open the front', description: 'Cuts away the front of the vertebrae and discs so the spinal cord inside the canal can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'signal', label: 'Send a signal', description: 'Dots run down the spinal cord from the brain, the way a command to move a leg travels.', parts: ['part_spinal_cord', 'part_spinal_nerves'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_spinal_cord', params: { path: SIGNAL, speed: 0.2 } }] },
];
