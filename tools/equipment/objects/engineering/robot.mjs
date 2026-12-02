import { spin } from '../../mech.mjs';

// A wheeled service robot, metres, 1.15 m tall. Two drive wheels and a caster carry a body with a screen, a head with two
// cameras and a spinning laser scanner, and two arms with shoulder and elbow joints. Inside are the battery, the computer
// and the drive motors. The arms are simple: one waves, the other hangs.
export const meta = {
  grade: '6-8',
  description: 'A wheeled service robot with a head, cameras, a laser scanner, a chest screen and two arms, and inside it the battery, the computer and the drive motors. Wave its arm, turn its head, spin the scanner, drive the wheels, and cut it open.',
};

const AY = 0.6;
const SX = 0.225;
const L1 = 0.26;
const L2 = 0.25;
const white = { rough: 0.35, coat: 0.6 };

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const base = b.part('base_skirt', root, { label: 'Base', info: 'The low round base. It is heavy on purpose, with the battery and motors in it, so the tall body does not tip over when the robot moves or reaches.' });
  b.add(base, G.profile([[0, 0.04], [0.2, 0.04], [0.245, 0.075], [0.25, 0.13], [0.235, 0.2], [0, 0.2]], { seg: 40, smooth: 2 }), b.std('#3a4252', { rough: 0.4, coat: 0.5, name: 'base' }));
  b.add(base, G.torus(0.249, 0.006, 6, 48), b.std('#2fbf9a', { emissive: '#1a8f70', rough: 0.4, name: 'status_ring' }), { p: [0, 0.13, 0], r: [Math.PI / 2, 0, 0] });
  b.add(base, G.merge([-0.17, 0.17].map((z) => G.sphere(0.03, 12, 8).translate(0, 0.03, z))), 'steel');

  const wl = b.moving('wheel_left', root, { at: [-0.215, 0.075, 0], label: 'Left wheel', info: 'A drive wheel with its own motor. The robot steers by turning the two wheels at different speeds, so it can spin on the spot. A small caster ball at the front and back holds it level.' });
  const wr = b.moving('wheel_right', root, { at: [0.215, 0.075, 0], label: 'Right wheel', info: 'The other drive wheel. If both turn the same way the robot goes straight, if they turn opposite ways it spins on the spot.' });
  for (const [w, s] of [[wl, -1], [wr, 1]]) {
    b.add(w.part, G.cyl(0.075, 0.075, 0.04, 28).rotateZ(Math.PI / 2), b.std('#1b1c1f', { rough: 0.9, name: 'tyre' }), { p: [s * 0.215, 0.075, 0] });
    b.add(w.part, G.merge([0, 1, 2, 3, 4].map((i) => G.box(0.042, 0.012, 0.11).rotateX((i * Math.PI) / 5).translate(0, 0, 0))), 'steel', { p: [s * 0.215, 0.075, 0] });
  }

  const torso = b.part('torso', root, { label: 'Body', info: 'The shell of the body, made of light moulded plastic. It protects the electronics and has a shape that makes a robot look friendly: round corners, a face and no sharp edges.' });
  b.add(torso, G.rbox(0.38, 0.5, 0.25, 0.07), b.std('#f2f2f0', white), { p: [0, 0.45, 0] });
  b.add(torso, G.cyl(0.07, 0.09, 0.14, 16), b.std('#3a4252', { rough: 0.5, name: 'neck' }), { p: [0, 0.77, 0] });

  const scr = b.part('chest_screen', root, { label: 'Chest screen', info: 'A touch screen. It shows a face, instructions and the menu. People talk to a robot more easily when it shows what it is doing and what it has understood.' });
  b.add(scr, G.rbox(0.24, 0.17, 0.014, 0.004), b.std('#0d1620', { rough: 0.15, coat: 1, name: 'screen_glass' }), { p: [0, 0.5, 0.127] });
  b.add(scr, G.merge([[-0.05, 0.03, 0.04, 0.03], [0.05, 0.03, 0.04, 0.03], [0, -0.03, 0.1, 0.012]].map(([x, y, w, h]) => G.box(w, h, 0.004).translate(x, y, 0))), b.std('#6fe0ff', { emissive: '#3fb0e0', rough: 0.4, name: 'screen_face' }), { p: [0, 0.51, 0.136] });

  const head = b.moving('head', root, { at: [0, 0.84, 0], label: 'Head', info: 'The head holds the cameras and microphones. It can turn on the neck, so the robot can look at the person who is talking to it without moving the whole body.' });
  b.add(head.part, G.rbox(0.25, 0.19, 0.22, 0.07), b.std('#f2f2f0', white), { p: [0, 0.94, 0] });
  b.add(head.part, G.rbox(0.2, 0.09, 0.03, 0.02), b.std('#0d1620', { rough: 0.15, coat: 1, name: 'visor' }), { p: [0, 0.95, 0.1] });
  b.add(head.part, G.cyl(0.006, 0.006, 0.1, 6), 'steel', { p: [0.08, 1.09, -0.04] });
  b.add(head.part, G.sphere(0.012, 8, 6), 'plastic:red', { p: [0.08, 1.15, -0.04] });
  const eyes = b.part('cameras', head.part, { label: 'Cameras', info: 'Two camera eyes. With two, the robot can judge distance, the way people do: the nearer an object is, the more its position differs between the eyes. Software finds faces and objects in the pictures.' });
  b.add(eyes, G.merge([-0.05, 0.05].map((x) => G.cyl(0.018, 0.018, 0.02, 16).rotateX(Math.PI / 2).translate(x, 0.95, 0.113))), b.std('#6fe0ff', { emissive: '#3fb0e0', rough: 0.2, coat: 1, name: 'camera_lens' }));

  const lidar = b.moving('laser_scanner', root, { at: [0, 1.065, 0], label: 'Laser scanner', info: 'A spinning laser that measures the distance to walls and furniture all round, ten times a second. From the distances it draws a map of the room, and finds where the robot is in it. This kind is called lidar.' });
  b.add(lidar.part, G.cyl(0.04, 0.04, 0.045, 20), b.std('#1b1c1f', { rough: 0.4, name: 'lidar' }), { p: [0, 1.1, 0] });
  b.add(lidar.part, G.cyl(0.042, 0.042, 0.012, 20), b.std('#c8402f', { emissive: '#901818', rough: 0.4, name: 'lidar_window' }), { p: [0, 1.1, 0] });
  b.place(lidar.pivot, { p: [0, 1.1, 0] });

  const arm = (side, tag, moving) => {
    const grp = b.group('', root, { p: [side * SX, AY, 0] });
    const up = b.moving(`arm_upper_${tag}`, grp, { at: [0, 0, 0], label: `${tag === 'r' ? 'Right' : 'Left'} upper arm`, info: 'The upper arm. A motor in the shoulder swings it forward and back and up and down. Each joint has a motor, a gearbox that trades speed for strength, and a sensor that tells the computer the angle.' });
    b.add(up.part, G.sphere(0.05, 14, 10), b.std('#3a4252', { rough: 0.4, name: 'joint' }));
    b.add(up.part, G.cyl(0.035, 0.035, L1, 12), b.std('#f2f2f0', white), { p: [0, -L1 / 2, 0] });
    const lo = b.moving(`arm_lower_${tag}`, up.pivot, { at: [0, -L1, 0], label: `${tag === 'r' ? 'Right' : 'Left'} forearm and hand`, info: 'The forearm, bending at the elbow, and the two-finger hand. The fingers close on an object, and a sensor in each tells the robot how hard it is gripping, so it does not crush a cup.' });
    b.add(lo.part, G.sphere(0.04, 12, 8), b.std('#3a4252', { rough: 0.4, name: 'joint' }), { p: [0, -L1, 0] });
    b.add(lo.part, G.cyl(0.03, 0.03, L2, 12), b.std('#f2f2f0', white), { p: [0, -L1 - L2 / 2, 0] });
    b.add(lo.part, G.merge([-1, 1].map((s) => G.rbox(0.014, 0.075, 0.03, 0.004).translate(s * 0.024, 0, 0))), b.std('#3a4252', { rough: 0.5, name: 'finger' }), { p: [0, -L1 - L2 - 0.03, 0] });
    b.add(lo.part, G.sphere(0.03, 12, 8), b.std('#3a4252', { rough: 0.4, name: 'joint' }), { p: [0, -L1 - L2, 0] });
    if (!moving) b.place(up.pivot, { p: [0, 0, 0], r: [0, 0, side * 0.08] });
    return { up, lo };
  };
  const R = arm(1, 'r', true);
  arm(-1, 'l', false);

  const batt = b.part('battery', root, { label: 'Battery', info: 'A lithium-ion battery of about 500 watt-hours, enough for 6 to 8 hours of work. It is low down, in the base, to keep the robot steady. The robot returns to a charging dock by itself when the charge runs low.' });
  b.add(batt, G.rbox(0.3, 0.1, 0.2, 0.01), b.std('#e0b43a', { rough: 0.5, name: 'battery' }), { p: [0, 0.31, 0] });
  b.add(batt, G.box(0.1, 0.012, 0.04), 'copper', { p: [0, 0.365, 0.05] });

  const comp = b.part('computer', root, { label: 'Computer', info: 'The robot\'s brain: a small computer with a processor, memory and a graphics chip for the vision. It runs the programs that read the sensors, plan a path and decide what to do, many times a second.' });
  b.add(comp, G.rbox(0.24, 0.17, 0.02, 0.004), b.std('#2e7d4f', { rough: 0.5, name: 'board' }), { p: [0, 0.54, -0.06] });
  b.add(comp, G.merge([[-0.05, 0.03, 0.05], [0.05, -0.02, 0.04], [0, -0.05, 0.03]].map(([x, y, s]) => G.rbox(s, s, 0.02, 0.003).translate(x, y, 0))), b.std('#1b1c1f', { rough: 0.4, coat: 0.5, name: 'chip' }), { p: [0, 0.54, -0.04] });

  const motors = b.part('drive_motors', root, { label: 'Drive motors', info: 'One electric motor for each wheel, with a gearbox, giving the strong slow turning a wheel needs. A sensor on the shaft counts turns, so the computer knows how far the robot has gone.' });
  b.add(motors, G.merge([-1, 1].map((s) => G.cyl(0.05, 0.05, 0.1, 16).rotateZ(Math.PI / 2).translate(s * 0.15, 0.11, 0))), b.std('#2f6a4a', { metal: 0.4, rough: 0.5, name: 'motor' }));
  b.add(motors, G.merge([-1, 1].map((s) => G.cyl(0.03, 0.03, 0.05, 14).rotateZ(Math.PI / 2).translate(s * 0.205, 0.095, 0))), 'steel');

  const dur = 6;
  b.clip('wave', [
    { node: R.up.pivot, rotate: [[0, [0, 0, 0]], [1, [0, 0, 2.55]], [5, [0, 0, 2.55]], [dur, [0, 0, 0]]] },
    { node: R.lo.pivot, rotate: [[0, [0, 0, 0]], [1, [0, 0, 0]], [1.5, [0, 0, -0.6]], [2, [0, 0, 0.6]], [2.5, [0, 0, -0.6]], [3, [0, 0, 0.6]], [3.5, [0, 0, -0.6]], [4, [0, 0, 0.6]], [5, [0, 0, 0]]] },
  ]);
  b.clip('look_around', [{ node: head.pivot, rotate: [[0, [0, 0, 0]], [1, [0, 0.9, 0]], [2.5, [0, -0.9, 0]], [3.5, [0, 0, 0]]] }]);
  b.clip('scan', [{ node: lidar.pivot, rotate: spin(1, 1, 1) }]);
  b.clip('drive', [{ node: wl.pivot, rotate: spin(2, 0, 2, -1) }, { node: wr.pivot, rotate: spin(2, 0, 2, -1) }]);
}

const shell = ['part_torso', 'part_base_skirt', 'part_chest_screen'];
export const actions = [
  { id: 'cutaway', label: 'Cut the robot open', description: 'Slices the body and the base to show the battery, the computer board and the two drive motors inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.3, loop: false, reversible: true },
  { id: 'wave', label: 'Wave hello', description: 'The right arm swings up and the elbow waves back and forth.', parts: ['part_arm_upper_r', 'part_arm_lower_r'], durationSec: 6, loop: false, reversible: true },
  { id: 'look_around', label: 'Look around', description: 'The head turns to the left and then to the right, as if looking for a person.', parts: ['part_head', 'part_cameras'], durationSec: 3.5, loop: false, reversible: true },
  { id: 'scan', label: 'Laser scan', description: 'The laser scanner on top spins once a second, measuring the distance to everything round the robot.', parts: ['part_laser_scanner'], durationSec: 1, loop: true, reversible: true },
  { id: 'drive', label: 'Drive', description: 'Both wheels turn and the robot rolls forward.', parts: ['part_wheel_left', 'part_wheel_right', 'part_drive_motors'], durationSec: 2, loop: true, reversible: true },
];
