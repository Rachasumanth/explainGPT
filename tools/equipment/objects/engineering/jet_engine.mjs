import { ringOf, spin } from '../../mech.mjs';

// High-bypass turbofan on a test stand, metres. The axis runs along X, air enters at -X. Two shafts turn at different
// speeds: the low pressure shaft carries the fan, the high pressure shaft carries the compressor.
export const meta = {
  grade: '9-12',
  description: 'A turbofan jet engine on a test stand: a big fan, a bypass duct, a core with compressor, combustion chamber and turbines, and a tail cone. Cut the cowl open and run it to see air squeezed, burned with fuel and blown out of the back.',
};

const Y0 = 2.0;
const T = 3;
const alongX = { r: [0, 0, Math.PI / 2] };
const lathe = (G, pts, o = {}) => G.at(G.profile(pts.map(([r, x]) => [r, x]), { seg: 48, smooth: 3, ...o }), alongX);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const cowl = b.std('#d9dde2', { metal: 0.5, rough: 0.35, coat: 0.5, double: true, name: 'cowl' });

  const stand = b.part('test_stand', root, { label: 'Test stand', info: 'A steel frame that holds the engine at working height for tests.', fixed: true });
  b.add(stand, G.rbox(6.4, 0.2, 2.6, 0.05), 'iron', { p: [0.1, 0.1, 0] });
  b.add(stand, G.merge([-0.8, 1.2].flatMap((x) => [-0.8, 0.8].map((z) => G.at(G.rbox(0.18, 0.4, 0.18, 0.04), { p: [x, 0.32, z] }))).concat([G.at(G.rbox(2.4, 0.12, 1.9, 0.04), { p: [0.2, 0.5, 0] })])), b.std('#b8402f', { rough: 0.5, coat: 0.4, name: 'stand_paint' }));
  const pylon = b.part('pylon', root, { label: 'Pylon', info: 'The strut that attaches the engine to the wing of an aircraft. Fuel, power and control lines run inside it.', fixed: true });
  b.add(pylon, G.extrudeB([[-0.9, 0], [1.7, 0], [1.2, 1.0], [-0.4, 1.1]], 0.2, { bevel: 0.04 }), cowl, { p: [0.0, Y0 + 1.2, 0] });

  const nac = b.part('nacelle', root, { label: 'Nacelle', info: 'The outer cowl. It guides air into the fan, forms the outside of the bypass duct and keeps noise in.' });
  b.add(nac, lathe(G, [[1.12, -2.15], [1.22, -2.0], [1.33, -1.75], [1.4, -1.2], [1.4, 0.3], [1.28, 1.2], [1.0, 1.9], [0.82, 2.15]]), cowl, { p: [0, Y0, 0] });
  b.add(nac, G.at(G.profile([[1.02, 0], [1.1, 0.05], [1.18, 0], [1.1, -0.05], [1.02, 0]], { seg: 48 }), alongX), 'steel', { p: [-2.14, Y0, 0] });
  const core = b.part('core_cowl', root, { label: 'Core cowl', info: 'The casing round the hot core. Air that goes round outside it never burns, but it makes most of the thrust.' });
  b.add(core, lathe(G, [[0.38, -0.95], [0.52, -0.8], [0.6, -0.5], [0.6, 0.6], [0.52, 1.3], [0.42, 1.9]]), b.std('#b8bec6', { metal: 0.6, rough: 0.4, double: true, name: 'core_cowl' }), { p: [0, Y0, 0] });
  const nozzle = b.part('exhaust_cone', root, { label: 'Exhaust cone', info: 'A tail cone that shapes the hot gas leaving the turbines so it flows out smoothly.' });
  b.add(nozzle, lathe(G, [[0, 2.55], [0.12, 2.35], [0.26, 2.05], [0.36, 1.75], [0.4, 1.55]]), b.std('#555b63', { metal: 0.8, rough: 0.5, name: 'hot_metal' }), { p: [0, Y0, 0] });
  b.add(nozzle, G.merge([0, 1, 2, 3].map((i) => G.at(G.rbox(1.0, 0.04, 0.05, 0.01), { p: [0.1, 0.0, 0], r: [(i / 4) * Math.PI * 2, 0, 0] }))), 'steel', { p: [1.9, Y0, 0] });

  const stators = b.part('stators', root, { label: 'Stators', info: 'Fixed vanes between the rotating rings. They straighten the air so each rotor ring can squeeze it a little more.' });
  const bypassVanes = ringOf(30, (a) => G.at(G.box(0.05, 0.62, 0.05), { p: [0, Math.cos(a) * 0.95, Math.sin(a) * 0.95], r: [a, 0, 0] }));
  b.add(stators, bypassVanes, 'aluminium', { p: [-0.7, Y0, 0] });
  for (const [i, x] of [-0.7, -0.52, -0.36, -0.2, -0.04, 0.12].entries()) {
    const r = 0.36 - i * 0.02;
    b.add(stators, ringOf(24, (a) => G.at(G.box(0.03, 0.14, 0.03), { p: [0, Math.cos(a) * (r + 0.1), Math.sin(a) * (r + 0.1)], r: [a, 0, 0] })), 'steel', { p: [x + 0.07, Y0, 0] });
  }

  // low pressure shaft: fan, low pressure compressor, low pressure turbine
  const lp = b.group('pivot_lp', root, { p: [0, Y0, 0] });
  const fan = b.part('fan', lp, { label: 'Fan', info: 'Twenty-two wide blades at the front. They push a huge amount of air back, and most of it goes round the core. The fan makes about three quarters of the thrust.' });
  b.add(fan, G.at(G.profile([[0, -2.0], [0.13, -1.93], [0.26, -1.78], [0.33, -1.58], [0.36, -1.42]], { seg: 32, smooth: 3 }), alongX), 'white');
  b.add(fan, G.at(G.profile([[0, -2.0], [0.13, -1.93], [0.26, -1.78], [0.33, -1.58], [0.36, -1.42]], { seg: 32, smooth: 3 }), alongX), 'white');
  b.add(fan, ringOf(22, (a) => G.at(G.rbox(0.1, 0.9, 0.34, 0.03), { p: [0, Math.cos(a) * 0.77, Math.sin(a) * 0.77], r: [a, 0.35, 0.0] })), b.std('#c9ced4', { metal: 1, rough: 0.28, name: 'fan_blade' }), { p: [-1.45, 0, 0] });
  b.add(fan, G.at(G.profile([[0.36, -0.15], [0.42, -0.1], [0.42, 0.1], [0.36, 0.15]], { seg: 32 }), alongX), 'steel', { p: [-1.45, 0, 0] });
  const lpc = b.part('low_pressure_compressor', lp, { label: 'Low pressure compressor', info: 'The first small rings of blades behind the fan squeeze the air that enters the core.' });
  for (const [i, x] of [-1.15, -1.0, -0.85].entries()) b.add(lpc, ringOf(26, (a) => G.at(G.box(0.025, 0.14, 0.06), { p: [0, Math.cos(a) * (0.44 + i * 0.0), Math.sin(a) * 0.44], r: [a, 0.3, 0] })), 'aluminium', { p: [x, 0, 0] });
  const lpt = b.part('low_pressure_turbine', lp, { label: 'Low pressure turbine', info: 'Three rings of blades at the back. The hot gas spins them, and a long shaft carries that turning force forward to the fan.' });
  for (const [i, x] of [1.3, 1.46, 1.62].entries()) b.add(lpt, ringOf(32, (a) => G.at(G.box(0.025, 0.16, 0.06), { p: [0, Math.cos(a) * (0.3 + i * 0.015), Math.sin(a) * (0.3 + i * 0.015)], r: [a, -0.3, 0] })), b.std('#7a5d4a', { metal: 1, rough: 0.5, name: 'turbine_alloy' }), { p: [x, 0, 0] });
  const shaft = b.part('shaft', lp, { label: 'Shafts', info: 'Two shafts, one inside the other, turn at different speeds. The inner one joins the fan to the low pressure turbine.' });
  b.add(shaft, G.at(G.cyl(0.07, 0.07, 3.9, 14), alongX), 'chrome', { p: [0.1, 0, 0] });
  b.add(shaft, G.at(G.cyl(0.14, 0.14, 1.9, 14), alongX), 'steel', { p: [0.1, 0, 0] });
  b.add(shaft, G.merge([0.2, 0.6, 1.0, 1.2, 1.4, 1.65, -0.4, -0.1].map((x) => G.at(G.rcyl(0.17, 0.05, 0.015, 14), { p: [x, 0, 0], ...alongX }))), 'steel');

  // high pressure shaft: high pressure compressor and turbine
  const hp = b.group('pivot_hp', root, { p: [0, Y0, 0] });
  const hpc = b.part('high_pressure_compressor', hp, { label: 'High pressure compressor', info: 'Seven rings of small blades squeeze the air to about thirty times atmospheric pressure. The rings get smaller as the air gets thinner.' });
  for (let i = 0; i < 7; i++) {
    const r = 0.37 - i * 0.02;
    b.add(hpc, ringOf(30, (a) => G.at(G.box(0.025, 0.13, 0.05), { p: [0, Math.cos(a) * (r + 0.05), Math.sin(a) * (r + 0.05)], r: [a, 0.35, 0] })), 'steel', { p: [-0.65 + i * 0.16 + 0.0, 0, 0] });
    b.add(hpc, G.at(G.profile([[0.13, -0.02], [r - 0.02, -0.02], [r - 0.02, 0.02], [0.13, 0.02]], { seg: 24 }), alongX), 'aluminium', { p: [-0.65 + i * 0.16, 0, 0] });
  }
  const hpt = b.part('high_pressure_turbine', hp, { label: 'High pressure turbine', info: 'Two rings of blades right behind the flame. They take the heat of the gas at over 1,200 degrees, and they drive the compressor.' });
  for (const [i, x] of [1.0, 1.14].entries()) b.add(hpt, ringOf(28, (a) => G.at(G.box(0.025, 0.14, 0.06), { p: [0, Math.cos(a) * (0.35 + i * 0.01), Math.sin(a) * 0.35], r: [a, -0.3, 0] })), b.std('#8a5a3a', { metal: 1, rough: 0.45, name: 'hot_alloy' }), { p: [x, 0, 0] });
  b.add(hpt, G.at(G.cyl(0.14, 0.14, 0.6, 14), alongX), 'steel', { p: [1.07, 0, 0] });

  // combustor
  const comb = b.part('combustor', root, { label: 'Combustion chamber', info: 'A ring-shaped chamber. Fuel is sprayed in and burned in the compressed air, and the gas leaves much hotter and expanding.' });
  b.add(comb, G.at(G.profile([[0.28, 0.5], [0.4, 0.55], [0.46, 0.7], [0.46, 0.9], [0.42, 1.0], [0.3, 1.05], [0.26, 0.9], [0.26, 0.7], [0.28, 0.5]], { seg: 48, smooth: 2 }), alongX), b.std('#c9a24a', { metal: 0.8, rough: 0.4, alpha: 0.5, double: true, name: 'liner' }), { p: [0, Y0, 0] });
  b.add(comb, ringOf(14, (a) => G.at(G.cyl(0.015, 0.03, 0.12, 8), { p: [0, Math.cos(a) * 0.36, Math.sin(a) * 0.36], r: [a, 0, Math.PI / 2] })), 'brass', { p: [0.52, Y0, 0] });
  const flameGroup = b.group('pivot_flame', comb, { p: [0.78, Y0, 0], s: [0.001, 0.001, 0.001] });
  const fl = b.part('flame', flameGroup, { label: 'Flame', info: 'Burning fuel and air. The glow fills the chamber while the engine runs.' });
  b.add(fl, G.at(G.profile([[0.33, -0.2], [0.42, -0.1], [0.43, 0.1], [0.36, 0.25], [0.28, 0.12], [0.28, -0.1], [0.33, -0.2]], { seg: 40, smooth: 2 }), alongX), b.std('#ffb347', { emissive: '#ff6a1a', alpha: 0.85, rough: 1, double: true, name: 'flame' }));

  b.clip('run', [{ node: lp, rotate: spin(T, 0, 1, -1, 12) }, { node: hp, rotate: spin(T, 0, 1.5, -1, 12) }]);
  b.clip('ignite', [{ node: flameGroup, scale: [[0, [0.001, 0.001, 0.001]], [1, [1, 1, 1]]] }]);
}

