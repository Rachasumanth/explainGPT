import { bird, fish, frog, insect } from '../../critters.mjs';

// A pond cut open like a museum model, metres: 1.2 m wide, 0.6 m deep. Producers (plants and plankton), consumers (fish,
// frog, duck, insects) and decomposers (snails and mud) share one small volume of water. Sizes are exaggerated.
export const meta = {
  grade: '3-5',
  description: 'A pond ecosystem in section: bank and mud, water with plankton, reeds and lilies, fish, a frog on a lily pad, a duck, a dragonfly and snails. Watch the fish swim, see plants release oxygen, and cut the pond open.',
};

const WL = 0.27;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const bank = b.part('bank_soil', root, { label: 'Bank and mud', info: 'Soil round the pond and mud on the bottom. Dead leaves and animals sink into the mud, where bacteria and worms break them down and release minerals that plants need.', fixed: true });
  b.add(bank, G.extrude([[-0.6, 0], [0.6, 0], [0.6, 0.32], [0.46, 0.32], [0.39, 0.2], [0.29, 0.13], [-0.29, 0.13], [-0.39, 0.2], [-0.46, 0.32], [-0.6, 0.32]], 0.6), b.std('#6b4c30', { rough: 1, double: true, name: 'mud' }));
  for (const sx of [-1, 1]) b.add(bank, G.at(G.extrude([[0, 0], [0.16, 0], [0.16, 0.012], [0.07, 0.012], [0.02, 0.012], [0, 0.012]], 0.6), { p: [sx > 0 ? 0.46 : -0.62, 0.32, 0] }), b.std('#5aa84a', { rough: 1, double: true, name: 'turf' }));

  const water = b.part('pond_water', root, { label: 'Pond water', info: 'Fresh water that holds oxygen and carbon dioxide dissolved in it. Light only reaches the top metre or two, so plants and algae live near the surface and the edges.' });
  b.add(water, G.extrude([[-0.285, 0.131], [0.285, 0.131], [0.395, 0.2], [0.455, WL], [-0.455, WL], [-0.395, 0.2]], 0.59), b.std('#3a86d6', { alpha: 0.5, rough: 0.05, double: true, name: 'water' }));

  const plants = b.part('plants', root, { label: 'Reeds, weeds and lilies', info: 'Producers. Reeds hold the bank, water weed grows under water and lilies float their leaves on the top. All of them make food from light and release oxygen the fish breathe.' });
  const reeds = [];
  for (let i = 0; i < 14; i++) {
    const sx = i % 2 ? 1 : -1;
    const x = sx * (0.36 + (i % 5) * 0.025);
    const z = -0.26 + ((i * 37) % 52) / 100;
    reeds.push(G.sweep([[x, 0.15, z], [x + sx * 0.01, 0.35, z], [x + sx * 0.03, 0.52 + (i % 3) * 0.04, z + 0.01]], (t) => 0.007 * (1 - t * 0.5), { seg: 6, radial: 5 }));
  }
  b.add(plants, G.merge(reeds), b.std('#4a8a3a', { rough: 0.8, name: 'reed' }));
  const weeds = [];
  for (let i = 0; i < 9; i++) { const x = -0.22 + i * 0.055; const z = ((i * 53) % 40) / 100 - 0.2; weeds.push(G.sweep([[x, 0.13, z], [x + 0.02, 0.18, z], [x - 0.01, 0.23, z + 0.02]], 0.006, { seg: 6, radial: 4 })); }
  b.add(plants, G.merge(weeds), b.std('#2f7a3a', { rough: 0.8, name: 'weed' }));
  for (const [x, z] of [[-0.25, 0.1], [0.05, -0.15], [0.22, 0.14]]) {
    b.add(plants, G.cyl(0.08, 0.08, 0.006, 20), b.std('#3f9a4a', { rough: 0.7, double: true, name: 'lily' }), { p: [x, WL + 0.004, z] });
  }
  b.add(plants, G.merge([0, 1, 2, 3, 4, 5].map((i) => G.at(G.cone(0.015, 0.04, 6), { p: [Math.cos(i) * 0.015, 0.02, Math.sin(i) * 0.015], r: [Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5] }))), b.std('#f2a0c0', { rough: 0.6, name: 'lily_flower' }), { p: [0.05, WL + 0.01, -0.15] });

  const plankton = b.part('plankton', root, { label: 'Plankton', info: 'Tiny floating algae and animals, too small to see one by one. Algae are producers and are the main food of water fleas and tadpoles. A cupful of pond water holds millions.' });
  const dots = [];
  for (let i = 0; i < 70; i++) dots.push(G.at(G.icosa(0.005 + (i % 3) * 0.0015), { p: [((i * 97) % 700) / 1000 - 0.35, 0.16 + ((i * 53) % 100) / 1000, ((i * 31) % 480) / 1000 - 0.24] }));
  b.add(plankton, G.merge(dots), b.std('#6ac04a', { emissive: '#2f7a1a', rough: 0.6, name: 'algae' }));

  const mkFish = (name, label, info, a, bb, cy, phase, color, stripe, s) => {
    const start = [Math.cos(phase) * a, cy, Math.sin(phase) * bb];
    const psi0 = -Math.atan2(bb * Math.cos(phase), -a * Math.sin(phase));
    const f = b.moving(name, root, { at: start, label, info });
    fish(b, f.part, { p: start, s, color, stripe, r: [0, psi0, 0] });
    const keys = Array.from({ length: 17 }, (_, i) => i / 16);
    const mv = keys.map((k) => { const t = phase + k * Math.PI * 2; return [k * 8, [Math.cos(t) * a - start[0], Math.sin(t * 2) * 0.01, Math.sin(t) * bb - start[2]]]; });
    const rot = keys.map((k) => { const t = phase + k * Math.PI * 2; return [k * 8, [0, -Math.atan2(bb * Math.cos(t), -a * Math.sin(t)) - psi0, 0]]; });
    return { pivot: f.pivot, mv, rot };
  };
  const f1 = mkFish('fish_1', 'Fish', 'A consumer. This fish eats water fleas and insect larvae and is food for the duck. It breathes oxygen from the water with gills.', 0.2, 0.1, 0.2, 0, '#e8803a', '#ffffff', 0.09);
  const f2 = mkFish('fish_2', 'Small fish', 'A smaller fish that feeds on algae and plankton. Many small fish feed fewer big ones, as in any food chain.', 0.15, 0.08, 0.17, Math.PI, '#c8c04a', '#3a5a2a', 0.06);
  b.clip('swim', [f1, f2].map((f) => ({ node: f.pivot, move: f.mv, rotate: f.rot })));

  const fr = b.part('frog', root, { label: 'Frog', info: 'A consumer that lives half in the water and half on land. It lays eggs in the pond and catches insects with its tongue. Its thin skin makes it very sensitive to polluted water.' });
  frog(b, fr, { p: [-0.25, WL + 0.007, 0.1], s: 0.06 });
  const duck = b.part('duck', root, { label: 'Duck', info: 'A consumer at the top of the food chain here. It eats water plants, snails and insects, and carries seeds and eggs on its feet from pond to pond.' });
  bird(b, duck, { p: [0.12, WL + 0.04, -0.08], s: 0.07, color: '#4a6a3a', belly: '#caa070', beak: '#f0c040', wings: false });
  const bugs = b.part('insects', root, { label: 'Dragonfly', info: 'An insect consumer. Its young live in the water for years and hunt tadpoles. The adult catches mosquitoes in flight over the pond.' });
  insect(b, bugs, { p: [0.28, 0.42, 0.05], s: 0.05, color: '#2a8ac0', legs: false });
  b.add(bugs, G.merge([-1, 1].flatMap((z) => [0.1, -0.05].map((x) => G.at(G.sphere(1, 8, 4), { p: [0.28 + x, 0.46, 0.05 + z * 0.06], s: [0.04, 0.003, 0.012] })))), b.std('#dff0ff', { alpha: 0.5, rough: 0.2, double: true, name: 'wing' }));
  const sn = b.part('snails', root, { label: 'Snails and mud life', info: 'Decomposers and scavengers. Snails eat dead plants and algae, and worms and bacteria in the mud break down what sinks. They turn dead matter back into minerals for the plants.' });
  for (const [x, z] of [[-0.1, 0.12], [0.08, 0.2], [0.18, -0.1]]) {
    b.add(sn, G.blob(0.022, { ws: 10, hs: 8, squash: [1, 0.9, 1] }), b.std('#b8864a', { rough: 0.6, name: 'shell' }), { p: [x, 0.155, z] });
    b.add(sn, G.blob(0.014, { ws: 8, hs: 6, squash: [2.2, 0.5, 0.8] }), b.std('#8a8a6a', { rough: 0.8, name: 'snail_body' }), { p: [x + 0.02, 0.138, z] });
  }
}

const shell = ['part_pond_water', 'part_bank_soil'];
export const actions = [
  { id: 'swim', label: 'Fish swim', description: 'The two fish swim slow circuits round the pond, the big one higher up and the small one nearer the weed.', parts: ['part_fish_1', 'part_fish_2'], durationSec: 8, loop: true, reversible: true },
  { id: 'oxygen', label: 'Plants make oxygen', description: 'Bubbles of oxygen rise from the reeds and weed in the light. Fish and everything else in the pond need it.', parts: ['part_plants', 'part_plankton'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'bubble_rise', part: 'part_plants' }] },
  { id: 'ripples', label: 'Ripples', description: 'Ripples spread over the surface where the duck and the frog disturb the water.', parts: ['part_pond_water', 'part_duck', 'part_frog'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'wave_ripple', part: 'part_pond_water' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices through the middle of the pond and its bank so you can see the plants, the fish and the mud on the bottom.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
