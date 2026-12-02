import { spin, rod } from '../../mech.mjs';
import { crawlerSide } from '../../crawler.mjs';
import { addRam, pin } from '../../rams.mjs';

// A crawler excavator, metres: 9 m long with the arm out, 3 m wide, 3.2 m tall, facing +X. The upper body turns on a ring. The boom, the
// stick and the bucket are three links, each moved by a ram in the plane of the arm. The ram positions are worked out to follow the
// joints. A real excavator has a second ram on each joint and many pipes.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'An excavator with two tracks, a turning upper body with a cab, engine and counterweight, a boom, a stick, a bucket with teeth, and three hydraulic rams. Dig and lift a scoop, swing the arm round, drive forward, or cut the hood open to see the engine.',
};

const A1 = 0.4;
const A2 = -1.6;
const A3 = 0;
const P1 = [0.9, 1.9];
const P2 = [5.3, 0.1];
const P3 = [2.8, 0];
const R2 = (a, [x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const at = (P, a, v) => { const r = R2(a, v); return [P[0] + r[0], P[1] + r[1]]; };

export async function build(b) {
  const { G } = b;
  const ex = b.group('pivot_excavator', b.root, {});
  const orange = b.std('#e07a14', { rough: 0.5, coat: 0.25, name: 'excavator_paint' });
  const dark = b.std('#2a2d31', { rough: 0.7, name: 'excavator_dark' });
  const gray = b.std('#4a5058', { rough: 0.6, name: 'counterweight' });
  const L = crawlerSide(b, ex, 1, { L: 3.9, H: 1.1, T: 0.7, zc: 1.3 });
  const Rt = crawlerSide(b, ex, -1, { L: 3.9, H: 1.1, T: 0.7, zc: 1.3 });
  const ca = b.part('carriage', ex, { label: 'Carriage', info: 'The lower frame between the two tracks. It carries the ring that the upper body turns on, and the motors that drive each track. The machine can drive and dig in different directions since the upper body turns on its own.' });
  b.add(ca, G.rbox(3.2, 0.5, 2.4, 0.1), dark, { p: [0, 0.85, 0] });
  b.add(ca, G.cyl(0.95, 1.05, 0.35, 28), b.std('#6e737a', { metal: 0.6, rough: 0.5, name: 'swing_ring' }), { p: [0, 1.25, 0] });

  const swing = b.group('pivot_swing', ex, {});
  const tt = b.part('upper_body', swing, { label: 'Upper body', info: 'The part that turns on the ring, a full circle, driven by a hydraulic motor. It carries the cab, the engine, the counterweight and the boom, so the operator can dig anywhere round the machine without moving the tracks.' });
  b.add(tt, G.rbox(3.7, 0.35, 2.6, 0.1), orange, { p: [0, 1.58, 0] });
  b.add(tt, G.rbox(0.55, 0.7, 0.8, 0.06), orange, { p: [0.9, 2.0, 0] });
  const cw = b.part('counterweight', swing, { label: 'Counterweight', info: 'A heavy block of cast iron at the back. It balances the weight of the arm and the bucket, in the way a child on one end of a seesaw is balanced by one at the other, so the excavator does not tip forward when it lifts a load.' });
  b.add(cw, G.rbox(1.0, 1.3, 2.5, 0.15), gray, { p: [-1.45, 2.3, 0] });
  const hood = b.part('engine_hood', swing, { label: 'Engine hood', info: 'The cover over the engine, with a grille so that air can flow through the radiator. The hood has doors on hinges so the engine can be serviced.' });
  b.add(hood, G.rbox(1.3, 0.95, 1.9, 0.12), orange, { p: [-0.35, 2.25, 0] });
  const en = b.part('engine', swing, { label: 'Engine and pump', info: 'A diesel engine drives a hydraulic pump that pushes oil at high pressure through hoses to the rams and the motors. The driver\'s levers open valves to choose which ram gets the oil, and how fast.' });
  b.add(en, G.rbox(0.9, 0.6, 0.75, 0.06), b.std('#4a5058', { metal: 0.4, rough: 0.5, name: 'engine_block' }), { p: [-0.55, 2.1, 0] });
  b.add(en, G.cyl(0.25, 0.25, 0.5, 14).rotateZ(Math.PI / 2), b.std('#a82820', { rough: 0.6, name: 'pump' }), { p: [0.05, 2.1, 0] });
  const cab = b.part('cab', swing, { label: 'Cab', info: 'The operator\'s cabin, with a seat, two joysticks, a heater and windows all round, and a roof that holds up if something falls. It sits to one side of the boom so that the driver can see the bucket.' });
  b.add(cab, G.rbox(1.25, 1.7, 1.0, 0.14), orange, { p: [0.7, 2.55, 0.8] });
  b.add(cab, G.merge([G.rbox(0.04, 1.0, 0.8, 0.04).translate(1.34, 2.75, 0.8), G.rbox(1.0, 0.9, 0.04, 0.04).translate(0.7, 2.75, 1.31)]), b.std('#a8d0ea', { alpha: 0.4, rough: 0.1, double: true, name: 'cab_glass' }));
  b.add(cab, G.rbox(0.45, 0.14, 0.45, 0.04), b.std('#17181a', { rough: 0.9, name: 'seat' }), { p: [0.55, 1.9, 0.8] });

  const boomG = b.group('pivot_boom', swing, { p: [P1[0], P1[1], 0], r: [0, 0, A1] });
  const boom = b.part('boom', boomG, { label: 'Boom', info: 'The long bent beam that lifts and lowers the whole arm. It is bent in the middle like a banana to give more reach and more depth for digging. It is a box of welded steel plate, hollow, so it is strong and not heavy.' });
  b.add(boom, G.at(G.sweep([[0, 0, 0], [1.8, 0.55, 0], [3.8, 0.7, 0], [5.3, 0.1, 0]], (t) => 0.32 - 0.1 * t, { seg: 18, radial: 8 }), { s: [1, 1, 1.3] }), orange);
  b.add(boom, pin([0, 0, 0], 0.16, 0.9), dark);
  b.add(boom, pin([P2[0], P2[1], 0], 0.14, 0.7), dark);
  const stickG = b.group('pivot_stick', boomG, { p: [P2[0], P2[1], 0], r: [0, 0, A2] });
  const stick = b.part('stick', stickG, { label: 'Stick (arm)', info: 'The shorter beam on the end of the boom. It swings the bucket in towards the machine to drag soil, or out to reach. In a dig, the stick does most of the pulling.' });
  b.add(stick, G.at(G.sweep([[0, 0, 0], [1.4, 0.1, 0], [2.8, 0, 0]], (t) => 0.24 - 0.07 * t, { seg: 10, radial: 8 }), { s: [1, 1, 1.4] }), orange);
  b.add(stick, G.merge([rod([0, 0, 0.3], [0.15, -0.65, 0.3], 0.07), rod([0, 0, -0.3], [0.15, -0.65, -0.3], 0.07)]), dark);
  b.add(stick, pin([P3[0], P3[1], 0], 0.12, 0.7), dark);
  const bucketG = b.group('pivot_bucket', stickG, { p: [P3[0], P3[1], 0], r: [0, 0, A3] });
  const bucket = b.part('bucket', bucketG, { label: 'Bucket', info: 'A steel scoop with strong teeth along the front edge. The teeth cut and break the soil, and wear out so they are bolted on to be replaced. A bucket of this size holds about half a cubic metre, roughly a tonne of soil.' });
  b.add(bucket, G.extrudeB([[-0.05, 0.2], [0.55, 0.3], [1.0, -0.2], [0.95, -0.7], [0.3, -0.85], [-0.2, -0.4]], 1.2, { bevel: 0.04 }), b.std('#6e737a', { metal: 0.5, rough: 0.55, name: 'bucket_steel' }));
  b.add(bucket, G.merge([-0.45, -0.22, 0, 0.22, 0.45].map((z) => G.cone(0.07, 0.28, 5).rotateZ(-Math.PI / 2 - 0.3).translate(1.0, -0.62, z * 1.2))), b.std('#cfd3d8', { metal: 0.6, rough: 0.5, name: 'tooth' }));

  const rb = b.group('', swing, { p: [0, 0, 0.5] });
  const bm = addRam(b, rb, 'boom_ram', { A: [0.2, 1.75], B0: at(P1, A1, [1.6, -0.35]), P: P1, label: 'Boom ram', info: 'Lifts the boom. It is long and thick because it carries the weight of the whole arm and the load.' });
  const sr = addRam(b, boomG, 'stick_ram', { A: [3.2, 1.05], B0: at(P2, A2, [0.15, -0.65]), P: P2, label: 'Stick ram', info: 'Pushes the stick out or pulls it in, to reach and to dig.' });
  const br = addRam(b, stickG, 'bucket_ram', { A: [1.8, 0.35], B0: at(P3, A3, [0.1, 0.55]), P: P3, label: 'Bucket ram', info: 'Curls the bucket in to scoop soil and tips it out to dump.' });

  const T = [0, 1.2, 2.4, 3.6, 5.0, 6.2, 7.4];
  const D = [[0, 0, 0], [-0.12, 0.4, 0.25], [-0.05, 0, 0.25], [-0.05, -0.1, -0.7], [0.45, -0.3, -0.7], [0.45, -0.3, 0.4], [0, 0, 0]];
  const arm = (k) => T.map((t, i) => [t, D[i][k]]);
  b.clip('dig', [
    { node: boomG, rotate: arm(0).map(([t, a]) => [t, [0, 0, a]]) }, { node: stickG, rotate: arm(1).map(([t, a]) => [t, [0, 0, a]]) }, { node: bucketG, rotate: arm(2).map(([t, a]) => [t, [0, 0, a]]) },
    { node: swing, rotate: [[0, [0, 0, 0]], [3.6, [0, 0, 0]], [5.0, [0, 1.2, 0]], [6.2, [0, 1.2, 0]], [7.4, [0, 0, 0]]] },
    ...bm.tracks(arm(0)), ...sr.tracks(arm(1)), ...br.tracks(arm(2)),
  ]);
  b.clip('swing', [{ node: swing, rotate: [[0, [0, 0, 0]], [2, [0, 1.57, 0]], [4, [0, -1.57, 0]], [6, [0, 0, 0]]] }]);
  const wh = [...L.pivots, ...Rt.pivots];
  b.clip('drive', [{ node: ex, move: [[0, [0, 0, 0]], [4, [6, 0, 0]]] }, ...wh.map((p) => ({ node: p, rotate: spin(4, 2, 6 / (2 * Math.PI * 0.4), -1, 16) }))]);
}

const shell = ['part_engine_hood', 'part_upper_body'];
export const actions = [
  { id: 'dig', label: 'Dig and lift', description: 'The arm reaches out, drags the bucket in along the ground, curls it to hold a scoop, lifts it and swings it round, and then tips it out. Each of the three rams moves one joint, and they keep joined as the links turn.', parts: ['part_boom', 'part_stick', 'part_bucket', 'part_boom_ram', 'part_stick_ram', 'part_bucket_ram'], durationSec: 7.4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'swing', label: 'Swing the upper body', description: 'The upper body, the cab and the arm swing a quarter turn to the left and a quarter turn to the right on the ring, while the tracks stay still.', parts: ['part_upper_body', 'part_cab', 'part_boom'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'drive', label: 'Drive forward', description: 'The tracks carry the excavator 6 metres forward and all the wheels turn.', parts: ['part_track_left', 'part_track_right', 'part_wheels_left', 'part_wheels_right'], durationSec: 4, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cut the hood open', description: 'Cuts the engine hood and the deck of the upper body in half to show the diesel engine and the hydraulic pump.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
