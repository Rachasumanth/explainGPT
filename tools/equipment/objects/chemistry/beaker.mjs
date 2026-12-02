import { glassWall, liquidIn, scaleMarks } from '../../recipes.mjs';

// 250 ml beaker with a spout, metres.
export const meta = {
  grade: '3-5',
  description: 'A glass beaker with a pouring spout and a printed scale, half full of water, with a glass stirring rod. Stir it or heat it to see the liquid move and bubble.',
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const R = 0.034;
  const H = 0.09;
  const profile = [[0.0, 0.0], [R - 0.003, 0.0], [R, 0.003], [R + 0.001, H - 0.004], [R + 0.004, H - 0.002], [R + 0.0045, H]];
  const glass = b.part('glass', root, { label: 'Glass beaker', info: 'Heat-proof borosilicate glass. The lip is rolled so it pours cleanly and the glass does not chip.' });
  const water = b.part('liquid', root, { label: 'Water', info: 'Tinted water. A beaker is good for mixing and warming liquids, but its marks are only roughly accurate.' });
  glassWall(b, glass, { profile });
  liquidIn(b, water, { profile, h: H, color: '#4aa8e8', level: 0.55 });
  b.add(glass, G.at(G.profile([[0, 0], [0.012, 0.004], [0.012, 0.012], [0, 0.0]], { seg: 6, phiStart: -0.5, phiLen: 1.0 }), { p: [0, H - 0.003, R + 0.0045] }), b.mat('glass!'));
  const scale = b.part('scale', root, { label: 'Scale', info: 'Printed marks every 50 millilitres. They are rough: a measuring cylinder is better when the volume matters.' });
  scaleMarks(b, scale, { r: R + 0.0008, y0: 0.012, y1: 0.078, n: 12, every: 4, long: 0.012, short: 0.007, numbers: ['', 100, 200], size: 0.0065 });
  b.add(scale, G.rbox(0.014, 0.01, 0.0006, 0.0002), b.std('#ffffff', { rough: 0.5 }), { p: [0.016, 0.085, R + 0.001] });
  const rod = b.moving('stirring_rod', root, { at: [0, 0.03, 0], label: 'Stirring rod', info: 'A glass rod for mixing without scratching the beaker.' });
  b.add(rod.part, G.sweep([[0.012, 0.115, 0.0], [0.012, 0.05, 0.0], [0.012, 0.012, 0.0]], 0.0028, { seg: 6, radial: 10 }), b.mat('glass'));
  b.place(rod.pivot, { p: [0, 0.03, 0] });
  const n = 12;
  b.clip('stir', [{ node: rod.pivot, move: Array.from({ length: n + 1 }, (_, k) => [(k / n) * 2.4, [Math.cos((k / n) * Math.PI * 2) * 0.014 - 0.014, 0, Math.sin((k / n) * Math.PI * 2) * 0.014]]) }]);
}

export const actions = [
  { id: 'stir', label: 'Stir', description: 'The glass rod circles through the water and the surface moves with it.', parts: ['part_stirring_rod', 'part_liquid'], durationSec: 2.4, loop: true, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_liquid' }] },
  { id: 'boil', label: 'Heat', description: 'The water is heated: bubbles rise and steam leaves the surface.', parts: ['part_liquid'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'bubble_rise', part: 'part_liquid' }, { id: 'vapor_plume', part: 'part_liquid' }] },
];
