import { ringOf, rod, spin } from '../../mech.mjs';

// Steam locomotive on a length of track, metres, facing +X. Wheels, coupling rods, main rods, crossheads and pistons
// are driven from the real crank geometry, one set on each side with the cranks a quarter turn apart.
export const meta = {
  grade: '6-8',
  description: 'A steam locomotive and tender on a short length of track: a boiler with tubes and a firebox, a chimney and whistle, a cab, three pairs of driving wheels joined by coupling rods, cylinders with pistons and a tender of coal and water. Run it and watch the rods and wheels, or cut the boiler open.',
};

const R = 0.85;
const AY = 1.0;
const XD = [0, 1.9, 3.8];
const CR = 0.45;
const LR = 3.2;
const ZS = 0.95;
const T = 3;
const SPEED_X = 6;
const alongX = { r: [0, 0, Math.PI / 2] };
const alongZ = { r: [Math.PI / 2, 0, 0] };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const black = b.std('#1d1f23', { metal: 0.5, rough: 0.5, coat: 0.3, name: 'loco_black' });
  const red = b.std('#a23326', { rough: 0.45, coat: 0.5, name: 'loco_red' });
  const trackBed = b.part('track', root, { label: 'Track', info: 'Two steel rails 1.435 metres apart on wooden sleepers laid in stone ballast. The wheels have a flange on the inside that keeps them on the rails.', fixed: true });
  b.add(trackBed, G.rbox(32, 0.1, 2.8, 0.03), b.std('#7d7a74', { rough: 1, name: 'ballast' }), { p: [0, 0.05, 0] });
  b.add(trackBed, G.merge(Array.from({ length: 42 }, (_, i) => G.at(G.box(0.26, 0.12, 2.5), { p: [-15.4 + i * 0.75, 0.17, 0] }))), 'woodDark');
  b.add(trackBed, G.merge([-0.7175, 0.7175].map((z) => G.at(G.box(32, 0.14, 0.08), { p: [0, 0.29, z] }))), 'steel');

  const train = b.group('pivot_train', root);
  const frame = b.part('frame', train, { label: 'Frame', info: 'A heavy plate frame between the wheels. The boiler, cab and cylinders are all bolted to it.' });
  b.add(frame, G.rbox(11, 0.3, 1.1, 0.06), black, { p: [1.5, 1.35, 0] });
  b.add(frame, G.rbox(0.2, 0.5, 1.8, 0.04), black, { p: [8.0, 1.2, 0] });
  b.add(frame, G.extrudeB([[7.2, 0.55], [8.4, 0.55], [8.0, 1.5], [7.2, 1.5]], 1.9, { bevel: 0.04 }), black);
  b.add(frame, G.rcyl(0.22, 0.14, 0.03, 18), 'chrome', { p: [8.4, 1.1, 0], r: [0, 0, Math.PI / 2] });

  const boiler = b.part('boiler', train, { label: 'Boiler', info: 'A long steel drum full of water, kept boiling by hot gas from the fire. The steam it makes is at about 16 times atmospheric pressure.' });
  b.add(boiler, G.at(G.profile([[0, -1.7], [1.05, -1.6], [1.1, -1.4], [1.1, 6.2], [1.15, 6.4], [1.15, 6.8], [0, 6.85]], { seg: 32, smooth: 2 }), { ...alongX, r: [0, 0, -Math.PI / 2] }), b.std('#1d1f23', { metal: 0.5, rough: 0.45, coat: 0.3, double: true, name: 'boiler_black' }), { p: [0, 2.75, 0] });
  b.add(boiler, G.merge([0.9, 2.2, 3.5, 4.8].map((x) => G.at(G.torus(1.115, 0.04, 5, 32), { p: [x, 0, 0], r: [0, Math.PI / 2, 0] }))), 'brass', { p: [0, 2.75, 0] });
  b.add(boiler, G.at(G.cyl(1.0, 1.0, 0.1, 28), { p: [6.75, 2.75, 0], ...alongX }), 'iron');
  b.add(boiler, G.at(G.rcyl(0.18, 0.1, 0.02, 14), { p: [6.9, 2.75, 0], ...alongX }), 'brass');
  const flue = b.part('flue_tubes', train, { label: 'Fire tubes', info: 'Dozens of small tubes run through the water from the firebox to the chimney. Hot gas flows through them and heats the water.' });
  b.add(flue, G.merge(Array.from({ length: 19 }, (_, i) => { const a = i * 2.4; const rr = 0.2 + 0.7 * Math.sqrt(i / 19); return G.at(G.cyl(0.07, 0.07, 7.6, 8), { p: [3.0, 2.75 + Math.cos(a) * rr, Math.sin(a) * rr], ...alongX }); })), b.std('#b6724a', { metal: 1, rough: 0.4, name: 'tube' }));
  const water = b.part('boiler_water', train, { label: 'Water', info: 'The tubes are always covered with water. The space above holds the steam.' });
  b.add(water, G.at(G.rbox(7.2, 1.0, 1.9, 0.2), {}), b.mat('water'), { p: [2.8, 2.35, 0] });
  const fb = b.part('firebox', train, { label: 'Firebox', info: 'A box at the back of the boiler where coal burns on a grate. The fireman shovels coal in through the door.' });
  b.add(fb, G.rbox(2.0, 1.6, 1.8, 0.15), b.std('#6b3a2a', { rough: 0.7, double: true, name: 'firebox' }), { p: [-0.7, 1.9, 0] });
  b.add(fb, G.rbox(1.2, 0.6, 0.9, 0.1), b.std('#ffb347', { emissive: '#ff6a1a', rough: 0.9, name: 'fire' }), { p: [-0.8, 1.55, 0] });
  const dome = b.part('steam_dome', train, { label: 'Steam dome', info: 'The highest point of the boiler. Dry steam collects here and goes off to the cylinders through the regulator valve.' });
  b.add(dome, G.profile([[0.42, 0], [0.42, 0.25], [0.35, 0.6], [0, 0.72]], { seg: 20, smooth: 3 }), 'brass', { p: [1.9, 3.8, 0] });
  b.add(dome, G.profile([[0.28, 0], [0.28, 0.2], [0.2, 0.42], [0, 0.5]], { seg: 16, smooth: 3 }), b.std('#1d1f23', { metal: 0.6, rough: 0.4, name: 'sand' }), { p: [3.3, 3.8, 0] });
  const chim = b.part('chimney', train, { label: 'Chimney', info: 'The exhaust steam from the cylinders goes up the chimney and drags the hot gas through the tubes, which makes the fire burn harder.' });
  b.add(chim, G.profile([[0.16, 0], [0.2, 0.1], [0.26, 0.55], [0.4, 0.82], [0.46, 0.9], [0.42, 0.95]], { seg: 22, smooth: 3 }), black, { p: [6.3, 3.85, 0] });
  const whistle = b.part('whistle', train, { label: 'Whistle', info: 'Steam blown across a brass bell makes the whistle. Drivers sound it as a warning.' });
  b.add(whistle, G.cyl(0.05, 0.05, 0.4, 8), 'brass', { p: [0.1, 3.65, 0] });
  b.add(whistle, G.profile([[0, 0], [0.12, 0.05], [0.12, 0.28], [0, 0.3]], { seg: 14 }), 'brass', { p: [0.1, 3.9, 0] });
  const cab = b.part('cab', train, { label: 'Cab', info: 'The driver and the fireman work here. The driver has the regulator, the brake and the reverser, and the fireman shovels the coal.' });
  b.add(cab, G.merge([-1, 1].map((s) => G.at(G.rbox(2.6, 2.2, 0.08, 0.02), { p: [-2.0, 3.1, s * 1.1] }))), red);
  b.add(cab, G.rbox(2.8, 0.1, 2.5, 0.03), red, { p: [-2.0, 4.3, 0] });
  b.add(cab, G.rbox(0.1, 2.2, 2.2, 0.03), red, { p: [-3.3, 3.1, 0] });
  b.add(cab, G.rbox(2.8, 0.1, 2.3, 0.02), black, { p: [-2.0, 2.0, 0] });
  b.add(cab, G.merge([-1, 1].map((s) => G.at(G.rbox(0.9, 0.55, 0.04, 0.01), { p: [-2.0, 3.3, s * 1.15] }))), b.std('#17181a', { rough: 0.3, name: 'cab_window' }));
  const lamp = b.part('headlamp', train, { label: 'Headlamp', info: 'A big lamp at the front lets the driver see the track at night.' });
  b.add(lamp, G.at(G.cyl(0.26, 0.26, 0.3, 18), { p: [6.9, 3.4, 0], ...alongX }), 'brass');
  b.add(lamp, G.at(G.sphere(0.2, 12, 8), { p: [7.1, 3.4, 0] }), b.std('#fff6d0', { emissive: '#ffe9a0', rough: 0.2, name: 'lamp' }));

  // driving wheels, rods, pistons
  const wheelPivots = [];
  const wheelPart = b.part('driving_wheels', train, { label: 'Driving wheels', info: 'Three pairs of big wheels joined by coupling rods, so all six share the pull. Big wheels roll a long way for each turn.' });
  for (const x of XD) for (const s of [-1, 1]) {
    const pv = b.group(`pivot_wheel_${x}_${s}`, wheelPart, { p: [x, AY, s * 0.72] });
    wheelPivots.push(pv);
    b.add(pv, G.at(G.profile([[0.72, -0.07], [0.8, -0.07], [R - 0.02, -0.04], [R, 0], [R - 0.02, 0.04], [0.8, 0.07], [0.72, 0.07]], { seg: 40 }), alongZ), black);
    b.add(pv, G.at(G.cyl(0.15, 0.15, 0.2, 14), alongZ), 'iron');
    b.add(pv, ringOf(9, (a) => G.at(G.box(0.58, 0.07, 0.07), { p: [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0], r: [0, 0, a] })), black);
    b.add(pv, G.at(G.cyl(0.12, 0.12, 0.14, 10), { p: [CR * Math.cos(s > 0 ? 0 : Math.PI / 2), CR * Math.sin(s > 0 ? 0 : Math.PI / 2), s * 0.1], ...alongZ }), 'brass');
    b.add(pv, G.at(G.cyl(0.07, 0.07, 0.12, 8), { p: [0, 0, 0], ...alongZ }), 'steel');
    b.add(pv, G.at(G.cyl(0.13, 0.13, 0.05, 14), { p: [0, 0, s * 0.1], ...alongZ }), 'brass');
  }
  const sides = [1, -1].map((s) => {
    const phi0 = s > 0 ? 0 : Math.PI / 2;
    const pin = (sv) => [CR * Math.cos(phi0 - sv), CR * Math.sin(phi0 - sv)];
    const coupling = b.group(`pivot_coupling_${s}`, train, { p: [0, 0, 0] });
    const cr = b.part(s > 0 ? 'coupling_rod_right' : 'coupling_rod_left', coupling, { label: s > 0 ? 'Coupling rod, right' : 'Coupling rod, left', info: 'A steel bar joining the crank pins of the three wheels. It moves in a circle, and makes all three wheels turn together.' });
    b.add(cr, G.rbox(XD[2] - XD[0] + 0.5, 0.14, 0.05, 0.02), 'steel', { p: [(XD[0] + XD[2]) / 2 + pin(0)[0], AY + pin(0)[1], s * 1.08] });
    const xs = b.group(`pivot_slide_${s}`, train);
    const sl = b.part(s > 0 ? 'piston_right' : 'piston_left', xs, { label: s > 0 ? 'Piston and crosshead, right' : 'Piston and crosshead, left', info: 'Steam pushes the piston to and fro in the cylinder. The crosshead guides the end of the piston rod so it keeps straight.' });
    const x0 = XD[1] + CR + Math.sqrt(LR * LR);
    b.add(sl, G.at(G.cyl(0.07, 0.07, 1.5, 8), { p: [x0 + 0.6, AY, s * ZS * 1.0], ...alongX }), 'chrome');
    b.add(sl, G.rbox(0.45, 0.3, 0.22, 0.03), 'brass', { p: [x0, AY, s * ZS] });
    b.add(sl, G.at(G.rcyl(0.27, 0.22, 0.03, 18), { p: [x0 + 1.3, AY, s * ZS], ...alongX }), 'iron');
    const mr = b.group(`pivot_main_rod_${s}`, train, { p: [x0, AY, s * (ZS + 0.12)] });
    const mrp = b.part(s > 0 ? 'main_rod_right' : 'main_rod_left', mr, { label: s > 0 ? 'Main rod, right' : 'Main rod, left', info: 'The long rod from the crosshead to the crank pin of the middle wheel. It changes the to-and-fro of the piston into turning.' });
    b.add(mrp, G.rbox(LR, 0.16, 0.06, 0.02), 'steel', { p: [-LR / 2, 0, 0] });
    return { s, phi0, pin, coupling, xs, mr, x0 };
  });
  const cyls = b.part('cylinders', train, { label: 'Cylinders', info: 'Steam is let in at one end and then the other, pushing the piston both ways. Each stroke turns the wheels a half turn.' });
  for (const s of [-1, 1]) {
    b.add(cyls, G.at(G.rcyl(0.32, 1.45, 0.05, 22), { p: [sides[0].x0 + 1.3, AY, s * ZS], ...alongX }), b.std('#1d1f23', { metal: 0.5, rough: 0.5, coat: 0.3, double: true, name: 'cyl' }));
    b.add(cyls, G.rbox(1.1, 0.34, 0.34, 0.06), black, { p: [sides[0].x0 + 1.3, AY + 0.42, s * ZS] });
  }

  // tender
  const ten = b.part('tender', train, { label: 'Tender', info: 'A wagon behind the loco that carries about 10 tonnes of coal and 20,000 litres of water. A locomotive can use a tonne of coal for every 25 kilometres.' });
  b.add(ten, G.rbox(5.4, 1.6, 2.5, 0.12), black, { p: [-8.0, 1.9, 0] });
  b.add(ten, G.rbox(5.6, 0.2, 2.6, 0.04), red, { p: [-8.0, 2.75, 0] });
  b.add(ten, G.at(G.blob(1.2, { seed: 5, amp: 0.2, squash: [2.1, 0.6, 1.0] }), {}), b.std('#2a1a14', { rough: 1, name: 'coal' }), { p: [-8.0, 3.0, 0] });
  b.add(ten, G.rbox(1.0, 0.3, 0.3, 0.05), 'iron', { p: [-5.0, 1.4, 0] });
  b.add(ten, G.rbox(0.9, 0.5, 2.0, 0.05), black, { p: [-5.5, 1.1, 0] });
  const bogieWheels = [];
  for (const bx of [-9.4, -6.6]) for (const dx of [-0.5, 0.5]) for (const s of [-1, 1]) {
    const pv = b.group(`pivot_tender_wheel_${bx}_${dx}_${s}`, ten, { p: [bx + dx, 0.55, s * 0.72] });
    b.add(pv, G.at(G.profile([[0.1, -0.07], [0.45, -0.06], [0.5, 0], [0.45, 0.06], [0.1, 0.07]], { seg: 22 }), alongZ), black);
    b.add(pv, G.at(G.cyl(0.07, 0.07, 0.12, 8), alongZ), 'steel');
    bogieWheels.push(pv);
  }

  // clips
  const turns = SPEED_X / (2 * Math.PI * R);
  const ang = (t) => 2 * Math.PI * turns * (t / T);
  const sample = Array.from({ length: 49 }, (_, i) => (i / 48) * T);
  const tracks = [
    { node: train, move: [[0, [-SPEED_X / 2, 0, 0]], [T, [SPEED_X / 2, 0, 0]]] },
    ...wheelPivots.map((pv) => ({ node: pv, rotate: sample.map((t) => [t, [0, 0, -ang(t)]]) })),
    ...bogieWheels.map((pv) => ({ node: pv, rotate: sample.map((t) => [t, [0, 0, -ang(t) * (R / 0.5)]]) })),
  ];
  for (const { phi0, pin, coupling, xs, mr, x0 } of sides) {
    const pos = (t) => pin(ang(t));
    const [px0, py0] = pin(0);
    tracks.push({ node: coupling, move: sample.map((t) => [t, [pos(t)[0] - px0, pos(t)[1] - py0, 0]]) });
    const slide = (t) => { const [px, py] = pos(t); return XD[1] + px + Math.sqrt(LR * LR - py * py) - x0; };
    tracks.push({ node: xs, move: sample.map((t) => [t, [slide(t), 0, 0]]) });
    tracks.push({ node: mr, move: sample.map((t) => [t, [slide(t), 0, 0]]), rotate: sample.map((t) => { const [, py] = pos(t); return [t, [0, 0, Math.asin(py / LR)]]; }) });
  }
  b.clip('run', tracks);
  b.clip('wheels_only', [...wheelPivots.map((pv) => ({ node: pv, rotate: spin(2, 2, 2, -1, 16) })), ...sides.map(({ pin, coupling }) => ({ node: coupling, move: Array.from({ length: 33 }, (_, i) => { const t = (i / 32) * 2; const a = (t / 2) * 4 * Math.PI; return [t, [pin(a)[0] - pin(0)[0], pin(a)[1] - pin(0)[1], 0]]; }) }))]);
}

