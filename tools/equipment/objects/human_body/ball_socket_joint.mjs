import * as THREE from 'three';
import { boneBetween } from '../../bones.mjs';
import { displayStand, pivotAt } from '../../anatomy.mjs';

// The right hip joint from the front, one unit is a centimetre, true size for an adult: a ball 5 cm across on the top of the
// thigh bone, in a socket of the hip bone. Only the top 22 cm of the femur and the part of the hip bone round the socket are
// shown. The joint capsule is drawn as a sleeve, the real one is a thick ligament.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A hip as the example of a ball-and-socket joint: the ball at the top of the thigh bone, the cup in the hip bone, the cartilage and rim that line the cup, the cord that holds the ball in and the capsule round it. Swing the leg every way, make a circle, open the capsule.',
};

const HC = [0, 22, 0];
const HR = 2.4;

export async function build(b) {
  const { G } = b;
  const bone = b.std('#cfc0a0', { rough: 0.8, name: 'bone' });
  const hc = (p) => [HC[0] + p[0], HC[1] + p[1], HC[2] + p[2]];
  const st = displayStand(b, { radius: 14, top: 4, x: -9, z: -3, label: 'Stand', info: 'A base and a post that hold the hip bone up at hip height.' });
  b.add(st, G.cyl(1.0, 1.0, 18, 12), 'steel', { p: [-9, 13, -4.5] });
  b.add(st, G.cyl(0.8, 0.8, 9, 10), 'steel', { p: [-5.5, 20.5, -4.5], r: [0, 0, Math.PI / 2] });

  // The joint is turned to be seen from the side of the body, so the cup opens towards the viewer.
  const lat = b.group('', b.root, { r: [0, -Math.PI / 2, 0] });
  // Hip bone: a cup facing sideways (+x) and slightly down and forward, with the three bones that meet in it.
  const open = new THREE.Vector3(0.9, -0.25, 0.35).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), open);
  const ang = new THREE.Euler().setFromQuaternion(q);
  const socket = b.part('socket', lat, { label: 'Socket (acetabulum)', info: 'The cup in the hip bone that the ball fits into, called the acetabulum, which is Latin for a vinegar cup. It points sideways, down and forward. The cup is deep, which makes the hip very stable. A shallower socket, like the shoulder\'s, gives more movement and is easier to dislocate.' });
  b.add(socket, new THREE.SphereGeometry(HR + 1.6, 40, 14, 0, Math.PI * 2, 0, 1.95), b.std('#a99878', { rough: 0.8, double: true, name: 'bone_2s' }), { p: HC, r: [ang.x, ang.y, ang.z + Math.PI] });
  const ilium = b.part('ilium', lat, { label: 'Ilium', info: 'The broad upper blade of the hip bone, the part you rest your hands on when you put them on your hips. It forms the upper two fifths of the socket. It carries the weight of the body down to the leg.' });
  b.add(ilium, G.at(G.extrudeB([[-8, -1], [-9, 8], [-4, 16], [5, 17], [8, 9], [5, 3], [3, -2]], 2.4, { bevel: 0.7 }), {}), bone, { p: hc([-4.6, 3, 0.4]), r: [0, -Math.PI / 2, 0.1] });
  const isc = b.part('ischium', lat, { label: 'Ischium', info: 'The lowest and strongest of the three hip bones, the one you sit on. It forms the back and bottom of the socket. The rough lump at the bottom is the sitting bone.' });
  b.add(isc, G.sweep([hc([-2, -2, -2.5]), hc([-3, -7, -4.5]), hc([-4.5, -11, -3])], (t) => 1.4 - 0.2 * t, { seg: 10, radial: 8 }), bone);
  b.add(isc, G.blob(2.0, { seed: 5, amp: 0.1, ws: 12, hs: 8, squash: [1.1, 0.9, 1.1] }), bone, { p: hc([-4.5, -11.5, -3]) });
  const pub = b.part('pubis', lat, { label: 'Pubis', info: 'The front part of the hip bone. The two pubic bones meet in the middle of the body at the pubic joint. It forms the front and bottom part of the socket. In a child the three hip bones are still separate, and they fuse at the socket after about the age of fifteen.' });
  b.add(pub, G.sweep([hc([-1.5, -2, 2.5]), hc([-3, -5.5, 6]), hc([-8.5, -6.5, 7.5])], (t) => 1.1 - 0.2 * t, { seg: 10, radial: 8 }), bone);

  const lab = b.part('labrum', lat, { label: 'Labrum', info: 'A ring of tough fibrous cartilage round the rim of the socket. It makes the cup deeper and grips the ball like a rubber seal, and it holds in the thin layer of joint fluid. It can tear in sports and in a hard twist.' });
  b.add(lab, G.at(G.torus(HR + 0.9, 0.45, 8, 36), {}), b.std('#cfd8e8', { rough: 0.45, coat: 0.3, name: 'labrum' }), { p: hc(open.clone().multiplyScalar(0.55).toArray()), r: [ang.x + Math.PI / 2 * 0, ang.y, ang.z] });
  const cart = b.part('cartilage', lat, { label: 'Articular cartilage', info: 'A smooth, glassy layer 2 to 4 mm thick that covers the ball and lines the cup. Wet with joint fluid, it is slicker than ice, so the ball turns with almost no friction. It has no blood supply, which is why it heals so slowly.' });
  b.add(cart, new THREE.SphereGeometry(HR + 1.0, 36, 12, 0, Math.PI * 2, 0, 1.9), b.std('#bfe6ee', { alpha: 0.72, rough: 0.12, coat: 0.6, double: true, name: 'cartilage' }), { p: HC, r: [ang.x, ang.y, ang.z + Math.PI] });

  // The leg bone and everything that turns with it, about the centre of the ball.
  const fp = pivotAt(b, lat, 'femur', HC);
  const femur = b.part('femur', fp.inner, { label: 'Femur (the ball and thigh bone)', info: 'The thigh bone, the longest and strongest bone in the body. At its top is the ball, the head of the femur, joined to the shaft by the neck, a short bar set at an angle of about 125 degrees. Most broken hips are a break of this neck, usually in older people with thin bones. Only the top 22 cm is shown.' });
  b.add(femur, G.sphere(HR, 32, 24), bone, { p: HC });
  b.add(femur, G.sweep([hc([2, -1, 0]), hc([4.4, -2.6, 0]), hc([5.6, -4.2, 0])], (t) => 1.55 + 0.5 * t, { seg: 10, radial: 12 }), bone);
  b.add(femur, G.sweep([hc([5.6, -4, 0]), hc([6.1, -9, 0.3]), hc([6.6, -15, 0.2])], 1.65, { seg: 14, radial: 14 }), bone);
  b.add(femur, G.blob(1, { seed: 3, amp: 0.08, ws: 14, hs: 10, squash: [1.7, 2.8, 2.0] }), bone, { p: hc([7.4, -4.2, -0.5]) });
  b.add(femur, G.blob(1, { seed: 4, amp: 0.08, ws: 10, hs: 8, squash: [0.9, 1.3, 1.0] }), bone, { p: hc([4.6, -8.6, 1.6]) });
  const fc = b.part('ball_cartilage', fp.inner, { label: 'Cartilage on the ball', info: 'The same smooth layer that lines the socket also covers the ball. It is thickest at the top, where the body weight bears down.' });
  b.add(fc, G.sphere(HR + 0.12, 32, 24), b.std('#bfe6ee', { alpha: 0.5, rough: 0.12, coat: 0.6, name: 'ball_cartilage' }), { p: HC, s: [1, 1, 1] });
  const lt = b.part('ligament_of_head', fp.inner, { label: 'Ligament of the head (round ligament)', info: 'A short cord from a pit in the ball to the bottom of the socket. It is a thin ligament that carries a small artery to the ball, mainly important in children. It does not limit movement much, the big ligaments of the capsule do that.' });
  b.add(lt, G.sweep([hc([0.2, -0.5, 0.2]), hc([-0.8, -1.6, 0.4]), hc([-1.7, -2.4, 0.6])], 0.28, { seg: 8, radial: 6 }), b.std('#efe5c8', { rough: 0.5, coat: 0.3, name: 'ligament' }));
  const cap = b.part('capsule', fp.inner, { label: 'Joint capsule', info: 'A strong sleeve of ligaments from the rim of the socket to the neck of the femur, which seals the joint like a bag. The inside is lined with a membrane that makes synovial fluid, an oily liquid that lubricates and feeds the cartilage. The ligaments twist tight when you stand, which locks the hip.' });
  b.add(cap, G.profile([[3.6, 2.2], [4.1, 0], [4.2, -2], [3.6, -4.6], [2.4, -6.1]].map(([r, y]) => [r, y]), { seg: 28, smooth: 3 }), b.std('#d9a0a0', { alpha: 0.4, rough: 0.5, double: true, name: 'capsule' }), { p: hc([2.2, -0.6, 0]), r: [0, 0, 0.3] });

  const T = 3;
  const sw = (axis, a) => ({ node: fp.pivot, rotate: [[0, [0, 0, 0]], [T * 0.25, axis.map((v) => v * a)], [T * 0.5, [0, 0, 0]], [T * 0.75, axis.map((v) => v * -a * 0.5)], [T, [0, 0, 0]]] });
  b.clip('swing_forward', [sw([1, 0, 0], -1.0)]);
  b.clip('swing_out', [sw([0, 0, 1], 0.7)]);
  b.clip('circle', [{ node: fp.pivot, rotate: Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI * 2; return [i * 0.5, [-0.5 * Math.cos(t) - 0.0, 0, 0.45 * Math.sin(t)]]; }) }]);
  b.clip('twist', [{ node: fp.pivot, rotate: [[0, [0, 0, 0]], [0.8, [0, 0.7, 0]], [1.6, [0, 0, 0]], [2.4, [0, -0.7, 0]], [3.2, [0, 0, 0]]] }]);
}

