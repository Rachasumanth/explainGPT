import { spin, ringOf } from '../../mech.mjs';

// Multi-stage steam turbine, one unit is a centimetre. The shaft lies along X. The upper half of the casing is a
// separate lid that lifts off, and the rotor wheels carry real blade rings.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A multi-stage steam turbine: steam enters at the top, passes through fixed nozzle rings and rotor wheels of curved blades that grow larger at each stage, and leaves through the wide exhaust. Lift the casing lid to see the rotor.',
};

const Y0 = 22;
const WHEELS = [-18, -9, 0, 9, 18];
const T = 2;
const alongX = { r: [0, 0, Math.PI / 2] };
const casingMat = (b, c) => b.std(c, { metal: 0.6, rough: 0.5, coat: 0.3, double: true, name: 'casing' });

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const frame = b.part('base_frame', root, { label: 'Base frame', info: 'A heavy steel frame that holds the casing and the bearings in line.', fixed: true });
  b.add(frame, G.rbox(86, 4, 36, 1), 'iron', { p: [0, 2, 0] });
  b.add(frame, G.merge([-26, 26].map((x) => G.at(G.rbox(14, 8, 30, 1), { p: [x, 8, 0] }))), b.std('#4b5563', { metal: 0.6, rough: 0.6, name: 'cast' }));
  const casing = (upper) => {
    const prof = [[10, -33], [14, -31], [15.5, -28], [15.5, 28], [17, 30], [22, 32], [22, 35]];
    return G.at(G.profile(prof.map(([r, x]) => [r, x]), { seg: 40, smooth: 2, phiStart: upper ? 0 : Math.PI, phiLen: Math.PI }), alongX);
  };
  const lower = b.part('casing_lower', root, { label: 'Lower casing', info: 'The lower half of the steel casing. It holds the stationary rings and carries the rotor bearings.' });
  b.add(lower, casing(false), casingMat(b, '#6b7280'), { p: [0, Y0, 0] });
  b.add(lower, G.rbox(66, 2, 6, 0.5), 'steel', { p: [0, Y0 - 1, 17.5 - 1.5] });
  b.add(lower, G.rbox(66, 2, 6, 0.5), 'steel', { p: [0, Y0 - 1, -17.5 + 1.5] });

  const lid = b.moving('casing_upper', root, { at: [0, Y0, 0], label: 'Casing lid', info: 'The upper half of the casing is bolted to the lower half along the split line. Lifting it by crane is how engineers inspect the rotor.' });
  b.add(lid.part, casing(true), casingMat(b, '#7b8392'), { p: [0, Y0, 0] });
  b.add(lid.part, G.merge([17.5, -17.5].map((z) => G.at(G.rbox(66, 2, 6, 0.5), { p: [0, Y0 + 1, z * 0.86] }))), 'steel');
  b.add(lid.part, G.merge([-28, -18, -8, 2, 12, 22, 30].flatMap((x) => [-15, 15].map((z) => G.at(G.cyl(0.7, 0.7, 0.9, 6), { p: [x, Y0 + 2.3, z] })))), 'iron');

  const inlet = b.part('steam_inlet', lid.part, { label: 'Steam inlet', info: 'High-pressure steam from the boiler arrives here. A control valve sets how much goes in, which sets the power.' });
  b.add(inlet, G.rcyl(5, 8, 0.8, 22), 'iron', { p: [-24, Y0 + 18.5, 0] });
  b.add(inlet, G.rcyl(7.4, 1.6, 0.4, 24), 'steel', { p: [-24, Y0 + 23, 0] });
  b.add(inlet, G.merge([ringOf(8, (a) => G.at(G.cyl(0.6, 0.6, 1, 6), { p: [-24 + Math.cos(a) * 6.2, Y0 + 24, Math.sin(a) * 6.2] }))]), 'steel');
  b.add(inlet, G.rcyl(3, 7, 0.5, 18), 'brass', { p: [-24, Y0 + 12.5, 0] });

  const valve = b.part('control_valve', root, { label: 'Control valve', info: 'Opens and closes to let more or less steam in. A governor works it to keep the speed steady.' });
  b.add(valve, G.sweep([[-24, Y0 + 24, 0], [-24, Y0 + 34, 0], [-30, Y0 + 38, 0], [-42, Y0 + 38, 0]], 3.2, { seg: 24, radial: 16 }), b.std('#c0703f', { metal: 1, rough: 0.35, name: 'steam_line' }));
  b.add(valve, G.rcyl(5, 6, 0.8, 20), b.std('#d6453d', { rough: 0.4, coat: 0.5, name: 'valve_body' }), { p: [-24, Y0 + 32, 0] });
  b.add(valve, G.cyl(0.8, 0.8, 7, 10), 'chrome', { p: [-24, Y0 + 39, 0] });
  b.add(valve, G.torus(3.4, 0.7, 8, 20), 'plastic:#d6453d', { p: [-24, Y0 + 43, 0], r: [Math.PI / 2, 0, 0] });

  const exh = b.part('exhaust', root, { label: 'Exhaust', info: 'The big opening at the low-pressure end. The steam is cool and spread out here, and it goes to the condenser to be turned back into water.' });
  b.add(exh, G.sweep([[26, Y0 - 12, 0], [26, 9, 0], [26, 6, 0]], 9, { seg: 6, radial: 24 }), casingMat(b, '#6b7280'));
  b.add(exh, G.rcyl(11, 1.6, 0.4, 28), 'steel', { p: [26, 7.4, 0] });

  const vanes = b.part('stationary_vanes', root, { label: 'Nozzle rings', info: 'Fixed rings of curved vanes between the rotor wheels. They turn the steam and speed it up before it hits the next set of moving blades.' });
  const rot = b.group('pivot_rotor', root, { p: [0, Y0, 0] });
  const shaft = b.part('shaft', rot, { label: 'Shaft', info: 'A forged steel shaft. The wheels are fixed to it, and its far end drives a generator.' });
  b.add(shaft, G.at(G.cyl(2.4, 2.4, 84, 18), alongX), 'chrome', { p: [0, 0, 0] });
  b.add(shaft, G.at(G.rcyl(7, 3, 0.5, 28), alongX), 'iron', { p: [40, 0, 0] });
  b.add(shaft, G.merge([-38, 38].map((x) => G.at(G.rcyl(3.4, 4, 0.4, 20), { p: [x, 0, 0], ...alongX }))), 'brass');
  const wheels = b.part('rotor_wheels', rot, { label: 'Rotor wheels', info: 'Discs on the shaft, each carrying a ring of blades. The wheels get larger from the steam end to the exhaust end because the steam expands.' });
  const blades = b.part('rotor_blades', rot, { label: 'Rotor blades', info: 'Hundreds of curved blades. Steam changes direction as it passes over them, and the push of that change turns the rotor.' });
  WHEELS.forEach((x, i) => {
    const r0 = 6 + i * 1.5;
    b.add(wheels, G.at(G.profile([[2.4, -1.4], [4, -1.2], [r0, -0.6], [r0 + 0.4, -0.5], [r0 + 0.4, 0.5], [r0, 0.6], [4, 1.2], [2.4, 1.4]], { seg: 36 }), alongX), 'steel', { p: [x, 0, 0] });
    const len = 2.4 + i * 0.6;
    const n = 30 + i * 4;
    b.add(blades, ringOf(n, (a) => G.at(G.box(1.0, len, 0.35), { p: [0, Math.cos(a) * (r0 + len / 2), Math.sin(a) * (r0 + len / 2)], r: [a, 0, 0.0] })), b.std('#b9c0c8', { metal: 1, rough: 0.3, name: 'blade' }), { p: [x, 0, 0], r: [0, 0, 0] });
    b.add(blades, G.at(G.profile([[r0 + len, -0.6], [r0 + len + 0.35, -0.6], [r0 + len + 0.35, 0.6], [r0 + len, 0.6]], { seg: 40 }), alongX), 'steel', { p: [x, 0, 0] });
    if (i < WHEELS.length - 1) {
      const vx = x + 4.5;
      const rr = r0 + 0.8;
      b.add(vanes, G.at(G.profile([[3.2, -0.7], [r0 + 1, -0.7], [r0 + 1, 0.7], [3.2, 0.7]], { seg: 36 }), alongX), 'iron', { p: [vx, Y0, 0] });
      b.add(vanes, ringOf(26, (a) => G.at(G.box(0.9, 3, 0.3), { p: [0, Math.cos(a) * (rr + 1.8), Math.sin(a) * (rr + 1.8)], r: [a, 0, 0] })), 'brass', { p: [vx, Y0, 0] });
    }
  });

  const brg = b.part('bearings', root, { label: 'Bearings', info: 'Oil-fed bearings at each end hold the shaft. A film of oil keeps the metal surfaces apart.', fixed: true });
  for (const x of [-38, 38]) { b.add(brg, G.rbox(8, 12, 14, 1), 'iron', { p: [x, 12, 0] }); b.add(brg, G.at(G.rcyl(4.3, 6, 0.4, 20), alongX), 'brass', { p: [x, Y0, 0] }); }

  b.clip('spin', [{ node: rot, rotate: spin(T, 0, 1, -1, 12) }]);
  b.clip('open_casing', [{ node: lid.pivot, move: [[0, [0, 0, 0]], [2, [0, 26, 0]]], rotate: [[0, [0, 0, 0]], [2, [0.1, 0, 0]]] }]);
}

const shell = ['part_casing_lower', 'part_casing_upper'];

export const actions = [
  { id: 'spin', label: 'Spin rotor', description: 'Steam drives the wheels and the rotor spins at high speed.', parts: ['part_shaft', 'part_rotor_wheels', 'part_rotor_blades'], durationSec: T, loop: true, reversible: true },
  { id: 'steam_flow', label: 'Show steam', description: 'Steam rushes in at the top and leaves, cooler and spread out, at the exhaust.', parts: ['part_steam_inlet', 'part_exhaust', 'part_control_valve'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_steam_inlet', params: { scale: 0.7 } }, { id: 'vapor_plume', part: 'part_exhaust', params: { scale: 1.1 } }] },
  { id: 'open_casing', label: 'Lift the lid', description: 'The upper half of the casing is lifted off so the rotor, wheels and blade rings can be seen.', parts: ['part_casing_upper', 'part_steam_inlet'], durationSec: 2, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices both halves of the casing open from the front.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
