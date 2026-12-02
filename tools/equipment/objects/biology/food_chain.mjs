import { arrow } from '../../mech.mjs';
import { bird, frog, insect, mushroom, tuft } from '../../critters.mjs';

// A meadow food chain on a table-top model, metres, 1.6 m long. Energy goes from the sun to grass, grasshopper, frog,
// snake and hawk, and the share passed on (about 10 percent) is written on each link. Animals are drawn larger than life so they
// can be seen next to each other.
export const meta = {
  grade: '3-5',
  description: 'A meadow food chain: the sun, grass, a grasshopper, a frog, a snake and a hawk, with arrows for the flow of energy and the share that gets passed on at each step. Mushrooms break down what dies. Watch the hawk dive on the snake.',
};

const XS = [-0.6, -0.3, 0.0, 0.3, 0.6];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const ground = b.part('ground', root, { label: 'Meadow ground', info: 'The soil and grass everything stands on. Plants take water and minerals from it.', fixed: true });
  b.add(ground, G.rbox(1.7, 0.05, 0.62, 0.01), b.std('#6b4c30', { rough: 1, name: 'soil' }), { p: [0, 0.025, 0] });
  b.add(ground, G.rbox(1.68, 0.02, 0.6, 0.008), b.std('#5aa84a', { rough: 1, name: 'turf' }), { p: [0, 0.055, 0] });

  const sun = b.part('sun', root, { label: 'Sun', info: 'Almost all the energy in a food chain starts as sunlight. Plants catch a little of it, about 1 percent, and store it in sugar.', fixed: true });
  b.add(sun, G.cyl(0.01, 0.01, 0.5, 8), 'woodDark', { p: [-0.75, 0.3, -0.2] });
  b.add(sun, G.sphere(0.1, 20, 14), b.std('#ffd84a', { emissive: '#ffb81c', rough: 0.5, name: 'sun' }), { p: [-0.75, 0.65, -0.2] });

  const grass = b.part('producer_grass', root, { label: 'Grass (producer)', info: 'A producer. It makes its own food from sunlight, water and carbon dioxide by photosynthesis. Every food chain starts with a producer.' });
  for (let i = 0; i < 9; i++) tuft(b, grass, { y: 0.065, x: XS[0] + ((i % 3) - 1) * 0.08, z: ((Math.floor(i / 3)) - 1) * 0.08 + 0.02, h: 0.2 + (i % 2) * 0.04, n: 7, seed: i });

  const hop = b.part('primary_consumer', root, { label: 'Grasshopper (primary consumer)', info: 'A primary consumer. It eats plants. Most of the energy in the grass is used up or lost as heat, so only about a tenth reaches the grasshopper.' });
  insect(b, hop, { p: [XS[1], 0.065, 0.02], s: 0.09, color: '#79b02e' });

  const fr = b.part('secondary_consumer', root, { label: 'Frog (secondary consumer)', info: 'A secondary consumer. It eats animals that eat plants. It catches grasshoppers with its sticky tongue.' });
  frog(b, fr, { p: [XS[2], 0.065, 0.02], s: 0.1 });

  const sn = b.part('tertiary_consumer', root, { label: 'Snake (tertiary consumer)', info: 'A tertiary consumer. It eats animals that eat other animals. Each step leaves less energy, so there are fewer snakes than frogs.' });
  b.add(sn, G.sweep([[XS[3] - 0.18, 0.08, 0.1], [XS[3] - 0.08, 0.08, -0.04], [XS[3] + 0.02, 0.08, 0.08], [XS[3] + 0.1, 0.08, -0.02], [XS[3] + 0.18, 0.08, 0.06]], (t) => 0.018 * (1 - t * 0.7) + 0.004, { seg: 24, radial: 8 }), b.std('#7a8a2a', { rough: 0.5, name: 'snake' }));
  b.add(sn, G.blob(0.026, { ws: 10, hs: 8, squash: [1.5, 0.8, 1] }), b.std('#7a8a2a', { rough: 0.5, name: 'snake' }), { p: [XS[3] + 0.2, 0.082, 0.07] });

  const hawkAt = [XS[4], 0.4, 0];
  const hk = b.moving('apex_predator', root, { at: hawkAt, label: 'Hawk (apex predator)', info: 'An apex predator. Nothing hunts it when it is grown. It sits at the top of the chain where only a thousandth of the sun\'s energy is left, so a hawk needs a large area to find enough food.' });
  bird(b, hk.part, { p: hawkAt, s: 0.1, color: '#6b4a2d', belly: '#e8dcc0', r: [0, 0, 0] });
  const post = b.part('perch', root, { label: 'Perch', info: 'A fence post the hawk watches from.', fixed: true });
  b.add(post, G.cyl(0.02, 0.025, 0.34, 8), 'woodDark', { p: [XS[4], 0.2, 0] });

  const dec = b.part('decomposers', root, { label: 'Mushrooms (decomposers)', info: 'Decomposers such as fungi and bacteria feed on dead plants and animals and on waste. They return minerals to the soil so the grass can grow again, which closes the loop.' });
  [[-0.4, -0.2], [-0.1, -0.22], [0.2, -0.2], [0.5, -0.22]].forEach(([x, z], i) => { mushroom(b, dec, { y: 0.065, x, z, h: 0.09 + (i % 2) * 0.03, color: i % 2 ? '#d6453d' : '#c98a5a' }); mushroom(b, dec, { y: 0.065, x: x + 0.04, z: z + 0.03, h: 0.05, color: '#d6453d' }); });

  const arr = b.part('energy_arrows', root, { label: 'Energy arrows', info: 'Each arrow points from the food to the eater, the way energy goes. Only about a tenth is passed on at each step, the rest is used for living or lost as heat.' });
  const ag = [];
  for (let i = 0; i < 4; i++) ag.push(arrow([XS[i] + 0.07, 0.075, 0.24], [XS[i + 1] - 0.07, 0.075, 0.24], 0.008));
  ag.push(arrow([-0.75, 0.55, 0.1], [XS[0] - 0.03, 0.2, 0.1], 0.008));
  b.add(arr, G.merge(ag), b.std('#ff9f2a', { emissive: '#ff7a10', rough: 0.5, name: 'energy' }));
  ['10%', '10%', '10%', '10%'].forEach((txt, i) => b.add(arr, G.text(txt, { size: 0.04, depth: 0.004, weight: 0.006 }), 'white', { p: [(XS[i] + XS[i + 1]) / 2, 0.07, 0.29], r: [-Math.PI / 2, 0, 0] }));

  const sw = [[0, [0, 0, 0]], [0.7, [-0.18, -0.26, 0]], [1.0, [-0.3, -0.31, 0]], [1.5, [-0.3, -0.31, 0]], [2.2, [0, 0, 0]]];
  b.clip('swoop', [{ node: hk.pivot, move: sw, rotate: [[0, [0, 0, 0]], [0.7, [0, 0, -0.6]], [1.0, [0, 0, -0.2]], [1.5, [0, 0, -0.2]], [2.2, [0, 0, 0]]] }]);
}

const chain = ['part_producer_grass', 'part_primary_consumer', 'part_secondary_consumer', 'part_tertiary_consumer', 'part_apex_predator'];
export const actions = [
  { id: 'energy_flow', label: 'Follow the energy', description: 'Energy runs along the arrows from the sun to the grass and on to each animal in turn. Each animal glows as the energy reaches it.', parts: [...chain, 'part_energy_arrows'], durationSec: 4, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_energy_arrows', params: { path: [[-0.75, 0.55, 0.1], [-0.63, 0.2, 0.1], [-0.6, 0.075, 0.24], [0.6, 0.075, 0.24]], speed: 0.35 } }, ...chain.map((p) => ({ id: 'glow_pulse', part: p }))] },
  { id: 'sunshine', label: 'Sunshine', description: 'Rays from the sun fall on the grass. Plants use about 1 percent of it to make food.', parts: ['part_sun', 'part_producer_grass'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'light_ray', part: 'part_sun' }] },
  { id: 'swoop', label: 'Hawk hunts', description: 'The hawk dives off its perch onto the snake and flies back, a top predator taking its meal.', parts: ['part_apex_predator', 'part_tertiary_consumer'], durationSec: 2.2, loop: false, reversible: true },
];
