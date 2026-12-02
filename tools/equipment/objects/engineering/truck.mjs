import { spin } from '../../mech.mjs';
import { addWheel } from '../../wheels.mjs';

// A box truck for delivery, metres: 7.4 m long, 2.5 m wide, 3.3 m tall, facing +X. The cargo box is open at the back so the doors show
// what it carries. The wheels are six, the front two and the rear four as pairs.
export const meta = {
  grade: '3-5',
  unit: 1,
  description: 'A delivery truck with a cab, a large white cargo box with two rear doors, crates inside, six wheels and lights. Drive it, open the rear doors to see the crates, open the cab door, or cut the cargo box open.',
};

export async function build(b) {
  const { G } = b;
  const truck = b.group('pivot_truck', b.root, {});
  const blue = b.std('#2f6fd1', { rough: 0.45, coat: 0.3, name: 'cab_paint' });
  const white = b.std('#8497ad', { rough: 0.7, double: true, name: 'cargo_panel' });
  const ch = b.part('chassis', truck, { label: 'Chassis', info: 'The ladder frame, two long steel beams joined by cross bars, that carries the engine, the cab, the box and the axles. Everything bolts to it, and it has to be strong enough to carry several tonnes.' });
  b.add(ch, G.rbox(7.2, 0.3, 1.1, 0.06), b.std('#2a2d31', { rough: 0.7, name: 'chassis' }), { p: [0, 0.95, 0] });
  b.add(ch, G.rbox(0.3, 0.3, 2.2, 0.06), b.std('#2a2d31', { rough: 0.7, name: 'bumper' }), { p: [3.75, 0.9, 0] });
  const cab = b.part('cab', truck, { label: 'Cab', info: 'The driver\'s compartment. It sits over the engine, a cab-over design, which keeps the truck short for city streets. The whole cab tilts forward on a hinge for repairs to the engine.' });
  b.add(cab, G.rbox(1.9, 2.0, 2.3, 0.28, 4), blue, { p: [2.8, 2.15, 0] });
  b.add(cab, G.rbox(0.05, 0.9, 2.0, 0.08), b.std('#a8d0ea', { alpha: 0.4, rough: 0.1, double: true, name: 'cab_glass' }), { p: [3.76, 2.6, 0] });
  for (const s of [-1, 1]) b.add(cab, G.rbox(0.9, 0.75, 0.05, 0.06), b.std('#a8d0ea', { alpha: 0.4, rough: 0.1, double: true, name: 'cab_glass' }), { p: [3.0, 2.65, s * 1.16] });
  b.add(cab, G.rbox(0.12, 0.35, 0.25, 0.04), b.std('#17181a', { rough: 0.6, name: 'mirror' }), { p: [3.6, 2.6, 1.3] });
  b.add(cab, G.rbox(0.12, 0.35, 0.25, 0.04), b.std('#17181a', { rough: 0.6, name: 'mirror' }), { p: [3.6, 2.6, -1.3] });
  const dr = b.moving('cab_door', truck, { at: [3.6, 0, 1.17], label: 'Cab door', info: 'The driver\'s door, hinged at its front edge so that the wind pushes it shut when the truck moves. Trucks have steps and grab handles because the cab is high off the road.' });
  b.add(dr.part, G.rbox(1.1, 1.5, 0.06, 0.05), blue, { p: [3.05, 2.0, 1.17] });
  b.add(dr.part, G.rbox(0.9, 0.7, 0.04, 0.05), b.std('#a8d0ea', { alpha: 0.4, rough: 0.1, double: true, name: 'cab_glass' }), { p: [3.05, 2.55, 1.2] });

  const cb = b.part('cargo_box', truck, { label: 'Cargo box', info: 'A large box made of light panels, open at the back. It keeps the load dry and safe and can be loaded from the back, or at a loading dock. A box this size holds about 30 cubic metres, which is about 4 tonnes of goods.' });
  const wall = (w, h, d, p) => G.box(w, h, d).translate(...p);
  b.add(cb, G.merge([-1, 1].map((s) => G.box(4.6, 0.32, 0.04).translate(-1.0, 1.75, s * 1.245))), b.std('#d6453d', { rough: 0.6, name: 'cargo_stripe' }));
  b.add(cb, G.merge([wall(4.8, 0.14, 2.4, [-1.0, 1.18, 0]), wall(4.8, 0.14, 2.4, [-1.0, 3.5, 0]), wall(0.12, 2.3, 2.4, [1.4, 2.34, 0]), wall(4.8, 2.3, 0.12, [-1.0, 2.34, 1.2]), wall(4.8, 2.3, 0.12, [-1.0, 2.34, -1.2])]), white);
  b.add(cb, G.merge([wall(4.82, 0.3, 2.42, [-1.0, 2.0, 0]), wall(4.82, 0.12, 2.42, [-1.0, 2.9, 0])]), b.std('#2f6fd1', { rough: 0.5, name: 'cargo_stripe' }));
  const cg = b.part('cargo', truck, { label: 'Crates', info: 'Boxes of goods stacked on the floor, held in place by straps and the walls. The heavy ones go at the bottom and in front, over the axles, so the truck does not tip or skid.' });
  const crates = [[0.7, 1.7, 0.6], [0.7, 1.7, -0.6], [-0.6, 1.7, 0.6], [-0.6, 1.7, -0.6], [0.7, 2.6, 0.6], [-0.6, 2.6, -0.5], [-1.9, 1.7, 0.6]];
  b.add(cg, G.merge(crates.map(([x, y, z], i) => G.rbox(1.15, 0.85, 1.0, 0.05).translate(x, y, z))), b.std('#b08850', { rough: 0.85, name: 'crate' }));
  const doors = [];
  for (const s of [-1, 1]) {
    const dm = b.moving(`rear_door_${s > 0 ? 'left' : 'right'}`, truck, { at: [-3.4, 0, s * 1.2], label: `Rear door ${s > 0 ? '1' : '2'}`, info: 'A tall door hinged at the outer edge of the rear opening. The two leaves swing right back against the sides, so that a forklift can drive straight in. A long bar locks them shut.' });
    b.add(dm.part, G.rbox(0.07, 2.3, 1.18, 0.04), white, { p: [-3.4, 2.34, s * 0.6] });
    b.add(dm.part, G.cyl(0.03, 0.03, 1.8, 8), b.std('#8d939b', { metal: 0.7, rough: 0.4, name: 'lock_bar' }), { p: [-3.46, 2.34, s * 0.15] });
    doors.push([dm.pivot, s]);
  }
  const wheels = [];
  const wi = 'A big tyre of rubber and steel cords. The rear wheels come in pairs on each side, so the weight of the load is spread over four tyres and a tyre that goes flat is not a disaster.';
  for (const [id, x, z, w, l] of [['fl', 2.8, 1.0, 0.34, 'Front left wheel'], ['fr', 2.8, -1.0, 0.34, 'Front right wheel'], ['rl_out', -2.2, 1.25, 0.3, 'Rear left outer wheel'], ['rl_in', -2.2, 0.85, 0.3, 'Rear left inner wheel'], ['rr_in', -2.2, -0.85, 0.3, 'Rear right inner wheel'], ['rr_out', -2.2, -1.25, 0.3, 'Rear right outer wheel']]) wheels.push(addWheel(b, truck, id, { R: 0.55, W: w, at: [x, 0.55, z], label: l, info: wi }));
  const lt = b.part('lights', truck, { label: 'Lights', info: 'Headlights at the front, tail lights at the back, and an amber lamp on the cab roof so that the truck can be seen in the dark and in fog.' });
  for (const s of [-1, 1]) { b.add(lt, G.sphere(0.15, 12, 8), b.std('#fff6d0', { emissive: '#ffd96a', rough: 0.3, name: 'headlight' }), { p: [3.76, 1.5, s * 0.85], s: [0.5, 1, 1] }); b.add(lt, G.sphere(0.12, 12, 8), b.std('#d8302a', { emissive: '#a01010', rough: 0.3, name: 'tail_light' }), { p: [-3.45, 1.1, s * 1.1], s: [0.5, 1, 1] }); }
  const T = 4;
  const turns = 14 / (2 * Math.PI * 0.55);
  b.clip('drive', [{ node: truck, move: [[0, [0, 0, 0]], [T, [14, 0, 0]]] }, ...wheels.map((w) => ({ node: w, rotate: spin(T, 2, turns, -1, 24) }))]);
  b.clip('open_rear_doors', doors.map(([p, s]) => ({ node: p, rotate: [[0, [0, 0, 0]], [1.8, [0, s * 1.95, 0]], [3.2, [0, s * 1.95, 0]]] })));
  b.clip('open_cab_door', [{ node: dr.pivot, rotate: [[0, [0, 0, 0]], [1.2, [0, -1.2, 0]], [2.4, [0, -1.2, 0]]] }]);
}

const shell = ['part_cargo_box'];
export const actions = [
  { id: 'drive', label: 'Drive forward', description: 'The truck drives 14 metres forward and all six wheels turn.', parts: ['part_wheel_fl', 'part_wheel_fr', 'part_wheel_rl_out', 'part_wheel_rl_in', 'part_wheel_rr_in', 'part_wheel_rr_out'], durationSec: 4, loop: false, reversible: true },
  { id: 'open_rear_doors', label: 'Open the rear doors', description: 'The two rear doors swing right back against the sides of the box, to show the crates stacked inside.', parts: ['part_rear_door_left', 'part_rear_door_right', 'part_cargo'], durationSec: 3.2, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'open_cab_door', label: 'Open the cab door', description: 'The driver\'s door swings open on its front hinge.', parts: ['part_cab_door', 'part_cab'], durationSec: 2.4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'lights', label: 'Switch on the lights', description: 'The headlights and the tail lights glow.', parts: ['part_lights'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_lights' }] },
  { id: 'cutaway', label: 'Cut the cargo box open', description: 'Cuts the side walls, floor and roof of the cargo box in half to show the crates inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
