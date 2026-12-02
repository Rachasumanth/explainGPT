import { pipe } from '../../mech.mjs';
import { travelTrack } from '../../lab.mjs';

// A hydroelectric plant in section, metres: a concrete gravity dam 47 m high, a pipe called the penstock taking water down to a
// Francis turbine and a generator on one vertical shaft in the powerhouse, and the tailrace river. The block is 50 m wide, and
// one turbine is drawn at the middle where a real plant has several along the dam. The reservoir reaches 94 m back,
// where a real lake would stretch for kilometres.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A hydroelectric power station in section at true size: the reservoir, a concrete dam with an intake gate, the penstock, a Francis turbine and generator in the powerhouse, the tailrace river, and the transformer and pylon. Open the gate, spin the turbine, cut the dam open, send the power out.',
};

const D = 50;
const SL = 3;
const WL = 47;
const HX = 26;
const concrete = '#c9c6bd';

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const poly = (pts, depth = D) => G.extrude(pts, depth);
  const conc = (a) => b.std(concrete, { rough: 0.9, alpha: a, double: true, name: `concrete_${a}` });
  const steel = (a, n) => b.std('#9fa8b2', { metal: 0.8, rough: 0.35, alpha: a, double: true, name: n });

  const rock = b.part('bedrock', root, { label: 'Bedrock and banks', info: 'The solid rock the dam and powerhouse stand on. The rock has to be strong and not leak, so engineers drill and fill it with cement. Beyond the powerhouse the river bank carries the switchyard.', fixed: true });
  b.add(rock, poly([[-100, 0], [120, 0], [120, 8], [80, 8], [80, SL], [-100, SL]]), b.std('#7d7a74', { rough: 0.95, double: true, name: 'bedrock' }));

  const lake = b.moving('reservoir', root, { at: [0, SL, 0], label: 'Reservoir', info: 'The lake behind the dam. The higher the water is above the turbine, the harder it pushes. The power of a plant depends on how much water falls per second and how far, called the head, which here is about 40 metres.' });
  b.add(lake.part, poly([[-100, SL], [-6.2, SL], [-6.2, WL], [-100, WL]], D - 0.2), b.std('#2f78c4', { alpha: 0.6, rough: 0.08, coat: 0.5, double: true, name: 'lake' }));

  const dam = b.part('dam_wall', root, { label: 'Dam', info: 'A gravity dam: a wedge of concrete that stays put because it is so heavy. It is thick at the bottom where the water presses hardest. The upstream face is vertical and the downstream face slopes. This one is 47 metres high.' });
  b.add(dam, poly([[-6, SL], [-6, 50], [0, 50], [14, SL]]), conc(0.5));

  const intake = b.part('intake', root, { label: 'Intake', info: 'The mouth of the penstock, 38 metres below the surface. A screen of steel bars in front keeps out logs and fish. The water is taken from low down, where the pressure is greatest.' });
  b.add(intake, G.box(0.8, 5.5, 5.5), b.std('#1b1c1f', { rough: 0.7, name: 'opening' }), { p: [-6.2, 38, 0] });
  b.add(intake, G.merge(Array.from({ length: 6 }, (_, i) => G.box(0.15, 5.6, 0.12).translate(0, 0, -2.5 + i))), b.std('#6a7f92', { metal: 0.8, rough: 0.4, name: 'trash_rack' }), { p: [-6.7, 38, 0] });
  const gate = b.moving('intake_gate', root, { at: [-7.3, 38, 0], label: 'Intake gate', info: 'A steel gate that slides up and down in slots. Lowered, it closes the penstock, so the turbine can be stopped and the pipe emptied for repair. Raised, it lets the water in. It is moved by a hoist on the dam crest.' });
  b.add(gate.part, G.box(0.5, 6.4, 6.4), b.std('#d6674a', { metal: 0.5, rough: 0.5, name: 'gate' }), { p: [-7.3, 38, 0] });
  b.add(gate.part, G.cyl(0.15, 0.15, 12, 8), 'steel', { p: [-7.3, 47, 0] });

  const penPts = [[-6.5, 38, 0], [-1, 35, 0], [6, 30.5, 0], [10.5, 24, 0], [14, 16, 0], [18, 10.5, 0], [22.3, 7, 0]];
  const pen = b.part('penstock', root, { label: 'Penstock', info: 'A steel pipe 4.4 metres wide that drops the water down to the turbine. The water at the bottom is pushed with a pressure of 4 times that of air, and it leaves the pipe at about 25 metres a second. It is made of thick welded steel plate.' });
  b.add(pen, pipe(penPts, 2.2, { seg: 50, radial: 16 }), b.std('#6a7f92', { metal: 0.7, rough: 0.4, alpha: 0.9, name: 'penstock' }));

  // Powerhouse: concrete block with the water passages, and the hall over it, open at the front
  const sub = b.part('powerhouse_base', root, { label: 'Powerhouse base', info: 'The concrete block under the hall with the water passages cast into it: the spiral case that wraps round the turbine, and the draft tube that leads the water away. It is solid, because it carries the weight of the machines and the push of the water.' });
  b.add(sub, G.box(31, 7, 24), conc(0.4), { p: [30.5, SL + 3.5, 0] });
  const hall = b.part('powerhouse_hall', root, { label: 'Powerhouse hall', info: 'The building that houses the generator, the control room and a big crane for lifting the machine parts. The front wall has been left off in this model so that the machinery shows.' });
  const wallM = b.std('#d6d2c4', { rough: 0.8, double: true, name: 'hall_wall' });
  b.add(hall, G.box(31, 16, 0.6), wallM, { p: [30.5, 18, -12] });
  b.add(hall, G.merge([15.2, 45.8].map((x) => G.box(0.6, 16, 24).translate(x, 0, 0))), wallM, { p: [0, 18, 0] });
  b.add(hall, G.box(32, 0.8, 25), b.std('#5a6a7a', { rough: 0.7, alpha: 0.4, double: true, name: 'roof' }), { p: [30.5, 26.4, 0] });
  b.add(hall, G.merge([[1, 0], [-1, 0]].map(([s]) => G.box(30, 0.5, 0.5).translate(0, 0, s * 10))), b.std('#e8892b', { rough: 0.6, name: 'crane_rail' }), { p: [30.5, 24.4, 0] });
  b.add(hall, G.box(1.6, 1.0, 21), b.std('#e8892b', { rough: 0.6, name: 'crane' }), { p: [HX, 24.9, 0] });

  const spiral = b.part('spiral_case', root, { label: 'Spiral case', info: 'A snail-shaped channel that wraps round the turbine. It narrows as it goes round, so water enters the turbine evenly from all sides, spinning, and with the same speed.' });
  b.add(spiral, G.torus(3.5, 1.4, 14, 40).rotateX(Math.PI / 2), steel(0.45, 'spiral_steel'), { p: [HX, 7, 0] });

  const wicket = b.part('wicket_gates', root, { label: 'Wicket gates', info: 'A ring of 24 adjustable vanes round the turbine. They swing closed to stop the water and open to let it in, or open partly to set the power. They are how the output is controlled.' });
  b.add(wicket, G.merge(Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI * 2) / 24; return G.box(0.12, 1.4, 1.0).rotateY(-a - 0.5).translate(2.45 * Math.cos(a), 0, 2.45 * Math.sin(a)); })), b.std('#c8ccd2', { metal: 0.9, rough: 0.35, name: 'vane' }), { p: [HX, 6.8, 0] });

  const dt = b.part('draft_tube', root, { label: 'Draft tube', info: 'A pipe that widens as it takes the used water from under the turbine out to the river. The widening slows the water and so recovers its pressure, and the suction under the turbine adds to the pull. Without it, a fast jet would leave the turbine and waste its energy.' });
  b.add(dt, G.sweep([[HX, 5.3, 0], [HX, 4.4, 0], [HX + 3, 4.1, 0], [HX + 12, 4.3, 0], [HX + 20, 4.8, 0]], (t) => 1.2 + 1.2 * t, { seg: 40, radial: 16 }), steel(0.5, 'draft_steel'));

  // Rotating part: runner, shaft, rotor poles and exciter
  const rot = b.moving('rotating_assembly', root, { at: [HX, 8, 0], label: 'Turbine and rotor', info: 'The runner (the turbine wheel), the shaft, and the rotor of the generator, all on one vertical shaft turning at about 100 revolutions a minute. Water pushing on the curved blades of the runner turns the shaft, and the rotor turns with it.' });
  const hub = G.profile([[0.5, 4.9], [1.5, 5.3], [2.1, 6.3], [2.0, 7.4], [0.8, 7.7]], { seg: 28, smooth: 2 });
  b.add(rot.part, hub, b.std('#b8923a', { metal: 1, rough: 0.35, double: true, name: 'runner' }), { p: [HX, 0, 0] });
  b.add(rot.part, G.merge(Array.from({ length: 14 }, (_, i) => G.box(1.3, 1.9, 0.09).rotateY(0.5).translate(1.3, 6.4, 0).rotateY((i * Math.PI * 2) / 14))), b.std('#b8923a', { metal: 1, rough: 0.35, name: 'blade' }), { p: [HX, 0, 0] });
  b.add(rot.part, G.cyl(0.55, 0.55, 15.5, 16), 'steel', { p: [HX, 14, 0] });
  b.add(rot.part, G.cyl(3.0, 3.0, 3.4, 28), b.std('#4a4d55', { metal: 0.5, rough: 0.5, name: 'rotor' }), { p: [HX, 14, 0] });
  b.add(rot.part, G.merge(Array.from({ length: 24 }, (_, i) => G.box(0.7, 3.4, 0.5).translate(3.25, 0, 0).rotateY((i * Math.PI * 2) / 24))), b.std('#c8402f', { rough: 0.5, name: 'pole' }), { p: [HX, 14, 0] });
  b.add(rot.part, G.cyl(0.9, 0.9, 1.6, 16), b.std('#2f6a4a', { rough: 0.5, name: 'exciter' }), { p: [HX, 21.6, 0] });
  b.place(rot.pivot, { p: [HX, 8, 0] });

  const stator = b.part('generator_stator', root, { label: 'Generator stator', info: 'The fixed outer ring of the generator, packed with coils of copper. The rotor\'s magnets sweep past them, and the changing magnetic field pushes an electric current through the copper. This one makes about 100 megawatts at 15,000 volts.' });
  b.add(stator, G.profile([[3.7, 12.0], [4.7, 12.0], [4.7, 16.0], [3.7, 16.0], [3.7, 12.0]], { seg: 36 }), b.std('#7e8a96', { metal: 0.5, rough: 0.5, alpha: 0.55, double: true, name: 'stator' }), { p: [HX, 0, 0] });
  b.add(stator, G.merge(Array.from({ length: 36 }, (_, i) => G.box(0.4, 3.6, 0.5).translate(3.9, 0, 0).rotateY((i * Math.PI * 2) / 36))), 'copper', { p: [HX, 14, 0] });
  b.add(stator, G.cyl(4.9, 4.9, 0.4, 36), b.std('#5a6a7a', { rough: 0.6, name: 'floor_plate' }), { p: [HX, 11.8, 0] });

  const tail = b.part('tailrace', root, { label: 'Tailrace', info: 'The channel that returns the water to the river below the dam. The water has given up most of its energy and leaves quietly. None of it is used up: the same water is available to the next plant downstream.' });
  b.add(tail, poly([[40, SL], [80, SL], [80, 7], [40, 6]], D - 0.2), b.std('#3a86d6', { alpha: 0.6, rough: 0.08, coat: 0.5, double: true, name: 'river' }));

  // Switchyard: transformer and pylon
  const tr = b.part('transformer', root, { label: 'Transformer', info: 'It steps the generator\'s 15,000 volts up to 230,000 or more, so that long lines can carry the power with little loss. Raising the voltage cuts the current, and the heat lost in the wires goes with the square of the current. Oil cools the coils.' });
  b.add(tr, G.rbox(8, 7, 5.5, 0.4), b.std('#8c9097', { rough: 0.5, name: 'transformer' }), { p: [92, 8 + 3.5, 0] });
  b.add(tr, G.merge([-2.5, 0, 2.5].map((z) => G.cyl(0.4, 0.4, 2.5, 10).translate(0, 0, z))), b.std('#e8e2d0', { rough: 0.4, coat: 0.6, name: 'bushing' }), { p: [92, 8 + 8.2, 0] });
  b.add(tr, G.merge([-3.5, -1.2, 1.2, 3.5].map((x) => G.box(0.2, 5, 4).translate(x, 0, 0))), b.std('#6a7f92', { rough: 0.6, name: 'fin' }), { p: [92, 8 + 3.5, 0] });

  const py = b.part('transmission', root, { label: 'Pylon and power lines', info: 'The steel tower carries three wires, one for each phase of the alternating current. The wires are bare, and kept apart by the height of the tower and by ceramic or glass insulators. The power goes on to cities up to hundreds of kilometres away.' });
  const leg = (x, z) => G.box(0.4, 34, 0.4).translate(x, 0, z);
  b.add(py, G.merge([leg(-2, -2), leg(2, -2), leg(-2, 2), leg(2, 2)]), b.std('#8c9097', { metal: 0.5, rough: 0.5, name: 'pylon' }), { p: [108, 8 + 17, 0] });
  b.add(py, G.merge([G.box(14, 0.5, 0.5).translate(0, 0, 0), G.box(14, 0.5, 0.5).translate(0, -5, 0)]), b.std('#8c9097', { metal: 0.5, rough: 0.5, name: 'pylon' }), { p: [108, 8 + 30, 0] });
  b.add(py, G.merge([-6, 0, 6].map((x) => G.cyl(0.25, 0.25, 2.4, 8).translate(x, -1.4, 0)).concat([-6, 0, 6].map((x) => G.cyl(0.25, 0.25, 2.4, 8).translate(x, -6.4, 0)))), b.std('#e8e2d0', { rough: 0.4, name: 'insulator' }), { p: [108, 8 + 30, 0] });
  b.add(py, G.merge([-5, 0, 5].map((z) => pipe([[92, 8 + 12, z * 0.5], [100, 8 + 20, z], [108, 8 + 27.5, z], [118, 8 + 25.5, z]], 0.12, { seg: 20, radial: 6 }))), b.std('#2b2d33', { rough: 0.5, name: 'wire' }));

  const flow = b.part('water_flow', root, { label: 'Moving water', info: 'Markers that follow the water from the reservoir through the penstock and the turbine, and out into the river.' });
  const path = [...penPts, [26, 6.8, 0], [HX, 4.9, 0], [HX + 3, 4.1, 0], [HX + 12, 4.3, 0], [HX + 20, 4.8, 0], [70, 5, 0]];
  const drops = Array.from({ length: 7 }, (_, i) => {
    const pv = b.group(`pivot_drop_${i}`, flow, { p: path[0], s: 0.001 });
    b.add(pv, G.sphere(0.9, 10, 8), b.std('#bfe6ff', { emissive: '#7fc0ff', alpha: 0.9, rough: 0.2, name: 'drop' }));
    return pv;
  });

  b.clip('open_gate', [{ node: gate.pivot, move: [[0, [0, 0, 0]], [2.5, [0, 9, 0]], [4, [0, 9, 0]]] }]);
  b.clip('run_turbine', [{ node: rot.pivot, rotate: Array.from({ length: 5 }, (_, i) => [i * 0.5, [0, (Math.PI / 2) * i, 0]]) }]);
  b.clip('water_flow', drops.map((pv, i) => travelTrack(pv, path, { phase: i / 7, dur: 7, steps: 48 })));
}