const shell = ['part_nacelle', 'part_core_cowl', 'part_pylon'];
const m = (p) => p;
const coreAir = [[-2.1, 2.0, 0], [-1.3, 2.0, 0], [-0.4, 2.0, 0], [0.5, 2.0, 0], [0.9, 2.0, 0.1], [1.5, 2.0, 0], [2.6, 2.0, 0]].map(m);
const bypassAir = [[-2.1, 3.2, 0], [-1.3, 3.2, 0], [0.4, 3.18, 0], [1.4, 3.05, 0], [2.4, 2.9, 0]].map(m);

export const actions = [
  { id: 'run', label: 'Run engine', description: 'The fan and the compressor turn at different speeds, driven by two turbines at the back.', parts: ['part_fan', 'part_low_pressure_compressor', 'part_high_pressure_compressor', 'part_low_pressure_turbine', 'part_high_pressure_turbine', 'part_shaft'], durationSec: T, loop: true, reversible: true },
  { id: 'ignite', label: 'Light the combustor', description: 'Fuel sprays into the chamber and burns. The chamber glows and the engine makes its power.', parts: ['part_combustor', 'part_flame'], durationSec: 1, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'flame_flicker', part: 'part_flame', params: { scale: 0.6 } }] },
  { id: 'airflow', label: 'Show airflow', description: 'Air enters at the front. Most of it goes round the core through the bypass duct, and the rest goes through the compressor, combustor and turbines.', parts: ['part_nacelle', 'part_fan', 'part_core_cowl'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_fan', params: { path: coreAir, speed: 0.25 } }, { id: 'electron_flow', part: 'part_nacelle', params: { path: bypassAir, speed: 0.3 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the nacelle, core cowl and pylon so the fan, compressor, combustor and turbines are visible.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
