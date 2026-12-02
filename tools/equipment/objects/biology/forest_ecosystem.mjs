import { terrainBlock } from '../../diorama.mjs';
import { noise3, rng } from '../../kit.mjs';
import { bird, deer, fox, insect, mushroom, rabbit, tree, tuft } from '../../critters.mjs';

// A temperate forest in a block of ground, metres: 1.6 m square, trees up to 0.8 m. It shows the four layers of a forest
// (canopy, understory, floor, soil) and the fungus threads that link tree roots underground. Sizes are exaggerated.
export const meta = {
  grade: '6-8',
  description: 'A forest block with tall canopy trees, smaller understory trees and shrubs, a floor of ferns, mushrooms and leaf litter, and a soil cutaway with roots and the fungus network between them. A bird, a deer, a fox and a rabbit live in it.',
};

const W = 1.6;
const nz = noise3(11);
const ground = (x, z) => 0.05 * nz(x * 1.3, 0, z * 1.3) + 0.03 * Math.sin(x * 3);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rnd = rng('forest');
  const slabs = [['#3a2a1c', 0.05], ['#5a3f28', 0.06], ['#7a5c3c', 0.05]];
  const tb = terrainBlock(b, root, {
    W, ground, minH: -0.1, slabs, nx: 70,
    label: 'Forest floor ground', info: 'The surface of the forest floor, a carpet of grass, moss and fallen leaves over the soil.',
    soilLabel: 'Soil layers', soilInfo: 'Dark rich topsoil made of rotted leaves above paler subsoil and rock. Roots and fungi live here. Cut the model open to see them.',
    paint: (x, y, z) => { const n = 0.5 + 0.5 * nz(x * 6, 1, z * 6); return [0.2 + 0.1 * n, 0.4 + 0.15 * n, 0.15 + 0.05 * n]; },
  });
  const sy = (x, z) => tb.surface(x, z);

  const canopy = b.moving('canopy_trees', root, { at: [0, 0, 0], label: 'Canopy trees', info: 'The tallest trees, 30 metres or more in life. Their crowns form a roof that catches most of the sunlight and shelters the layers below. Birds nest and insects feed in the leaves.' });
  const understory = b.part('understory', root, { label: 'Understory and shrubs', info: 'Smaller trees and shrubs that grow in the shade of the canopy. They get a tenth of the light, so their leaves are bigger and thinner. Many animals use them for cover and food.' });
  const spots = [[-0.5, -0.45], [0.35, -0.5], [-0.1, 0.0], [0.55, 0.1], [-0.6, 0.4], [0.1, 0.5], [-0.3, -0.1]];
  spots.forEach(([x, z], i) => tree(b, canopy.part, { x, y: sy(x, z), z, h: 0.75 + (i % 3) * 0.05, r: 0.2 + (i % 2) * 0.03, seed: i + 1, cone: i === 3 || i === 5, leaf: i % 2 ? '#3f9a4a' : '#2f7a3a' }));
  [[-0.35, 0.2], [0.3, -0.15], [0.6, 0.5], [-0.65, -0.15], [0.0, -0.35], [-0.1, 0.35]].forEach(([x, z], i) => tree(b, understory, { x, y: sy(x, z), z, h: 0.3, r: 0.09, seed: 20 + i, leaf: '#6aa84a', trunk: '#7a5a3a' }));
  for (let i = 0; i < 8; i++) { const x = -0.7 + rnd() * 1.4; const z = -0.7 + rnd() * 1.4; b.add(understory, G.blob(0.05, { seed: 40 + i, amp: 0.25, ws: 8, hs: 6, squash: [1.3, 0.8, 1] }), b.std('#4a8a3a', { rough: 0.9, name: 'shrub' }), { p: [x, sy(x, z) + 0.03, z] }); }

  const floor = b.part('forest_floor', root, { label: 'Forest floor', info: 'Ferns, mushrooms, moss and leaf litter. Fallen leaves, twigs and dead animals are broken down here by fungi, bacteria, worms and beetles, so nutrients go back to the soil.' });
  for (let i = 0; i < 20; i++) { const x = -0.72 + rnd() * 1.44; const z = -0.72 + rnd() * 1.44; tuft(b, floor, { x, y: sy(x, z), z, h: 0.05 + rnd() * 0.04, n: 5, color: '#3a8a3a', seed: i }); b.add(floor, G.box(0.04, 0.003, 0.025), b.std(i % 2 ? '#a0642a' : '#c98a2a', { rough: 1, name: 'leaf_litter' }), { p: [x + 0.03, sy(x, z) + 0.002, z], r: [0, i, 0] }); }
  for (let i = 0; i < 7; i++) { const x = -0.6 + rnd() * 1.2; const z = -0.6 + rnd() * 1.2; mushroom(b, floor, { x, y: sy(x, z), z, h: 0.05, color: i % 2 ? '#d6453d' : '#c98a5a' }); }
  b.add(floor, G.cyl(0.03, 0.03, 0.4, 8), 'woodDark', { p: [0.45, sy(0.45, 0.35) + 0.03, 0.35], r: [0, 0.7, Math.PI / 2] });

  const roots = b.part('roots', root, { label: 'Roots', info: 'Tree roots reach down and spread as wide as the crown. They hold the tree up, take in water and minerals and hold the soil together so rain does not wash it away.' });
  const rg = [];
  spots.forEach(([x, z], i) => { for (let k = 0; k < 3; k++) { const a = i + k * 2.1; rg.push(G.sweep([[x, tb.total * 0.7 + 0.02, z], [x + Math.cos(a) * 0.1, tb.total * 0.45, z + Math.sin(a) * 0.1], [x + Math.cos(a) * 0.22, tb.total * 0.2, z + Math.sin(a) * 0.22]], (t) => 0.016 * (1 - t * 0.8) + 0.002, { seg: 8, radial: 5 })); } });
  b.add(roots, G.merge(rg), b.std('#8a5a32', { rough: 0.9, name: 'root' }));
  const fungi = b.part('fungus_network', root, { label: 'Fungus network', info: 'Thin white threads of fungus wrap round tree roots and link one tree to the next. The fungus gets sugar from the trees and passes back water and minerals, and can carry them between trees.' });
  const fg = [];
  for (let i = 0; i < spots.length; i++) for (const j of [(i + 1) % spots.length, (i + 3) % spots.length]) {
    const [x0, z0] = spots[i]; const [x1, z1] = spots[j];
    fg.push(G.sweep([[x0, tb.total * 0.35, z0], [(x0 + x1) / 2, tb.total * 0.25, (z0 + z1) / 2 + 0.05], [x1, tb.total * 0.35, z1]], 0.004, { seg: 10, radial: 4 }));
  }
  b.add(fungi, G.merge(fg), b.std('#f4f1e6', { rough: 0.9, name: 'hyphae' }));

  const dr = b.moving('deer', root, { at: [-0.45, sy(-0.45, 0.6), 0.6], label: 'Deer', info: 'A herbivore. It browses leaves, twigs and acorns at the forest edge and in clearings, and is hunted by foxes and wolves where they live.' });
  deer(b, dr.part, { p: [-0.45, sy(-0.45, 0.6), 0.6], s: 0.07 });
  const an = b.part('small_animals', root, { label: 'Fox, rabbit, bird and beetle', info: 'The fox is a predator and eats rabbits and mice. The rabbit eats grass and shoots. The bird eats insects in the canopy. The beetle eats rotting wood and returns it to the soil.' });
  fox(b, an, { p: [0.15, sy(0.15, 0.7), 0.7], s: 0.05, r: [0, 2.5, 0] });
  rabbit(b, an, { p: [0.6, sy(0.6, 0.65), 0.65], s: 0.04, r: [0, -2.6, 0] });
  bird(b, an, { p: [-0.1, sy(-0.1, 0) + 0.8, 0.0], s: 0.04, color: '#3a6ab0', belly: '#f0e0b0', wings: false });
  insect(b, an, { p: [0.45, sy(0.45, 0.35) + 0.07, 0.35], s: 0.025, color: '#2a2a30' });

  const sw = Array.from({ length: 9 }, (_, i) => [(i / 8) * 4, [0.025 * Math.sin((i / 8) * Math.PI * 2), 0, 0.03 * Math.sin((i / 8) * Math.PI * 2 + 1)]]);
  b.clip('sway', [{ node: canopy.pivot, rotate: sw }]);
  const dm = [[0, [0, 0, 0]], [3, [0.4, 0, -0.2]], [6, [0.8, 0, -0.05]], [9, [0.4, 0, -0.2]], [12, [0, 0, 0]]];
  b.clip('wander', [{ node: dr.pivot, move: dm }]);
}

const shell = ['part_soil_layers', 'part_terrain'];
export const actions = [
  { id: 'sway', label: 'Wind in the canopy', description: 'The crowns of the tall trees sway in the wind while the understory below stays almost still.', parts: ['part_canopy_trees'], durationSec: 4, loop: true, reversible: true },
  { id: 'wander', label: 'Deer wanders', description: 'The deer walks across the clearing, browsing as it goes.', parts: ['part_deer'], durationSec: 12, loop: true, reversible: true },
  { id: 'share', label: 'Fungus shares food', description: 'The fungus threads pulse to show sugar and minerals passing between the trees along the network.', parts: ['part_fungus_network', 'part_roots'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_fungus_network' }] },
  { id: 'cutaway', label: 'Cut the soil open', description: 'A slice through the ground shows the soil layers, the roots of each tree and the white threads of the fungus network.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
