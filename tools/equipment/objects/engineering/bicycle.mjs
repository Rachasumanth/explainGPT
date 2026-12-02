import { bar, gear, ringOf, rod, cycle } from '../../mech.mjs';

// Bicycle, metres, facing +X. Crank, chain wheels and wheels turn about Z. The rear wheel turns three times for each
// turn of the pedals (48 teeth on the chainring, 16 on the sprocket).
export const meta = {
  grade: '6-8',
  description: 'A bicycle: a diamond frame, two spoked wheels, handlebars and fork, saddle, pedals and crank, a chainring and chain driving a rear sprocket, and rim brakes. Pedal to see the gear ratio turn the rear wheel three times for every turn of the crank.',
};

const RW = [-0.5, 0.34];
const FW = [0.5, 0.34];
const BB = [0, 0.28];
const SEAT = [-0.12, 0.78];
const HEAD_T = [0.4, 0.78];
const HEAD_B = [0.44, 0.67];
const RING = 0.097;
const COG = 0.033;
const T = 3;

const p3 = (xy, z = 0) => [xy[0], xy[1], z];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const paint = b.std('#c4402f', { rough: 0.35, coat: 0.8, name: 'frame_paint' });
  const alongZ = { r: [Math.PI / 2, 0, 0] };

  const frame = b.part('frame', root, { label: 'Frame', info: 'Two triangles of steel tube. Triangles cannot be squashed out of shape, so the frame stays stiff while it carries the rider.' });
  const tube = (a, c, r = 0.016) => rod(p3(a), p3(c), r, 10);
  b.add(frame, G.merge([tube(BB, SEAT), tube(SEAT, HEAD_T, 0.015), tube(BB, HEAD_B, 0.018), tube(HEAD_T, HEAD_B, 0.02)]), paint);
  for (const z of [-0.055, 0.055]) {
    b.add(frame, G.merge([rod([...SEAT, z * 0.5], [...RW, z], 0.009, 8), rod([BB[0], BB[1], z * 0.9], [...RW, z], 0.009, 8)]), paint);
  }
  b.add(frame, G.at(G.rcyl(0.027, 0.07, 0.01, 14), alongZ), 'steel', { p: [BB[0], BB[1], 0] });
  b.add(frame, rod([SEAT[0] - 0.01, SEAT[1], 0], [SEAT[0] - 0.025, SEAT[1] + 0.12, 0], 0.012, 8), 'chrome');

  const saddle = b.part('saddle', root, { label: 'Saddle', info: 'A padded seat on a post that slides in the frame to set the height.' });
  b.add(saddle, G.at(G.extrudeB([[-0.1, 0], [0.12, 0.01], [0.15, 0.045], [-0.11, 0.05]], 0.14, { bevel: 0.025 }), { p: [SEAT[0] - 0.03, SEAT[1] + 0.12, 0] }), 'plastic:#1b1c1f');

  const steer = b.group('pivot_steer', root, { p: [0.42, 0.72, 0] });
  const fork = b.part('fork', steer, { label: 'Fork', info: 'Holds the front wheel and turns with the handlebars. It curves forward a little so the bike steers itself straight.' });
  for (const z of [-0.045, 0.045]) b.add(fork, G.sweep([[0.44 - 0.42, 0.67 - 0.72, z], [0.46 - 0.42, 0.5 - 0.72, z], [FW[0] - 0.42, FW[1] - 0.72, z]], 0.011, { seg: 12, radial: 8 }), 'chrome');
  b.add(fork, G.rbox(0.05, 0.02, 0.1, 0.005), 'chrome', { p: [0.0, -0.045, 0] });
  const hb = b.part('handlebar', steer, { label: 'Handlebars', info: 'Turning the bars turns the fork and front wheel about the steering axis, which is how you change direction.' });
  b.add(hb, rod([-0.02, -0.03, 0], [-0.04, 0.17, 0], 0.014, 8), 'chrome');
  b.add(hb, G.sweep([[-0.05, 0.17, -0.22], [-0.04, 0.17, -0.1], [-0.04, 0.17, 0.1], [-0.05, 0.17, 0.22]], 0.011, { seg: 20, radial: 8 }), 'chrome');
  b.add(hb, G.merge([-1, 1].map((s) => G.at(G.rcyl(0.016, 0.1, 0.006, 12), { p: [-0.05, 0.17, s * 0.19], r: [Math.PI / 2, 0, 0] }))), 'rubber');
  const brake = b.moving('brake_lever', steer, { at: [-0.0, 0.18, 0.15], label: 'Brake lever', info: 'Squeeze it and a cable pulls two rubber pads onto the rim. Friction turns the energy of motion into heat.' });
  b.add(brake.part, G.rbox(0.09, 0.01, 0.014, 0.003), 'steel', { p: [0.04, 0.18, 0.15] });
  const wheelGeo = (r) => ({
    tyre: G.torus(r - 0.025, 0.025, 10, 40),
    rim: G.at(G.profile([[r - 0.055, -0.01], [r - 0.045, -0.012], [r - 0.045, 0.012], [r - 0.055, 0.01]], { seg: 40 }), alongZ),
    spokes: ringOf(32, (a) => G.at(G.cyl(0.0012, 0.0012, r - 0.06, 4), { p: [Math.cos(a) * (r - 0.06) * 0.5 + 0, Math.sin(a) * (r - 0.06) * 0.5, (a * 3) % 2 > 1 ? 0.012 : -0.012], r: [0, 0, a - Math.PI / 2] })),
  });
  const wheel = (name, label, info, at, parent, hub) => {
    const piv = b.group(`pivot_${name}`, parent, { p: at });
    const part = b.part(name, piv, { label, info });
    const g = wheelGeo(0.34);
    b.add(part, g.tyre, 'rubber');
    b.add(part, g.rim, 'aluminium');
    b.add(part, g.spokes, 'steel');
    b.add(part, G.at(G.rcyl(0.018, 0.1, 0.004, 12), alongZ), 'aluminium');
    if (hub) b.add(part, G.at(G.cyl(COG, COG, 0.012, 20), { p: [0, 0, 0.05], ...alongZ }), 'steel');
    if (hub) b.add(part, G.at(gear(16, COG, 0.008, { bevel: 0.0015 }), { p: [0, 0, 0.05], r: [Math.PI / 2, 0, 0] }), 'steel');
    return piv;
  };
  const rear = wheel('rear_wheel', 'Rear wheel', 'The driving wheel. The chain turns a small sprocket on its hub, and the wheel turns three times for every pedal turn.', [RW[0], RW[1], 0], root, true);
  const front = wheel('front_wheel', 'Front wheel', 'Rolls freely and carries the steering.', [FW[0] - 0.42, FW[1] - 0.72, 0], steer, false);

  const cr = b.group('pivot_crank', root, { p: [BB[0], BB[1], 0] });
  const crank = b.part('crankset', cr, { label: 'Crankset', info: 'Two arms and the big chainring. Each foot pushes a pedal round a circle, and the chainring turns with them.' });
  b.add(crank, G.at(gear(48, RING, 0.006, { bevel: 0.001, web: 5, hole: 0.03 }), { p: [0, 0, 0.05], r: [Math.PI / 2, 0, 0] }), 'steel');
  b.add(crank, G.merge([[-1, 0.09, Math.PI], [1, -0.09, 0]].map(([s, z, a]) => bar([0, 0, z], [Math.cos(a) * 0.17, Math.sin(a) * 0.17, z], 0.025, 0.012))), 'aluminium');
  const pedals = [-1, 1].map((s) => {
    const pv = b.group(`pivot_pedal_${s < 0 ? 'left' : 'right'}`, cr, { p: [s * 0.17, 0, s * 0.11] });
    const pd = b.part(s < 0 ? 'pedal_left' : 'pedal_right', pv, { label: s < 0 ? 'Left pedal' : 'Right pedal', info: 'A flat platform for the foot. It stays level as the crank turns because it spins on its own axle.' });
    b.add(pd, G.rbox(0.1, 0.02, 0.075, 0.006), 'plastic:#1b1c1f', { p: [0, 0, s * 0.03] });
    return pv;
  });
  // chain: stadium loop between chainring and sprocket in z = 0.05
  const tp = (cx, cy, r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const dx = RW[0] - BB[0];
  const dy = RW[1] - BB[1];
  const phi = Math.atan2(dy, dx);
  const d = Math.hypot(dx, dy);
  const off = Math.acos((RING - COG) / d);
  const pts = [];
  const arcPts = (cx, cy, r, a0, a1, n) => { for (let i = 0; i <= n; i++) pts.push(tp(cx, cy, r, a0 + ((a1 - a0) * i) / n)); };
  arcPts(BB[0], BB[1], RING, phi + off - Math.PI * 2 * 0, phi - off + Math.PI * 2 - 0, 10);
  arcPts(RW[0], RW[1], COG, phi - off, phi + off, 6);
  const chain = b.part('chain', root, { label: 'Chain', info: 'Steel links that join the chainring to the rear sprocket. The small sprocket makes the wheel turn faster than the pedals.' });
  const links = [];
  const loop = pts.concat([pts[0]]);
  for (let i = 0; i < loop.length - 1; i++) {
    const [x0, y0] = loop[i];
    const [x1, y1] = loop[i + 1];
    links.push(bar([x0, y0, 0.05], [x1, y1, 0.05], 0.006, 0.008));
  }
  b.add(chain, G.merge(links), b.std('#555b63', { metal: 0.9, rough: 0.45, name: 'chain' }));

  const brk = b.part('brakes', root, { label: 'Brake pads', info: 'Two rubber blocks that squeeze the rim of the front wheel when the lever is pulled.' });
  b.add(brk, G.merge([-1, 1].map((s) => G.at(G.rbox(0.04, 0.012, 0.012, 0.003), { p: [FW[0] + 0.0, 0.67, s * 0.022] }))), 'rubber');
  b.add(brk, G.at(G.torus(0.04, 0.005, 6, 14, Math.PI), { p: [FW[0], 0.68, 0], r: [0, 0, 0] }), 'steel');

  b.clip('pedal', [
    { node: cr, rotate: cycle(T, 24, (a) => [0, 0, -a]) },
    ...pedals.map((p) => ({ node: p, rotate: cycle(T, 24, (a) => [0, 0, a]) })),
    { node: rear, rotate: cycle(T, 24, (a) => [0, 0, -3 * a]) },
    { node: front, rotate: cycle(T, 24, (a) => [0, 0, -3 * a]) },
  ]);
  b.clip('steer', [{ node: steer, rotate: [[0, [0, 0, 0]], [1, [0, 0.45, 0]], [2, [0, -0.45, 0]], [3, [0, 0, 0]]] }]);
  b.clip('brake', [{ node: brake.pivot, rotate: [[0, [0, 0, 0]], [0.5, [0, 0, 0.35]], [1.5, [0, 0, 0.35]]] }]);
}

export const actions = [
  { id: 'pedal', label: 'Pedal', description: 'The crank turns once, the chainring drives the chain, and the rear wheel turns three times. The pedals stay level.', parts: ['part_crankset', 'part_chain', 'part_rear_wheel', 'part_front_wheel', 'part_pedal_left', 'part_pedal_right'], durationSec: T, loop: true, reversible: true },
  { id: 'steer', label: 'Steer', description: 'The handlebars turn the fork and the front wheel left, right and back to straight.', parts: ['part_handlebar', 'part_fork', 'part_front_wheel'], durationSec: 3, loop: false, reversible: true },
  { id: 'brake', label: 'Squeeze the brake', description: 'The lever is pulled in and the rubber pads clamp the front rim.', parts: ['part_brake_lever', 'part_brakes'], durationSec: 1.5, loop: false, reversible: true },
];
