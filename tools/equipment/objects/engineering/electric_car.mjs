import { CAR, carActions, carBody, carClips } from '../../vehicle.mjs';

// Battery electric car, metres. The battery is a flat pack in the floor, and one motor drives the rear axle.
export const meta = {
  grade: '6-8',
  description: 'An electric car with the body cut away: a flat battery pack of cells in the floor, an inverter, an electric motor on the rear axle, a charging port and a cable. There is no engine, gearbox or exhaust. Plug in to charge the battery, and drive to see the motor turn the wheels.',
};

export async function build(b) {
  const { G } = b;
  const c = carBody(b, { color: '#2a63b8', name: 'ev_blue' });
  const body = c.bodyPivot;
  const alongX = { r: [0, 0, Math.PI / 2] };
  const alongZ = { r: [Math.PI / 2, 0, 0] };

  const pack = b.part('battery_pack', body, { label: 'Battery pack', info: 'Thousands of lithium-ion cells in one flat case under the floor. It is the biggest and heaviest part of the car, and keeping it low makes the car steady in corners.' });
  b.add(pack, G.rbox(2.3, 0.16, 1.4, 0.04), b.std('#2c2f35', { metal: 0.6, rough: 0.5, double: true, name: 'pack_case' }), { p: [-0.1, 0.34, 0] });
  const cells = [];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) cells.push(G.at(G.cyl(0.07, 0.07, 0.12, 10), { p: [-1.1 + i * 0.185, 0.35, -0.6 + j * 0.2] }));
  b.add(pack, G.merge(cells), b.std('#4fb4ff', { metal: 0.4, rough: 0.4, emissive: '#0d3a66', name: 'cells' }));
  const motor = b.group('pivot_motor', body, { p: [-CAR.WB / 2, 0.36, 0] });
  const mt = b.part('motor', motor, { label: 'Electric motor', info: 'A rotor spins inside a ring of coils. It gives its full push from a standstill and has just one moving part, so it needs hardly any servicing.' });
  b.add(mt, G.at(G.rcyl(0.17, 0.4, 0.04, 22), { r: [Math.PI / 2, 0, 0] }), b.std('#6c7077', { metal: 0.8, rough: 0.45, name: 'stator' }));
  b.add(mt, G.at(G.cyl(0.07, 0.07, 0.52, 12), { r: [Math.PI / 2, 0, 0] }), 'chrome');
  b.add(mt, G.at(G.torus(0.17, 0.02, 6, 20), { p: [0, 0, 0.2], r: [0, 0, 0] }), 'copper');
  const ax = b.part('rear_axle', body, { label: 'Axle and gear', info: 'A single reduction gear and a differential take the motor to the two rear wheels.' });
  b.add(ax, G.at(G.cyl(0.04, 0.04, 1.68, 10), { p: [-CAR.WB / 2, CAR.WR, 0], ...alongZ }), 'steel');
  b.add(ax, G.at(G.sphere(0.14, 12, 8), { p: [-CAR.WB / 2, CAR.WR + 0.0, 0] }), b.std('#6c7077', { metal: 0.8, rough: 0.45, name: 'diff' }));
  const inv = b.part('inverter', body, { label: 'Inverter', info: 'The battery gives direct current, the motor wants alternating current. The inverter switches thousands of times a second to make it, and so sets how fast the motor turns.' });
  b.add(inv, G.rbox(0.5, 0.18, 0.4, 0.04), b.std('#3a3d42', { metal: 0.7, rough: 0.5, name: 'inverter' }), { p: [-1.5, 0.58, 0.0] });
  b.add(inv, G.merge([-0.15, 0, 0.15].map((z) => G.at(G.box(0.4, 0.04, 0.02), { p: [-1.5, 0.69, z] }))), 'aluminium');
  const front = b.part('onboard_charger', body, { label: 'Charger and controller', info: 'Turns the mains supply into the right voltage for the battery, and watches the temperature of every cell.' });
  b.add(front, G.rbox(0.5, 0.2, 0.7, 0.04), b.std('#d9dde2', { metal: 0.6, rough: 0.4, name: 'charger' }), { p: [1.55, 0.6, 0] });
  const flap = b.moving('charge_flap', body, { at: [-2.0, 0.92, 0.76], label: 'Charge port flap', info: 'A small door that covers the charging socket.' });
  b.add(flap.part, G.rbox(0.18, 0.02, 0.2, 0.01), b.std('#2a63b8', { rough: 0.3, coat: 1, name: 'ev_blue' }), { p: [-1.95, 0.93, 0.87] });
  const port = b.part('charge_port', body, { label: 'Charge port', info: 'The socket where the charging plug connects.' });
  b.add(port, G.at(G.rcyl(0.07, 0.04, 0.01, 14), { ...alongZ, p: [-1.95, 0.88, 0.88] }), 'black');
  const cable = b.part('charge_cable', body, { label: 'Charging cable', info: 'A cable from a charging post to the car.' });
  b.add(cable, G.sweep([[-1.95, 0.88, 0.9], [-1.95, 0.8, 1.15], [-2.3, 0.3, 1.6], [-3.2, 0.2, 2.0], [-3.8, 0.4, 2.3]], 0.025, { seg: 24, radial: 6 }), 'black');
  b.add(cable, G.rbox(0.3, 0.5, 0.25, 0.04), b.std('#46a85a', { rough: 0.4, coat: 0.5, name: 'post' }), { p: [-3.9, 0.35, 2.35] });
  carClips(b, c, [{ node: motor, axis: 2, turns: 8 }]);
  b.clip('open_flap', [{ node: flap.pivot, rotate: [[0, [0, 0, 0]], [0.6, [0, 0, 1.2]]] }]);
}

const route = [[-3.8, 0.45, 2.3], [-3.2, 0.1, 2.0], [-2.3, 0.22, 1.6], [-1.95, 0.8, 1.15], [-1.95, 0.88, 0.9], [-1.5, 0.45, 0.4], [-0.5, 0.35, 0.2], [0.7, 0.35, 0], [-0.5, 0.35, -0.2], [-1.5, 0.45, 0.4]];

export const actions = [
  ...carActions({ drive: 'The car glides forward. The motor turns the rear axle, and the wheels roll with no engine noise.', driveParts: ['part_motor', 'part_rear_axle', 'part_wheel_fl', 'part_wheel_fr', 'part_wheel_rl', 'part_wheel_rr', 'part_battery_pack'] }),
  { id: 'open_flap', label: 'Open the charge flap', description: 'The small door on the rear wing swings open and shows the charging socket.', parts: ['part_charge_flap', 'part_charge_port'], durationSec: 0.6, loop: false, reversible: true },
  { id: 'charge', label: 'Plug in and charge', description: 'Dots flow from the charging post along the cable and the port into the battery pack, which glows as it fills.', parts: ['part_charge_cable', 'part_charge_port', 'part_battery_pack', 'part_onboard_charger'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_charge_cable', params: { path: route, speed: 0.2 } }, { id: 'glow_pulse', part: 'part_battery_pack' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the body shell and windows so the battery pack, motor, inverter and charger can be seen.', parts: ['part_body_shell', 'part_windows'], params: { shell: ['part_body_shell', 'part_windows'], axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
