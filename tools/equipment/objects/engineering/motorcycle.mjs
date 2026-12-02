import { rod, spin } from '../../mech.mjs';
import { addWheel } from '../../wheels.mjs';

// A single cylinder road motorcycle, metres: 2.1 m long, 1.1 m tall to the handlebar, facing +X. The fork steers about a leaning axis
// and its lower legs slide on springs. The engine is drawn with an upright cylinder, a piston and a crank, a real one is tilted
// and has valves, a gearbox and a clutch.
export const meta = {
  grade: '6-8',
  description: 'A motorcycle with two spoked wheels, a tubular frame, a fuel tank, a seat, a single cylinder engine with a piston and a crank, a telescopic fork with a handlebar, an exhaust pipe and a headlight. Ride it, steer, bounce the fork, run the engine, or cut the cylinder open.',
};

const R = 0.32;
const HEAD = [0.5, 0.86, 0];
const TILT = 0.5;
const FORK = 0.62;

export async function build(b) {
  const { G } = b;
  const bike = b.group('pivot_bike', b.root, {});
  const steel = b.std('#2a2d31', { metal: 0.6, rough: 0.45, name: 'frame_steel' });
  const chrome = b.std('#d0d4da', { metal: 0.9, rough: 0.3, name: 'chrome' });
  const fr = b.part('frame', bike, { label: 'Frame', info: 'A cradle of steel tubes that joins everything: the steering head at the front, the engine in the middle, the seat and the rear wheel at the back. Tubes are light and stiff in bending, as a tube is stronger than a solid bar of the same weight.' });
  const T = [[HEAD, [0.3, 0.45, 0]], [[0.3, 0.45, 0], [0.0, 0.34, 0]], [[0.0, 0.34, 0], [-0.45, 0.4, 0]], [[HEAD[0], HEAD[1] + 0.04, 0], [-0.1, 0.92, 0]], [[-0.1, 0.92, 0], [-0.62, 0.8, 0]], [[-0.1, 0.92, 0], [-0.4, 0.4, 0]]];
  b.add(fr, G.merge(T.map(([a, c]) => rod(a, c, 0.03))), steel);
  for (const s of [-1, 1]) b.add(fr, G.merge([rod([-0.45, 0.4, s * 0.1], [-0.7, 0.32, s * 0.1], 0.018), rod([-0.62, 0.8, s * 0.1], [-0.7, 0.32, s * 0.1], 0.016), rod([-0.62, 0.8, 0], [-0.62, 0.8, s * 0.1], 0.016)]), steel);

  const en = b.part('engine_case', bike, { label: 'Engine', info: 'The engine turns fuel into motion. Here it has one cylinder. Burning petrol and air pushes the piston down, a rod turns that push into the spin of the crank, and a chain carries the spin to the rear wheel.' });
  b.add(en, G.rbox(0.34, 0.26, 0.3, 0.05), b.std('#6e737a', { metal: 0.6, rough: 0.5, name: 'crankcase' }), { p: [0.02, 0.4, 0] });
  b.add(en, G.rbox(0.26, 0.1, 0.2, 0.03), b.std('#6e737a', { metal: 0.6, rough: 0.5, name: 'crankcase' }), { p: [0.06, 0.79, 0] });
  const cy = b.part('cylinder', bike, { label: 'Cylinder', info: 'A thick tube where the piston slides. Fins on the outside have a big surface that the air flows over, so the engine does not overheat. Inside, the fuel mixture burns above the piston.' });
  b.add(cy, G.profile([[0.076, 0.55], [0.076, 0.76]], { seg: 22 }), b.std('#7a7f86', { metal: 0.5, rough: 0.5, double: true, name: 'cylinder_wall' }));
  b.add(cy, G.merge([0.57, 0.62, 0.67, 0.72].map((y) => G.torus(0.095, 0.014, 5, 24).rotateX(Math.PI / 2).translate(0, y, 0))), b.std('#6e737a', { metal: 0.6, rough: 0.5, name: 'fin' }), { p: [0.06, 0, 0] });
  const pis = b.moving('piston', bike, { at: [0.06, 0.62, 0], label: 'Piston', info: 'A plug that slides up and down in the cylinder, about 100 times a second at high speed. It is pushed down by the burning gas and pushed up by the crank.' });
  b.add(pis.part, G.cyl(0.07, 0.07, 0.08, 20), b.std('#b8bcc2', { metal: 0.6, rough: 0.4, name: 'piston' }), { p: [0.06, 0.62, 0] });
  b.add(pis.part, rod([0.06, 0.58, 0], [0.06, 0.45, 0], 0.012), steel);
  const cr = b.moving('crank', bike, { at: [0.06, 0.42, 0], label: 'Crank', info: 'The crankshaft, with a heavy flywheel. It turns the up and down push of the piston into a spin, as the pedals do on a bicycle. The weight keeps it turning between pushes.' });
  b.add(cr.part, G.cyl(0.11, 0.11, 0.05, 20).rotateX(Math.PI / 2), b.std('#454a51', { metal: 0.7, rough: 0.5, name: 'flywheel' }), { p: [0.06, 0.42, 0.06] });
  b.add(cr.part, G.sphere(0.03, 8, 6), 'chrome', { p: [0.06, 0.48, 0.09] });
  const tank = b.part('fuel_tank', bike, { label: 'Fuel tank', info: 'Holds about 14 litres of petrol, enough for 250 km. It sits high on the frame, so fuel flows down by gravity to the engine. The rounded tank is also where the rider grips with the knees.' });
  b.add(tank, G.blob(1, { seed: 6, amp: 0, ws: 22, hs: 14, squash: [0.3, 0.13, 0.16] }), b.std('#c0392b', { rough: 0.45, coat: 0.3, name: 'tank_paint' }), { p: [0.24, 0.98, 0] });
  b.add(tank, G.cyl(0.04, 0.04, 0.02, 12), chrome, { p: [0.22, 1.1, 0] });
  const seat = b.part('seat', bike, { label: 'Seat', info: 'A foam pad covered in vinyl, shaped to hold the rider in place. The rider\'s weight on the seat sits low, and the lower the weight the easier it is to balance.' });
  b.add(seat, G.rbox(0.62, 0.09, 0.24, 0.035), b.std('#1b1c1f', { rough: 0.85, name: 'seat_vinyl' }), { p: [-0.3, 0.95, 0], r: [0, 0, 0.06] });
  const ex = b.part('exhaust', bike, { label: 'Exhaust pipe', info: 'A pipe that carries the hot burnt gas away from the cylinder to a silencer, the muffler, which quietens the bangs of the engine. A catalytic converter inside turns the worst poisons into less harmful gases.' });
  b.add(ex, G.sweep([[0.15, 0.7, 0.08], [0.22, 0.34, 0.16], [-0.1, 0.3, 0.17], [-0.7, 0.4, 0.18]], 0.03, { seg: 18, radial: 10 }), chrome);
  b.add(ex, G.cyl(0.06, 0.05, 0.5, 14).rotateZ(Math.PI / 2), chrome, { p: [-0.6, 0.42, 0.19], r: [0, 0, 0.04] });

  // Rear wheel and swing arm
  const rw = addWheel(b, bike, 'rear', { R, W: 0.18, at: [-0.7, R, 0], label: 'Rear wheel', info: 'The drive wheel, turned by a chain from the engine. It has a wider tyre than the front, because it carries more of the weight and it puts the power on the road.' });
  b.add(en, G.rbox(0.8, 0.014, 0.014, 0.004).rotateZ(-0.08).translate(-0.34, R + 0.02, 0.1), b.std('#3a3d44', { metal: 0.6, rough: 0.5, name: 'chain' }));
  // Steering group, tilted along the fork.
  const steer = b.group('pivot_steer', bike, { p: HEAD, r: [0, 0, TILT] });
  const lower = b.group('pivot_fork_lower', steer, { p: [0, -0.28, 0] });
  const fork = b.part('fork', steer, { label: 'Fork', info: 'Two tubes that hold the front wheel. The upper tubes slide inside the lower ones against springs and oil, so the wheel can move up and down over bumps while the frame rides smoothly. Turning the handlebar turns the whole fork about the steering head.' });
  for (const s of [-1, 1]) {
    b.add(fork, G.cyl(0.024, 0.024, 0.42, 12), chrome, { p: [0, -0.14, s * 0.1] });
    b.add(lower, G.cyl(0.032, 0.032, 0.4, 12), b.std('#8d939b', { metal: 0.7, rough: 0.4, name: 'fork_lower' }), { p: [0, -0.16, s * 0.1] });
  }
  b.add(fork, G.rbox(0.05, 0.05, 0.28, 0.01), steel, { p: [0, -0.02, 0] });
  const hb = b.part('handlebar', steer, { label: 'Handlebar', info: 'The bar the rider holds to steer. Levers on it work the front brake and the clutch, and the twist grip on the right is the throttle. A small turn at the bar swings the wheel about a tilted axis, and the tilt makes the bike want to go straight.' });
  b.add(hb, G.cyl(0.013, 0.013, 0.74, 10).rotateX(Math.PI / 2), steel, { p: [-0.05, 0.1, 0] });
  b.add(hb, G.merge([-1, 1].map((s) => G.cyl(0.02, 0.02, 0.12, 10).rotateX(Math.PI / 2).translate(-0.05, 0.1, s * 0.33))), b.std('#1b1c1f', { rough: 0.9, name: 'grip' }));
  b.add(hb, G.rbox(0.02, 0.06, 0.18, 0.01).translate(-0.02, 0.16, 0), b.std('#2a2d31', { rough: 0.6, name: 'meter' }));
  const hl = b.part('headlight', steer, { label: 'Headlight', info: 'A bright lamp in a reflector that throws a beam of light on the road and lets other drivers see the bike. Many bikes keep the lamp on all day for this reason.' });
  b.add(hl, G.sphere(0.1, 14, 10), b.std('#fff6d0', { emissive: '#ffd96a', rough: 0.3, name: 'headlight' }), { p: [0.12, 0.0, 0], s: [0.5, 1, 1] });
  b.add(hl, G.torus(0.1, 0.014, 6, 22).rotateY(Math.PI / 2), chrome, { p: [0.14, 0.0, 0] });
  const fw = addWheel(b, lower, 'front', { R, W: 0.12, at: [0, -0.34, 0], label: 'Front wheel', info: 'The steering wheel and the main brake. Its thin tyre cuts a small patch on the road, and it spins like a gyroscope, which helps hold the bike upright.' });

  const T4 = 4;
  const turns = 5 / (2 * Math.PI * R);
  b.clip('ride', [{ node: bike, move: [[0, [0, 0, 0]], [T4, [5, 0, 0]]] }, { node: rw, rotate: spin(T4, 2, turns, -1, 24) }, { node: fw, rotate: spin(T4, 2, turns, -1, 24) }]);
  b.clip('steer', [{ node: steer, rotate: [[0, [0, 0, 0]], [1, [0, 0.45, 0]], [2, [0, -0.45, 0]], [3, [0, 0, 0]]] }]);
  b.clip('bounce', [{ node: lower, move: [[0, [0, 0, 0]], [0.4, [0, 0.12, 0]], [0.8, [0, 0, 0]], [1.2, [0, 0.07, 0]], [1.6, [0, 0, 0]]] }]);
  b.clip('run_engine', [{ node: cr.pivot, rotate: spin(1, 2, 1, -1, 16) }, { node: pis.pivot, move: Array.from({ length: 17 }, (_, i) => [i / 16, [0, 0.05 * Math.cos((i / 16) * Math.PI * 2), 0]]) }]);
}