const shell = ['part_capsule', 'part_socket', 'part_ilium', 'part_ischium', 'part_pubis', 'part_cartilage', 'part_labrum'];
export const actions = [
  { id: 'swing_forward', label: 'Swing the leg forward and back', description: 'The thigh bone swings forward and then back about the centre of the ball, which turns in the cup. This is the motion of a step.', parts: ['part_femur', 'part_ball_cartilage'], durationSec: 3, loop: true, reversible: true },
  { id: 'swing_out', label: 'Swing the leg out to the side', description: 'The leg lifts out to the side and comes back, which is also a turn about the centre of the ball but in another plane.', parts: ['part_femur', 'part_ball_cartilage'], durationSec: 3, loop: true, reversible: true },
  { id: 'circle', label: 'Circle the leg', description: 'The leg draws a cone: forward, out, back and in, because a ball in a socket can turn about any axis through its centre. This circling movement is not possible in a hinge joint like the knee.', parts: ['part_femur', 'part_ball_cartilage', 'part_capsule'], durationSec: 4, loop: true, reversible: true },
  { id: 'twist', label: 'Twist the leg', description: 'The leg turns about its own length, in and out, the way you turn a foot out when you stand at ease. This is the third kind of turning that a ball and socket allows.', parts: ['part_femur'], durationSec: 3.2, loop: true, reversible: true },
  { id: 'cutaway', label: 'Open the capsule', description: 'Cuts through the capsule, the hip bone and the cartilage along the axis of the cup to show the ball sitting in the cup, with the labrum round the rim and the cord that holds the ball in.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
