// A diesel-electric attack submarine at true size, one unit is 10 m: 70 m long, 7 m wide. It sits in a dock cradle with its
// nose along +z. The outer hull is a light streamlined skin. Inside it is the strong round pressure hull in which the crew
// live, with the ballast tanks between the two. The layout inside is simplified but in the right order from bow to stern.
export const meta = {
  grade: '9-12',
  unit: 10,
  description: 'A submarine at true size in a dock cradle: the streamlined outer hull, the pressure hull with the control room, bunks, batteries, motor and torpedo tubes, ballast tanks, sail, periscope, diving planes and propeller. Cut it open, dive, raise the periscope, turn the propeller.',
};

const AX = 0.55;
const TAU = Math.PI * 2;
const alongZ = (g) => g.rotateX(Math.PI / 2);

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const cradle = b.part('cradle', root, { label: 'Dock cradle', info: 'Two steel beds that hold the submarine upright in dry dock. A submarine is built to be held up by water all round, and out of the water its weight rests on a few places.', fixed: true });
  b.add(cradle, G.merge([-1.3, 1.5].map((z) => G.rbox(1.0, 0.2, 0.7, 0.04).translate(0, 0.1, z))), b.std('#6a5a48', { rough: 0.9, name: 'cradle' }));
  b.add(cradle, G.rbox(1.6, 0.04, 8.0, 0.02), b.std('#4a4d55', { rough: 0.8, name: 'dock_floor' }), { p: [0, 0.02, 0] });

  const sub = b.group('pivot_sub', root, { p: [0, AX, 0] });
  const Y = (y) => y;

  const outer = b.part('outer_hull', sub, { label: 'Outer hull', info: 'The streamlined outer skin. It is not strong; it only shapes the water flow and holds the ballast tanks. It is floored with holes so that it fills with water when the boat dives. It is covered in rubber tiles which soak up sonar pings so enemy sonar finds less of an echo.' });
  b.add(outer, alongZ(G.profile([[0, -3.5], [0.13, -3.46], [0.26, -3.25], [0.34, -2.85], [0.35, -2.3], [0.35, 1.7], [0.31, 2.5], [0.22, 3.1], [0.1, 3.42], [0, 3.5]], { seg: 40, smooth: 3 })), b.std('#2f343b', { rough: 0.85, double: true, name: 'outer_hull' }), { p: [0, 0, 0] });

  const press = b.part('pressure_hull', sub, { label: 'Pressure hull', info: 'The strong steel cylinder where the crew live. It is built to stop water at a depth of 300 metres or more, where the pressure is 30 times the air pressure on the surface and each square metre of hull carries 300 tonnes. Its round shape spreads the load evenly.' });
  b.add(press, alongZ(G.profile([[0, -2.95], [0.15, -2.9], [0.25, -2.65], [0.27, -2.3], [0.27, 2.3], [0.22, 2.7], [0.12, 2.9], [0, 2.95]], { seg: 36, smooth: 2 })), b.std('#a8b0ba', { metal: 0.7, rough: 0.5, double: true, name: 'pressure_hull' }));
  b.add(press, G.merge([-2.1, -1.0, 0.0, 1.0, 2.0].map((z) => G.cyl(0.266, 0.266, 0.02, 24).rotateX(Math.PI / 2).translate(0, 0, z))), b.std('#8c939c', { metal: 0.5, rough: 0.6, name: 'bulkhead' }));
  b.add(press, G.box(0.46, 0.02, 5.0), b.std('#6a6d72', { rough: 0.8, name: 'floor' }), { p: [0, -0.04, 0] });

  const tanks = b.part('ballast_tanks', sub, { label: 'Ballast tanks', info: 'Tanks between the hulls. Sea water let in makes the boat heavier than the water it pushes aside, so it sinks. Air blown in from bottles drives the water out and it rises again. Trim tanks inside fine-tune the balance to the kilogram.' });
  b.add(tanks, G.merge([-0.31, 0.31].map((x) => G.cyl(0.055, 0.055, 3.2, 14).rotateX(Math.PI / 2).translate(x, -0.04, -0.1))), b.std('#6fd0e8', { alpha: 0.3, rough: 0.1, double: true, name: 'tank' }));
  const bw = b.moving('ballast_water', sub, { at: [0, -0.1, -0.1], label: 'Water in the tanks', info: 'Sea water let into the ballast tanks. The fuller they are, the heavier the submarine.' });
  b.add(bw.part, G.merge([-0.31, 0.31].map((x) => G.cyl(0.046, 0.046, 3.15, 12).rotateX(Math.PI / 2).translate(x, -0.04, -0.1))), b.std('#2f78c4', { alpha: 0.85, rough: 0.1, double: true, name: 'ballast_water' }));
  b.place(bw.pivot, { p: [0, -0.1, -0.1], s: [1, 0.1, 1] });

  const tower = b.part('sail', sub, { label: 'Sail', info: 'The tower on top, also called the fin or conning tower. It holds the periscopes and masts and the hatch for the crew, and gives somewhere to stand when on the surface. It is as short as can be to cut noise and drag.' });
  b.add(tower, G.rbox(0.2, 0.62, 1.5, 0.07), b.std('#2f343b', { rough: 0.85, name: 'sail' }), { p: [0, 0.5, 0.45] });
  b.add(tower, G.merge([[-0.06, 0.55, 0.9], [0.07, 0.4, 0.65], [-0.07, 0.65, 0.2]].map(([x, h, z]) => G.cyl(0.018, 0.018, h, 8).translate(x, 0.9 + h / 2 - 0.15, z))), 'steel');
  b.add(tower, G.rbox(0.1, 0.2, 0.9, 0.04), b.std('#2f343b', { rough: 0.85, name: 'sail' }), { p: [0, 0.17, 0.45] });

  const peri = b.moving('periscope', sub, { at: [0, 0.8, 0.0], label: 'Periscope', info: 'A tube with mirrors or a camera that goes up to look over the water while the boat stays hidden below. Raised only for a few seconds at a time, because the wake it leaves can be seen.' });
  b.add(peri.part, G.cyl(0.026, 0.026, 0.8, 10), 'steel', { p: [0, 0.8, 0.0] });
  b.add(peri.part, G.box(0.05, 0.05, 0.08), 'black', { p: [0, 1.22, 0.03] });

  const sp = b.moving('sail_planes', sub, { at: [0, 0.78, 0.9], label: 'Sail planes', info: 'Two small wings on the sail. Tilted, they push the boat up or down as it moves, and they turn like the flaps on an aeroplane wing. The pair at the tail do the same job.' });
  b.add(sp.part, G.box(0.9, 0.02, 0.2), b.std('#2f343b', { rough: 0.85, name: 'plane' }), { p: [0, 0.78, 0.9] });
  b.place(sp.pivot, { p: [0, 0.78, 0.9] });

  const tail = b.part('stern_fins', sub, { label: 'Tail fins', info: 'Four fins in a cross at the tail. The upright pair steer left and right, the sideways pair steer up and down. All four keep the boat steady when it goes fast.' });
  b.add(tail, G.merge([G.rbox(1.0, 0.025, 0.28, 0.01).translate(0, 0, -3.05), G.rbox(0.025, 0.9, 0.3, 0.01).translate(0, 0, -3.05)]), b.std('#2f343b', { rough: 0.85, name: 'fin' }));

  const prop = b.moving('propeller', sub, { at: [0, 0, -3.62], label: 'Propeller', info: 'A big slow propeller with seven blades swept back like a scimitar. The sweep spreads out the push and lets the blades slice through water quietly, because noise is what finds a submarine.' });
  const bl = [];
  for (let i = 0; i < 7; i++) bl.push(G.sphere(0.25, 10, 6).scale(0.35, 1, 0.13).translate(0, 0.24, 0).rotateZ((i * TAU) / 7).rotateY(0.25));
  bl.push(G.cyl(0.07, 0.04, 0.3, 14).rotateX(Math.PI / 2));
  b.add(prop.part, G.merge(bl), b.std('#b8923a', { metal: 1, rough: 0.35, name: 'propeller' }), { p: [0, 0, -3.62] });

  // Inside, from the bow back
  const torp = b.part('torpedo_room', sub, { label: 'Torpedo room', info: 'The bow. Six tubes fire torpedoes by pushing them out with a blast of water. The room also holds spare torpedoes and missiles in racks, which the crew load with a hoist. It is also where some of the crew sleep.' });
  b.add(torp, G.merge([[-0.1, 0.1], [0.1, 0.1], [-0.1, -0.1], [0.1, -0.1], [0, 0.0]].slice(0, 4).map(([x, y]) => G.cyl(0.05, 0.05, 0.95, 12).rotateX(Math.PI / 2).translate(x, y, 2.35))), b.std('#c9ced4', { metal: 0.8, rough: 0.35, name: 'tube' }));
  b.add(torp, G.merge([[-0.19, -0.12], [0.19, -0.12]].map(([x, y]) => G.cyl(0.04, 0.04, 0.6, 10).rotateX(Math.PI / 2).translate(x, y, 2.45))), b.std('#e8892b', { rough: 0.5, name: 'torpedo' }));

  const crew = b.part('crew_bunks', sub, { label: 'Crew quarters', info: 'Bunks in three tiers along both sides, so that 80 or 100 people share a tube 7 metres wide. The crew sleep in shifts, so a bunk is never empty. They stay down for up to three months.' });
  b.add(crew, G.merge([-0.18, 0.18].flatMap((x) => [-0.09, 0.02, 0.13].map((y) => G.rbox(0.13, 0.07, 0.8, 0.015).translate(x, y - 0.04, 1.35)))), b.std('#3f6aa0', { rough: 0.85, name: 'bunk' }));

  const ctrl = b.part('control_room', sub, { label: 'Control room', info: 'The brain of the boat, under the sail. At the front sit the helmsman and planesman, who steer and keep the depth with a joystick each, behind them are the sonar screens, the weapons consoles and the periscope. The crew speak quietly and wear soft shoes.' });
  b.add(ctrl, G.merge([[-0.17, 0.28, -0.1], [-0.17, 0.28, 0.35], [0.17, 0.28, 0.0], [0.17, 0.28, 0.45]].map(([x, h, z]) => G.rbox(0.12, h * 0.7, 0.34, 0.015).translate(x, h * 0.35 - 0.04, z))), b.std('#505860', { rough: 0.7, name: 'console' }));
  b.add(ctrl, G.merge([[-0.17, 0.28, -0.1], [-0.17, 0.28, 0.35], [0.17, 0.28, 0.0], [0.17, 0.28, 0.45]].map(([x, h, z]) => G.box(0.11, 0.1, 0.2).translate(x * 0.9, h * 0.7 + 0.01, z))), b.std('#2fbf9a', { emissive: '#1a8f70', rough: 0.4, name: 'screen' }));
  b.add(ctrl, G.cyl(0.04, 0.04, 0.5, 10), 'steel', { p: [0, 0.2, 0.0] });

  const batt = b.part('battery_bank', sub, { label: 'Battery bank', info: 'Rows of lead-acid cells under the floor, as heavy as 100 cars. They give the electricity for the motor while the boat is submerged, since the diesel engines need air. A charge lasts a day or two at slow speed, then the boat must come up to the surface or snorkel to recharge them.' });
  b.add(batt, G.merge(Array.from({ length: 8 }, (_, i) => G.rbox(0.38, 0.14, 0.2, 0.02).translate(0, -0.14, -0.9 + i * 0.22))), b.std('#e0b43a', { rough: 0.55, name: 'battery' }));

  const motor = b.part('electric_motor', sub, { label: 'Main motor', info: 'A big electric motor, the size of a lorry, turning the propeller shaft. It is silent, so it is what drives the boat when hiding. A diesel engine and a generator, in the room in front, charge the batteries when the boat is near the surface.' });
  b.add(motor, G.cyl(0.14, 0.14, 0.9, 20).rotateX(Math.PI / 2), b.std('#2f6a4a', { metal: 0.3, rough: 0.5, name: 'motor' }), { p: [0, 0, -2.2] });
  b.add(motor, G.merge([-0.15, 0.15].map((x) => G.cyl(0.07, 0.07, 0.8, 14).rotateX(Math.PI / 2).translate(x, -0.07, -1.45))), b.std('#ba8f26', { rough: 0.5, name: 'diesel' }));
  b.add(motor, G.cyl(0.03, 0.03, 1.5, 10).rotateX(Math.PI / 2), 'steel', { p: [0, 0, -3.0] });

  b.clip('dive', [
    { node: bw.pivot, scale: [[0, [1, 0.1, 1]], [2.5, [1, 1, 1]], [5, [1, 1, 1]]] },
    { node: sub, rotate: [[0, [0, 0, 0]], [2.5, [0.09, 0, 0]], [5, [0.09, 0, 0]]] },
    { node: peri.pivot, move: [[0, [0, 0, 0]], [1.5, [0, -0.5, 0]], [5, [0, -0.5, 0]]] },
    { node: sp.pivot, rotate: [[0, [0, 0, 0]], [2.5, [0.4, 0, 0]], [5, [0.4, 0, 0]]] },
  ]);
  b.clip('periscope', [{ node: peri.pivot, move: [[0, [0, 0, 0]], [1.2, [0, 0.5, 0]], [4.2, [0, 0.5, 0]], [5.4, [0, 0, 0]]], rotate: [[0, [0, 0, 0]], [1.2, [0, 0, 0]], [2.2, [0, Math.PI / 2, 0]], [3.2, [0, Math.PI, 0]], [4.2, [0, Math.PI * 1.5, 0]], [5.4, [0, Math.PI * 2, 0]]] }]);
  b.clip('propeller_spin', [{ node: prop.pivot, rotate: Array.from({ length: 5 }, (_, i) => [i * 0.6, [0, 0, (Math.PI / 2) * i]]) }]);
  void Y;
}

const shell = ['part_outer_hull', 'part_pressure_hull', 'part_sail'];
export const actions = [
  { id: 'cutaway', label: 'Cut the submarine open', description: 'Slices the hulls and the sail down the middle to show the torpedo room, bunks, control room, batteries and motor in order from bow to stern.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.5, loop: false, reversible: true },
  { id: 'dive', label: 'Dive', description: 'Water floods the ballast tanks, the sail planes tilt, the periscope comes down and the bow tips down as the boat goes under.', parts: ['part_ballast_water', 'part_sail_planes', 'part_periscope', 'part_ballast_tanks'], durationSec: 5, loop: false, reversible: true },
  { id: 'periscope', label: 'Raise the periscope', description: 'The periscope slides up out of the sail and turns all the way round to look at the horizon, then goes back down.', parts: ['part_periscope', 'part_sail'], durationSec: 5.4, loop: false, reversible: true },
  { id: 'propeller_spin', label: 'Propeller turns', description: 'The motor turns the shaft and the seven-bladed propeller drives the boat forwards.', parts: ['part_propeller', 'part_electric_motor'], durationSec: 2.4, loop: true, reversible: true },
];
