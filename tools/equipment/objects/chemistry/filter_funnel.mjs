import { glassWall } from '../../recipes.mjs';

// Filtering muddy water through a paper cone, metres.
export const meta = { grade: '3-5', description: 'A glass funnel lined with a folded filter paper, held over a beaker. Pour in muddy water: the solid stays on the paper as the residue and clear water drips through as the filtrate.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const stand = b.part('stand', root, { label: 'Stand', info: 'A base, a rod and a ring that hold the funnel over the beaker.', fixed: true });
  b.add(stand, G.rbox(0.22, 0.016, 0.14, 0.004), 'iron', { p: [0, 0.008, 0] });
  b.add(stand, G.cyl(0.006, 0.006, 0.42, 12), 'steel', { p: [-0.09, 0.226, 0] });
  b.add(stand, G.at(G.torus(0.032, 0.004, 8, 32), { r: [Math.PI / 2, 0, 0] }), 'iron', { p: [0, 0.2, 0] });
  b.add(stand, G.cyl(0.0035, 0.0035, 0.07, 8), 'iron', { p: [-0.055, 0.2, 0], r: [0, 0, Math.PI / 2] });
  const fun = b.part('funnel', root, { label: 'Funnel', info: 'A cone of glass with a narrow stem.' });
  b.add(fun, G.profile([[0.006, 0.12], [0.006, 0.16], [0.05, 0.255], [0.056, 0.265]], { seg: 32 }), b.mat('glass!'));
  const paper = b.part('filter_paper', root, { label: 'Filter paper', info: 'A circle of paper folded in four to make a cone. It has holes too small for particles of mud but big enough for water.' });
  b.add(paper, G.profile([[0.0035, 0.14], [0.048, 0.252]], { seg: 32 }), b.std('#f3efe2', { rough: 0.9, double: true, name: 'filter' }), { p: [0, 0.0, 0] });
  const res = b.part('residue', root, { label: 'Residue', info: 'The solid left on the paper: mud, sand or whatever is too big to get through.' });
  b.add(res, G.profile([[0, 0.142], [0.02, 0.15], [0.03, 0.176], [0.036, 0.19], [0, 0.19]], { seg: 20, smooth: 2 }), b.std('#6b4a2c', { rough: 1, name: 'mud' }));
  const mp = b.group('pivot_mud', root, { p: [0, 0.19, 0] });
  const muddy = b.part('muddy_water', mp, { label: 'Muddy water', info: 'The mixture poured in. It is a suspension, with solid bits floating in the water.' });
  b.add(muddy, G.profile([[0, -0.04], [0.0125, -0.04], [0.0345, 0.0], [0.04, 0.03], [0, 0.03]], { seg: 24 }), b.std('#9a7a4c', { alpha: 0.85, rough: 0.2, double: true, name: 'muddy' }));
  const bk = b.part('beaker', root, { label: 'Beaker', info: 'Catches the filtrate.' });
  glassWall(b, bk, { profile: [[0, 0.016], [0.044, 0.016], [0.048, 0.02], [0.048, 0.1], [0.0525, 0.102]], at: [0, 0, 0] });
  const fp = b.group('pivot_filtrate', root, { p: [0, 0.018, 0], s: 0.001 });
  const fil = b.part('filtrate', fp, { label: 'Filtrate', info: 'The clear liquid that has come through. It has all the dissolved material, but no solid pieces.' });
  b.add(fil, G.profile([[0, 0], [0.043, 0], [0.043, 0.05], [0, 0.05]], { seg: 24 }), b.mat('liquid:#bfe0f0'));
  const drop = b.moving('drop', root, { at: [0, 0.12, 0], label: 'Drip', info: 'A drop of clean water leaving the stem.' });
  b.add(drop.part, G.sphere(0.0034, 10, 8), b.std('#c8e4f4', { alpha: 0.85, rough: 0.05, name: 'drop' }), { p: [0, 0.114, 0] });
  b.place(drop.pivot, { p: [0, 0.12, 0], s: 0.001 });
  const off = [0.001, 0.001, 0.001];
  const keys = { scale: [[0, off]], move: [[0, [0, 0, 0]]] };
  for (let t = 0.2; t < 4.6; t += 0.5) { keys.scale.push([t, off], [t + 0.01, [1, 1, 1]], [t + 0.4, [1, 1, 1]], [t + 0.41, off]); keys.move.push([t, [0, 0, 0]], [t + 0.4, [0, -0.07, 0]], [t + 0.5, [0, 0, 0]]); }
  keys.scale.push([5, off]); keys.move.push([5, [0, 0, 0]]);
  b.clip('filter', [
    { node: mp, scale: [[0, [1, 1, 1]], [0.2, [1, 1, 1]], [4.5, [1, 0.01, 1]], [5, [1, 0.01, 1]]] },
    { node: fp, scale: [[0, [0.001, 0.001, 0.001]], [0.4, [0.001, 0.001, 0.001]], [0.5, [1, 0.001, 1]], [4.8, [1, 1, 1]]] },
    { node: drop.pivot, ...keys },
  ]);
}

export const actions = [{ id: 'filter', label: 'Filter the water', description: 'The muddy water drains through the paper. Drops of clear water fall into the beaker and the mud stays behind in the cone.', parts: ['part_muddy_water', 'part_filtrate', 'part_drop', 'part_residue', 'part_filter_paper'], durationSec: 5, loop: false, reversible: true }];
