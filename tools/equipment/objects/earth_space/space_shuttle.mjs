import { rod, bar, ringOf } from '../../mech.mjs';

// The Space Shuttle on its launch pad, metres, true size: the orbiter is 37 m long with a 24 m wingspan, the orange external tank is 47 m
// tall and the two white boosters are 45 m. The orbiter hangs on the side of the tank with its belly towards the tank. Real masses
// at launch: 2,000 tonnes in all, of which 1,700 is fuel and boosters.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'The Space Shuttle ready to launch: the orbiter with cockpit, payload bay doors and three main engines, the orange external tank with its two fuel tanks inside, and two solid rocket boosters, on a pad with a tower. Launch it, drop the boosters, open the bay doors, or cut the tank and boosters open.',
};

const PAD = 3;
const ZC = 8.0;
const TANK_R = 4.2;
const SRB_X = 7.4;
const GREY = { rough: 0.7, name: 'grey' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const pad = b.part('launch_pad', root, { label: 'Launch pad and tower', info: 'A concrete platform with a flame trench under the engines and a steel tower beside the shuttle. The tower holds the fuel and power lines and the crew walkway, and it carries water towers for the sound-suppression system. The sound of the engines is so loud that it could damage the shuttle if it were not damped with 1 million litres of water.', fixed: true });
  b.add(pad, G.rbox(46, PAD, 46, 0.5), 'concrete', { p: [0, PAD / 2, 0] });
  b.add(pad, G.box(12, 0.5, 30), 'iron', { p: [0, PAD + 0.25, -2] });
  const tw = [];
  for (const [x, z] of [[-20, -4], [-20, 4], [-16, -4], [-16, 4]]) tw.push(G.cyl(0.35, 0.35, 66, 6).translate(x, PAD + 33, z));
  for (let y = 6; y < 64; y += 8) { tw.push(rod([-20, PAD + y, -4], [-16, PAD + y, 4], 0.15, 4)); tw.push(rod([-20, PAD + y, 4], [-16, PAD + y, -4], 0.15, 4)); tw.push(G.box(4.6, 0.3, 8.6).translate(-18, PAD + y, 0)); }
  b.add(pad, G.merge(tw), b.std('#b0392c', { rough: 0.6, name: 'tower' }));
  b.add(pad, bar([-14, PAD + 46, 0], [-4.2, PAD + 46, 0], 1.2, 1.4), b.std('#b0392c', { rough: 0.6, name: 'tower' }));

  const stack = b.group('pivot_stack', root, {});

  // External tank
  const tank = b.part('external_tank', stack, { label: 'External tank', info: 'The big orange tank is the only part that is not re-used. It holds 2 million litres of liquid hydrogen and oxygen fuel in two tanks, which the three engines on the orbiter burn in 8.5 minutes. Then the tank is dropped and burns up over the ocean. Its orange colour is from a thin foam layer that keeps the fuel cold and stops ice forming on it.' });
  const TB = 8;
  const tankProfile = [[0, TB - 0.3], [3.4, TB - 0.2], [TANK_R, TB + 0.6], [TANK_R, TB + 40], [TANK_R * 0.97, TB + 42], [3.2, TB + 46], [1.8, TB + 49], [0.6, TB + 50.5], [0, TB + 50.8]];
  b.add(tank, G.profile(tankProfile, { seg: 32, smooth: 2 }), b.std('#c8641e', { rough: 0.95, double: true, name: 'foam' }), { p: [0, 0, 0] });
  b.add(tank, ringOf(2, (a) => G.cyl(0.35, 0.35, 44, 6).translate(Math.cos(a + Math.PI / 2) * (TANK_R + 0.25), TB + 20, Math.sin(a + Math.PI / 2) * (TANK_R + 0.25))), b.std('#8a8a8a', GREY));
  const lh2 = b.part('hydrogen_tank', stack, { label: 'Liquid hydrogen tank', info: 'The bigger, lower tank holds 1.5 million litres of liquid hydrogen at minus 253 degrees Celsius. Hydrogen is the fuel. It is very light so it needs a huge tank, and it is so cold that it has to be insulated.' });
  b.add(lh2, G.profile([[0, TB + 0.4], [3.4, TB + 0.8], [3.9, TB + 2.5], [3.9, TB + 29], [3.4, TB + 31.5], [0, TB + 32.6]], { seg: 28, smooth: 2 }), b.std('#9ad0ff', { rough: 0.3, metal: 0.6, alpha: 0.85, name: 'lh2' }));
  const lox = b.part('oxygen_tank', stack, { label: 'Liquid oxygen tank', info: 'The smaller upper tank holds 550,000 litres of liquid oxygen at minus 183 degrees Celsius. Oxygen is the oxidiser: a fuel needs it to burn in a place with no air. A pipe 43 centimetres across runs down the outside to feed it to the engines.' });
  b.add(lox, G.profile([[0, TB + 36.5], [3.0, TB + 36.7], [3.5, TB + 38.2], [3.5, TB + 41], [3.0, TB + 44], [1.8, TB + 47.2], [0.5, TB + 49.2], [0, TB + 49.3]], { seg: 28, smooth: 2 }), b.std('#ffe0a0', { rough: 0.3, metal: 0.6, alpha: 0.85, name: 'lox' }));

  // SRBs
  const srbs = [];
  for (const [side, name] of [[-1, 'left'], [1, 'right']]) {
    const m = b.moving(`srb_${name}`, stack, { at: [side * SRB_X, 30, 0], label: `${name === 'left' ? 'Left' : 'Right'} solid rocket booster`, info: 'A rocket 45 metres tall filled with solid fuel like a giant firework. Each gives 1.4 million kilograms of push for two minutes and they give most of the push at the start. They cannot be turned off. They drop off at 45 kilometres and parachute into the sea to be used again.' });
    b.add(m.part, G.profile([[0, PAD + 1], [1.0, PAD + 1.2], [1.6, PAD + 2.6], [1.85, PAD + 3.4], [1.85, PAD + 3.5 + 33.5], [1.4, PAD + 3.5 + 38.5], [0.5, PAD + 3.5 + 42], [0, PAD + 3.5 + 42.5]], { seg: 28, smooth: 2 }), b.std('#d6d6ce', { rough: 0.6, double: true, name: 'srb' }), { p: [side * SRB_X, 0, 0] });
    b.add(m.part, G.profile([[0.55, PAD], [1.1, PAD + 0.1], [1.25, PAD + 2.2], [0.8, PAD + 2.3]], { seg: 20 }), b.std('#5a5a5e', { rough: 0.5, metal: 0.6, double: true, name: 'nozzle' }), { p: [side * SRB_X, 0, 0] });
    srbs.push(m);
  }
  const prop = b.part('srb_propellant', stack, { label: 'Solid fuel', info: 'The inside of each booster is a block of fuel as hard as rubber, 500 tonnes of it, with a star-shaped hole down the middle. The star shape gives a large burning surface at the start for a great push, which then drops as the points burn away so the shuttle does not shake apart.' });
  for (const side of [-1, 1]) {
    const star = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; const r = i % 2 ? 0.5 : 1.15; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const geo = G.extrudeB(Array.from({ length: 40 }, (_, i) => [Math.cos((i / 40) * Math.PI * 2) * 1.72, Math.sin((i / 40) * Math.PI * 2) * 1.72]), 33, { bevel: 0.01, holes: [star] });
    b.add(prop, G.at(geo, { r: [Math.PI / 2, 0, 0] }), b.std('#7a4a3a', { rough: 0.9, double: true, name: 'propellant' }), { p: [side * SRB_X, PAD + 3.5 + 16.5, 0] });
  }

  // Orbiter
  const orb = b.part('orbiter_body', stack, { label: 'Orbiter fuselage', info: 'The spaceplane that carries the crew and the cargo, 37 metres long. It is the only part that goes to orbit and comes back to land like a glider. The black underside is covered in 24,000 heat tiles that stop it from burning up when it comes back at 28,000 km/h.' });
  const fus = G.profile([[2.4, 6.5], [3.0, 9], [3.3, 13], [3.3, 26], [3.0, 33], [2.3, 38], [1.4, 41.5], [0.5, 43.2], [0, 43.6]], { seg: 28, smooth: 2 });
  b.add(orb, G.at(fus, { s: [1, 1, 0.9] }), b.std('#d8d8d2', { rough: 0.5, name: 'orbiter' }), { p: [0, 0, ZC] });
  b.add(orb, G.at(G.profile([[2.42, 6.5], [3.0, 9], [3.3, 13], [3.3, 26], [3.0, 33], [2.3, 38], [1.4, 41.5], [0.5, 43.2], [0, 43.6]], { seg: 28, phiStart: Math.PI - 1.1, phiLen: 2.2 }), { s: [1.01, 1.0, 0.91] }), b.std('#1a1a1c', { rough: 0.8, name: 'tiles' }), { p: [0, 0, ZC] });
  b.add(orb, G.merge([-1, 1].map((s) => G.box(0.9, 0.6, 0.15).translate(s * 0.9, 39.6, 3.0 * 0.9 - 0.1 + 0.4))), b.std('#1a2a3a', { rough: 0.1, coat: 1, name: 'windows' }), { p: [0, 0, ZC] });
  b.add(orb, G.merge([-1, 1].map((s) => G.at(G.extrude([[0, 9], [2.6, 33], [12, 10], [12, 7.4], [0, 7.4]].map(([x, y]) => [x * s, y]), 0.7), { p: [0, 0, 0] }))), b.std('#d8d8d2', { rough: 0.5, name: 'orbiter' }), { p: [0, 0, ZC - 0.6] });
  b.add(orb, G.at(G.extrude([[-3, 10], [-3, 23], [-10.5, 13], [-10.5, 10]], 0.6), { r: [0, Math.PI / 2, 0] }), b.std('#d8d8d2', { rough: 0.5, name: 'orbiter' }), { p: [0, 0, ZC + 1.8] });
  b.add(orb, G.merge([-1, 1].map((s) => G.at(G.profile([[1.0, 0], [0.8, 3], [0.5, 4.5]], { seg: 12 }), { p: [s * 1.4, 6.0, 4.5] }))), 'steel', { p: [0, 0, ZC] });

  const eng = b.part('main_engines', stack, { label: 'Main engines', info: 'Three engines at the tail of the orbiter burning hydrogen and oxygen from the tank, each giving 1.8 million newtons of push. Their exhaust is nearly invisible, just water vapour, and the engines can be run to throttle up and down. They are used again on many flights.' });
  const ep = [[0, 1.2], [-1.5, -0.7], [1.5, -0.7]];
  ep.forEach(([x, z]) => b.add(eng, G.profile([[0.5, 7.0], [0.45, 6.2], [0.9, 4.8], [1.2, 3.6]], { seg: 16, smooth: 2 }), b.std('#5a5a5e', { rough: 0.4, metal: 0.8, double: true, name: 'bell' }), { p: [x * 0.9, 3.2 + 0.0, ZC + z - 0.0] }));

  const pb = b.part('payload', stack, { label: 'Payload (satellite)', info: 'A satellite in the cargo bay, as it would be when carried to orbit. The bay is 18 metres long and 4.6 metres across and can carry 25 tonnes. The shuttle launched the Hubble Space Telescope and built the International Space Station.' });
  b.add(pb, G.cyl(1.4, 1.4, 11, 14), b.std('#c9ccd0', { metal: 0.8, rough: 0.3, name: 'satellite' }), { p: [0, 22, ZC + 1.0] });
  b.add(pb, G.merge([-1, 1].map((s) => G.box(5.6, 0.2, 2.8).translate(s * 4.2, 0, 0))), b.std('#2f5a9a', { rough: 0.3, name: 'panel' }), { p: [0, 22, ZC + 0.6] });

  const doors = [-1, 1].map((s) => {
    const hinge = [s * 3.3 * Math.sin(0.95), 22, ZC + 3.3 * Math.cos(0.95) * 0.9];
    const d = b.moving(`bay_door_${s < 0 ? 'left' : 'right'}`, stack, { at: hinge, label: `Bay door ${s < 0 ? 'left' : 'right'}`, info: 'One of two long doors covering the cargo bay. In orbit they are opened because they carry the radiators that get rid of heat from the orbiter\'s electronics. Without them the orbiter would overheat in a few hours.' });
    b.add(d.part, G.at(G.profile([[3.36, 12.5], [3.36, 31.5]], { seg: 10, phiStart: s < 0 ? -0.95 : 0.0, phiLen: 0.95 }), { s: [1, 1, 0.9] }), b.std('#e8e8e4', { rough: 0.5, double: true, name: 'door' }), { p: [0, 0, ZC] });
    return { s, d };
  });
  b.place(stack, { p: [0, 0, 0] });

  const T = 6;
  const up = Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * T; return [t, [0, 0.9 * t * t * 0.9 + 0, 0]]; });
  b.clip('launch', [{ node: stack, move: up }]);
  b.clip('booster_sep', srbs.map((m, k) => ({ node: m.pivot, move: [[0, [0, 0, 0]], [0.4, [0, 0, 0]], [2.5, [(k ? 1 : -1) * 12, -22, -3]]], rotate: [[0, [0, 0, 0]], [0.4, [0, 0, 0]], [2.5, [0.5, 0, (k ? -1 : 1) * 0.25]]] })));
  b.clip('open_doors', doors.map(({ s, d }) => ({ node: d.pivot, rotate: [[0, [0, 0, 0]], [2.5, [0, -s * 2.2, 0]]] })));
}