const shell = ['part_dam_wall', 'part_powerhouse_base', 'part_powerhouse_hall'];
export const actions = [
  { id: 'cutaway', label: 'Cut the dam open', description: 'Slices the dam, the powerhouse base and the hall in half, to show the penstock, the spiral case and the turbine inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.5, loop: false, reversible: true },
  { id: 'open_gate', label: 'Open the intake gate', description: 'The gate slides up and lets the water into the penstock.', parts: ['part_intake_gate', 'part_intake'], durationSec: 4, loop: false, reversible: true },
  { id: 'water_flow', label: 'Water flows through', description: 'Drops of water run down the penstock, round the turbine and out through the draft tube into the river.', parts: ['part_water_flow', 'part_penstock', 'part_draft_tube'], durationSec: 7, loop: true, reversible: true },
  { id: 'run_turbine', label: 'Turbine and generator turn', description: 'The water turns the runner, and the shaft turns the rotor of the generator above it.', parts: ['part_rotating_assembly', 'part_generator_stator'], durationSec: 2, loop: true, reversible: true },
  { id: 'power_out', label: 'Send the power out', description: 'Electric current flows from the generator through the transformer and along the power lines.', parts: ['part_transformer', 'part_transmission', 'part_generator_stator'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_transmission' }, { id: 'glow_pulse', part: 'part_generator_stator' }] },
];
