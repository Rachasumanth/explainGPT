import { plate } from '../../recipes.mjs';

// First-class lever on a fulcrum, metres.
export const meta = { grade: '3-5', description: 'A plank balanced on a triangular fulcrum with a heavy load on one side and a small weight on the other. A weight far from the fulcrum balances a bigger one close to it.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'base', 0.5, 0.14, 0.014, 'woodDark', { label: 'Base', info: 'A wooden base.' });
  const ful = b.part('fulcrum', root, { label: 'Fulcrum', info: 'The point the plank turns on. Moving it changes how much a small push can lift.', fixed: true });
  b.add(ful, G.at(G.extrudeB([[-0.04, 0], [0.04, 0], [0, 0.08]], 0.07, { bevel: 0.004 }), { p: [0, 0.014, 0] }), 'iron');
  const pv = b.group('pivot_beam', root, { p: [0, 0.098, 0] });
  const beam = b.part('beam', pv, { label: 'Beam', info: 'A stiff plank. The turning effect of a weight is the weight times its distance from the fulcrum.' });
  b.add(beam, G.rbox(0.46, 0.012, 0.06, 0.003), 'wood', { p: [0, 0, 0] });
  const ticks = [];
  for (let i = -4; i <= 4; i++) ticks.push(G.at(G.box(0.0012, 0.0006, 0.02), { p: [i * 0.05, 0.0063, 0] }));
  b.add(beam, G.merge(ticks), 'black');
  const load = b.part('load', pv, { label: 'Load', info: 'The heavy thing to lift: a 400 gram block, close to the fulcrum.' });
  b.add(load, G.rbox(0.05, 0.05, 0.05, 0.004), 'steel', { p: [-0.1, 0.031, 0] });
  const effort = b.part('effort', pv, { label: 'Effort', info: 'A 100 gram weight four times as far out, which balances the 400 gram load.' });
  b.add(effort, G.rcyl(0.018, 0.04, 0.004, 20), 'brass', { p: [0.2, 0.026, 0] });
  b.clip('tilt', [{ node: pv, rotate: [[0, [0, 0, 0]], [0.7, [0, 0, 0.16]], [1.5, [0, 0, -0.16]], [2.2, [0, 0, 0.08]], [2.8, [0, 0, 0]]] }]);
}

export const actions = [{ id: 'tilt', label: 'Rock the lever', description: 'The plank rocks about the fulcrum and settles level, because both turning effects are equal.', parts: ['part_beam', 'part_load', 'part_effort'], durationSec: 2.8, loop: false, reversible: true }];
