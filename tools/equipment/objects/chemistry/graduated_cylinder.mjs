import { glassWall, liquidIn, scaleMarks } from '../../recipes.mjs';

// 100 ml measuring cylinder, metres.
export const meta = { grade: '3-5', description: 'A tall glass measuring cylinder marked in millilitres with blue water in it. Add liquid and read the level at the bottom of the curved surface.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const H = 0.26;
  const profile = [[0, 0], [0.036, 0], [0.036, 0.008], [0.014, 0.012], [0.014, 0.254], [0.0165, 0.256], [0.0165, H]];
  const glass = b.part('glass', root, { label: 'Glass cylinder', info: 'A narrow tube, so a small change in volume is a big change in height and easy to read. The spout at the top helps pouring.' });
  glassWall(b, glass, { profile, seg: 28 });
  const lvl = b.moving('liquid', root, { at: [0, 0.02, 0], label: 'Liquid', info: 'Water with a little dye. The surface curves up at the edges, the meniscus. Read the scale at the bottom of the curve with your eye level with it.' });
  liquidIn(b, lvl.part, { profile: [[0, 0.012], [0.014, 0.012], [0.014, 0.24]], h: 0.24, color: '#3a8fe0', level: 1, wall: 0.0014, seg: 28 });
  b.place(lvl.pivot, { p: [0, 0.02, 0], s: [1, 0.45, 1] });
  const scale = b.part('scale', root, { label: 'Scale', info: 'Marks every 2 millilitres, numbered every 10.', fixed: false });
  scaleMarks(b, scale, { r: 0.0142, y0: 0.03, y1: 0.24, n: 20, every: 2, long: 0.008, short: 0.005, numbers: ['', 20, 40, 60, 80, 100], size: 0.0045, depth: 0.0004 });
  const base = b.part('base', root, { label: 'Base', info: 'A wide hexagon foot so the tall tube does not tip.' });
  b.add(base, G.profile([[0.0, 0.0], [0.046, 0.0], [0.046, 0.003], [0.036, 0.008]], { seg: 6 }), b.std('#cfe6ef', { alpha: 0.5, rough: 0.1, double: true, name: 'foot' }));
  b.clip('fill', [{ node: lvl.pivot, scale: [[0, [1, 0.45, 1]], [2.5, [1, 1.0, 1]]] }]);
}

export const actions = [{ id: 'fill', label: 'Pour in', description: 'Water is added and the level climbs from about 45 to 100 millilitres.', parts: ['part_liquid', 'part_scale'], durationSec: 2.5, loop: false, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_liquid' }] }];
