import { gear, ringOf, spin } from '../../mech.mjs';

// Overshot water wheel on a stone wall, one unit is a centimetre. Water from the flume fills the buckets on the
// right-hand side. The full buckets are heavier, so the wheel turns clockwise, and a gear on the axle takes the power off.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'An overshot water wheel: a wooden wheel with sixteen buckets, a flume that carries water over the top, a tail-race pool, and a gear on the axle that passes the power on to a mill. Water falls into the buckets on one side, and their weight turns the wheel.',
};

const AX = 105;
const R = 78;
const N = 16;
const T = 8;
const alongZ = { r: [Math.PI / 2, 0, 0] };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const stone = b.std('#9c9a92', { rough: 1, name: 'stone' });

  const wall = b.part('wall', root, { label: 'Mill wall', info: 'A thick stone wall with a bearing on each side for the axle.', fixed: true });
  b.add(wall, G.rbox(40, 150, 24, 1.5), stone, { p: [-62, 75, -3] });
  b.add(wall, G.rbox(18, 150, 24, 1.5), stone, { p: [-12, 75, -3] });
  b.add(wall, G.rbox(34, 28, 24, 1.5), stone, { p: [-37, 14, -3] });
  b.add(wall, G.rbox(34, 14, 24, 1.5), stone, { p: [-37, 143, -3] });
  b.add(wall, G.rbox(6, 10, 6, 0.5), 'iron', { p: [0, AX, -17] });
  b.add(wall, G.rbox(190, 6, 80, 1.2), b.std('#6b5a42', { rough: 1, name: 'ground' }), { p: [20, 3, 0] });

  const flume = b.part('flume', root, { label: 'Flume', info: 'A wooden channel that carries water from the mill pond to the top of the wheel. Because the water falls from above, the wheel uses its weight, not only its speed.', fixed: true });
  b.add(flume, G.rbox(86, 6, 28, 0.8), 'wood', { p: [72, 176, 0] });
  b.add(flume, G.merge([-1, 1].map((s) => G.at(G.rbox(150, 14, 3, 0.5), { p: [105, 182, s * 12.5] }))), 'wood');
  b.add(flume, G.merge([60, 105].flatMap((x) => [-1, 1].map((s) => G.at(G.rbox(5, 172, 5, 0.6), { p: [x, 88, s * 13] })))), 'woodDark');
  b.add(flume, G.rbox(86, 8, 26, 0.5), b.mat('water'), { p: [72, 181, 0] });
  const pool = b.part('pool', root, { label: 'Tail pool', info: 'The water that has done its work collects in the pool under the wheel and runs back to the stream.', fixed: true });
  b.add(pool, G.rbox(150, 6, 70, 0.8), b.mat('water'), { p: [20, 4, 0] });

  const rot = b.group('pivot_wheel', root, { p: [0, AX, 0] });
  const axle = b.part('axle', rot, { label: 'Axle', info: 'A strong oak beam through the middle. All the turning force of the wheel goes through it.' });
  b.add(axle, G.at(G.cyl(5.5, 5.5, 58, 16), alongZ), 'woodDark');
  b.add(axle, G.at(G.cyl(2.2, 2.2, 66, 12), alongZ), 'iron');
  const wheel = b.part('wheel', rot, { label: 'Wheel', info: 'Two wooden rims joined by spokes. They hold the buckets in a ring.' });
  for (const z of [-20, 20]) {
    b.add(wheel, G.at(G.profile([[R - 8, -2.5], [R, -2.5], [R, 2.5], [R - 8, 2.5], [R - 8, -2.5]], { seg: 48 }), alongZ), 'wood', { p: [0, 0, z] });
    b.add(wheel, ringOf(8, (a) => G.at(G.rbox(R - 6, 5, 4, 0.8), { p: [Math.cos(a) * (R - 6) * 0.5, Math.sin(a) * (R - 6) * 0.5, z], r: [0, 0, a] })), 'wood');
  }
  const buckets = b.part('buckets', rot, { label: 'Buckets', info: 'Sixteen wooden boxes round the rim. On the side where water falls in they fill up, and the full buckets are heavier than the empty ones on the other side.' });
  b.add(buckets, ringOf(N, (a) => {
    const g = G.merge([G.at(G.box(2, 16, 38), { p: [0, 0, 0] }), G.at(G.box(12, 2, 38), { p: [6, -8, 0] })]);
    return G.at(g, { p: [Math.cos(a) * (R - 9), Math.sin(a) * (R - 9), 0], r: [0, 0, a - 0.35] });
  }), 'woodDark');
  const water = b.part('buckets_water', rot, { label: 'Water in the buckets', info: 'Water that the buckets carry down the right side. By the bottom of the wheel they have emptied into the pool.' });
  const ws = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const deg = ((a * 180) / Math.PI + 360) % 360;
    if (deg > 285 || deg < 15 || (deg > 15 && deg < 105)) ws.push(G.at(G.rbox(7, 7, 34, 1.5), { p: [Math.cos(a) * (R - 12), Math.sin(a) * (R - 12), 0], r: [0, 0, a - 0.35] }));
  }
  b.add(water, G.merge(ws), b.mat('water'));

  const gears = b.part('gears', root, { label: 'Gears', info: 'A large wooden gear on the axle meshes with a small one. The small gear turns faster than the wheel, which suits a mill stone.' });
  b.add(gears, G.at(gear(32, 30, 8, { bevel: 0.6, hole: 6, web: 6 }), { p: [0, AX, 36], ...alongZ }), 'woodDark');
  const pin = b.group('pivot_pinion', root, { p: [-37.5 - 0.0, AX, 36] });
  const pin2 = b.part('pinion', pin, { label: 'Pinion', info: 'Sixteen teeth on a wooden barrel. It turns twice for each turn of the big gear, in the other direction, and carries the power on to the mill.' });
  b.add(pin2, G.at(gear(16, 15, 8, { bevel: 0.4, hole: 3 }), { r: [Math.PI / 2, 0, 0] }), 'wood');
  b.add(pin2, G.at(G.cyl(2.2, 2.2, 40, 10), alongZ), 'iron', { p: [0, 0, 8] });
  b.add(pin2, G.at(G.rcyl(8, 5, 0.6, 20), alongZ), 'iron', { p: [0, 0, 25] });

  const stream = b.part('stream', root, { label: 'Falling water', info: 'The jet of water that leaves the flume and drops into the top buckets.' });
  b.add(stream, G.rbox(14, 90, 24, 1), b.std('#6fb2f0', { alpha: 0.7, rough: 0.1, double: true, name: 'stream' }), { p: [30, 131, 0] });

  b.clip('turn', [{ node: rot, rotate: spin(T, 2, 1, -1, 16) }, { node: pin, rotate: spin(T, 2, 2, 1, 16) }]);
}

