import { rod } from '../../mech.mjs';

// A tower crane on a building site, metres, true size: 48 m to the top of the mast, a 46 m jib and a 14 m counter-jib, so it can lift
// 8 tonnes at the end of the jib. The jib turns on top of the mast, the trolley runs along the jib, and the hook goes up and down on its cable.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A tower crane: a concrete base and ballast, a lattice mast, the slewing ring and operator\'s cab, a long jib with a trolley and hook, a counter-jib with concrete counterweights, and a block hanging from the hook. Turn the jib, run the trolley out and lower the hook.',
};

const MH = 48;
const W = 2.0;
const JL = 46;
const CJ = 14;
const JW = 1.8;

function lattice(G, y0, y1, w, step) {
  const out = [];
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [x, z] of c) out.push(G.cyl(0.13, 0.13, y1 - y0, 6).translate((x * w) / 2, (y0 + y1) / 2, (z * w) / 2));
  for (let y = y0; y < y1 - 0.01; y += step) {
    for (let k = 0; k < 4; k++) {
      const [x0, z0] = c[k];
      const [x1, z1] = c[(k + 1) % 4];
      out.push(rod([(x0 * w) / 2, y, (z0 * w) / 2], [(x1 * w) / 2, y + step, (z1 * w) / 2], 0.06, 4));
      out.push(G.at(G.cyl(0.07, 0.07, w, 4), { p: [((x0 + x1) * w) / 4, y, ((z0 + z1) * w) / 4], r: [x0 === x1 ? Math.PI / 2 : 0, 0, x0 === x1 ? 0 : Math.PI / 2] }));
    }
  }
  return out;
}