const shell = ['part_cylinder', 'part_engine_case'];
export const actions = [
  { id: 'ride', label: 'Ride forward', description: 'The bike rolls 5 metres forward and both wheels turn. The rear wheel pushes and the front wheel follows.', parts: ['part_wheel_rear', 'part_wheel_front'], durationSec: 4, loop: false, reversible: true },
  { id: 'steer', label: 'Steer', description: 'The handlebar turns the fork and the front wheel to the left and then to the right, about the leaning axis of the steering head.', parts: ['part_handlebar', 'part_fork', 'part_wheel_front'], durationSec: 3, loop: false, reversible: true },
  { id: 'bounce', label: 'Bounce the fork', description: 'The lower fork tubes slide up into the upper ones and spring back, as the front wheel goes over bumps.', parts: ['part_fork', 'part_wheel_front'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'run_engine', label: 'Run the engine', description: 'The piston goes up and down in the cylinder while the crank turns once for each stroke up and down, one turn every second here, slowed down far below real speed.', parts: ['part_piston', 'part_crank', 'part_cylinder'], durationSec: 1, loop: true, reversible: true },
  { id: 'lights', label: 'Headlight on', description: 'The headlight glows.', parts: ['part_headlight'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_headlight' }] },
  { id: 'cutaway', label: 'Cut the cylinder open', description: 'Cuts the cylinder and the crankcase in half from the side to show the piston, the connecting rod and the crank inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
