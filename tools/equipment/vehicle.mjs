// Shared body, wheels and interior for the two cars, metres, nose towards +X. The powertrains differ and live in the
// object files. Returns the pivots the object files need for their clips.
import { ringOf, rod, spin } from './mech.mjs';

const WB = 2.7;
const WR = 0.33;
const WZ = 0.84;
const alongZ = { r: [Math.PI / 2, 0, 0] };

export const CAR = { WB, WR, WZ };

export function carBody(b, { color, name = 'car_paint' }) {
  const { G } = b;
  const root = b.root;
  const paint = b.std(color, { rough: 0.25, coat: 1, name });
  const dark = b.std('#17181a', { rough: 0.5, name: 'trim' });
  const bodyPivot = b.group('pivot_car', root);

  const shell = b.part('body_shell', bodyPivot, { label: 'Body shell', info: 'The painted steel skin and the frame under it. It forms a stiff safety cage round the passengers and crumples at the front and back to soak up a crash.' });
  const lower = [[-2.2, 0.38], [2.2, 0.38], [2.28, 0.62], [2.16, 0.82], [0.9, 0.98], [-1.45, 0.98], [-2.2, 0.98], [-2.28, 0.72]];
  b.add(shell, G.extrudeB(lower, 1.78, { bevel: 0.12 }), paint);
  b.add(shell, G.extrudeB([[0.82, 1.38], [-0.92, 1.38], [-0.88, 1.47], [0.76, 1.47]], 1.7, { bevel: 0.03 }), paint);
  for (const z of [-0.84, 0.84]) {
    b.add(shell, G.merge([[0.86, 0.98, 0.34, 1.4], [-1.44, 0.98, -0.9, 1.4]].map(([x0, y0, x1, y1]) => rod([x0, y0, z], [x1, y1, z], 0.035, 8))), paint);
    b.add(shell, G.merge([-0.35].map((x) => rod([x, 0.98, z], [x, 1.4, z], 0.03, 8))), dark);
  }
  b.add(shell, G.rbox(0.05, 0.16, 1.5, 0.02), dark, { p: [2.28, 0.55, 0] });
  b.add(shell, G.rbox(0.05, 0.14, 1.5, 0.02), dark, { p: [-2.29, 0.5, 0] });
  b.add(shell, G.merge([-0.9, 0.9].map((z) => G.at(G.cyl(0.38, 0.38, 0.02, 20), { p: [WB / 2, WR + 0.05, z * 1.0], ...alongZ })).concat([-0.9, 0.9].map((z) => G.at(G.cyl(0.38, 0.38, 0.02, 20), { p: [-WB / 2, WR + 0.05, z], ...alongZ })))), dark);
  const glass = b.part('windows', bodyPivot, { label: 'Windows', info: 'Laminated safety glass: two sheets with a plastic film between, so it cracks instead of shattering.' });
  b.add(glass, G.extrudeB([[0.84, 0.99], [0.34, 1.37], [-0.88, 1.37], [-1.43, 0.99]], 1.62, { bevel: 0.02 }), b.std('#9fd0f0', { alpha: 0.32, rough: 0.05, double: true, name: 'car_glass' }));
  const lights = b.part('lights', bodyPivot, { label: 'Lights', info: 'White headlights in front, red lights behind. They also tell other drivers when you brake.' });
  b.add(lights, G.merge([-0.62, 0.62].map((z) => G.at(G.rbox(0.1, 0.14, 0.34, 0.03), { p: [2.27, 0.72, z] }))), b.std('#fff6d0', { emissive: '#ffe9a0', rough: 0.2, name: 'headlight' }));
  b.add(lights, G.merge([-0.66, 0.66].map((z) => G.at(G.rbox(0.08, 0.12, 0.3, 0.03), { p: [-2.27, 0.82, z] }))), b.std('#d6453d', { emissive: '#ff2a1a', rough: 0.2, name: 'taillight' }));

  const inter = b.part('interior', bodyPivot, { label: 'Interior', info: 'Four seats, a dashboard and the steering wheel. Seat belts and airbags are the things that hold you safely in place.' });
  b.add(inter, G.merge([[0.1, -0.4], [0.1, 0.4], [-0.9, -0.4], [-0.9, 0.4]].map(([x, z]) => G.at(G.rbox(0.5, 0.18, 0.5, 0.05), { p: [x, 0.58, z] }))), 'plastic:#3a3d42');
  b.add(inter, G.merge([[0.1, -0.4], [0.1, 0.4], [-0.9, -0.4], [-0.9, 0.4]].map(([x, z]) => G.at(G.rbox(0.1, 0.55, 0.5, 0.04), { p: [x - 0.28, 0.9, z], r: [0, 0, 0.12] }))), 'plastic:#3a3d42');
  b.add(inter, G.rbox(0.35, 0.22, 1.5, 0.05), dark, { p: [0.68, 0.98, 0] });
  b.add(inter, G.at(G.torus(0.17, 0.018, 8, 22), { p: [0.55, 1.1, 0.4], r: [0, 1.2, 0.3] }), dark);
  b.add(inter, G.rbox(3.2, 0.04, 1.6, 0.01), b.std('#4b4f55', { rough: 1, name: 'floor' }), { p: [-0.3, 0.42, 0] });

  const doorHinge = [0.84, 0.0, 0.9];
  const door = b.moving('door_left', bodyPivot, { at: doorHinge, label: 'Door', info: 'Hinged at the front edge. A strong beam inside protects against a side impact.' });
  b.add(door.part, G.extrudeB([[0.84, 0.5], [-0.05, 0.5], [-0.05, 0.98], [0.84, 0.98]], 0.06, { bevel: 0.015 }), paint, { p: [0, 0, 0.92] });
  b.add(door.part, G.extrudeB([[0.8, 0.99], [0.34, 1.34], [-0.06, 1.34], [-0.06, 0.99]], 0.04, { bevel: 0.01 }), b.std('#9fd0f0', { alpha: 0.3, rough: 0.05, double: true, name: 'car_glass' }), { p: [0, 0, 0.9] });
  b.add(door.part, G.rbox(0.18, 0.03, 0.05, 0.01), 'chrome', { p: [0.1, 0.9, 0.97] });

  const wheels = [];
  const wheelPart = (id, x, z, steer) => {
    const parent = steer ? b.group(`pivot_steer_${id}`, bodyPivot, { p: [x, WR, z] }) : bodyPivot;
    const piv = b.group(`pivot_wheel_${id}`, parent, steer ? {} : { p: [x, WR, z] });
    const p = b.part(`wheel_${id}`, piv, { label: { fl: 'Front left wheel', fr: 'Front right wheel', rl: 'Rear left wheel', rr: 'Rear right wheel' }[id], info: 'A tyre of rubber and steel cords on an alloy rim. The tyre is the only part touching the road, and each contact patch is about the size of a hand.' });
    b.add(p, G.at(G.profile([[0.2, -0.11], [0.29, -0.11], [0.325, -0.07], [0.33, 0], [0.325, 0.07], [0.29, 0.11], [0.2, 0.11]], { seg: 32, smooth: 2 }), alongZ), 'rubber');
    b.add(p, G.at(G.profile([[0.07, 0.0], [0.21, 0.0, 1], [0.21, 0.09]], { seg: 24 }), alongZ), b.std('#c9ced4', { metal: 1, rough: 0.28, name: 'alloy' }), { p: [0, 0, z > 0 ? 0.02 : -0.02], r: [0, 0, 0] });
    b.add(p, ringOf(5, (a) => G.at(G.box(0.17, 0.045, 0.05), { p: [Math.cos(a) * 0.12, Math.sin(a) * 0.12, z > 0 ? 0.075 : -0.075], r: [0, 0, a] })), b.std('#c9ced4', { metal: 1, rough: 0.28, name: 'alloy' }));
    b.add(p, G.at(G.cyl(0.03, 0.03, 0.04, 8), { p: [0, 0, z > 0 ? 0.11 : -0.11], ...alongZ }), 'black');
    wheels.push({ piv, steer: steer ? parent : null, z });
    return piv;
  };
  wheelPart('fl', WB / 2, WZ, true);
  wheelPart('fr', WB / 2, -WZ, true);
  wheelPart('rl', -WB / 2, WZ, false);
  wheelPart('rr', -WB / 2, -WZ, false);
  const discs = b.part('brakes', bodyPivot, { label: 'Disc brakes', info: 'A steel disc turns with each wheel. Pads clamp it when you press the pedal, and the friction slows the car.' });
  for (const [x, z] of [[WB / 2, WZ - 0.1], [WB / 2, -WZ + 0.1], [-WB / 2, WZ - 0.1], [-WB / 2, -WZ + 0.1]]) {
    b.add(discs, G.at(G.cyl(0.16, 0.16, 0.012, 20), { p: [x, WR, z], ...alongZ }), b.std('#6c7077', { metal: 1, rough: 0.5, name: 'disc' }));
    b.add(discs, G.rbox(0.1, 0.07, 0.04, 0.01), b.std('#d6453d', { rough: 0.4, name: 'caliper' }), { p: [x + 0.12, WR + 0.1, z] });
  }
  return { bodyPivot, wheels, door, shell: ['part_body_shell', 'part_windows'] };
}

