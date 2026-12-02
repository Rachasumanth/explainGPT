import { CAR, carActions, carBody, carClips } from '../../vehicle.mjs';
import { ringOf, rod } from '../../mech.mjs';

// Petrol saloon car, metres. Front engine, gearbox, propeller shaft and rear axle make a rear-wheel-drive layout.
export const meta = {
  grade: '6-8',
  description: 'A petrol car with the body cut away to show how it works: engine and gearbox in front, a propeller shaft to the rear axle, a fuel tank and an exhaust with a muffler. Drive it and watch the shaft and the four wheels turn. Fuel burns in the engine, and the gearbox and axle turn that into motion at the wheels.',
};

export async function build(b) {
  const { G } = b;
  const c = carBody(b, { color: '#c4402f', name: 'car_red' });
  const body = c.bodyPivot;
  const alongX = { r: [0, 0, Math.PI / 2] };
  const engine = b.part('engine', body, { label: 'Engine', info: 'Fuel and air burn inside four cylinders. Each explosion pushes a piston down, and the pistons turn the crankshaft.' });
  b.add(engine, G.rbox(0.62, 0.38, 0.5, 0.06), b.std('#6c7077', { metal: 0.7, rough: 0.5, name: 'block' }), { p: [1.45, 0.56, 0] });
  b.add(engine, G.rbox(0.55, 0.12, 0.46, 0.04), b.std('#b8402f', { rough: 0.4, coat: 0.5, name: 'cover' }), { p: [1.45, 0.76, 0] });
  b.add(engine, G.merge([-0.2, -0.07, 0.07, 0.2].map((z) => G.at(G.cyl(0.035, 0.035, 0.06, 8), { p: [1.45, 0.84, z * 1.0] }))), 'black');
  b.add(engine, G.merge([0, 1, 2, 3].map((i) => rod([1.7 - i * 0.07 + 0.0, 0.7, 0.28], [1.9, 0.75 + (i % 2) * 0.05, 0.4], 0.03, 6))), 'steel');
  const battery = b.part('battery', body, { label: '12 volt battery', info: 'Starts the engine and runs the lights. The alternator on the engine recharges it while you drive.' });
  b.add(battery, G.rbox(0.24, 0.2, 0.16, 0.02), b.std('#2a2c30', { rough: 0.6, name: 'battery_case' }), { p: [1.9, 0.62, -0.5] });
  const gearbox = b.part('gearbox', body, { label: 'Gearbox', info: 'Gears let the engine run at a good speed whether you crawl or cruise. Low gear gives lots of force, high gear gives speed.' });
  b.add(gearbox, G.at(G.rcyl(0.17, 0.62, 0.05, 20), alongX), b.std('#8a8f97', { metal: 0.8, rough: 0.45, name: 'gearbox' }), { p: [0.9, 0.58, 0] });
  const shaft = b.group('pivot_driveshaft', body, { p: [0, 0.5, 0] });
  const ps = b.part('propeller_shaft', shaft, { label: 'Propeller shaft', info: 'A steel tube that carries the turning from the gearbox to the back axle. It spins several times faster than the wheels.' });
  b.add(ps, G.at(G.cyl(0.035, 0.035, 2.2, 10), alongX), 'steel', { p: [-0.35, 0, 0] });
  b.add(ps, G.merge([0.75, -1.45].map((x) => G.at(G.sphere(0.06, 8, 6), { p: [x, 0, 0] }))), 'iron');
  const axle = b.part('rear_axle', body, { label: 'Rear axle', info: 'A differential in the middle splits the turning between the two rear wheels, so they can go at different speeds round a corner.' });
  b.add(axle, G.at(G.cyl(0.04, 0.04, 1.68, 10), { p: [-CAR.WB / 2, CAR.WR, 0], r: [Math.PI / 2, 0, 0] }), 'steel');
  b.add(axle, G.at(G.sphere(0.17, 14, 10), { p: [-CAR.WB / 2, CAR.WR, 0], s: [1.1, 1, 1] }), b.std('#6c7077', { metal: 0.8, rough: 0.45, name: 'diff' }));
  const tank = b.part('fuel_tank', body, { label: 'Fuel tank', info: 'A plastic tank over the rear axle that holds about 50 litres of petrol. A pump sends it forward to the engine.' });
  b.add(tank, G.rbox(0.9, 0.2, 1.1, 0.06), b.std('#3a3d42', { rough: 0.7, name: 'tank' }), { p: [-1.5, 0.52, 0] });
  b.add(tank, G.sweep([[-1.6, 0.6, 0.55], [-1.85, 0.8, 0.88], [-1.95, 1.0, 0.89]], 0.025, { seg: 8, radial: 6 }), 'steel');
  const exh = b.part('exhaust', body, { label: 'Exhaust', info: 'Pipes lead the burnt gas away from the engine. A catalytic converter cleans most of the poisons out of it, and a muffler makes it quieter.' });
  b.add(exh, G.sweep([[1.4, 0.55, -0.22], [1.0, 0.45, -0.3], [-0.5, 0.42, -0.34], [-1.4, 0.43, -0.34], [-2.1, 0.42, -0.34]], 0.04, { seg: 24, radial: 8 }), b.std('#7b6a58', { metal: 0.9, rough: 0.5, name: 'exhaust' }));
  b.add(exh, G.at(G.rcyl(0.11, 0.55, 0.04, 16), { ...alongX, p: [-1.8, 0.42, -0.34] }), 'steel');
  b.add(exh, G.at(G.rcyl(0.07, 0.3, 0.03, 14), { ...alongX, p: [0.35, 0.46, -0.32] }), b.std('#b8bec6', { metal: 1, rough: 0.35, name: 'cat' }));
  carClips(b, c, [{ node: shaft, axis: 0, turns: 12 }]);
}

export const actions = [
  ...carActions({ drive: 'The car rolls forward. The propeller shaft spins fast, the rear axle turns the back wheels, and the front wheels roll along.', driveParts: ['part_propeller_shaft', 'part_rear_axle', 'part_wheel_fl', 'part_wheel_fr', 'part_wheel_rl', 'part_wheel_rr', 'part_engine'] }),
  { id: 'exhaust_gas', label: 'Show exhaust', description: 'Hot burnt gas leaves the exhaust pipe at the back.', parts: ['part_exhaust'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_exhaust', params: { scale: 0.25 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the body shell and windows so the engine, shaft, axle, tank and exhaust underneath can be seen.', parts: ['part_body_shell', 'part_windows'], params: { shell: ['part_body_shell', 'part_windows'], axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
