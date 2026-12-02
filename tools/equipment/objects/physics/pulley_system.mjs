import { cycle } from '../../mech.mjs';

// Block and tackle with two sheaves in each block, one unit is a centimetre. Four rope strands carry the moving block,
// so pulling the free end 40 cm lifts the load 10 cm. The strands are scaled from their top ends while the block rises.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A block and tackle on a wooden frame: a fixed block with two pulleys, a moving block with two pulleys, one rope looped through all four and a 50 kg load. Four strands share the load, so a quarter of the effort lifts it four times as far away.',
};

const YF = 62; // fixed sheave axle
const YM = 32; // moving sheave axle at rest
const D = 10; // lift
const R = 5; // sheave radius
const ZA = -2.6;
const ZB = 2.6;
const L = YF - YM;
const T = 4;
const effortEnd = [9, 50, 5.4];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const alongZ = { r: [Math.PI / 2, 0, 0] };
  const rope = b.std('#d9b87a', { rough: 0.95, name: 'rope' });

  const frame = b.part('frame', root, { label: 'Frame', info: 'A wooden frame: two posts, a beam across the top and a base. The fixed block hangs from the beam.', fixed: true });
  b.add(frame, G.rbox(60, 3, 34, 0.8), 'woodDark', { p: [0, 1.5, 0] });
  b.add(frame, G.merge([-26, 26].map((x) => G.at(G.rbox(5, 76, 6, 0.8), { p: [x, 41, 0] }))), 'wood');
  b.add(frame, G.rbox(62, 6, 7, 1), 'wood', { p: [0, 77, 0] });
  b.add(frame, G.merge([-26, 26].map((x) => G.at(G.rbox(8, 8, 8, 1), { p: [x, 5, 0] }))), 'woodDark');

  const sheave = (parent, x, y, z, name) => {
    const piv = b.group(`pivot_sheave_${name}`, parent, { p: [x, y, z] });
    b.add(piv, G.at(G.profile([[1.2, -1.1], [4.3, -1.1], [R, -0.5], [4.4, 0], [R, 0.5], [4.3, 1.1], [1.2, 1.1]], { seg: 32 }), alongZ), 'brass');
    b.add(piv, G.merge(Array.from({ length: 6 }, (_, i) => G.at(G.box(0.5, 2.6, 0.5), { p: [0, 0, 0], r: [0, 0, (i / 6) * Math.PI] }))), 'brass');
    return piv;
  };
  const house = (parent, cy, top) => {
    const hole = Array.from({ length: 24 }, (_, i) => [Math.cos(-(i / 24) * Math.PI * 2) * 6.4, cy + Math.sin(-(i / 24) * Math.PI * 2) * 6.4]);
    for (const z of [-4.6, 4.6]) b.add(parent, G.extrudeB([[-9.4, cy - 8], [9.4, cy - 8], [9.4, cy + 4], [5.5, cy + 8.6], [-5.5, cy + 8.6], [-9.4, cy + 4]], 0.8, { bevel: 0.25, holes: [hole] }), 'steel', { p: [0, 0, z] });
    b.add(parent, G.at(G.cyl(0.7, 0.7, 10.4, 10), alongZ), 'chrome', { p: [0, cy, 0] });
    b.add(parent, G.rbox(4, 1.2, 8.8, 0.3), 'steel', { p: [0, cy + (top ? 8.2 : -7.6), 0] });
  };

  // fixed block
  const fixed = b.part('fixed_block', root, { label: 'Fixed block', info: 'Two pulley wheels in a steel housing, hung from the beam. They only change the direction of the pull, so they do not move.' });
  house(fixed, YF, true);
  b.add(fixed, G.sweep([[0, YF + 8.4, 0], [0, 71, 0]], 0.9, { seg: 4, radial: 8 }), 'steel');
  b.add(fixed, G.torus(1.9, 0.5, 8, 18), 'steel', { p: [0, 72.2, 0], r: [0, 0, 0] });

  // moving block
  const mv = b.group('pivot_moving', root);
  const moving = b.part('moving_block', mv, { label: 'Moving block', info: 'Two more pulley wheels in a housing that hangs in the rope loops and rises with the load.' });
  house(moving, YM, false);
  b.add(moving, G.sweep([[0, YM - 8, 0], [0, YM - 11, 0], [2.4, YM - 14, 0], [-1, YM - 15.6, 0], [-2, YM - 13, 0]], 0.9, { seg: 24, radial: 8 }), 'steel');
  const load = b.part('load', mv, { label: 'Load', info: 'A 50 kg block. The rope pulls up with only about 12.5 kg of force because four strands share the weight.' });
  b.add(load, G.rbox(14, 14, 14, 1.2), b.std('#6b7280', { metal: 0.7, rough: 0.5, name: 'cast' }), { p: [0, 11, 0] });
  b.add(load, G.sweep([[-3, 18, 0], [0, 22, 0], [3, 18, 0]], 0.7, { seg: 14, radial: 8 }), 'steel');
  b.add(load, G.text('50 kg', { size: 3.6, depth: 0.3, weight: 0.6 }), 'white', { p: [0, 9.2, 7.12] });

  // sheave wheels: on the fixed axle the two wheels sit side by side at z = ZA, ZB
  const wheelsF = [ZA, ZB].map((z, i) => sheave(fixed, 0, YF, z, 'f' + i));
  const wheelsM = [ZA, ZB].map((z, i) => sheave(moving, 0, YM, z, 'm' + i));

  // rope: static arcs over the fixed wheels, arcs under the moving wheels, four scaled strands, free end with handle
  const ropePart = b.part('rope', root, { label: 'Rope', info: 'One rope goes round all four wheels. The load hangs from four strands, so each carries a quarter of it.' });
  const arc = (cx, cy, z, a0, a1, r = R + 0.45) => Array.from({ length: 13 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 12; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]; });
  const r2 = R + 0.45;
  b.add(ropePart, G.sweep(arc(0, YF, ZA, Math.PI, 0, r2), 0.5, { seg: 30, radial: 6 }), rope);
  b.add(ropePart, G.sweep(arc(0, YF, ZB, Math.PI, 0, r2), 0.5, { seg: 30, radial: 6 }), rope);
  const mvRope = b.group('pivot_moving_rope', ropePart);
  b.add(mvRope, G.sweep(arc(0, YM, ZA, Math.PI, 2 * Math.PI, r2), 0.5, { seg: 30, radial: 6 }), rope);
  b.add(mvRope, G.sweep(arc(0, YM, ZB, Math.PI, 2 * Math.PI, r2), 0.5, { seg: 30, radial: 6 }), rope);
  const strandDefs = [[r2, ZA, r2, ZA], [-r2, ZA, -r2, ZA], [r2, ZA, r2, ZB], [-r2, ZB, -r2, ZB]];
  const strands = strandDefs.map(([x0, z0, x1, z1], i) => {
    const pv = b.group(`pivot_strand_${i + 1}`, ropePart, { p: [x0, YF, z0] });
    b.add(pv, G.sweep([[0, 0, 0], [(x1 - x0) / 2, -L / 2, (z1 - z0) / 2], [x1 - x0, -L, z1 - z0]], 0.5, { seg: 4, radial: 6 }), rope);
    return pv;
  });
  const [ex, ey, ez] = effortEnd;
  const effort = b.group('pivot_effort', ropePart, { p: [r2, YF, ZB] });
  b.add(effort, G.sweep([[0, 0, 0], [(ex - r2) / 2, (ey - YF) / 2, (ez - ZB) / 2], [ex - r2, ey - YF, ez - ZB]], 0.5, { seg: 4, radial: 6 }), rope);
  const handle = b.part('handle', root, { label: 'Handle', info: 'The grip on the free end of the rope. You pull down 40 cm to lift the load 10 cm.' });
  const hp = b.group('pivot_handle', handle);
  b.add(hp, G.rcyl(1.2, 8, 0.4, 14), 'plastic:#d6453d', { p: [ex, ey - 3.5, ez], r: [0, 0, 0] });

  const fall = (t) => D * t;
  const steps = 24;
  const ks = cycle(T, steps, (a) => a / (2 * Math.PI)); // 0..1 over the clip
  const lift = [];
  const trackStrand = (pv) => ({ node: pv, scale: ks.map(([time, t]) => [time, [1, (L - fall(t)) / L, 1]]) });
  lift.push(...strands.map(trackStrand));
  lift.push({ node: effort, scale: ks.map(([time, t]) => [time, [1, (YF - ey + 4 * fall(t)) / (YF - ey), 1]]) });
  lift.push({ node: hp, move: ks.map(([time, t]) => [time, [0, -4 * fall(t), 0]]) });
  lift.push({ node: mv, move: ks.map(([time, t]) => [time, [0, fall(t), 0]]) }, { node: mvRope, move: ks.map(([time, t]) => [time, [0, fall(t), 0]]) });
  // wheels turn with the rope: arc length 4 * D over radius R, in opposite sense on the two sides of the rope
  const turn = (4 * D) / R / 4;
  for (const w of [...wheelsF, ...wheelsM]) lift.push({ node: w, rotate: ks.map(([time, t]) => [time, [0, 0, -turn * t]]) });
  b.clip('lift', lift);
  b.clip('spin_pulleys', [...wheelsF, ...wheelsM].map((w) => ({ node: w, rotate: cycle(2, 8, (a) => [0, 0, -a]) })));
}