const shell = ['part_boiler', 'part_firebox', 'part_tender'];

export const actions = [
  { id: 'run', label: 'Run along the track', description: 'The locomotive and tender roll forward. The pistons push the main rods, the cranks turn the wheels, and the coupling rods carry the drive to all six wheels.', parts: ['part_driving_wheels', 'part_main_rod_right', 'part_main_rod_left', 'part_coupling_rod_right', 'part_coupling_rod_left', 'part_piston_right', 'part_piston_left'], durationSec: T, loop: true, reversible: true },
  { id: 'wheels_only', label: 'Turn the wheels in place', description: 'The wheels and rods go round without the train moving, so each rod can be followed.', parts: ['part_driving_wheels', 'part_coupling_rod_right', 'part_coupling_rod_left'], durationSec: 2, loop: true, reversible: true },
  { id: 'steam', label: 'Puff steam', description: 'Exhaust steam puffs out of the chimney and the whistle blows.', parts: ['part_chimney', 'part_whistle'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_chimney', params: { scale: 0.6 } }, { id: 'vapor_plume', part: 'part_whistle', params: { scale: 0.25 } }] },
  { id: 'fire', label: 'Stoke the fire', description: 'The fire in the firebox flickers and glows.', parts: ['part_firebox'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_firebox' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the boiler, the firebox and the tender so the tubes, the water and the coal can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
