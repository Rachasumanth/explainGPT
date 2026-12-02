import { rodGeo } from '../../chem.mjs';

// Liebig condenser on a stand, metres. Slopes down 10 degrees from the left.
export const meta = { grade: '9-12', description: 'A Liebig condenser: a straight glass tube inside a water jacket. Hot vapour enters at the top and runs through the inner tube while cold water flows through the jacket the other way, so the vapour turns back to liquid and drips out the far end.' };

const A = [-0.18, 0.2, 0];
const E = [0.18, 0.14, 0];
const lerp = (t) => A.map((v, i) => v + (E[i] - v) * t);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const stand = b.part('stand', root, { label: 'Stand and clamp', info: 'A rod and clamp that hold the condenser at a slope, so the liquid runs out of the lower end.', fixed: true });
  b.add(stand, G.rbox(0.16, 0.016, 0.12, 0.004), 'iron', { p: [0, 0.008, -0.04] });
  b.add(stand, G.cyl(0.006, 0.006, 0.34, 12), 'steel', { p: [0, 0.185, -0.04] });
  b.add(stand, rodGeo([0, 0.17, -0.04], [0, 0.17, 0], 0.0035, 8), 'steel');
  b.add(stand, G.rbox(0.02, 0.022, 0.02, 0.004), 'iron', { p: [0, 0.17, -0.04] });
  const inner = b.part('inner_tube', root, { label: 'Inner tube', info: 'The vapour travels through this tube. Its walls are cooled from outside by the water jacket.' });
  b.add(inner, rodGeo(lerp(-0.08), lerp(1.12), 0.0075, 12), 'glass');
  const jacket = b.part('water_jacket', root, { label: 'Water jacket', info: 'The outer tube. Cold water flows through it. The water goes in at the low end and out at the high end, so the jacket stays full and the coldest water meets the coolest vapour.' });
  b.add(jacket, rodGeo(lerp(0.1), lerp(0.9), 0.0235, 24), b.mat('glass!'));
  const water = b.part('cooling_water', root, { label: 'Cooling water', info: 'Cold tap water, always flowing against the vapour.' });
  b.add(water, rodGeo(lerp(0.12), lerp(0.88), 0.0205, 20), b.std('#5aa8ff', { alpha: 0.4, rough: 0.1, double: true, name: 'cold_water' }));
  const hoses = b.part('hoses', root, { label: 'Water hoses', info: 'Rubber hoses for the water in at the bottom and out at the top.' });
  const lo = lerp(0.84);
  const hi = lerp(0.16);
  b.add(hoses, G.sweep([[lo[0], lo[1] - 0.02, 0], [lo[0] + 0.02, lo[1] - 0.09, 0.03], [lo[0] + 0.03, 0.03, 0.1]], 0.0055, { seg: 14, radial: 8 }), b.std('#2f4f7a', { rough: 0.8, name: 'hose' }));
  b.add(hoses, G.sweep([[hi[0], hi[1] + 0.02, 0], [hi[0] - 0.02, hi[1] + 0.07, 0.03], [hi[0] - 0.03, 0.3, 0.1]], 0.0055, { seg: 14, radial: 8 }), b.std('#2f4f7a', { rough: 0.8, name: 'hose' }));
}

const fl = [[0.9, 0.0], [0.1, 0.0]].map(([t]) => lerp(t));
export const actions = [
  { id: 'cool_water', label: 'Run cooling water', description: 'Cold water flows in at the low end of the jacket and out at the high end, against the way the vapour travels.', parts: ['part_cooling_water', 'part_hoses', 'part_water_jacket'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_cooling_water', params: { speed: 0.22, path: [fl[0], fl[1]] } }] },
  { id: 'vapour_through', label: 'Pass vapour through', description: 'Hot vapour runs down the inner tube. It cools against the walls and becomes liquid.', parts: ['part_inner_tube'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_inner_tube', params: { scale: 0.3 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the jacket to show the narrow inner tube and the water round it.', parts: ['part_water_jacket', 'part_cooling_water', 'part_inner_tube'], params: { shell: ['part_water_jacket'], axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
