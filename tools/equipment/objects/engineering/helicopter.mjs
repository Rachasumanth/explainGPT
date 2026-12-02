import { ringOf, rod, spin } from '../../mech.mjs';

// Light helicopter, metres, nose towards +X. The main rotor turns about Y, the tail rotor about Z. In the hover clip
// the whole machine lifts off the skids while the rotors turn.
export const meta = {
  grade: '6-8',
  description: 'A helicopter: a glass cockpit with seats, a turbine engine behind the cabin, a main rotor with four blades on a mast and swashplate, a tail boom with a tail rotor and fin, and landing skids. The tail rotor stops the body spinning the opposite way to the main rotor.',
};

const SK = 0.28; // skid height
const RY = 3.55; // main rotor height
const alongX = { r: [0, 0, Math.PI / 2] };
const alongZ = { r: [Math.PI / 2, 0, 0] };
const T = 1;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const body = b.group('pivot_body', root);
  const paint = b.std('#d6453d', { rough: 0.3, coat: 0.8, name: 'heli_paint' });

  const skids = b.part('skids', body, { label: 'Landing skids', info: 'Two long tubes instead of wheels. They are light and simple, and they spread the weight on rough ground.' });
  for (const z of [-1.0, 1.0]) {
    b.add(skids, G.sweep([[-1.8, SK, z], [-1.4, SK, z], [1.5, SK, z], [2.1, SK + 0.35, z]], 0.07, { seg: 18, radial: 8 }), 'steel');
    for (const x of [-0.8, 1.0]) b.add(skids, rod([x, SK, z], [x * 0.9, 0.95, z * 0.7], 0.06, 8), 'steel');
  }
  const fus = b.part('fuselage', body, { label: 'Fuselage', info: 'The cabin and the body, with the pilot and passengers in front and the engine behind them.' });
  b.add(fus, G.at(G.profile([[0, 3.0], [0.6, 2.85], [1.05, 2.3], [1.28, 1.2], [1.3, -0.4], [1.0, -1.6], [0.4, -2.4], [0.2, -2.7]], { seg: 32, smooth: 3 }), { ...alongX, s: [1, 1.0, 0.82] }), b.std('#d6453d', { rough: 0.3, coat: 0.8, double: true, name: 'heli_paint' }), { p: [0, 1.55, 0] });
  const cockpit = b.part('cockpit', body, { label: 'Cockpit glass', info: 'A big curved window gives the pilot a view in all directions, which matters when landing.' });
  b.add(cockpit, G.at(G.profile([[0, 3.0], [0.55, 2.9], [0.85, 2.5], [1.0, 1.9], [0.7, 1.6]], { seg: 24, smooth: 3 }), { ...alongX, s: [1, 1.0, 0.8], p: [0, 0.0, 0] }), b.std('#a8d4f0', { alpha: 0.35, rough: 0.05, double: true, name: 'canopy' }), { p: [0, 1.65, 0] });
  const seats = b.part('seats', body, { label: 'Seats', info: 'Two seats in front for the pilots and a bench behind for passengers.' });
  b.add(seats, G.merge([[1.5, -0.45], [1.5, 0.45]].map(([x, z]) => G.at(G.box(0.5, 0.5, 0.55), { p: [x, 0.9, z] }))), 'plastic:#1b1c1f');
  b.add(seats, G.merge([[1.3, -0.45], [1.3, 0.45]].map(([x, z]) => G.at(G.box(0.12, 0.7, 0.55), { p: [x - 0.3, 1.25, z] }))), 'plastic:#1b1c1f');
  b.add(seats, G.box(0.5, 0.5, 1.5), 'plastic:#394150', { p: [0.2, 0.9, 0] });
  b.add(seats, G.box(0.1, 0.7, 1.5), 'plastic:#394150', { p: [-0.1, 1.25, 0] });
  const eng = b.part('engine', body, { label: 'Turbine engine', info: 'A gas turbine behind the cabin. Through a gearbox it turns the main rotor and the tail rotor, and the main rotor turns about 400 times a minute.' });
  b.add(eng, G.at(G.rcyl(0.5, 2.0, 0.1, 20), { ...alongX, p: [-1.2, 2.55, 0] }), b.std('#4b5563', { metal: 0.7, rough: 0.5, name: 'engine' }));
  b.add(eng, G.at(G.cyl(0.12, 0.12, 2.2, 8), { ...alongX, p: [-1.0, 2.55, 0] }), 'steel');
  b.add(eng, G.at(G.rcyl(0.4, 0.8, 0.1, 14), { p: [-0.1, 2.45, 0], r: [0, 0, 0] }), 'iron');
  const boom = b.part('tail_boom', body, { label: 'Tail boom', info: 'A thin tube that carries the tail rotor far behind the main rotor, where it has a long lever to push against.' });
  b.add(boom, G.sweep([[-2.2, 1.9, 0], [-4.5, 2.1, 0], [-7.5, 2.2, 0]], 0.3, { seg: 14, radial: 12 }), paint);
  b.add(boom, G.at(G.extrudeB([[-6.8, 0], [-8.3, 0], [-8.7, 1.5], [-7.6, 2.0]], 0.14, { bevel: 0.04 }), { p: [0, 2.0, 0] }), paint);
  b.add(boom, G.at(G.extrudeB([[-6.0, 0], [-7.2, 0], [-7.3, 1.0], [-6.6, 1.0]], 0.1, { bevel: 0.03 }), { r: [Math.PI / 2, 0, 0], p: [0, 2.05, 0] }), paint);

  // main rotor
  const rot = b.group('pivot_main_rotor', body, { p: [0, RY, 0] });
  const mast = b.part('mast', rot, { label: 'Rotor mast', info: 'A strong steel shaft that rises from the gearbox to the rotor head. The whole weight of the helicopter hangs from it.' });
  b.add(mast, G.cyl(0.14, 0.18, 0.9, 12), 'chrome', { p: [0, -0.5, 0] });
  b.add(mast, G.rcyl(0.3, 0.3, 0.06, 16), 'iron', { p: [0, -0.02, 0] });
  const swash = b.part('swashplate', body, { label: 'Swashplate', info: 'Two plates on the mast. The lower one tilts when the pilot moves the stick, the upper one turns with the rotor, and rods from it change the pitch of each blade as it goes round.' });
  b.add(swash, G.rcyl(0.55, 0.12, 0.03, 20), 'steel', { p: [0, 2.95, 0] });
  b.add(swash, G.rcyl(0.5, 0.1, 0.03, 20), 'brass', { p: [0, 3.1, 0] });
  const blades = b.part('main_blades', rot, { label: 'Main blades', info: 'Four long blades shaped like thin wings. As they sweep round they push air down, and the push back up lifts the helicopter.' });
  b.add(blades, ringOf(4, (a) => G.at(G.extrudeB([[0.35, 0.3], [4.9, 0.18], [5.0, -0.18], [0.35, -0.3]], 0.05, { bevel: 0.012 }), { r: [0, 0, a] })), b.std('#2a2c30', { rough: 0.5, name: 'blade' }), { p: [0, 0.04, 0], r: [Math.PI / 2, 0, 0] });
  b.add(blades, G.rcyl(0.45, 0.2, 0.05, 16), 'iron', { p: [0, 0.0, 0] });
  b.add(blades, ringOf(4, (a) => G.at(G.box(0.34, 0.03, 0.3), { p: [Math.cos(a) * 4.95, 0.05, Math.sin(a) * 4.95] })), 'brass');

  // tail rotor
  const trot = b.group('pivot_tail_rotor', body, { p: [-8.3, 3.1, 0.25] });
  const tr = b.part('tail_rotor', trot, { label: 'Tail rotor', info: 'A small propeller on the tail. It pushes the tail sideways to stop the body spinning round the other way from the main rotor, and the pilot steers by changing its pitch.' });
  b.add(tr, G.at(G.rcyl(0.16, 0.2, 0.04, 14), alongZ), 'iron');
  b.add(tr, ringOf(2, (a) => G.at(G.extrudeB([[0.1, 0.1], [0.95, 0.07], [0.95, -0.07], [0.1, -0.1]], 0.025, { bevel: 0.008 }), { r: [0, 0, a] })), b.std('#2a2c30', { rough: 0.5, name: 'blade' }), { r: [0, 0, 0] });

  b.clip('spin_rotors', [{ node: rot, rotate: spin(T, 1, 2, -1, 16) }, { node: trot, rotate: spin(T, 2, 5, 1, 16) }]);
  b.clip('hover', [
    { node: rot, rotate: spin(4, 1, 8, -1, 48) },
    { node: trot, rotate: spin(4, 2, 20, 1, 48) },
    { node: body, move: [[0, [0, 0, 0]], [1.5, [0, 1.6, 0]], [2.5, [0, 1.9, 0]], [3.2, [0, 1.6, 0]], [4, [0, 1.8, 0]]], rotate: [[0, [0, 0, 0]], [1.5, [0.02, 0, 0.03]], [4, [-0.02, 0, 0.03]]] },
  ]);
  b.clip('fly_forward', [
    { node: rot, rotate: spin(4, 1, 8, -1, 48) },
    { node: trot, rotate: spin(4, 2, 20, 1, 48) },
    { node: body, move: [[0, [0, 1.6, 0]], [2, [3, 1.8, 0]], [4, [8, 2.2, 0]]], rotate: [[0, [0, 0, 0]], [1, [0, 0, -0.12]], [4, [0, 0, -0.12]]] },
  ]);
}

const shell = ['part_fuselage', 'part_cockpit'];

export const actions = [
  { id: 'spin_rotors', label: 'Spin the rotors', description: 'The main rotor and the tail rotor turn. The tail rotor turns much faster.', parts: ['part_main_blades', 'part_tail_rotor', 'part_mast'], durationSec: T, loop: true, reversible: true },
  { id: 'hover', label: 'Lift off and hover', description: 'The rotors speed up and the helicopter rises off its skids and hangs in the air.', parts: ['part_main_blades', 'part_fuselage', 'part_skids', 'part_tail_rotor'], durationSec: 4, loop: false, reversible: true },
  { id: 'fly_forward', label: 'Fly forward', description: 'The pilot tips the rotor forward with the swashplate. The helicopter leans and moves ahead.', parts: ['part_swashplate', 'part_main_blades', 'part_fuselage'], durationSec: 4, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the body and cockpit glass so the seats and engine can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