// Triangular jib along +x from x0 to x1 with the apex up, at height 0
function jibLattice(G, x0, x1, w, h, step) {
  const out = [];
  out.push(rod([x0, h, 0], [x1, h, 0], 0.14, 6), rod([x0, 0, -w / 2], [x1, 0, -w / 2], 0.13, 6), rod([x0, 0, w / 2], [x1, 0, w / 2], 0.13, 6));
  for (let x = x0; x < x1 - 0.01; x += step) {
    const xn = x + step;
    out.push(rod([x, 0, -w / 2], [x, 0, w / 2], 0.06, 4));
    const s = ((x - x0) / step) % 2 ? 1 : -1;
    out.push(rod([x, h, 0], [xn, 0, -w / 2], 0.06, 4), rod([x, h, 0], [xn, 0, w / 2], 0.06, 4));
    out.push(rod([x, 0, s * w / 2], [xn, 0, -s * w / 2], 0.05, 4));
  }
  return out;
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Foundation and ballast', info: 'A thick concrete foundation block sunk into the ground, with heavy concrete ballast slabs on top. The crane is not fixed to anything else: its weight and the ballast stop it falling over when it lifts a load at the end of the jib.', fixed: true });
  b.add(base, G.rbox(9, 1.2, 9, 0.1), 'concrete', { p: [0, 0.6, 0] });
  for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) b.add(base, G.rbox(2.6, 1.2, 2.6, 0.08), b.std('#8a8a86', { rough: 0.95, name: 'ballast' }), { p: [x, 1.8, z] });
  const mast = b.part('mast', root, { label: 'Mast', info: 'A tall tower of steel sections bolted together, each 3 metres long, so the crane can be made as high as the building needs. It is lattice work inside, that is, a frame of thin tubes in triangles, which is strong for little weight. The crane grows by adding sections as the building rises.' });
  b.add(mast, G.merge(lattice(G, 1.2, MH, W, 3)), b.std('#f2b01c', { rough: 0.5, metal: 0.3, name: 'mast' }));

  const slew = b.group('pivot_slew', root, { p: [0, MH, 0] });
  const sr = b.part('slewing_unit', slew, { label: 'Slewing ring and gearbox', info: 'A large ring bearing on top of the mast with motors and gears that turn everything above it, the jib, cab and counterweights, through a full circle. The motors turn slowly and brake gradually, since a load at 46 metres swings like a huge pendulum.' });
  b.add(sr, G.rcyl(1.9, 1.0, 0.1, 24), b.std('#6a6e74', { metal: 0.6, rough: 0.5, name: 'slew' }), { p: [0, 0.5, 0] });
  const cab = b.part('operator_cab', slew, { label: 'Operator cab', info: 'A small glass cabin where the crane driver sits, usually reached by a ladder up the inside of the mast. The driver works the controls with joysticks and hears from the people below by radio.' });
  b.add(cab, G.rbox(2.0, 2.2, 2.0, 0.08), b.std('#f2b01c', { rough: 0.5, name: 'cab' }), { p: [0.2, 2.1, 2.1] });
  b.add(cab, G.box(0.05, 1.3, 1.6), b.std('#9fd0f0', { alpha: 0.55, rough: 0.05, double: true, name: 'cab_glass' }), { p: [1.22, 2.3, 2.1] });
  b.add(cab, G.box(1.6, 0.05, 1.4), 'steel', { p: [0.2, 3.25, 2.1] });

  const jib = b.part('jib', slew, { label: 'Jib', info: 'The long horizontal arm that carries the load out over the site. It is a triangular lattice with a top chord that is pulled by cables running to the tower top. It is strongest near the mast, so the crane can lift 8 tonnes near the mast and only 2 tonnes at the tip.' });
  b.add(jib, G.merge(jibLattice(G, 1.5, JL, JW, 2.5).map((g) => g.translate(0, 1.0, 0))), b.std('#f2b01c', { rough: 0.5, metal: 0.3, name: 'jib' }));
  const cj = b.part('counter_jib', slew, { label: 'Counter-jib', info: 'The short arm behind the mast. It carries the machinery room with the hoist winch and the concrete counterweights, to balance the jib and the load, like the other half of a seesaw.' });
  b.add(cj, G.merge(jibLattice(G, -CJ, -1.5, JW, 1.8, 2.5).map((g) => g.translate(0, 1.0, 0))), b.std('#f2b01c', { rough: 0.5, metal: 0.3, name: 'jib' }));
  b.add(cj, G.rbox(3.2, 1.7, 1.9, 0.08), b.std('#6a6e74', { rough: 0.6, name: 'winch_house' }), { p: [-4.0, 2.3, 0] });
  const cw = b.part('counterweights', slew, { label: 'Counterweights', info: 'Concrete slabs on the end of the counter-jib, a total of about 20 tonnes. Their weight balances the jib. More slabs are added as the jib gets longer.' });
  for (let i = 0; i < 4; i++) b.add(cw, G.rbox(1.0, 1.4, 1.9, 0.05), b.std('#8a8a86', { rough: 0.95, name: 'ballast' }), { p: [-CJ + 1.1 + i * 1.1, 1.8, 0] });
  const th = b.part('tower_top', slew, { label: 'Tower top and tie bars', info: 'A short A-frame above the slewing ring. Steel tie bars run from its top to the jib and the counter-jib and hold them up, a bit like the cables of a bridge.' });
  b.add(th, G.merge([rod([0, 0.5, -1], [0, 9, 0], 0.2, 6), rod([0, 0.5, 1], [0, 9, 0], 0.2, 6), rod([-1.5, 0.5, 0], [0, 9, 0], 0.2, 6)]), b.std('#f2b01c', { rough: 0.5, name: 'mast' }));
  b.add(th, G.merge([rod([0, 9, 0], [16, 2.0, 0], 0.07, 4), rod([0, 9, 0], [JL - 2, 2.0, 0], 0.07, 4), rod([0, 9, 0], [-CJ + 1.5, 2.8, 0], 0.07, 4)]), 'steel');

  const TX = 16;
  const tr = b.moving('trolley', slew, { at: [TX, 0.7, 0], label: 'Trolley', info: 'A small wheeled carriage that runs along the underside of the jib on rails. A cable pulls it in or out, so the load can be put down anywhere between the mast and the end of the jib without turning the whole crane.' });
  b.add(tr.part, G.rbox(2.0, 0.5, 1.6, 0.08), b.std('#6a6e74', { metal: 0.6, rough: 0.5, name: 'trolley' }), { p: [TX, 0.7, 0] });
  for (const z of [-0.6, 0.6]) b.add(tr.part, G.cyl(0.18, 0.18, 0.18, 10), 'iron', { p: [TX - 0.6, 1.0, z], r: [Math.PI / 2, 0, 0] });

  const cable = b.group('pivot_cable', tr.pivot, { p: [0, 0, 0] });
  const cb = b.part('hoist_cable', cable, { label: 'Hoist cable', info: 'Steel rope, 14 millimetres thick, from the winch on the counter-jib over the pulleys to the hook block. Winding it in or out lifts or lowers the hook. The rope has dozens of strands twisted together so that it bends without breaking.' });
  b.add(cb, G.cyl(0.04, 0.04, 1, 6), 'steel', { p: [0, -0.5, 0] });
  const hk = b.group('pivot_hook', tr.pivot, { p: [0, -10, 0] });
  const hb = b.part('hook_block', hk, { label: 'Hook block', info: 'A steel block with pulleys and a big swivel hook. The cable runs round the pulleys several times, which makes the hook pull stronger and move slower. The hook is shut with a catch so a slung load cannot slip off.' });
  b.add(hb, G.rbox(0.9, 0.9, 0.5, 0.08), b.std('#d6453d', { rough: 0.5, name: 'hook_block' }), { p: [0, -0.5, 0] });
  b.add(hb, G.torus(0.28, 0.08, 8, 20, Math.PI * 1.3), 'steel', { p: [0, -1.2, 0], r: [0, 0, Math.PI * 0.85] });
  const ld = b.part('load', hk, { label: 'Load', info: 'A concrete beam slung from the hook on chains. A crane lifts concrete, steel bars, bricks, tools and building parts. The driver must never lift more than the rated load for the trolley\'s position.' });
  b.add(ld, G.rbox(3.2, 0.7, 0.8, 0.06), b.std('#9a9a96', { rough: 0.95, name: 'beam' }), { p: [0, -4.0, 0] });
  b.add(ld, G.merge([rod([0, -1.4, 0], [-1.5, -3.6, 0], 0.03, 4), rod([0, -1.4, 0], [1.5, -3.6, 0], 0.03, 4)]), 'iron');
  b.place(cable, { s: [1, 10, 1] });

  b.clip('slew', [{ node: slew, rotate: [[0, [0, 0, 0]], [2, [0, 0.6, 0]], [4, [0, 1.2, 0]], [6, [0, 0.6, 0]], [8, [0, 0, 0]]] }]);
  b.clip('trolley_out', [{ node: tr.pivot, move: [[0, [0, 0, 0]], [4, [22, 0, 0]]] }]);
  b.clip('hoist', [{ node: cable, scale: [[0, [1, 10, 1]], [4, [1, 30, 1]]] }, { node: hk, move: [[0, [0, 0, 0]], [4, [0, -20, 0]]] }]);
}

export const actions = [
  { id: 'slew', label: 'Swing the jib', description: 'The whole top of the crane, jib, cab and counterweights, turns about the mast and back, as it would to move a load from one side of the site to the other.', parts: ['part_slewing_unit', 'part_jib', 'part_counter_jib', 'part_counterweights', 'part_operator_cab', 'part_tower_top', 'part_trolley', 'part_hook_block', 'part_load'], durationSec: 8, loop: true, reversible: true },
  { id: 'trolley_out', label: 'Run the trolley out', description: 'The trolley runs out along the jib towards the tip, carrying the hook and the load with it.', parts: ['part_trolley', 'part_hoist_cable', 'part_hook_block', 'part_load'], durationSec: 4, loop: false, reversible: true },
  { id: 'hoist', label: 'Lower the hook', description: 'The winch pays out cable and the hook and the load go down 20 metres, as it would to put a beam on a building floor.', parts: ['part_hoist_cable', 'part_hook_block', 'part_load'], durationSec: 4, loop: false, reversible: true },
];
