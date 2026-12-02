// Industrial robot arm, metres. Base turret, shoulder, elbow and wrist joints are chained pivots. The pick-and-place
// clip comes from two-link inverse kinematics, so the gripper really reaches the box on both pads.
export const meta = {
  grade: '9-12',
  description: 'An industrial robot arm: a turning base, shoulder and elbow joints with servo motors, a wrist and a two-finger gripper. It picks a box from one pad and places it on another, and the cutaway shows the motors inside the joints.',
};

const S = [0, 0.5];
const L1 = 0.5;
const L2 = 0.4;
const LG = 0.13;
const CUBE = 0.06;
const PAD_TOP = 0.2;
const REACH = 0.5;
const T = 10;
const orange = 'paint:#f08a24';

function ik(r, y) {
  // wrist target is the gripper tip lifted by the gripper length
  const wx = r - S[0];
  const wy = y + LG - S[1];
  const d = Math.hypot(wx, wy);
  const a1 = Math.atan2(wy, wx) + Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
  const wristX = S[0] + L1 * Math.cos(a1);
  const wristY = S[1] + L1 * Math.sin(a1);
  const a2 = Math.atan2(y + LG - wristY, r - wristX);
  return { d1: a1 - Math.PI / 2, d2: a2 - a1 + Math.PI / 2, w: -Math.PI / 2 - a2 };
}
const pose = (phi, r, y, grip) => ({ phi, ...ik(r, y), grip });
const HOME = { phi: 0, d1: 0, d2: 0, w: 0, grip: 0.055 };
const above = (phi) => pose(phi, REACH, PAD_TOP + CUBE / 2 + 0.2, 0.055);
const down = (phi, grip) => pose(phi, REACH, PAD_TOP + CUBE / 2, grip);
const KEYS = [
  [0, HOME], [1.6, above(0)], [2.6, down(0, 0.055)], [3.2, down(0, 0.0385)], [3.8, { ...above(0), grip: 0.0385 }],
  [5.4, { ...above(Math.PI / 2), grip: 0.0385 }], [6.4, down(Math.PI / 2, 0.0385)], [7.0, down(Math.PI / 2, 0.055)], [7.8, above(Math.PI / 2)], [T, HOME],
];
const lerp = (a, b, u) => a + (b - a) * u;
function at(t) {
  const tt = Math.min(Math.max(t, 0), T);
  let i = 0;
  while (i < KEYS.length - 2 && tt > KEYS[i + 1][0]) i++;
  const [t0, p0] = KEYS[i];
  const [t1, p1] = KEYS[i + 1];
  const u = (tt - t0) / (t1 - t0);
  const e = u * u * (3 - 2 * u);
  return Object.fromEntries(Object.keys(p0).map((k) => [k, lerp(p0[k], p1[k], e)]));
}
// Where the fingertip is for a pose, in the model's frame
function tip(p) {
  const a1 = Math.PI / 2 + p.d1;
  const a2 = a1 - Math.PI / 2 + p.d2;
  const wr = S[0] + L1 * Math.cos(a1) + L2 * Math.cos(a2);
  const wy = S[1] + L1 * Math.sin(a1) + L2 * Math.sin(a2);
  const g = a2 + p.w;
  const r = wr + LG * Math.cos(g);
  const y = wy + LG * Math.sin(g);
  return [r * Math.cos(p.phi), y, -r * Math.sin(p.phi)];
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const mat = b.std('#f08a24', { rough: 0.4, coat: 0.7, name: 'robot_paint' });
  const dark = b.std('#2b2f36', { metal: 0.6, rough: 0.5, name: 'dark_metal' });

  const base = b.part('base', root, { label: 'Base', info: 'A heavy steel plate bolted to the floor. It has to be stiff and heavy, because it takes the push of every move of the arm.', fixed: true });
  b.add(base, G.rbox(0.56, 0.05, 0.56, 0.01), dark, { p: [0, 0.025, 0] });
  b.add(base, G.rcyl(0.17, 0.2, 0.02, 32), mat, { p: [0, 0.15, 0] });
  b.add(base, G.merge([-1, 1].flatMap((x) => [-1, 1].map((z) => G.at(G.cyl(0.016, 0.016, 0.01, 6), { p: [x * 0.24, 0.055, z * 0.24] })))), 'steel');
  const ctrl = b.part('controller', root, { label: 'Controller', info: 'A box of electronics that runs the program. It reads each joint\'s position sensor and tells each motor how fast to turn.', fixed: true });
  b.add(ctrl, G.rbox(0.28, 0.32, 0.22, 0.02), dark, { p: [-0.45, 0.16, 0.25] });
  b.add(ctrl, G.rbox(0.2, 0.1, 0.01, 0.003), b.std('#7fd1ff', { emissive: '#3a86d6', rough: 0.3, name: 'screen' }), { p: [-0.45, 0.24, 0.362] });
  b.add(ctrl, G.sweep([[-0.35, 0.1, 0.25], [-0.25, 0.04, 0.2], [-0.12, 0.05, 0.08], [0, 0.06, 0.1]], 0.012, { seg: 16, radial: 6 }), 'black');
  const pads = b.part('pads', root, { label: 'Pick and place pads', info: 'Two stands. The robot takes the box from the one in front and puts it on the one at its side.', fixed: true });
  b.add(pads, G.rbox(0.2, PAD_TOP, 0.2, 0.01), b.std('#6b7280', { metal: 0.5, rough: 0.6, name: 'stand' }), { p: [REACH, PAD_TOP / 2, 0] });
  b.add(pads, G.rbox(0.2, PAD_TOP, 0.2, 0.01), b.std('#6b7280', { metal: 0.5, rough: 0.6, name: 'stand' }), { p: [0, PAD_TOP / 2, -REACH] });
  b.add(pads, G.rbox(0.14, 0.004, 0.14, 0.001), b.std('#3b73d1', { rough: 0.5, name: 'pad_blue' }), { p: [REACH, PAD_TOP + 0.002, 0] });
  b.add(pads, G.rbox(0.14, 0.004, 0.14, 0.001), b.std('#46a85a', { rough: 0.5, name: 'pad_green' }), { p: [0, PAD_TOP + 0.002, -REACH] });

  const turret = b.moving('turret', root, { at: [0, 0.26, 0], label: 'Turret', info: 'The rotating column on the base. The first joint swings the whole arm round, about 340 degrees.' });
  b.add(turret.part, G.rcyl(0.15, 0.22, 0.02, 32), mat, { p: [0, 0.36, 0] });
  b.add(turret.part, G.rcyl(0.17, 0.04, 0.01, 32), dark, { p: [0, 0.26, 0] });
  b.add(turret.part, G.rbox(0.2, 0.2, 0.26, 0.03), mat, { p: [0, 0.5, 0] });
  const motors = b.part('joint_motors', turret.part, { label: 'Servo motors', info: 'An electric motor, a gearbox and a position sensor sit inside each joint. The gearbox trades speed for force, so a small motor can swing a heavy arm.' });
  b.add(motors, G.at(G.rcyl(0.06, 0.16, 0.01, 20), { p: [0, 0.38, 0] }), b.std('#9aa1a9', { metal: 1, rough: 0.35, name: 'motor' }));
  b.add(motors, G.at(G.rcyl(0.05, 0.1, 0.01, 20), { p: [0, 0.5, 0.0], r: [Math.PI / 2, 0, 0] }), b.std('#9aa1a9', { metal: 1, rough: 0.35, name: 'motor' }));
  b.add(motors, G.at(G.rcyl(0.07, 0.03, 0.005, 24), { p: [0, 0.29, 0] }), 'brass');

  const shoulder = b.moving('upper_arm', turret.part, { at: [0, 0.5, 0], label: 'Upper arm', info: 'The long link from shoulder to elbow. The shoulder joint tips it forward and back.' });
  b.add(shoulder.part, G.at(G.rcyl(0.085, 0.24, 0.015, 24), { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0] }), dark);
  b.add(shoulder.part, G.rbox(0.13, 0.5, 0.11, 0.025), mat, { p: [0, 0.75, 0.0] });
  b.add(shoulder.part, G.at(G.rcyl(0.07, 0.2, 0.015, 24), { p: [0, 1.0, 0], r: [Math.PI / 2, 0, 0] }), dark);

  const fore = b.moving('forearm', shoulder.part, { at: [0, 1.0, 0], label: 'Forearm', info: 'The second link. The elbow joint folds it up and down, and with the shoulder it decides how far the hand can reach.' });
  b.add(fore.part, G.rbox(0.4, 0.1, 0.09, 0.02), mat, { p: [0.2, 1.0, 0] });
  b.add(fore.part, G.at(G.rcyl(0.055, 0.17, 0.012, 20), { p: [0.4, 1.0, 0], r: [Math.PI / 2, 0, 0] }), dark);
  b.add(fore.part, G.at(G.rcyl(0.04, 0.12, 0.01, 18), { p: [0.2, 1.0, 0.0], r: [Math.PI / 2, 0, 0] }), b.std('#9aa1a9', { metal: 1, rough: 0.35, name: 'motor' }));

  const wrist = b.moving('wrist', fore.part, { at: [0.4, 1.0, 0], label: 'Wrist', info: 'A small joint that tilts the gripper so that it always points straight down onto the box.' });
  b.add(wrist.part, G.at(G.rcyl(0.04, 0.09, 0.01, 18), { p: [0.43, 1.0, 0], r: [Math.PI / 2, 0, 0] }), dark);
  const grip = b.part('gripper', wrist.part, { label: 'Gripper', info: 'Two fingers on a slide, driven by a small motor. They close on the box and hold it by friction.' });
  b.add(grip, G.at(G.rbox(0.07, 0.05, 0.14, 0.01), { p: [0.47, 1.0, 0] }), dark);
  const f1 = b.group('pivot_finger_a', grip);
  const f2 = b.group('pivot_finger_b', grip);
  for (const [f, s] of [[f1, 1], [f2, -1]]) b.add(f, G.at(G.rbox(0.1, 0.018, 0.016, 0.003), { p: [0.52, 1.0, s * 0.045], r: [0, 0, 0] }), 'steel');
  // fingers sit at ±0.045 at rest; the clip moves them to the grip opening
  const payload = b.group('pivot_payload', root);
  const box = b.part('payload', payload, { label: 'Box', info: 'A 60 mm box that the robot moves from the blue pad to the green pad.' });
  b.add(box, G.rbox(CUBE, CUBE, CUBE, 0.004), b.std('#d6453d', { rough: 0.5, name: 'cardboard' }), { p: [REACH, PAD_TOP + CUBE / 2, 0] });

  // clips
  const times = Array.from({ length: 101 }, (_, i) => (i / 100) * T);
  const P = times.map((t) => at(t));
  b.clip('pick_and_place', [
    { node: turret.pivot, rotate: times.map((t, i) => [t, [0, P[i].phi, 0]]) },
    { node: shoulder.pivot, rotate: times.map((t, i) => [t, [0, 0, P[i].d1]]) },
    { node: fore.pivot, rotate: times.map((t, i) => [t, [0, 0, P[i].d2]]) },
    { node: wrist.pivot, rotate: times.map((t, i) => [t, [0, 0, P[i].w]]) },
    { node: f1, move: times.map((t, i) => [t, [0, 0, P[i].grip - 0.045]]) },
    { node: f2, move: times.map((t, i) => [t, [0, 0, -(P[i].grip - 0.045)]]) },
    {
      node: payload,
      move: times.map((t, i) => {
        // carried from the moment the fingers close until they open again
        const carried = t >= 3.2 && t <= 7.0;
        const rest = [REACH, PAD_TOP + CUBE / 2, 0];
        const hold = t < 3.2 ? rest : t > 7.0 ? [0, PAD_TOP + CUBE / 2, -REACH] : tip(P[i]);
        const target = carried ? tip(P[i]) : hold;
        return [t, [target[0] - rest[0], target[1] - rest[1], target[2] - rest[2]]];
      }),
    },
  ]);
  b.clip('swing_base', [{ node: turret.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, 1.3, 0]], [3.5, [0, -1.3, 0]], [5, [0, 0, 0]]] }]);
  b.clip('open_close', [
    { node: f1, move: [[0, [0, 0, 0.0]], [0.7, [0, 0, -0.016]], [1.4, [0, 0, 0.0]], [2, [0, 0, 0.0]]] },
    { node: f2, move: [[0, [0, 0, 0.0]], [0.7, [0, 0, 0.016]], [1.4, [0, 0, 0.0]], [2, [0, 0, 0.0]]] },
  ]);
}

const shell = ['part_turret', 'part_upper_arm', 'part_forearm'];

export const actions = [
  { id: 'pick_and_place', label: 'Pick and place', description: 'The arm reaches over the blue pad, lowers the gripper onto the box, closes the fingers, lifts, swings a quarter turn, sets the box on the green pad and returns home.', parts: ['part_turret', 'part_upper_arm', 'part_forearm', 'part_wrist', 'part_gripper', 'part_payload'], durationSec: T, loop: true, reversible: false },
  { id: 'swing_base', label: 'Swing the base', description: 'Only the first joint moves: the whole arm turns left and right on its turret.', parts: ['part_turret'], durationSec: 5, loop: false, reversible: true },
  { id: 'open_close', label: 'Open and close gripper', description: 'The two fingers close towards each other and open again.', parts: ['part_gripper'], durationSec: 2, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the housings of the turret and arm links to show the servo motors and gearboxes.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