/** Clips every car shares: wheels turning, front wheels steering, door swinging, and the whole car driving forward. */
export function carClips(b, c, extraSpin = []) {
  const circ = 2 * Math.PI * CAR.WR;
  const T = 4;
  const dist = 6;
  const turns = dist / circ;
  const wheelTracks = (t) => c.wheels.map(({ piv }) => ({ node: piv, rotate: spin(t, 2, t === T ? turns : 3, -1, 16) }));
  b.clip('drive', [
    ...wheelTracks(T),
    { node: c.bodyPivot, move: [[0, [0, 0, 0]], [T, [dist, 0, 0]]] },
    ...extraSpin.map((e) => ({ node: e.node, rotate: spin(T, e.axis, e.turns, e.dir ?? -1, 32) })),
  ]);
  b.clip('steer', c.wheels.filter((w) => w.steer).map(({ steer }) => ({ node: steer, rotate: [[0, [0, 0, 0]], [1, [0, 0.5, 0]], [2, [0, -0.5, 0]], [3, [0, 0, 0]]] })));
  b.clip('open_door', [{ node: c.door.pivot, rotate: [[0, [0, 0, 0]], [1, [0, -1.1, 0]], [2.5, [0, -1.1, 0]]] }]);
}

export const carActions = (cars) => [
  { id: 'drive', label: 'Drive forward', description: cars.drive, parts: cars.driveParts, durationSec: 4, loop: false, reversible: true },
  { id: 'steer', label: 'Steer', description: 'The steering wheel turns the front wheels left and right through a rack and pinion. The rear wheels stay straight.', parts: ['part_wheel_fl', 'part_wheel_fr'], durationSec: 3, loop: false, reversible: true },
  { id: 'open_door', label: 'Open the door', description: 'The front door swings open on its hinges at the front edge, so the interior can be seen.', parts: ['part_door_left', 'part_interior'], durationSec: 2.5, loop: false, reversible: true },
  { id: 'lights', label: 'Switch on the lights', description: 'The headlights and rear lights glow.', parts: ['part_lights'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_lights' }] },
];