const route = [[5.45, 62, ZA], [5.45, 33, ZA], [0, 26.5, ZA], [-5.45, 33, ZA], [-5.45, 62, ZA], [0, 67.5, ZA], [5.45, 62, ZA], [5.45, 33, ZB], [0, 26.5, ZB], [-5.45, 33, ZB], [-5.45, 62, ZB], [0, 67.5, ZB], [5.45, 62, ZB], [9, 50, 5.4]].map((p) => p.map((v) => v / 100));

export const actions = [
  { id: 'lift', label: 'Pull and lift', description: 'The free end is pulled down 40 cm and the load rises 10 cm. Each of the four strands shortens by 10 cm.', parts: ['part_rope', 'part_handle', 'part_moving_block', 'part_load', 'part_fixed_block'], durationSec: T, loop: false, reversible: true },
  { id: 'spin_pulleys', label: 'Turn the pulleys', description: 'All four wheels turn as the rope runs over them.', parts: ['part_fixed_block', 'part_moving_block'], durationSec: 2, loop: true, reversible: true },
  { id: 'trace_rope', label: 'Follow the rope', description: 'Dots follow the rope from the handle round all four wheels. Counting the strands that hold up the moving block gives the mechanical advantage of 4.', parts: ['part_rope'], durationSec: 4, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_rope', params: { path: route, speed: 0.12 } }] },
];
