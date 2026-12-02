import * as THREE from 'three';
import { boneBetween } from '../../bones.mjs';

// A Tyrannosaurus rex skeleton at true size, metres, on a museum plinth with its head to +x: 12.4 m from snout to tail tip and
// 3.6 m at the hips, like the big specimens in museums. Bones are simplified: 54 vertebrae and 12 rib pairs are drawn, the
// pose is the upright walking stance used today, with the tail held out as a counterweight and the body horizontal.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A Tyrannosaurus rex skeleton at true size on a museum mount: the huge skull with its teeth and hinged jaw, the neck, back and tail vertebrae, the ribs, the pelvis, the strong legs, and the tiny arms. Open the jaw, take a step, swing the tail.',
};

const GY = 0.2;
const bone = { rough: 0.7, name: 'bone' };
const SPINE = [[-6.0, 2.85, 0], [-4.4, 3.05, 0], [-2.8, 3.3, 0], [-1.2, 3.52, 0], [0.2, 3.58, 0], [1.6, 3.62, 0], [3.0, 3.55, 0], [3.7, 3.72, 0], [4.2, 4.1, 0], [4.65, 4.4, 0]];
const curve = new THREE.CatmullRomCurve3(SPINE.map((p) => new THREE.Vector3(...p)));
const lerp = (a, c, t) => a + (c - a) * t;
const X = new THREE.Vector3(1, 0, 0);

function vertebra(G, u, r, len, spineH, haemal) {
  const p = curve.getPointAt(u);
  const t = curve.getTangentAt(u).normalize();
  const parts = [G.cyl(r, r * 0.95, len, 8).rotateZ(Math.PI / 2)];
  if (spineH) parts.push(G.box(len * 0.55, spineH, r * 0.45).translate(0, r + spineH / 2 - 0.02, 0));
  if (haemal) parts.push(G.box(len * 0.4, haemal, r * 0.4).translate(0, -r - haemal / 2 + 0.02, 0));
  const m = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(X, t), new THREE.Vector3(1, 1, 1));
  return G.merge(parts).applyMatrix4(m);
}

