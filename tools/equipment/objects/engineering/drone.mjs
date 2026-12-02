import { ringOf, rod, spin } from '../../mech.mjs';

// Quadcopter, one unit is a centimetre. Neighbouring propellers turn in opposite directions so their torques cancel.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A camera drone with four propellers: a shell body with a battery and flight controller inside, four arms with brushless motors, a gimbal camera and landing legs. Pairs of propellers turn opposite ways, so the drone does not spin, and speeding up some of them tilts it to fly.',
};

const ARM = 20;
const Y = 8;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const body = b.group('pivot_drone', root);
  const dark = b.std('#2b2f36', { rough: 0.4, coat: 0.5, name: 'drone_plastic' });
  const white = b.std('#f2f4f5', { rough: 0.3, coat: 0.6, name: 'drone_white' });

  const shell = b.part('shell', body, { label: 'Body shell', info: 'The plastic case. It keeps dust and rain off the electronics inside and gives the arms something to attach to.' });
  b.add(shell, G.at(G.profile([[0, 5], [6.5, 4.6], [9, 2.6], [9, 0.6], [7, -1.2], [0, -1.6]], { seg: 28, smooth: 3 }), { s: [1, 1, 0.8] }), b.std('#f2f4f5', { rough: 0.3, coat: 0.6, double: true, name: 'shell_white' }), { p: [0, Y, 0] });
  b.add(shell, G.rbox(5, 0.3, 3.6, 0.1), 'black', { p: [-1.5, Y + 4.6, 0] });
  const batt = b.part('battery', body, { label: 'Battery', info: 'A lithium polymer pack. It gives enough power for about 25 minutes of flight, and it is most of the weight.' });
  b.add(batt, G.rbox(8, 3, 4, 0.4), b.std('#3b73d1', { rough: 0.5, name: 'battery' }), { p: [0, Y + 0.4, 0] });
  b.add(batt, G.text('11.1V', { size: 1.2, depth: 0.08, weight: 0.2 }), 'white', { p: [0, Y + 0.3, 2.05] });
  const fc = b.part('flight_controller', body, { label: 'Flight controller', info: 'A small circuit board with gyroscopes and accelerometers. Hundreds of times a second it adjusts the speed of each motor to keep the drone level.' });
  b.add(fc, G.rbox(4, 0.4, 4, 0.1), b.std('#1f6b3a', { rough: 0.4, name: 'pcb' }), { p: [0, Y + 2.4, 0] });
  b.add(fc, G.merge([[-1, 0.5], [0.8, -0.8], [1.2, 1.0]].map(([x, z]) => G.at(G.box(0.8, 0.3, 0.8), { p: [x, Y + 2.75, z] }))), 'black');

  const arms = b.part('arms', body, { label: 'Arms', info: 'Four lightweight carbon fibre tubes that carry the motors out from the body so the propellers do not touch it.' });
  const motors = b.part('motors', body, { label: 'Motors', info: 'A brushless motor under every propeller. It has no brushes to wear out and can turn thousands of times a minute.' });
  const props = [];
  [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([sx, sz], i) => {
    const x = sx * ARM * 0.72;
    const z = sz * ARM * 0.72;
    b.add(arms, rod([sx * 5, Y + 0.4, sz * 4], [x, Y + 1.2, z], 0.9, 8), dark);
    b.add(motors, G.rcyl(2.1, 3, 0.4, 18), b.std('#9aa1a9', { metal: 1, rough: 0.35, name: 'motor' }), { p: [x, Y + 2.2, z] });
    b.add(motors, G.rcyl(1.4, 0.6, 0.15, 14), b.std('#d6453d', { rough: 0.4, name: 'cap' }), { p: [x, Y + 4.0, z] });
    const pp = b.group(`pivot_prop_${i + 1}`, body, { p: [x, Y + 4.5, z] });
    const pr = b.part(`propeller_${i + 1}`, pp, { label: `Propeller ${i + 1}`, info: `Two thin blades. This one turns ${i % 2 ? 'clockwise' : 'anticlockwise'}, and the pairs on the diagonals turn together, so the twisting forces of all four cancel out.` });
    b.add(pr, ringOf(2, (a) => G.at(G.extrudeB([[0.4, 0.6], [6.8, 0.35], [7.2, 0], [6.8, -0.3], [0.4, -0.5]], 0.12, { bevel: 0.04 }), { r: [0, a, 0] })), b.std(i % 2 ? '#d6453d' : '#1b1c1f', { rough: 0.4, name: 'prop' + (i % 2) }), { r: [Math.PI / 2, 0, 0] });
    b.add(pr, G.cyl(0.5, 0.5, 0.4, 10), 'steel');
    props.push({ pp, dir: i % 2 ? 1 : -1 });
  });
  const cam = b.part('camera', body, { label: 'Gimbal camera', info: 'A camera on a small gimbal that keeps it steady however the drone tilts.' });
  b.add(cam, G.rbox(2.6, 2.2, 2.6, 0.5), dark, { p: [6.0, Y - 1.6, 0] });
  b.add(cam, G.at(G.cyl(0.9, 0.9, 1.0, 14), { p: [7.6, Y - 1.6, 0], r: [0, 0, Math.PI / 2] }), b.std('#14324f', { metal: 0.5, rough: 0.1, name: 'lens' }));
  const legs = b.part('legs', body, { label: 'Landing legs', info: 'Two curved legs that keep the camera and the body off the ground.' });
  for (const z of [-4.5, 4.5]) b.add(legs, G.sweep([[-3, Y - 1.0, z], [-3.6, Y - 5, z * 1.8], [-2, 0.6, z * 2.4], [3, 0.6, z * 2.4], [3.6, Y - 5, z * 1.8], [3, Y - 1.0, z]], 0.35, { seg: 30, radial: 6 }), dark);

  const dirs = props.map((p) => ({ node: p.pp, rotate: spin(0.4, 1, 4, p.dir, 12) }));
  b.clip('spin_props', dirs);
  b.clip('hover', [...dirs.map((d) => ({ ...d, rotate: spin(4, 1, 40, d.rotate ? (props.find((p) => p.pp === d.node).dir) : 1, 40) })), { node: body, move: [[0, [0, 0, 0]], [1, [0, 14, 0]], [2, [0, 17, 0]], [3, [0, 14, 0]], [4, [0, 16, 0]]] }]);
  b.clip('fly_forward', [...dirs.map((d) => ({ ...d, rotate: spin(4, 1, 40, props.find((p) => p.pp === d.node).dir, 40) })), { node: body, move: [[0, [0, 14, 0]], [2, [30, 16, 0]], [4, [80, 18, 0]]], rotate: [[0, [0, 0, 0]], [0.8, [0, 0, -0.25]], [4, [0, 0, -0.25]]] }]);
}

const shellParts = ['part_shell'];

export const actions = [
  { id: 'spin_props', label: 'Spin the propellers', description: 'All four propellers spin. Neighbours turn opposite ways.', parts: ['part_propeller_1', 'part_propeller_2', 'part_propeller_3', 'part_propeller_4', 'part_motors'], durationSec: 0.4, loop: true, reversible: true },
  { id: 'hover', label: 'Take off and hover', description: 'All motors speed up equally, the drone rises and hangs in the air.', parts: ['part_propeller_1', 'part_propeller_2', 'part_propeller_3', 'part_propeller_4', 'part_shell', 'part_legs'], durationSec: 4, loop: false, reversible: true },
  { id: 'fly_forward', label: 'Fly forward', description: 'The back motors speed up and the front ones slow down. The drone tilts forward and the sideways part of the lift moves it ahead.', parts: ['part_flight_controller', 'part_propeller_1', 'part_propeller_2', 'part_propeller_3', 'part_propeller_4'], durationSec: 4, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the body shell to show the battery and flight controller.', parts: shellParts, params: { shell: shellParts, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