const loopPath = [[30, 178, 0], [30, 138, 0], [62, 100, 0], [30, 60, 0], [-30, 30, 0], [-30, 12, 0]].map((p) => p.map((v) => v / 100));
export const actions = [
  { id: 'turn', label: 'Turn the wheel', description: 'The wheel turns clockwise once every eight seconds, and the small gear turns twice as fast the other way.', parts: ['part_wheel', 'part_buckets', 'part_axle', 'part_gears', 'part_pinion'], durationSec: T, loop: true, reversible: true },
  { id: 'pour', label: 'Pour water', description: 'Water streams over the end of the flume and drops into the buckets on the right.', parts: ['part_flume', 'part_stream', 'part_buckets_water'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'rain_streaks', part: 'part_stream' }] },
  { id: 'follow_water', label: 'Follow the water', description: 'Dots follow one lot of water from the flume, down the right side of the wheel in a bucket and into the pool.', parts: ['part_flume', 'part_buckets', 'part_pool'], durationSec: 4, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_buckets', params: { path: loopPath, speed: 0.2 } }] },
  { id: 'gear_show', label: 'Show the gear ratio', description: 'The big gear and pinion glow while the wheel turns, to show the power being taken off.', parts: ['part_gears', 'part_pinion'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_gears' }] },
];