function loft(G, x0, x1, fn, n = 24, k = 16) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const { y, h, w } = fn(t);
    for (let j = 0; j < k; j++) { const a = (j / k) * Math.PI * 2; pos.push(lerp(x0, x1, t), y + h * Math.sin(a), w * Math.cos(a)); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j; const c = i * k + ((j + 1) % k); idx.push(a, a + k, c, c, a + k, c + k); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const bm = b.std('#e8dfc8', bone);

  const pl = b.part('plinth', root, { label: 'Plinth', info: 'The museum base the skeleton is mounted on.', fixed: true });
  b.add(pl, G.rbox(14.5, GY, 4.4, 0.04), b.std('#3a3d42', { rough: 0.6, name: 'plinth' }), { p: [0.2, GY / 2, 0] });
  const sk = b.group('', root, { p: [0, GY, 0] });
  const arm = b.part('armature', sk, { label: 'Steel mount', info: 'Steel rods that hold the heavy bones in their pose. The real fossil bones are rock, brittle and heavy, so most museums use casts of the bones in the mount and keep the real ones in the store.', fixed: true });
  b.add(arm, G.merge([[-0.4, 3.4], [-4.0, 3.0]].map(([x, y]) => G.cyl(0.05, 0.05, y, 8).translate(x, y / 2, 0))), 'steel');
  b.add(arm, G.merge([[3.2, 3.4]].map(([x, y]) => G.cyl(0.05, 0.05, y, 8).translate(x, y / 2, 0))), 'steel');

  const cerv = b.part('neck_vertebrae', sk, { label: 'Neck vertebrae', info: 'The ten bones of the neck. They form an S-shaped curve that carries the heavy skull, and the neck is short and thick for a 12 metre animal, with strong muscle to hold the head and to tear flesh.' });
  const dors = b.part('back_vertebrae', sk, { label: 'Back vertebrae', info: 'The thirteen bones of the back. The tall spines of these bones carried tendons and muscles that held the back and the tail straight and stiff, like a bridge supported at the hips.' });
  const sacr = b.part('sacrum', sk, { label: 'Sacrum', info: 'Five vertebrae fused into a block between the hips. The pelvis is bolted to it, so that the weight of the whole animal passes through the sacrum to the legs.' });
  const tail = b.moving('tail', sk, { at: [-0.5, 3.5, 0], label: 'Tail', info: 'About 40 vertebrae, which become smaller to the tip. The tail was a long, stiff counterweight to the head and body, so the animal balanced over its hips like a seesaw. The big muscles of the tail also pulled the thighs back at each step.' });
  const ranges = [[0.0, 0.55, 38, 'tail'], [0.55, 0.62, 5, 'sacr'], [0.62, 0.86, 13, 'dors'], [0.86, 1.0, 10, 'cerv']];
  const geo = { tail: [], sacr: [], dors: [], cerv: [] };
  for (const [u0, u1, n, k] of ranges) for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const u = lerp(u0, u1, f);
    if (k === 'tail') { const s = 1 - f; geo.tail.push(vertebra(G, u, 0.03 + 0.15 * s, 0.07 + 0.19 * s, 0.03 + 0.3 * s, f < 0.85 ? 0.03 + 0.24 * s : 0)); }
    else if (k === 'sacr') geo.sacr.push(vertebra(G, u, 0.17, 0.2, 0.34, 0));
    else if (k === 'dors') geo.dors.push(vertebra(G, u, 0.16, 0.22, 0.32 + 0.1 * Math.sin(f * 3), 0));
    else geo.cerv.push(vertebra(G, u, 0.1 + 0.03 * f, 0.14, 0.12, 0));
  }
  b.add(tail.part, G.merge(geo.tail), bm);
  b.add(sacr, G.merge(geo.sacr), bm);
  b.add(dors, G.merge(geo.dors), bm);
  b.add(cerv, G.merge(geo.cerv), bm);

  const ribs = b.part('ribs', sk, { label: 'Ribs', info: 'Twelve pairs of curved ribs make a barrel for the lungs and the heart. Behind them a basket of thin belly ribs, called gastralia, held the gut, but they are not shown. Long ribs in the middle and short ones at either end give the chest its barrel shape.' });
  const rb = [];
  for (let i = 0; i < 12; i++) {
    const u = lerp(0.63, 0.84, i / 11);
    const p = curve.getPointAt(u);
    const f = 1 - Math.abs(i - 5) * 0.09;
    for (const s of [1, -1]) rb.push(G.tube([[p.x, p.y - 0.1, s * 0.12], [p.x - 0.05, p.y - 0.35 * f, s * 0.55 * f], [p.x - 0.14, p.y - 0.95 * f, s * 0.75 * f], [p.x - 0.28, p.y - 1.55 * f, s * 0.5 * f], [p.x - 0.4, p.y - 1.75 * f, s * 0.2 * f]], 0.036, 14, 5));
  }
  b.add(ribs, G.merge(rb), bm);

  // Pelvis
  const pel = b.part('pelvis', sk, { label: 'Pelvis', info: 'Three bones on each side join in a socket for the thigh: the ilium on top, which is fused to the sacrum, the pubis in front, and the ischium behind. The big pubic boot at the end of the pubis was an anchor for the muscles that pulled the leg forward and for the belly.' });
  const hipL = [0, 3.15, 0.5];
  const hipR = [0, 3.15, -0.5];
  for (const hip of [hipL, hipR]) {
    const s = Math.sign(hip[2]);
    b.add(pel, G.sphere(1, 16, 10).scale(1.0, 0.36, 0.14).translate(-0.05, 3.75, s * 0.4).rotateZ(0.08), bm);
    b.add(pel, boneBetween(G, [0.05, 3.25, s * 0.5], [0.95, 2.35, s * 0.34], 0.07, 0.12), bm);
    b.add(pel, G.sphere(0.2, 12, 8).scale(1.3, 0.9, 0.9).translate(1.0, 2.33, s * 0.32), bm);
    b.add(pel, boneBetween(G, [-0.05, 3.2, s * 0.5], [-0.7, 2.45, s * 0.32], 0.06, 0.1), bm);
  }

  // Legs
  const legs = {};
  for (const [nm, s, lab] of [['leg_left', 1, 'Left leg'], ['leg_right', -1, 'Right leg']]) {
    const hip = [0, 3.15, s * 0.5];
    const m = b.moving(nm, sk, { at: hip, label: lab, info: 'A strong leg like a bird\'s: a thigh bone (femur) 1.3 metres long, a longer shin bone (tibia), three long bones of the foot, and three toes with claws. The animal stood on its toes, and weighed about 8 tonnes. The femur alone carried over a tonne.' });
    const knee = [0.9, 2.1, s * 0.5];
    const ankle = [0.22, 1.2, s * 0.5];
    b.add(m.part, boneBetween(G, hip, knee, 0.13, 0.19), bm);
    b.add(m.part, boneBetween(G, knee, ankle, 0.09, 0.15), bm);
    b.add(m.part, boneBetween(G, [0.82, 2.02, s * 0.42], [0.2, 1.22, s * 0.42], 0.035, 0.07), bm);
    for (const dz of [-0.14, 0, 0.14]) {
      const toe = [1.0, 0.1, s * 0.5 + dz * 1.6];
      const mt = [0.45, 0.35, s * 0.5 + dz * 0.6];
      b.add(m.part, boneBetween(G, ankle, mt, 0.045, 0.08), bm);
      b.add(m.part, boneBetween(G, mt, [0.7, 0.14, s * 0.5 + dz * 1.0], 0.04, 0.07), bm);
      b.add(m.part, boneBetween(G, [0.7, 0.14, s * 0.5 + dz * 1.0], toe, 0.035, 0.06), bm);
      b.add(m.part, G.cone(0.05, 0.25, 6).rotateZ(-Math.PI / 2 - 0.35).translate(toe[0] + 0.1, toe[1] - 0.03, toe[2]), b.std('#3a3228', { rough: 0.6, name: 'claw' }));
    }
    legs[nm] = m;
  }

  // Shoulder and arms
  const sh = b.part('shoulder_girdle', sk, { label: 'Shoulder blades', info: 'A flat blade of bone on each side of the chest, the scapula. The arms hang from here. Though the arms are tiny, each one was strong enough to lift over 150 kilograms.' });
  const arms = b.part('arms', sk, { label: 'Tiny arms', info: 'Each arm is under a metre long, with only two clawed fingers. No one knows what they were for. They may have held a struggling prey, or helped the animal to get up from lying on the ground. T. rex killed mostly with its jaws.' });
  for (const s of [1, -1]) {
    b.add(sh, G.sphere(1, 12, 8).scale(0.5, 0.12, 0.08).translate(3.0, 3.35, s * 0.33).rotateZ(-0.5), bm);
    b.add(arms, boneBetween(G, [3.15, 3.0, s * 0.33], [3.35, 2.6, s * 0.38], 0.06, 0.09), bm);
    b.add(arms, boneBetween(G, [3.35, 2.6, s * 0.38], [3.6, 2.35, s * 0.4], 0.045, 0.07), bm);
    b.add(arms, G.merge([-0.04, 0.04].map((d) => G.cone(0.025, 0.14, 5).rotateZ(-Math.PI / 2 - 0.9).translate(3.68, 2.3, s * (0.4 + d)))), b.std('#3a3228', { rough: 0.6, name: 'claw' }));
  }

  // Skull and jaw, nose along +x
  const SX = 4.95;
  const SY = 4.45;
  const skull = b.part('skull', sk, { label: 'Skull', info: 'A skull 1.5 metres long, one of the biggest of any land animal. It is built of strong, thick bone with big holes in it. The holes save weight and hold the muscles, and the huge ones at the sides are the eye sockets and the openings in front of them. It could bite with a force of 3 to 6 tonnes, the strongest of any land animal.' });
  b.add(skull, loft(G, SX, SX + 1.5, (t) => ({ y: SY - 0.05 * t, h: 0.55 * (1 - 0.65 * Math.pow(t, 0.8)) * (t > 0.96 ? 1 - (t - 0.96) * 18 : 1) + 0.05, w: 0.5 * (t < 0.3 ? 1 : 1 - (t - 0.3) * 0.75) * (t > 0.96 ? 1 - (t - 0.96) * 18 : 1) + 0.03 }), 24), bm);
  b.add(skull, G.merge([1, -1].flatMap((s) => [G.sphere(0.14, 12, 8).translate(SX + 0.5, SY + 0.12, s * 0.43), G.sphere(1, 12, 8).scale(0.28, 0.14, 0.05).translate(SX + 0.9, SY + 0.08, s * 0.3), G.sphere(0.04, 6, 4).translate(SX + 1.42, SY + 0.12, s * 0.12)])), b.std('#2a2620', { rough: 0.8, name: 'sockets' }));
  const upper = [];
  for (let i = 0; i < 12; i++) { const x = SX + 0.62 + i * 0.075; for (const s of [1, -1]) upper.push(G.cone(0.034 + 0.01 * (i < 4 ? 1 : 0), 0.14 + 0.1 * Math.sin((i / 11) * 3), 6).rotateX(Math.PI).translate(x, SY - 0.4 + (i / 11) * 0.12 - 0.05, s * (0.25 - i * 0.012))); }
  b.add(skull, G.merge(upper), b.std('#f3ecd2', { rough: 0.4, coat: 0.3, name: 'tooth' }));

  const jaw = b.moving('lower_jaw', sk, { at: [SX + 0.05, SY - 0.28, 0], label: 'Lower jaw', info: 'The lower jaw, 1.2 metres long, with fourteen teeth on each side that were 20 to 30 centimetres long including the root, shaped like bananas, to crush bone. The jaw hinges at the back. It could open as wide as 1 metre.' });
  b.add(jaw.part, loft(G, SX + 0.05, SX + 1.4, (t) => ({ y: SY - 0.36 - 0.03 * t, h: 0.12 * (1 - 0.5 * t) + 0.02, w: 0.2 * (1 - 0.6 * t) + 0.03 }), 18, 12), bm);
  const lower = [];
  for (let i = 0; i < 13; i++) { const x = SX + 0.45 + i * 0.07; for (const s of [1, -1]) lower.push(G.cone(0.03, 0.12 + 0.05 * Math.sin((i / 12) * 3), 6).translate(x, SY - 0.28 - 0.01 * i, s * (0.17 - i * 0.008))); }
  b.add(jaw.part, G.merge(lower), b.std('#f3ecd2', { rough: 0.4, coat: 0.3, name: 'tooth' }));

  b.clip('roar', [{ node: jaw.pivot, rotate: [[0, [0, 0, 0]], [0.8, [0, 0, -0.45]], [1.8, [0, 0, -0.45]], [2.4, [0, 0, 0]]] }]);
  const step = (k) => [[0, [0, 0, 0]], [0.8, [0, 0, k]], [1.6, [0, 0, 0]], [3.2, [0, 0, 0]]];
  b.clip('step', [{ node: legs.leg_left.pivot, rotate: step(0.38) }, { node: legs.leg_right.pivot, rotate: [[0, [0, 0, 0]], [1.6, [0, 0, 0]], [2.4, [0, 0, 0.38]], [3.2, [0, 0, 0]]] }]);
  b.clip('tail_swing', [{ node: tail.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, 0.16, 0]], [3, [0, 0, 0]], [4.5, [0, -0.16, 0]], [6, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'roar', label: 'Open the jaw', description: 'The lower jaw swings down on its hinge, to show the teeth in both jaws.', parts: ['part_lower_jaw', 'part_skull'], durationSec: 2.4, loop: false, reversible: true },
  { id: 'step', label: 'Take a step', description: 'The left leg and then the right swing forward, as in walking at the speed of a brisk person.', parts: ['part_leg_left', 'part_leg_right'], durationSec: 3.2, loop: true, reversible: true },
  { id: 'tail_swing', label: 'Swing the tail', description: 'The long tail sways from side to side, balancing the head and body.', parts: ['part_tail'], durationSec: 6, loop: true, reversible: true },
];
