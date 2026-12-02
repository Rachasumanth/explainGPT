import { rodGeo } from '../../chem.mjs';

// Evaporating dish on a tripod over a flame, metres.
export const meta = { grade: '6-8', description: 'A small white porcelain dish of salt solution on a tripod and gauze, with a Bunsen burner under it. Heat it and the water boils away as steam, and white salt crystals are left behind on the dish.' };

const prof = [[0.0, 0.0], [0.02, 0.0], [0.04, 0.012], [0.05, 0.03], [0.054, 0.034]];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const tri = b.part('tripod', root, { label: 'Tripod and gauze', info: 'A steel tripod with a wire gauze that holds the dish above the flame and spreads the heat.', fixed: true });
  b.add(tri, G.at(G.torus(0.06, 0.004, 8, 36), { r: [Math.PI / 2, 0, 0] }), 'steel', { p: [0, 0.14, 0] });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; b.add(tri, rodGeo([Math.cos(a) * 0.06, 0.14, Math.sin(a) * 0.06], [Math.cos(a) * 0.085, 0.0, Math.sin(a) * 0.085], 0.0035, 8), 'steel'); }
  b.add(tri, G.rcyl(0.058, 0.002, 0.0006, 28), b.std('#6a6d72', { rough: 0.6, metal: 0.8, name: 'gauze' }), { p: [0, 0.145, 0] });
  const dish = b.part('dish', root, { label: 'Evaporating dish', info: 'A shallow bowl of glazed porcelain. It can take a strong flame, and its wide shape gives a big surface so water leaves quickly.' });
  b.add(dish, G.profile(prof, { seg: 36, smooth: 2 }), b.std('#f4f1ea', { rough: 0.3, coat: 0.7, double: true, name: 'porcelain' }), { p: [0, 0.147, 0] });
  b.add(dish, G.at(G.cone(0.007, 0.012, 8), { s: [1, 1, 0.4] }), b.std('#f4f1ea', { rough: 0.3, coat: 0.7, name: 'porcelain' }), { p: [0.057, 0.18, 0], r: [0, 0, -Math.PI / 2] });
  const lp = b.group('pivot_solution', root, { p: [0, 0.149, 0] });
  const sol = b.part('solution', lp, { label: 'Salt solution', info: 'Salt dissolved in water. Heating drives off the water and leaves the salt.' });
  b.add(sol, G.profile([[0, 0.0], [0.035, 0.0], [0.043, 0.014], [0, 0.014]], { seg: 28 }), b.mat('liquid:#8fc6ee'));
  const cp = b.group('pivot_crystals', root, { p: [0, 0.149, 0], s: 0.001 });
  const cr = b.part('crystals', cp, { label: 'Salt crystals', info: 'Cubes of sodium chloride. As the last water leaves, the salt comes out as small cubic crystals.' });
  const cubes = [];
  for (let i = 0; i < 40; i++) { const a = i * 2.4; const r = 0.032 * Math.sqrt((i + 0.5) / 40); cubes.push(G.at(G.box(0.0045, 0.0045, 0.0045), { p: [Math.cos(a) * r, 0.003, Math.sin(a) * r], r: [i * 0.4, i * 0.9, 0] })); }
  b.add(cr, G.merge(cubes), b.std('#fbfbf8', { rough: 0.3, coat: 0.5, name: 'salt' }));
  const fp = b.group('pivot_flame', root, { p: [0, 0.02, 0], s: 0.001 });
  const flame = b.part('flame', fp, { label: 'Flame', info: 'A gentle blue flame under the gauze.' });
  b.add(flame, G.profile([[0, 0], [0.012, 0], [0.012, 0.012], [0.008, 0.08], [0, 0.11]], { seg: 20, smooth: 3 }), b.std('#5aa0ff', { emissive: '#3a78ff', alpha: 0.75, rough: 1, double: true, name: 'blue_flame' }));
  b.add(flame, G.cyl(0.012, 0.014, 0.03, 14), 'brass', { p: [0, -0.015, 0] });
  const off = [0.001, 0.001, 0.001];
  b.clip('evaporate', [
    { node: fp, scale: [[0, off], [0.6, [1, 1, 1]], [5.4, [1, 1, 1]], [6, off]] },
    { node: lp, scale: [[0, [1, 1, 1]], [0.6, [1, 1, 1]], [5.2, [0.6, 0.02, 0.6]], [6, [0.6, 0.001, 0.6]]] },
    { node: cp, scale: [[0, off], [3, off], [5.5, [1, 1, 1]], [6, [1, 1, 1]]] },
  ]);
}

export const actions = [{ id: 'evaporate', label: 'Evaporate', description: 'The flame heats the dish, the water boils away as steam and the level drops. At the end only dry white salt crystals are left in the dish.', parts: ['part_flame', 'part_solution', 'part_crystals', 'part_dish'], durationSec: 6, loop: false, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_dish', params: { scale: 0.4 } }] }];
