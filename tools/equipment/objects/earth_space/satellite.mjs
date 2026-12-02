import { rod } from '../../mech.mjs';

// Communications satellite on a display cradle, metres. The box-shaped bus is about 2 m long and the two solar wings
// reach 11 m from tip to tip, the size of a small geostationary satellite.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'An Earth-orbiting satellite with a gold-wrapped bus, two folding solar wings, a steerable dish, a camera, thrusters, and inside the bus the computer, battery, fuel tank and reaction wheels. Unfold the wings, aim the dish and open it up.',
};

const BY = 1.3;
const W = 1.35;
const HINGES = [1.0, 1.0 + W, 1.0 + 2 * W];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const stand = b.part('cradle', root, { label: 'Cradle', info: 'A launch-style cradle that holds the satellite for display. In space nothing holds it, it just coasts around the Earth.', fixed: true });
  b.add(stand, G.rcyl(1.15, 0.3, 0.05, 28), 'iron', { p: [0, 0.15, 0] });
  b.add(stand, G.cyl(0.75, 0.9, 0.35, 28), 'steel', { p: [0, 0.475, 0] });

  const gold = b.std('#d4a63a', { metal: 0.7, rough: 0.35, coat: 0.3, double: true, name: 'foil' });
  const bus = b.part('bus', root, { label: 'Bus', info: 'The main box that carries everything. It is wrapped in gold-coloured foil blankets that reflect sunlight and keep the electronics between about 0 and 40 degrees Celsius while the outside swings between -150 and +120.' });
  b.add(bus, G.rbox(2.0, 1.6, 1.6, 0.08), gold, { p: [0, BY, 0] });
  b.add(bus, G.rbox(2.04, 0.08, 1.64, 0.02), b.std('#2a2d33', { rough: 0.5, name: 'bus_frame' }), { p: [0, BY + 0.8, 0] });
  b.add(bus, G.rbox(2.04, 0.08, 1.64, 0.02), b.std('#2a2d33', { rough: 0.5, name: 'bus_frame' }), { p: [0, BY - 0.8, 0] });
  const computer = b.part('computer', root, { label: 'Flight computer', info: 'The satellite\'s brain. It points the satellite, runs the radio, and keeps working through radiation that would upset an ordinary computer chip, so its chips are built tougher and slower.' });
  b.add(computer, G.rbox(0.8, 0.35, 0.8, 0.03), b.std('#2e7d4f', { rough: 0.5, name: 'board' }), { p: [-0.4, BY + 0.3, 0.15] });
  b.add(computer, G.rbox(0.3, 0.1, 0.3, 0.01), 'black', { p: [-0.5, BY + 0.5, 0.15] });
  const batt = b.part('battery', root, { label: 'Battery', info: 'Stores power from the solar wings so the satellite keeps working when the Earth\'s shadow hides the Sun.' });
  b.add(batt, G.rbox(0.7, 0.4, 0.6, 0.04), b.std('#3b73d1', { rough: 0.5, name: 'battery' }), { p: [0.45, BY - 0.4, -0.35] });
  const tank = b.part('fuel_tank', root, { label: 'Fuel tank', info: 'A sphere of hydrazine fuel for the thrusters. It is the only supply the satellite has, and when it runs out the satellite can no longer hold its place.' });
  b.add(tank, G.sphere(0.4, 24, 16), 'steel', { p: [0.3, BY + 0.1, 0.1] });
  const wheels = b.part('reaction_wheels', root, { label: 'Reaction wheels', info: 'Spinning flywheels. Speeding one up turns the satellite the other way, so it can aim without using fuel.' });
  b.add(wheels, G.merge([[-0.55, 0], [0, 1], [1, 2]].map(([x, ax], i) => G.at(G.rcyl(0.22, 0.08, 0.02, 20), { p: [-0.5 + i * 0.0, BY - 0.45, 0.4 - i * 0.28], r: ax === 0 ? [0, 0, 0] : ax === 1 ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0] }))), 'chrome');

  // solar wings: three panels each, hinged one after the other
  const wingPivots = [];
  for (const s of [1, -1]) {
    const boom = b.part(s > 0 ? 'wing_arm_right' : 'wing_arm_left', root, { label: s > 0 ? 'Wing arm, right' : 'Wing arm, left', info: 'A short arm that holds the first solar panel away from the bus.' });
    b.add(boom, rod([s * 1.0, BY, 0], [s * 1.35, BY, 0], 0.07, 8), 'aluminium');
    let parent = root;
    let prev = [0, 0, 0];
    HINGES.forEach((hx, k) => {
      const at = [s * (hx + 0.35), BY, 0];
      const pv = b.group(`pivot_panel_${s}_${k}`, parent, { p: at.map((v, i) => v - prev[i]) });
      const part = b.part(`${s > 0 ? 'right' : 'left'}_panel_${k + 1}`, pv, { p: at.map((v) => -v), label: `${s > 0 ? 'Right' : 'Left'} solar panel ${k + 1}`, info: 'A flat panel covered in silicon solar cells. Sunlight knocks electrons loose in the cells and that is the electric current. In orbit a square metre of panel makes about 300 watts.' });
      const cx = s * (at[0] * s + W / 2 - 0.05);
      b.add(part, G.rbox(W - 0.1, 0.04, 2.1, 0.01), b.std('#9aa3ad', { metal: 0.6, rough: 0.4, name: 'frame' }), { p: [cx, BY, 0] });
      const cells = [];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) cells.push(G.box((W - 0.22) / 3 - 0.02, 0.012, 2.0 / 7 - 0.03).translate(cx + (i - 1) * ((W - 0.22) / 3 + 0.02), BY + 0.026, -1.0 + (j + 0.5) * (2.0 / 7)));
      b.add(part, G.merge(cells), b.std('#1f3a8a', { metal: 0.5, rough: 0.25, coat: 0.6, name: 'cell' }));
      wingPivots.push({ pv, s, k });
      parent = pv;
      prev = at;
    });
  }
  // dish on a boom
  const dish = b.moving('dish', root, { at: [0, BY + 0.9, -0.5], label: 'Dish antenna', info: 'A curved reflector that focuses the radio signal into a narrow beam, like a torch does with light. It stays pointed at a station on the ground while the satellite keeps its own orientation.' });
  b.add(dish.part, G.cyl(0.04, 0.04, 0.5, 8), 'aluminium', { p: [0, BY + 1.15, -0.5] });
  b.add(dish.part, G.profile([[0, 0], [0.22, 0.02], [0.45, 0.08], [0.7, 0.18]], { seg: 32, smooth: 3 }), b.std('#e9edf0', { metal: 0.4, rough: 0.3, double: true, name: 'dish' }), { p: [0, BY + 1.5, -0.5], r: [-Math.PI / 2 + 0.5, 0, 0], s: [1, 1, 1] });
  b.add(dish.part, G.cyl(0.03, 0.03, 0.3, 8), 'steel', { p: [0, BY + 1.55, -0.2], r: [0.4, 0, 0] });
  b.add(dish.part, G.sphere(0.07, 10, 8), 'black', { p: [0, BY + 1.7, -0.05] });

  const cam = b.part('camera', root, { label: 'Camera', info: 'A telescope pointing down at the Earth. It takes pictures of clouds, crops and cities as the satellite passes overhead.' });
  b.add(cam, G.at(G.rcyl(0.3, 0.7, 0.04, 20), { p: [0, BY - 0.4, 1.15], r: [Math.PI / 2, 0, 0] }), b.std('#2a2d33', { metal: 0.5, rough: 0.4, name: 'camera' }));
  b.add(cam, G.at(G.cyl(0.24, 0.24, 0.04, 20), { p: [0, BY - 0.4, 1.52], r: [Math.PI / 2, 0, 0] }), b.mat('glass'));
  const th = b.part('thrusters', root, { label: 'Thrusters', info: 'Small rocket nozzles at the corners. Short puffs nudge the satellite back into its orbit or turn it.' });
  b.add(th, G.merge([[-0.75, 0.8], [0.75, 0.8], [-0.75, -0.8], [0.75, -0.8]].map(([x, z]) => G.at(G.cone(0.1, 0.22, 12), { p: [x, BY - 0.9, z], r: [Math.PI, 0, 0] }))), b.std('#4a4d55', { metal: 0.7, rough: 0.4, name: 'nozzle' }));

  const folded = (s, k) => s * Math.PI * (k === 0 ? 0.5 : k === 1 ? -0.95 : 0.95);
  b.clip('deploy_wings', wingPivots.map(({ pv, s, k }) => ({ node: pv, rotate: [[0, [0, 0, folded(s, k)]], [0.4, [0, 0, folded(s, k)]], [3, [0, 0, 0]]] })));
  b.clip('aim_dish', [{ node: dish.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, 0.7, 0]], [3, [0, -0.7, 0]], [4.5, [0, 0, 0]]] }]);
}

const shell = ['part_bus'];
export const actions = [
  { id: 'deploy_wings', label: 'Unfold the solar wings', description: 'The folded solar panels swing out one after another until each wing is flat and facing the Sun.', parts: ['part_right_panel_1', 'part_right_panel_2', 'part_right_panel_3', 'part_left_panel_1', 'part_left_panel_2', 'part_left_panel_3'], durationSec: 3, loop: false, reversible: true },
  { id: 'aim_dish', label: 'Aim the dish', description: 'The dish turns from side to side to keep the radio beam on a ground station.', parts: ['part_dish'], durationSec: 4.5, loop: true, reversible: true },
  { id: 'transmit', label: 'Transmit', description: 'Radio waves spread out from the dish toward Earth.', parts: ['part_dish'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'wave_ripple', part: 'part_dish' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the foil-wrapped bus to show the computer, battery, fuel tank and reaction wheels.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
