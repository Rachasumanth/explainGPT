import { boneBetween, handGeo, mandibleGeo, pelvisGeos, ribGeo, skullGeos, teethGeo, vertebraGeo } from '../../bones.mjs';
import { pivotAt } from '../../anatomy.mjs';

// Adult human skeleton on a stand, front view, one unit is a centimetre (170 cm tall). The right arm and both legs hang
// from pivots at the shoulder and hip joints, the jaw from the hinge by the ear.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A full human skeleton on a stand: skull and jaw, spine, rib cage, shoulder girdle, pelvis, arms and legs with hands and feet. Make it wave, walk in place or open its jaw.',
};

const FLOOR = 2.5;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const bone = b.std('#ece3cc', { rough: 0.62, coat: 0.15, name: 'bone' });
  const dark = b.std('#2a2420', { rough: 0.9, name: 'socket' });

  const stand = b.part('stand', root, { label: 'Stand', info: 'A heavy base and a rod that hold the skeleton upright.', fixed: true });
  b.add(stand, G.rcyl(36, 2.5, 0.8, 48), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 1.25, 0] });
  b.add(stand, G.cyl(0.9, 1.0, 100, 12), 'steel', { p: [0, 52, -13] });
  b.add(stand, G.sweep([[0, 100, -13], [0, 103, -8], [0, 103, -3]], 0.8, { seg: 6, radial: 8 }), 'steel');

  const body = b.group('', root, { p: [0, FLOOR, 0] });
  const top = (y) => y; // heights below are measured from the floor of the stand

  // ---- head
  const { cranium, face } = skullGeos(G);
  const skull = b.part('skull', body, { label: 'Skull', info: 'Twenty-two bones fused into a protective box for the brain and a frame for the face. The only bone in it that moves is the jaw.' });
  const HEAD = [0, 160.5, 0.5];
  b.add(skull, cranium, bone, { p: HEAD });
  b.add(skull, face, bone, { p: HEAD });
  b.add(skull, teethGeo(G, { y: -7.4, r: 3.0, zc: 5.6 }), b.std('#fbf8ee', { rough: 0.5, coat: 0.25, name: 'teeth' }), { p: HEAD });
  for (const s of [-1, 1]) b.add(skull, G.sphere(1.7, 12, 8), dark, { p: [s * 2.9, HEAD[1] + 0.2, HEAD[2] + 6.7], s: [1, 1.05, 0.55] });
  b.add(skull, G.cone(1.1, 2.6, 3), dark, { p: [0, HEAD[1] - 2.6, HEAD[2] + 8.2], r: [Math.PI, 0, 0], s: [1, 1, 0.5] });
  const jaw = b.moving('jaw', body, { at: [0, HEAD[1] + 0.4, HEAD[2] - 1.2], label: 'Lower jaw', info: 'The mandible, the biggest and strongest bone of the face. It hinges on the skull just in front of each ear, and holds the lower teeth.' });
  b.add(jaw.part, mandibleGeo(G), bone, { p: HEAD });
  b.add(jaw.part, teethGeo(G, { y: -7.7, r: 2.9, zc: 5.5, up: -1 }), b.std('#fbf8ee', { rough: 0.5, coat: 0.25, name: 'teeth' }), { p: HEAD });

  // ---- spine, 24 vertebrae that follow an S curve, then the sacrum inside the pelvis
  const spine = b.part('vertebral_column', body, { label: 'Spine', info: 'Twenty-four stacked bones, seven in the neck, twelve in the chest and five in the lower back, with the sacrum below. The gentle S shape works like a spring and carries the weight of the body.' });
  const z = (y) => 2.2 * Math.cos(((y - 105) / 56) * Math.PI * 2);
  const dz = (y) => (-2.2 * Math.PI * 2 / 56) * Math.sin(((y - 105) / 56) * Math.PI * 2);
  const verts = [];
  const place = (y, s, o) => verts.push(G.at(vertebraGeo(G, s, o), { p: [0, y, z(y)], r: [Math.atan(dz(y)), 0, 0] }));
  for (let i = 0; i < 5; i++) place(98 + i * 3.0, 1.55 - i * 0.02, { spine: 0.8, wide: 1.15 });
  for (let i = 0; i < 12; i++) place(113 + i * 2.4, 1.3 - i * 0.015 + (i > 8 ? 0.1 : 0), { spine: 1.5 });
  for (let i = 0; i < 7; i++) place(142 + i * 2.0, 1.0 - i * 0.02, { spine: 0.9 });
  b.add(spine, G.merge(verts), bone);
  const discs = [];
  for (let i = 0; i < 24; i++) {
    const y = i < 5 ? 98 + i * 3 : i < 17 ? 113 + (i - 5) * 2.4 : 142 + (i - 17) * 2;
    if (i < 23) discs.push(G.at(G.rcyl(1.5 * (1.5 - i * 0.025), 0.5, 0.2, 14), { p: [0, y + (i < 5 ? 1.5 : i < 17 ? 1.2 : 1), z(y) + 0.8] }));
  }
  b.add(spine, G.merge(discs), b.std('#7a95a8', { rough: 0.6, name: 'disc' }));

  // ---- chest
  const cage = b.part('rib_cage', body, { label: 'Rib cage', info: 'Twelve pairs of ribs curve round from the spine. Seven pairs join the breastbone through cartilage, three join each other, and two end free. The cage guards the heart and lungs and moves when you breathe.' });
  const ribs = [];
  const carts = [];
  for (let i = 0; i < 12; i++) {
    const { rib, cartilage } = ribGeo(G, i, 1.4);
    for (const sd of [-1, 1]) {
      ribs.push(G.at(rib.clone(), { s: [sd, 1, 1] }));
      if (cartilage) carts.push(G.at(cartilage.clone(), { s: [sd, 1, 1] }));
    }
  }
  b.add(cage, G.merge(ribs), bone, { p: [0, 139, 3.4] });
  b.add(cage, G.merge(carts), b.std('#cfd8cf', { rough: 0.5, name: 'cartilage' }), { p: [0, 139, 3.4] });
  const sternum = b.part('sternum', body, { label: 'Breastbone', info: 'The flat bone in the middle of the chest. The ribs join it by cartilage, which lets the chest spring out and in.' });
  b.add(sternum, G.rbox(5.6, 4.2, 1.5, 0.5), bone, { p: [0, 136.4, 12.7] });
  b.add(sternum, G.rbox(3.4, 13, 1.3, 0.45), bone, { p: [0, 125.6, 12.9], r: [0.03, 0, 0] });
  b.add(sternum, G.cone(0.9, 3, 5), bone, { p: [0, 117.2, 13.1], r: [Math.PI, 0, 0] });

  const sg = b.part('shoulder_girdle', body, { label: 'Collarbones and shoulder blades', info: 'The collarbones brace the shoulders out to the sides, and the flat shoulder blades slide over the back of the ribs so the arm can move in a wide circle.' });
  for (const s of [-1, 1]) {
    b.add(sg, G.sweep([[s * 1.6, 137.8, 12.6], [s * 7, 139.2, 11], [s * 12, 138.6, 8], [s * 17, 139.8, 4.6]], 0.62, { seg: 14, radial: 8 }), bone);
    b.add(sg, G.at(G.extrudeB([[-4.2, 5.6], [4.8, 6.4], [5.4, 3], [1, -8.6], [-3.4, -0.6]], 0.8, { bevel: 0.25 }), { p: [s * 11, 130, -5.6], r: [0.1, s * 0.4, 0], s: [s * 0.75, 0.8, 1] }), bone);
    b.add(sg, G.sweep([[s * 15, 140.5, -2], [s * 17, 141.6, 1.5], [s * 17.5, 140.4, 4]], 0.55, { seg: 8, radial: 6 }), bone);
  }

  const hips = b.part('pelvis', body, { label: 'Pelvis', info: 'A bony basin made of two hip bones and the sacrum. It carries the weight of the upper body to the legs and protects the organs in the lower belly. It is wider in females.' });
  const pg = pelvisGeos(G, 1.25);
  b.add(hips, pg.hips, bone, { p: [0, 93, 4] });
  b.add(hips, pg.sacrum, bone, { p: [0, 93, 4] });
  b.add(hips, pg.pubis, bone, { p: [0, 93, 4] });

  // ---- arms
  const arms = [-1, 1].map((s) => {
    const name = s < 0 ? 'right_arm' : 'left_arm';
    const sh = [s * 18.2, 139, 3.4];
    const arm = b.moving(name, body, { at: sh, label: s < 0 ? 'Right arm' : 'Left arm', info: 'The arm has one bone in the upper arm, the humerus, and two in the forearm, the radius and ulna. Turning the forearm makes the two bones cross over each other, and the hand has 27 bones of its own.' });
    b.add(arm.part, G.sphere(2.1, 14, 10), bone, { p: sh });
    b.add(arm.part, boneBetween(G, [s * 18.4, 138, 3.4], [s * 20.6, 109.4, 3.1], 1.15, 2.0), bone);
    const fore = pivotAt(b, arm.part, `forearm_${s < 0 ? 'r' : 'l'}`, [s * 20.6, 109.2, 3.1]);
    b.add(fore.inner, boneBetween(G, [s * 20.4, 108.4, 3.2], [s * 22.6, 84.4, 5.0], 0.8, 1.3), bone);
    b.add(fore.inner, boneBetween(G, [s * 19.2, 108.8, 4.8], [s * 24.2, 85.4, 5.9], 0.7, 1.1), bone);
    b.add(fore.inner, G.at(handGeo(G, 1, 0.1), { p: [s * 23.6, 84.2, 5.6], r: [0, 0, s * 0.03], s: [s, 1, 1] }), bone);
    return { ...arm, fore };
  });

  // ---- legs with kneecap, foot and toes
  const legs = [-1, 1].map((s) => {
    const name = s < 0 ? 'right_leg' : 'left_leg';
    const hip = [s * 10.6, 89, 5.6];
    const leg = b.moving(name, body, { at: hip, label: s < 0 ? 'Right leg' : 'Left leg', info: 'The thigh bone, the femur, is the longest and strongest bone in the body. Below the knee are the thick shin bone, the tibia, and the thin fibula beside it.' });
    b.add(leg.part, G.sphere(2.6, 16, 12), bone, { p: hip });
    b.add(leg.part, G.sweep([hip, [s * 12, 87, 5.2], [s * 13.2, 83.6, 4.8]], 1.5, { seg: 6, radial: 10 }), bone);
    b.add(leg.part, G.blob(1.7, { seed: 3, amp: 0.1, ws: 10, hs: 8 }), bone, { p: [s * 14, 84.6, 4.8] });
    b.add(leg.part, boneBetween(G, [s * 12.4, 83, 5.4], [s * 9, 46.6, 5.4], 1.55, 2.7), bone);
    b.add(leg.part, boneBetween(G, [s * 9, 45.8, 5.2], [s * 9.4, 8.6, 5.2], 1.25, 2.4), bone);
    b.add(leg.part, boneBetween(G, [s * 12, 44.6, 4.8], [s * 11.4, 8.6, 4.8], 0.5, 1.0), bone);
    b.add(leg.part, G.blob(1.8, { seed: 8, amp: 0.1, ws: 12, hs: 8, squash: [1, 1.1, 0.5] }), bone, { p: [s * 9, 47.4, 8.4] });
    const foot = [];
    foot.push(G.at(G.blob(2.2, { seed: 2, amp: 0.1, ws: 10, hs: 8, squash: [1, 0.9, 1.5] }), { p: [s * 9.6, 4.4, 2.6] }));
    foot.push(G.at(G.blob(1.8, { seed: 5, amp: 0.1, ws: 10, hs: 8, squash: [1, 0.8, 1.3] }), { p: [s * 9.2, 6.4, 5.6] }));
    for (let k = 0; k < 5; k++) {
      const x = s * (7.2 + k * 1.15);
      foot.push(boneBetween(G, [x, 3.2, 7 + k * 0.1], [x + s * 0.3, 1.4, 14.5 - k * 0.3], 0.45, 0.62));
      foot.push(boneBetween(G, [x + s * 0.3, 1.2, 14.8 - k * 0.3], [x + s * 0.35, 0.9, 16.4 - k * 0.5 - (k === 0 ? 0 : 0.2)], 0.3, 0.42));
      if (k) foot.push(boneBetween(G, [x + s * 0.35, 0.9, 16.6 - k * 0.5], [x + s * 0.4, 0.8, 17.8 - k * 0.6], 0.25, 0.35));
    }
    b.add(leg.part, G.merge(foot), bone);
    return leg;
  });

  // ---- animations: right arm waves, legs and arms swing as in a walk, jaw opens
  const R = 'right_arm';
  b.clip('wave', [
    { node: arms[0].pivot, rotate: [[0, [0, 0, 0]], [0.8, [0, 0, -2.5]], [3.2, [0, 0, -2.5]], [4.0, [0, 0, 0]]] },
    { node: arms[0].fore.pivot, rotate: [[0, [0, 0, 0]], [0.8, [0, 0, 0]], [1.2, [0, 0, -0.55]], [1.6, [0, 0, 0.35]], [2.0, [0, 0, -0.55]], [2.4, [0, 0, 0.35]], [2.8, [0, 0, -0.55]], [3.2, [0, 0, 0]], [4.0, [0, 0, 0]]] },
  ]);
  const swing = (a) => [[0, [0, 0, 0]], [0.5, [-a, 0, 0]], [1.0, [0, 0, 0]], [1.5, [a, 0, 0]], [2.0, [0, 0, 0]]];
  b.clip('walk', [
    { node: legs[0].pivot, rotate: swing(0.38) },
    { node: legs[1].pivot, rotate: swing(-0.38) },
    { node: arms[0].pivot, rotate: swing(-0.3) },
    { node: arms[1].pivot, rotate: swing(0.3) },
  ]);
  b.clip('open_jaw', [{ node: jaw.pivot, rotate: [[0, [0, 0, 0]], [0.5, [0.34, 0, 0]], [1.0, [0.34, 0, 0]], [1.5, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'wave', label: 'Wave', description: 'The right arm swings up and the forearm waves from the elbow. Only the humerus and the two forearm bones move, the rest of the skeleton stays put.', parts: ['part_right_arm'], durationSec: 4, loop: false, reversible: true },
  { id: 'walk', label: 'Walk', description: 'The legs swing from the hip joints and the arms swing the opposite way, as in a walk.', parts: ['part_right_leg', 'part_left_leg', 'part_right_arm', 'part_left_arm'], durationSec: 2, loop: true, reversible: true },
  { id: 'open_jaw', label: 'Open the jaw', description: 'The lower jaw swings down on its hinge in front of the ear, the way it does when you speak or chew.', parts: ['part_jaw', 'part_skull'], durationSec: 1.5, loop: false, reversible: true },
];
