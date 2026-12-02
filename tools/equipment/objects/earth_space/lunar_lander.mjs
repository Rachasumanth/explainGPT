import { rod } from '../../mech.mjs';

// Apollo-style two-stage lunar module standing on four legs, metres. About 7 m tall with a 9.4 m footpad span.
// The lower descent stage lands and stays; the upper ascent stage carries two astronauts back up.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A moon lander on its four legs: gold-foil descent stage with its engine and fuel tanks, the ascent stage with the crew cabin, windows, hatch and ladder, thrusters, a dish and the footpads. Fire the descent engine, extend the ladder and cut it open.',
};

const Y0 = 1.5;
const Y1 = 3.2;
const Y2 = 5.6;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const foil = b.std('#d4a63a', { metal: 0.7, rough: 0.35, coat: 0.2, double: true, name: 'foil' });
  const silver = b.std('#b8bcc2', { metal: 0.8, rough: 0.35, double: true, name: 'silver' });
  const lm = b.group('pivot_lander', root, {});

  const desc = b.part('descent_stage', lm, { label: 'Descent stage', info: 'The lower half. It holds the landing engine, four fuel tanks and the legs, and works as a launch pad for the upper half. It is wrapped in gold-coloured foil against the heat of the Sun.' });
  b.add(desc, G.at(G.cyl(2.1, 2.1, Y1 - Y0, 8), { p: [0, (Y0 + Y1) / 2, 0], r: [0, Math.PI / 8, 0] }), foil);
  b.add(desc, G.at(G.cyl(2.2, 2.2, 0.1, 8), { p: [0, Y1, 0], r: [0, Math.PI / 8, 0] }), 'steel');
  b.add(desc, G.at(G.cyl(2.2, 2.2, 0.1, 8), { p: [0, Y0, 0], r: [0, Math.PI / 8, 0] }), 'steel');
  const tanks = b.part('fuel_tanks', lm, { label: 'Fuel tanks', info: 'Four tanks hold fuel and oxidiser for the landing engine. The two liquids burn the moment they touch each other, so the engine needs no spark.' });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; b.add(tanks, G.cyl(0.6, 0.6, 1.2, 16), b.std(i % 2 ? '#d8d8d4' : '#b8d0e8', { metal: 0.5, rough: 0.4, name: 'tank' + (i % 2) }), { p: [Math.cos(a) * 1.15, (Y0 + Y1) / 2, Math.sin(a) * 1.15] }); }
  const eng = b.part('descent_engine', lm, { label: 'Descent engine', info: 'A rocket engine whose thrust can be turned up and down to land gently. It burns for about 12 minutes to slow the lander from orbital speed to a stop on the surface.' });
  b.add(eng, G.profile([[0.28, 0], [0.4, -0.1], [0.5, -0.5], [0.9, -0.95], [1.0, -1.0]], { seg: 24, smooth: 3 }), b.std('#3a3d42', { metal: 0.8, rough: 0.45, double: true, name: 'bell' }), { p: [0, Y0 + 0.1, 0] });

  const legs = b.part('landing_legs', lm, { label: 'Landing legs', info: 'Four legs with crushable aluminium honeycomb in their struts, which squash a little to soak up the bump of landing. They spread the weight on soft dust.' });
  const pads = b.part('footpads', lm, { label: 'Footpads', info: 'Wide discs, 95 centimetres across, that stop the legs sinking into the soft lunar dust. The pads have a probe that tells the astronauts when they have touched down.' });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const c = Math.cos(a); const s = Math.sin(a);
    b.add(legs, rod([c * 2.1, Y1 - 0.4, s * 2.1], [c * 4.5, 0.2, s * 4.5], 0.09, 8), silver);
    b.add(legs, rod([c * 2.1, Y0 + 0.3, s * 2.1], [c * 4.5, 0.2, s * 4.5], 0.07, 8), silver);
    const t = Math.PI / 4;
    b.add(legs, rod([c * 2.1 - s * 0.3, Y1 - 0.3, s * 2.1 + c * 0.3], [c * 3.2, 1.6, s * 3.2], 0.05, 6), 'steel');
    b.add(pads, G.at(G.profile([[0, 0.14], [0.45, 0.1], [0.5, 0.0]], { seg: 20 }), { p: [c * 4.5, 0, s * 4.5] }), silver);
    void t;
  }

  const asc = b.part('crew_cabin', lm, { label: 'Crew cabin', info: 'The ascent stage, a pressurised cabin only about 4 cubic metres in volume, where two astronauts stand in front of the windows to fly. There are no seats, to save weight.' });
  const cab = G.profile([[0, Y1 + 0.1], [1.4, Y1 + 0.1], [1.75, Y1 + 0.5], [1.75, Y2 - 0.9], [1.35, Y2 - 0.3], [0.9, Y2]], { seg: 14, smooth: 2 });
  b.add(asc, cab, b.std('#c9ccd0', { metal: 0.6, rough: 0.4, double: true, name: 'cabin' }));
  b.add(asc, G.merge([-1, 1].map((s) => G.at(G.box(0.55, 0.45, 0.06), { p: [s * 0.65, Y2 - 0.7, 1.35], r: [0.25, s * 0.45, 0] }))), b.std('#243b4a', { alpha: 0.7, rough: 0.05, coat: 1, double: true, name: 'window' }));
  const hatch = b.moving('hatch', lm, { at: [0, Y1 + 1.0, 1.6], label: 'Hatch', info: 'The square front door, only 82 centimetres wide. An astronaut had to get down on hands and knees and back out through it onto the porch.' });
  b.add(hatch.part, G.rbox(0.8, 0.9, 0.06, 0.02), b.std('#9ea4ab', { metal: 0.6, rough: 0.4, name: 'hatch' }), { p: [0, Y1 + 1.0, 1.62] });
  const lad = b.moving('ladder', lm, { at: [0, Y1 - 0.3, 2.1], label: 'Ladder', info: 'Nine rungs from the porch to the ground. The last rung is about 40 centimetres above the surface, because the legs squash, so the first step down was a small jump.' });
  b.add(lad.part, G.merge([-0.35, 0.35].map((x) => rod([x, Y1 - 0.2, 2.15], [x, 0.2, 3.1], 0.04, 6))), silver);
  b.add(lad.part, G.merge(Array.from({ length: 9 }, (_, i) => { const t = (i + 0.5) / 9; return G.at(G.cyl(0.025, 0.025, 0.7, 6), { p: [0, Y1 - 0.2 - t * (Y1 - 0.4), 2.15 + t * 0.95], r: [0, 0, Math.PI / 2] }); })), 'steel');
  b.add(lad.part, G.rbox(1.0, 0.06, 0.8, 0.02), silver, { p: [0, Y1 - 0.2, 2.0] });

  const rcs = b.part('thrusters', lm, { label: 'Attitude thrusters', info: 'Sixteen small rocket nozzles in four clusters on the cabin. Short puffs turn the lander in any direction, and they steer it while it is on its way down.' });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; b.add(rcs, G.rbox(0.5, 0.5, 0.5, 0.05), silver, { p: [Math.cos(a) * 1.9, Y1 + 1.2, Math.sin(a) * 1.9], r: [0, -a, 0] }); b.add(rcs, G.at(G.cone(0.07, 0.2, 8), { p: [Math.cos(a) * 2.2, Y1 + 1.2, Math.sin(a) * 2.2], r: [0, 0, Math.PI / 2] }), 'black'); }
  const ant = b.part('antenna', lm, { label: 'Dish antenna', info: 'A mesh dish on top that sends a beam back to Earth. The TV pictures of the first steps on the Moon came down on it.' });
  b.add(ant, rod([-0.5, Y2 - 0.2, 0], [-0.5, Y2 + 0.7, -0.2], 0.04, 6), 'steel');
  b.add(ant, G.at(G.profile([[0, 0], [0.4, 0.04], [0.7, 0.2]], { seg: 20, smooth: 2 }), { p: [-0.5, Y2 + 0.75, -0.2], r: [-0.7, 0, 0] }), b.std('#e9edf0', { metal: 0.3, rough: 0.5, double: true, name: 'mesh' }));

  const fl = b.moving('flame', lm, { at: [0, Y0 - 1.0, 0], label: 'Engine flame', info: 'The exhaust of the descent engine, nearly invisible in a vacuum because there is no air for it to glow in.' });
  b.add(fl.part, G.profile([[1.0, Y0 - 1.0], [0.8, Y0 - 2.6], [0.4, Y0 - 4.2], [0, Y0 - 5.0]], { seg: 16, smooth: 3 }).translate(0, 0, 0), b.std('#ffe9a0', { alpha: 0.5, emissive: '#ffd070', rough: 1, double: true, name: 'plume' }));
  b.place(fl.pivot, { p: [0, Y0 - 1.0, 0], s: 0.001 });

  b.clip('land', [{ node: lm, move: [[0, [0, 10, 0]], [4, [0, 0.05, 0]], [5, [0, 0, 0]]] }, { node: fl.pivot, scale: [[0, [1, 1, 1]], [4.2, [1, 1, 1]], [5, [0.001, 0.001, 0.001]]] }]);
  b.clip('ladder_out', [{ node: lad.pivot, rotate: [[0, [1.2, 0, 0]], [1.5, [0, 0, 0]]] }]);
  b.clip('open_hatch', [{ node: hatch.pivot, rotate: [[0, [0, 0, 0]], [1.2, [-1.4, 0, 0]]] }]);
}

const shell = ['part_crew_cabin', 'part_descent_stage'];
export const actions = [
  { id: 'land', label: 'Land', description: 'The lander comes down on its engine, which cuts off as the footpads touch the surface.', parts: ['part_descent_engine', 'part_landing_legs', 'part_footpads'], durationSec: 5, loop: false, reversible: true },
  { id: 'ladder_out', label: 'Fold down the ladder', description: 'The ladder swings down from the porch to the ground.', parts: ['part_ladder'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'open_hatch', label: 'Open the hatch', description: 'The front hatch swings open into the cabin.', parts: ['part_hatch'], durationSec: 1.2, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the cabin and the descent stage to show the fuel tanks and the engine.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
