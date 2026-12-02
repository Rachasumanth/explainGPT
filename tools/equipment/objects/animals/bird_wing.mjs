import { bladeGeo } from '../../plantparts.mjs';
import { boneBetween } from '../../bones.mjs';

// A pigeon wing spread on a stand, metres, 30 cm from shoulder to tip. The wing runs along +x, the front edge faces +z.
// The three joints (shoulder, elbow, wrist) are real pivots, so the wing can flap and fold like the arm it is.
export const meta = {
  grade: '6-8',
  description: 'A bird wing on a stand: the arm bones with the shoulder, elbow and wrist, a long row of primary flight feathers on the hand, secondaries on the forearm, covert feathers over the front, and the little alula. Flap it, fold it, or cut the feathers away to see the bones.',
};

const Y = 0.26;
const S = [0, Y, 0];
const E = [0.085, Y, -0.02];
const W = [0.17, Y, -0.045];
const T = [0.285, Y, -0.03];
const bone = { rough: 0.7, name: 'bone' };

const pt = (a, c, t) => a.map((v, i) => v + (c[i] - v) * t);
const group = (b, parent, name, abs, parentAbs) => b.group(name, parent, { p: abs.map((v, i) => v - parentAbs[i]) });
const inner = (b, pivot, name, abs, o) => b.part(name, pivot, { ...o, p: abs.map((v) => -v) });

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const bm = b.std('#e8dfc8', bone);
  const stand = b.part('stand', root, { label: 'Stand and body mount', info: 'A heavy base and a rod that hold the wing at the shoulder. The rounded block is the chest muscle that powers the wing.', fixed: true });
  b.add(stand, G.cyl(0.09, 0.1, 0.02, 24), 'iron', { p: [-0.06, 0.01, 0] });
  b.add(stand, G.cyl(0.006, 0.006, Y - 0.04, 8), 'steel', { p: [-0.06, (Y - 0.04) / 2 + 0.02, 0] });
  b.add(stand, G.blob(0.05, { ws: 14, hs: 10, squash: [1.0, 0.8, 0.9], amp: 0.04 }), b.std('#a8423a', { rough: 0.6, coat: 0.2, name: 'muscle' }), { p: [-0.05, Y - 0.02, 0] });
  b.add(stand, G.rbox(0.012, 0.07, 0.06, 0.004), bm, { p: [-0.06, Y - 0.075, 0.015] });

  const sh = b.group('pivot_shoulder', root, { p: S });
  const el = group(b, sh, 'pivot_elbow', E, S);
  const wr = group(b, el, 'pivot_wrist', W, E);

  const hum = inner(b, sh, 'humerus', S, { label: 'Humerus', info: 'The upper arm bone, hollow and filled with air sacs from the lungs so that it is light but strong. It joins the body at the shoulder.' });
  b.add(hum, boneBetween(G, S, E, 0.0045, 0.008), bm);
  b.add(hum, G.sphere(0.0085, 10, 8), bm, { p: S });
  const sec = inner(b, el, 'secondary_feathers', E, { label: 'Secondary feathers', info: 'The flight feathers on the forearm, fixed to the ulna. They make the broad inner part of the wing and give most of the lift.' });
  const fa = inner(b, el, 'forearm_bones', E, { label: 'Radius and ulna', info: 'The two forearm bones. The ulna is the thicker one and carries the secondary feathers on small bumps you can feel. The wing folds at the elbow like a Z.' });
  b.add(fa, boneBetween(G, E, W, 0.0035, 0.006), bm);
  b.add(fa, boneBetween(G, pt(E, W, 0) .map((v, i) => v + (i === 2 ? 0.01 : 0)), W.map((v, i) => v + (i === 2 ? 0.008 : 0)), 0.0022, 0.004), bm);
  b.add(fa, G.sphere(0.0075, 10, 8), bm, { p: E });
  const hand = inner(b, wr, 'hand_bones', W, { label: 'Hand bones', info: 'The wrist and fused hand bones. Most fingers are lost or joined, and the long main bone carries the ten primary feathers. This is the part that moves most when the bird flaps.' });
  b.add(hand, boneBetween(G, W, T, 0.0028, 0.005), bm);
  b.add(hand, G.sphere(0.0065, 10, 8), bm, { p: W });
  b.add(hand, boneBetween(G, pt(W, T, 0.55), pt(W, T, 0.55).map((v, i) => v + (i === 2 ? 0.04 : 0) + (i === 0 ? 0.02 : 0)), 0.0016, 0.002), bm, {});
  const pri = inner(b, wr, 'primary_feathers', W, { label: 'Primary feathers', info: 'The ten long feathers at the wing tip. They push the air back and down on each downstroke to drive the bird forward, and they spread like fingers at the tip to cut the drag.' });
  const alu = inner(b, wr, 'alula', W, { label: 'Alula', info: 'A small group of feathers on the bird\'s thumb. Raised at low speed, it makes a small slot that keeps the air flowing over the wing so the bird does not stall when landing.' });
  const cov = inner(b, el, 'covert_feathers', E, { label: 'Covert feathers', info: 'Rows of small feathers that cover the base of the long flight feathers and the front of the wing. They smooth the shape of the wing and stop air leaking between the big feathers.' });

  const feather = (part, base, ang, len, wid, mat, y) => {
    const g = bladeGeo(G, len, wid, 0.0012, { belly: 0.3, point: 0.7 });
    b.add(part, G.at(g, { r: [0, ang, 0] }), mat, { p: [base[0], Y + y, base[2]] });
    b.add(part, G.at(G.cyl(0.0004, 0.0004, len * 0.95, 4), { r: [Math.PI / 2, ang, 0] }), b.std('#2a2018', { rough: 0.6, name: 'rachis' }), { p: [base[0] + Math.sin(ang) * len * 0.47, Y + y + 0.0008, base[2] + Math.cos(ang) * len * 0.47] });
  };
  const dirAng = (a) => Math.atan2(Math.sin(a), -Math.cos(a));
  const grey = b.std('#8a8478', { rough: 0.9, double: true, name: 'secondary' });
  const dark = b.std('#4a4036', { rough: 0.9, double: true, name: 'primary' });
  const light = b.std('#b8b0a0', { rough: 0.9, double: true, name: 'covert' });
  for (let i = 0; i < 9; i++) { const t = 0.1 + (i / 8) * 0.9; feather(sec, pt(E, W, t), dirAng(-0.12 + (i / 8) * 0.35), 0.125 - i * 0.002, 0.026, grey, -0.0004 * i); }
  for (let i = 0; i < 10; i++) { const t = 0.05 + (i / 9) * 0.95; feather(pri, pt(W, T, t), dirAng(0.25 + (i / 9) * 0.7), 0.165 - Math.abs(i - 3) * 0.006 - (i > 6 ? (i - 6) * 0.012 : 0), 0.02, dark, -0.0004 * i); }
  for (let i = 0; i < 8; i++) { const t = i / 7; feather(cov, pt(S, E, t < 1 ? t : 1), dirAng(0.0 + 0.25 * t), 0.07, 0.022, light, 0.0016 + 0.0002 * i); }
  for (let i = 0; i < 7; i++) { const t = i / 6; feather(cov, pt(E, W, t), dirAng(0.1 + 0.2 * t), 0.06, 0.02, light, 0.0016 + 0.0002 * i); }
  for (let i = 0; i < 3; i++) feather(alu, pt(W, T, 0.1 + i * 0.05).map((v, k) => v + (k === 2 ? 0.005 : 0)), dirAng(-2.7 + i * 0.25), 0.04 - i * 0.004, 0.012, dark, 0.001);

  const T1 = 2;
  b.clip('flap', [
    { node: sh, rotate: [[0, [0, 0, 0.35]], [T1 / 2, [0, 0, -0.45]], [T1, [0, 0, 0.35]]] },
    { node: el, rotate: [[0, [0, 0.05, 0]], [T1 / 2, [0, -0.2, 0]], [T1, [0, 0.05, 0]]] },
    { node: wr, rotate: [[0, [0, 0, 0.1]], [T1 / 2, [0, 0, -0.35]], [T1, [0, 0, 0.1]]] },
  ]);
  b.clip('fold', [
    { node: el, rotate: [[0, [0, 0, 0]], [1.5, [0, 1.9, 0]]] },
    { node: wr, rotate: [[0, [0, 0, 0]], [1.5, [0, -2.3, 0]]] },
  ]);
}

const shell = ['part_secondary_feathers', 'part_primary_feathers', 'part_covert_feathers', 'part_alula'];
export const actions = [
  { id: 'flap', label: 'Flap', description: 'The wing goes up and then down about its shoulder. The wrist and elbow bend a little as the primaries push the air back and down on the downstroke.', parts: ['part_humerus', 'part_forearm_bones', 'part_hand_bones', 'part_secondary_feathers', 'part_primary_feathers'], durationSec: 2, loop: true, reversible: true },
  { id: 'fold', label: 'Fold the wing', description: 'The elbow and wrist fold the wing into a Z against the body, as a bird does at rest. The feathers slide over each other and stay tidy.', parts: ['part_forearm_bones', 'part_hand_bones', 'part_secondary_feathers', 'part_primary_feathers'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Remove the feathers', description: 'Takes the flight and covert feathers away to show the arm bones underneath: one upper arm bone, two forearm bones and the hand.', parts: shell, params: { shell, axis: 'y' }, durationSec: 1.2, loop: false, reversible: true },
];
