import { spin, ringOf } from '../../mech.mjs';

// Brushed DC motor, one unit is a centimetre. The shaft lies along X. The rotor, commutator and shaft turn together.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A brushed DC motor: two curved magnets, a three-pole armature with copper windings, a split-ring commutator, carbon brushes and an output shaft. Cut it open and run it to see the rotor turn.',
};

const YM = 6.2;
const R = 4.2;
const SPEED = 1.2;
const alongX = { r: [0, 0, Math.PI / 2] };
const yz = (G, outline, depth, o) => G.at(G.extrudeB(outline.map(([y, z]) => [-z, y]), depth, o), { r: [0, Math.PI / 2, 0] });
const arcOf = (G, r0, r1, x0, x1, centre, half) => G.at(G.profile([[r0, x0], [r1, x0], [r1, x1], [r0, x1], [r0, x0 + 1e-4]], { seg: 24, phiStart: centre - half, phiLen: half * 2 }), alongX);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Mounting base', info: 'A plate with two feet that the housing is clamped to.', fixed: true });
  b.add(base, G.rbox(13, 1, 7, 0.4), 'iron', { p: [0, 0.5, 0] });
  b.add(base, G.merge([-3.2, 3.2].map((x) => G.at(G.rbox(2.2, 3.4, 6, 0.5), { p: [x, 2.6, 0] }))), 'iron');
  b.add(base, G.merge([-5.4, 5.4].flatMap((x) => [-2.4, 2.4].map((z) => G.at(G.cyl(0.35, 0.35, 0.3, 6), { p: [x, 1.1, z] })))), 'steel');

  const housing = b.part('housing', root, { label: 'Housing', info: 'A steel can that holds the magnets and closes the magnetic circuit. It also protects the rotor.' });
  b.add(housing, G.at(G.profile([[R, -4.4], [R, 4.4]], { seg: 40 }), alongX), b.std('#4b5563', { metal: 0.7, rough: 0.45, coat: 0.3, double: true, name: 'can' }), { p: [0, YM, 0] });
  b.add(housing, G.merge([-3.6, 0, 3.6].map((x) => G.at(G.rcyl(R + 0.15, 0.4, 0.1, 40), { p: [x, 0, 0], ...alongX }))), 'steel', { p: [0, YM, 0] });
  const caps = b.part('end_caps', root, { label: 'End caps', info: 'Plates at both ends that hold the bearings the shaft turns in.' });
  for (const s of [-1, 1]) {
    b.add(caps, G.at(G.rcyl(R + 0.1, 1, 0.3, 40), alongX), b.std('#2c2e32', { metal: 0.6, rough: 0.5, name: 'cap' }), { p: [s * 4.9, YM, 0] });
    b.add(caps, G.at(G.rcyl(1.2, 0.9, 0.2, 20), alongX), 'brass', { p: [s * 5.8, YM, 0] });
  }
  b.add(caps, ringOf(4, (a) => G.at(G.cyl(0.3, 0.3, 0.3, 6), { p: [5.5, YM + Math.cos(a + 0.785) * 3.4, Math.sin(a + 0.785) * 3.4], ...alongX })), 'steel');

  const mags = b.part('magnets', root, { label: 'Magnets', info: 'Two curved permanent magnets, north on one side and south on the other. Between them is a steady magnetic field the rotor sits in.' });
  b.add(mags, arcOf(G, 3.3, 3.95, -3.6, 3.6, Math.PI / 2, 0.95), b.std('#d6453d', { rough: 0.4, coat: 0.4, double: true, name: 'north' }), { p: [0, YM, 0] });
  b.add(mags, arcOf(G, 3.3, 3.95, -3.6, 3.6, -Math.PI / 2, 0.95), b.std('#3b73d1', { rough: 0.4, coat: 0.4, double: true, name: 'south' }), { p: [0, YM, 0] });
  b.add(mags, G.text('N', { size: 1.1, depth: 0.1, weight: 0.18 }), 'white', { p: [0, YM + 3.9, 1.1], r: [-Math.PI / 2 + 0.02, 0, 0] });
  b.add(mags, G.text('S', { size: 1.1, depth: 0.1, weight: 0.18 }), 'white', { p: [0, YM - 3.9, 1.1], r: [Math.PI / 2 - 0.02, Math.PI, 0] });

  // Rotor: everything inside one pivot on the shaft axis
  const rot = b.group('pivot_rotor', root, { p: [0, YM, 0] });
  const sh = b.part('shaft', rot, { label: 'Shaft', info: 'A steel rod that carries the rotor and delivers the turning force outside the motor.' });
  b.add(sh, G.at(G.cyl(0.5, 0.5, 15.5, 14), alongX), 'chrome', { p: [0.5, 0, 0] });
  b.add(sh, G.at(G.rcyl(1.4, 0.8, 0.2, 20), alongX), 'brass', { p: [6.8, 0, 0] });
  b.add(sh, G.box(0.3, 0.3, 0.6), 'black', { p: [7.4, 0.3, 0] });
  const arm = b.part('armature', rot, { label: 'Armature', info: 'A stack of thin iron plates with three poles. Copper wire is wound round each pole, and current in the wire makes it a magnet that the fixed magnets push and pull.' });
  const lobes = [];
  const star = [];
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * Math.PI * 2 + Math.PI / 2;
    for (const [da, rr] of [[-0.62, 1.5], [-0.44, 3.1], [-0.2, 3.1], [0.2, 3.1], [0.44, 3.1], [0.62, 1.5]]) star.push([Math.cos(a0 + da) * rr, Math.sin(a0 + da) * rr]);
  }
  b.add(arm, yz(G, star.reverse().map(([y, z]) => [y, z]), 5, { bevel: 0.2 }), b.std('#9aa1a9', { metal: 1, rough: 0.4, name: 'laminations' }), { p: [-0.6, 0, 0] });
  const wind = b.part('windings', rot, { label: 'Copper windings', info: 'Enamelled copper wire wound round each pole. Current through it turns each pole into an electromagnet.' });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    b.add(wind, G.at(G.rbox(5.6, 1.7, 1.9, 0.6), { p: [-0.6, Math.sin(a) * 2.2, Math.cos(a) * 2.2], r: [-a + Math.PI / 2, 0, 0] }), 'copper');
  }
  const com = b.part('commutator', rot, { label: 'Commutator', info: 'A copper ring split into three segments. As the rotor turns, the brushes reverse the current in each winding at the right moment, so the push always goes the same way round.' });
  for (let i = 0; i < 3; i++) b.add(com, arcOf(G, 0.5, 1.45, 2.4, 3.9, (i / 3) * Math.PI * 2 + 0.2, 0.9), 'copper', {});
  b.add(com, G.at(G.cyl(1.1, 1.1, 1.3, 16), alongX), b.std('#1b1c1f', { rough: 0.6, name: 'insulator' }), { p: [3.15, 0, 0] });

  const br = b.part('brushes', root, { label: 'Brushes', info: 'Two blocks of carbon pressed by springs against the commutator. They pass current from the fixed wires to the spinning rotor.' });
  for (const s of [-1, 1]) {
    b.add(br, G.rbox(1.5, 1.5, 1.6, 0.25), b.std('#1b1c1f', { rough: 0.8, name: 'carbon' }), { p: [3.15, YM + s * 2.2, 0] });
    b.add(br, G.at(G.cyl(0.55, 0.55, 1, 10), { p: [3.15, YM + s * 3.3, 0] }), 'brass');
    b.add(br, G.sweep(Array.from({ length: 24 }, (_, k) => { const t = k / 23; return [3.15 + Math.cos(t * 5 * Math.PI * 2) * 0.55, YM + s * (3.6 + t * 0.2), Math.sin(t * 5 * Math.PI * 2) * 0.55]; }), 0.07, { seg: 40, radial: 4 }), 'steel');
  }

  const term = b.part('terminals', root, { label: 'Terminals', info: 'Two screw terminals where the battery wires connect. Red is positive and black is negative.' });
  for (const [s, c] of [[-1, 'red'], [1, 'black']]) {
    b.add(term, G.rcyl(0.7, 0.8, 0.2, 14), 'brass', { p: [-1.5 + (s + 1) * 1.5, YM + R + 0.35, 1.3 * s] });
    b.add(term, G.sweep([[-1.5 + (s + 1) * 1.5, YM + R + 0.6, 1.3 * s], [-1.5 + (s + 1) * 1.5, YM + R + 2.2, 1.3 * s], [-3.5 + (s + 1) * 3.5, YM + R + 3, 3 * s], [-5 + (s + 1) * 5, YM + R + 1.2, 4 * s]], 0.22, { seg: 20, radial: 6 }), b.std(c === 'red' ? '#d6453d' : '#1b1c1f', { rough: 0.6, name: 'wire_' + c }));
  }

  b.clip('spin', [{ node: rot, rotate: spin(SPEED * 3, 0, 3, 1, 36) }]);
  b.clip('reverse_spin', [{ node: rot, rotate: spin(SPEED * 3, 0, 3, -1, 36) }]);
}

