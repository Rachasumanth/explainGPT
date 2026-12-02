import { ringOf, spin } from '../../mech.mjs';

// Three-blade horizontal axis wind turbine, metres. The nacelle yaws on top of the tower, the rotor turns about X
// and each blade can pitch about its own axis.
export const meta = {
  grade: '6-8',
  description: 'A wind turbine: a tapered tower on a concrete base, a nacelle that turns to face the wind, a hub with three long blades that pitch, and inside the nacelle a gearbox and a generator. Wind turns the rotor, the gearbox speeds it up and the generator makes electricity.',
};

const H = 62;
const HUB_X = 6.5;
const R = 36;
const T = 4;
const alongX = { r: [0, 0, Math.PI / 2] };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const white = b.std('#f2f4f5', { rough: 0.35, coat: 0.6, name: 'turbine_white' });

  const fnd = b.part('foundation', root, { label: 'Foundation', info: 'A wide disc of reinforced concrete. Its weight stops the turbine from toppling in a gale.', fixed: true });
  b.add(fnd, G.rcyl(7, 1.6, 0.3, 36), 'concrete', { p: [0, 0.8, 0] });
  b.add(fnd, G.rcyl(2.8, 1.4, 0.2, 24), b.std('#b8bcc2', { rough: 0.9, name: 'plinth' }), { p: [0, 2.2, 0] });
  const tower = b.part('tower', root, { label: 'Tower', info: 'A steel tube that narrows towards the top. It lifts the rotor into faster and smoother wind, because wind speeds up with height.', fixed: true });
  b.add(tower, G.profile([[2.5, 2.9], [2.45, 20], [2.0, 40], [1.65, 61]], { seg: 32, smooth: 3 }), white, { p: [0, 0, 0] });
  b.add(tower, G.merge([14, 28, 42, 55].map((y) => G.at(G.torus(2.45 - (y - 2.9) * 0.0145 + 0.04, 0.05, 5, 32), { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }))), 'steel');
  b.add(tower, G.rbox(0.12, 2.2, 1.1, 0.03), 'steel', { p: [0, 4.2, 2.6] });

  const yp = b.group('pivot_yaw', root);
  const yaw = { pivot: yp };
  const nac = b.part('nacelle', yp, { label: 'Nacelle', info: 'The housing on top of the tower. A motor turns it so that the rotor faces the wind.' });
  b.add(nac, G.rcyl(1.9, 0.5, 0.08, 28), 'iron', { p: [0, H - 0.75, 0] });
  b.add(nac, G.at(G.profile([[0, -4], [1.3, -3.7], [2.1, -3], [2.1, 3.8], [1.5, 4.5], [0, 4.7]], { seg: 28, smooth: 2 }), { r: [0, 0, Math.PI / 2], p: [0.2, H + 1.0, 0], s: [1, 1, 1] }), b.std('#f2f4f5', { rough: 0.35, coat: 0.6, double: true, name: 'nacelle_shell' }));
  const mach = b.part('gearbox', yp, { label: 'Gearbox', info: 'The rotor turns slowly, about 15 times a minute. The gearbox raises that about a hundred times so the generator can make electricity.' });
  b.add(mach, G.rbox(2.6, 1.9, 1.9, 0.12), b.std('#4b5563', { metal: 0.7, rough: 0.5, name: 'gearbox' }), { p: [1.4, H + 1.0, 0] });
  b.add(mach, G.merge([[-0.4], [0.6], [1.6], [2.6]].map(([x]) => G.at(G.torus(0.95, 0.06, 5, 20), { p: [x, H + 1.0, 0], r: [0, Math.PI / 2, 0] }))), 'steel');
  const gen = b.part('generator', yp, { label: 'Generator', info: 'A coil spins inside a magnet and makes alternating current. The cable then runs down inside the tower.' });
  b.add(gen, G.at(G.rcyl(1.0, 3.0, 0.15, 24), { p: [-1.5, H + 1.0, 0], ...alongX }), b.std('#2a63b8', { metal: 0.4, rough: 0.4, coat: 0.6, name: 'generator' }));
  b.add(gen, G.merge(Array.from({ length: 8 }, (_, i) => G.at(G.box(0.05, 0.12, 2.8), { p: [-1.5, H + 1.0 + Math.cos((i / 8) * Math.PI * 2) * 1.02, Math.sin((i / 8) * Math.PI * 2) * 1.02], r: [(i / 8) * Math.PI * 2, 0, 0] }))), 'aluminium');
  const shaft = b.part('main_shaft', yp, { label: 'Main shaft', info: 'A thick steel shaft that carries the turning force from the hub back to the gearbox.' });
  b.add(shaft, G.at(G.cyl(0.32, 0.32, 5, 14), { p: [3.2, H + 1.0, 0], ...alongX }), 'chrome');
  b.add(shaft, G.at(G.rcyl(0.8, 0.5, 0.1, 16), { p: [4.4, H + 1.0, 0], ...alongX }), 'iron');
  const anem = b.part('anemometer', yp, { label: 'Wind sensor', info: 'A small cup anemometer and a wind vane. They tell the controller how fast the wind is and which way it blows.' });
  b.add(anem, G.cyl(0.04, 0.04, 0.8, 6), 'steel', { p: [-3.2, H + 3.1, 0] });
  b.add(anem, G.merge([0, 1, 2].map((i) => G.at(G.hemi(0.14, 10, 5), { p: [-3.2 + Math.cos(i * 2.094) * 0.3, H + 3.5, Math.sin(i * 2.094) * 0.3], r: [Math.PI / 2, 0, 0] }))), 'white');

  const rot = b.group('pivot_rotor', yp, { p: [HUB_X - 0.0, H + 1.0, 0] });
  const hub = b.part('hub', rot, { label: 'Hub', info: 'The centre of the rotor where the three blades join. It has pitch motors inside that turn each blade about its own axis.' });
  b.add(hub, G.at(G.profile([[0, 1.0], [0.9, 0.9], [1.9, 0.2], [2.1, -0.8], [1.6, -1.6]], { seg: 28, smooth: 3 }), { r: [0, 0, -Math.PI / 2] }), white);
  const planform = [];
  const chord = (y) => (y < 8 ? 2.2 + (y - 2) * 0.35 : 4.3 - (y - 8) * 0.12);
  for (let y = 2.4; y <= R; y += (R - 2.4) / 14) planform.push([-chord(y) * 0.3, y]);
  for (let y = R; y >= 2.4; y -= (R - 2.4) / 14) planform.push([chord(y) * 0.7 * (y > R - 0.1 ? 0.3 : 1), y]);
  const bladeGeo = () => G.at(G.extrudeB(planform, 0.55, { bevel: 0.2 }), { r: [0, Math.PI / 2, 0] });
  const pitch = [0, 1, 2].map((i) => {
    const arm = b.group(`pivot_arm_${i + 1}`, rot, { r: [(i * 2 * Math.PI) / 3, 0, 0] });
    const p = b.group(`pivot_pitch_${i + 1}`, arm);
    const bl = b.part(`blade_${i + 1}`, p, { label: `Blade ${i + 1}`, info: 'Shaped like an aeroplane wing. Wind flowing over it makes a lift force that pulls it round. It is about 36 metres long.' });
    b.add(bl, bladeGeo(), white);
    return p;
  });
  b.clip('spin', [{ node: rot, rotate: spin(T, 0, 1, -1, 12) }]);
  b.clip('feather', pitch.map((p) => ({ node: p, rotate: [[0, [0, 0, 0]], [1.5, [0, 1.2, 0]], [3, [0, 0, 0]]] })));
  b.clip('yaw', [{ node: yaw.pivot, rotate: [[0, [0, 0, 0]], [2, [0, 0.6, 0]], [4, [0, -0.5, 0]], [6, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'spin', label: 'Spin rotor', description: 'Wind turns the three blades about the hub. The shaft carries the turning to the gearbox and generator.', parts: ['part_blade_1', 'part_blade_2', 'part_blade_3', 'part_hub', 'part_main_shaft'], durationSec: T, loop: true, reversible: true },
  { id: 'feather', label: 'Pitch the blades', description: 'Each blade turns about its own axis to catch less wind. In a storm the blades are feathered so the rotor can stop.', parts: ['part_blade_1', 'part_blade_2', 'part_blade_3', 'part_hub'], durationSec: 3, loop: false, reversible: true },
  { id: 'yaw', label: 'Turn to the wind', description: 'The whole nacelle turns on top of the tower so the rotor faces the wind as it changes direction.', parts: ['part_nacelle', 'part_anemometer'], durationSec: 6, loop: false, reversible: true },
  { id: 'power', label: 'Show electric current', description: 'Dots run from the generator down a cable inside the tower to the ground, where the electricity goes to the grid.', parts: ['part_generator', 'part_tower'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_generator', params: { path: [[-1.5, 63, 0], [-1.5, 60, 0], [0, 59, 0], [0, 4, 0], [3, 1.6, 0], [0, 4, 0.3], [0, 59, 0.3], [-1.5, 60, 0.3]], speed: 0.2 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the nacelle so the gearbox, shaft and generator inside can be seen.', parts: ['part_nacelle'], params: { shell: ['part_nacelle'], axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