const shell = ['part_external_tank', 'part_srb_left', 'part_srb_right'];
export const actions = [
  { id: 'launch', label: 'Launch', description: 'The engines and boosters light and the stack lifts off the pad, speeding up as it burns.', parts: ['part_orbiter_body', 'part_external_tank', 'part_srb_left', 'part_srb_right', 'part_main_engines'], durationSec: 6, loop: false, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_main_engines', params: { down: true, scale: 3 } }, { id: 'flame_flicker', part: 'part_srb_left', params: { down: true, scale: 3 } }, { id: 'flame_flicker', part: 'part_srb_right', params: { down: true, scale: 3 } }] },
  { id: 'booster_sep', label: 'Boosters drop away', description: 'Two minutes after launch the empty boosters fall away from the tank and tumble down to parachute into the sea.', parts: ['part_srb_left', 'part_srb_right'], durationSec: 2.5, loop: false, reversible: true },
  { id: 'open_doors', label: 'Open the bay doors', description: 'Once in orbit the two doors of the cargo bay swing open to show the payload and let the radiators shed heat.', parts: ['part_bay_door_left', 'part_bay_door_right', 'part_payload'], durationSec: 2.5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cut the tank and boosters open', description: 'Slices the tank and both boosters in half: the hydrogen tank and oxygen tank inside the orange tank, and the star-shaped bore of solid fuel in each booster.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.5, loop: false, reversible: true },
];