const shell = ['part_housing', 'part_end_caps'];
// Route of the current in centimetres: plus terminal, top brush, commutator, a winding, bottom brush, out to the minus terminal.
const route = [[-1.5, 10.75, -1.3], [3.15, 10.2, 0], [3.15, 8.4, 0], [3.15, 6.6, 1.0], [-0.6, 6.2, 2.7], [-0.6, 6.2, -2.7], [3.15, 5.8, -1.0], [3.15, 4.0, 0], [3.15, 2.2, 0], [6.5, 2.2, 3.4], [6.5, 11.4, 3.4], [1.5, 10.75, 1.3]].map((p) => p.map((v) => v / 100));

export const actions = [
  { id: 'spin', label: 'Run motor', description: 'Current flows through the windings and the rotor turns steadily.', parts: ['part_shaft', 'part_armature', 'part_windings', 'part_commutator'], durationSec: 3.6, loop: true, reversible: true },
  { id: 'reverse_spin', label: 'Reverse direction', description: 'Swapping the battery wires reverses the current, and the motor turns the other way.', parts: ['part_terminals', 'part_shaft', 'part_armature'], durationSec: 3.6, loop: true, reversible: true },
  { id: 'current_flow', label: 'Show current', description: 'Dots run from the positive terminal through a brush, the commutator and the windings, and back out of the other brush.', parts: ['part_terminals', 'part_brushes', 'part_windings'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_windings', params: { path: route, speed: 0.3 } }] },
  { id: 'field', label: 'Show magnetic field', description: 'Field lines run from the north magnet across the rotor to the south magnet.', parts: ['part_magnets'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'magnet_field_lines', part: 'part_magnets' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the housing and end caps so the magnets and rotor are visible.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
