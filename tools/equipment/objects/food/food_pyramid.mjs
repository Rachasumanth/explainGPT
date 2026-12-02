import { fish } from '../../critters.mjs';

// A food pyramid as a stepped model, metres, 1.5 m wide at the base and 0.9 m tall. Five tiers, widest at the bottom, with food on
// the ledge of each tier. The width of a tier shows how much of that group to eat. Food is drawn bigger than life.
export const meta = {
  grade: '3-5',
  description: 'A food pyramid built from five coloured tiers: grains at the bottom, then vegetables and fruit, protein foods, dairy, and fats, oils and sweets at the top, each with foods on its ledge, and water and exercise at the base. Build it up tier by tier.',
};

const TW = [1.5, 1.2, 0.9, 0.6, 0.3];
const H = 0.17;
const PH = 0.05;
const COL = ['#e0b048', '#58b04a', '#d6604a', '#6a9ae0', '#f2d24a'];
const ledge = (i) => ({ y: PH + H * (i + 1), r: TW[i] / 2 - (TW[i + 1] ?? 0.16) / 2 });

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base_plate', root, { label: 'Base: water and activity', info: 'The board under the pyramid stands for the things that go with every tier: drinking enough water, which is about six to eight glasses a day, and moving for an hour or more a day. Eating well and being active work together.', fixed: true });
  b.add(base, G.rbox(1.7, PH, 1.3, 0.02), b.std('#e8e4d8', { rough: 0.7, name: 'plate' }), { p: [0, PH / 2, 0] });
  b.add(base, G.profile([[0.045, 0], [0.04, 0.05], [0.035, 0.12], [0.05, 0.13], [0.0, 0.001]], { seg: 16 }), b.std('#bfe0ff', { alpha: 0.6, rough: 0.05, double: true, name: 'glass' }), { p: [0.68, PH, 0.52] });
  b.add(base, G.cyl(0.036, 0.034, 0.09, 14), b.mat('liquid:#3a86d6'), { p: [0.68, PH + 0.05, 0.52] });

  const tier = (i, name, label, info) => {
    const p = b.part(name, root, { label, info });
    b.add(p, G.rbox(TW[i], H * 0.96, TW[i] * 0.85, 0.012), b.std(COL[i], { rough: 0.6, coat: 0.3, name: `tier_${i}` }), { p: [0, PH + H * i + H / 2, 0] });
    return p;
  };
  const place = (i, k, n) => [(-(n - 1) / 2 + k) * (TW[i] / (n + 0.8)), ledge(i).y, TW[i] * 0.85 / 2 - ledge(i).r / 2 + 0.02];

  const g = tier(0, 'tier_grains', 'Grains', 'The biggest group, six to eleven servings a day. Bread, rice, pasta and cereal give carbohydrates, the main fuel for the body, and wholegrain ones also give fibre and B vitamins. One serving is a slice of bread or half a cup of cooked rice.');
  let p = place(0, 0, 4);
  b.add(g, G.rbox(0.2, 0.07, 0.1, 0.03), b.std('#c88a40', { rough: 0.8, name: 'bread' }), { p: [p[0], p[1] + 0.035, p[2]] });
  b.add(g, G.blob(0.07, { ws: 10, hs: 8, squash: [1.4, 0.5, 0.9] }), b.std('#d8a050', { rough: 0.8, name: 'bread_top' }), { p: [p[0], p[1] + 0.075, p[2]] });
  p = place(0, 1, 4);
  b.add(g, G.hemi(0.08, 14, 6).rotateX(Math.PI), 'ceramic', { p: [p[0], p[1] + 0.08, p[2]] });
  b.add(g, G.blob(0.07, { ws: 10, hs: 8, squash: [1, 0.4, 1] }), 'white', { p: [p[0], p[1] + 0.07, p[2]] });
  p = place(0, 2, 4);
  b.add(g, G.torus(0.05, 0.015, 8, 20), b.std('#f2d46a', { rough: 0.7, name: 'pasta' }), { p: [p[0], p[1] + 0.03, p[2]], r: [Math.PI / 2, 0, 0] });
  b.add(g, G.torus(0.05, 0.015, 8, 20), b.std('#f2d46a', { rough: 0.7, name: 'pasta' }), { p: [p[0], p[1] + 0.055, p[2]], r: [Math.PI / 2, 0, 0.5] });
  p = place(0, 3, 4);
  for (let k = 0; k < 5; k++) { b.add(g, G.cyl(0.004, 0.004, 0.2, 5), b.std('#d8b848', { rough: 0.8, name: 'stalk' }), { p: [p[0] + (k - 2) * 0.02, p[1] + 0.1, p[2]], r: [0, 0, (k - 2) * 0.05] }); b.add(g, G.blob(0.018, { ws: 6, hs: 5, squash: [0.6, 2, 0.6] }), b.std('#e0c050', { rough: 0.8, name: 'wheat' }), { p: [p[0] + (k - 2) * 0.026, p[1] + 0.22, p[2]] }); }

  const v = tier(1, 'tier_vegetables_fruit', 'Vegetables and fruit', 'Three to five servings of vegetables and two to four of fruit a day. They give vitamins, minerals and fibre, and few calories. Eating many colours gives a mix of vitamins. One serving is a cup of raw leaves or an apple.');
  p = place(1, 0, 4);
  b.add(v, G.blob(0.055, { ws: 12, hs: 10, amp: 0.02 }), b.std('#d6302a', { rough: 0.4, coat: 0.5, name: 'apple' }), { p: [p[0], p[1] + 0.055, p[2]] });
  b.add(v, G.cyl(0.004, 0.004, 0.03, 5), 'woodDark', { p: [p[0], p[1] + 0.12, p[2]] });
  p = place(1, 1, 4);
  b.add(v, G.at(G.cone(0.02, 0.2, 10), { r: [0, 0, Math.PI / 2 + 0.3] }), b.std('#f08a1a', { rough: 0.6, name: 'carrot' }), { p: [p[0], p[1] + 0.03, p[2]] });
  b.add(v, G.at(G.cone(0.02, 0.2, 10), { r: [0, 0.4, Math.PI / 2 + 0.2] }), b.std('#f08a1a', { rough: 0.6, name: 'carrot' }), { p: [p[0], p[1] + 0.05, p[2] + 0.05] });
  p = place(1, 2, 4);
  b.add(v, G.cyl(0.02, 0.025, 0.07, 8), b.std('#8ac05a', { rough: 0.8, name: 'stem' }), { p: [p[0], p[1] + 0.035, p[2]] });
  b.add(v, G.blob(0.06, { ws: 10, hs: 8, amp: 0.3, squash: [1, 0.8, 1] }), b.std('#3a8a3a', { rough: 0.8, name: 'broccoli' }), { p: [p[0], p[1] + 0.1, p[2]] });
  p = place(1, 3, 4);
  b.add(v, G.blob(0.06, { ws: 12, hs: 10, amp: 0.03, squash: [1, 0.85, 1] }), b.std('#d83a2a', { rough: 0.4, coat: 0.6, name: 'tomato' }), { p: [p[0], p[1] + 0.05, p[2]] });

  const pr = tier(2, 'tier_protein', 'Meat, fish, eggs and beans', 'Two to three servings a day. These foods give protein, which the body uses to build and mend muscle, and iron and zinc. Beans, nuts and lentils are protein foods for people who do not eat meat. A serving is about the size of a deck of cards.');
  p = place(2, 0, 3);
  b.add(pr, G.blob(0.045, { ws: 12, hs: 10, squash: [0.8, 1.05, 0.8] }), b.std('#f4eee0', { rough: 0.5, name: 'egg' }), { p: [p[0], p[1] + 0.045, p[2]] });
  fish(b, pr, { p: [place(2, 1, 3)[0], ledge(2).y + 0.04, place(2, 1, 3)[2]], s: 0.13, color: '#8aa0b8' });
  p = place(2, 2, 3);
  b.add(pr, G.merge([0, 1, 2, 3, 4].map((k) => G.blob(0.022, { ws: 6, hs: 5, squash: [1, 0.7, 0.7] }).translate((k % 3 - 1) * 0.04, 0.02 + (k > 2 ? 0.03 : 0), (k % 2) * 0.03))), b.std('#a0402a', { rough: 0.6, name: 'beans' }), { p: [p[0], p[1], p[2] - 0.02] });

  const dr = tier(3, 'tier_dairy', 'Milk, yogurt and cheese', 'Two to three servings a day. Dairy foods give calcium, which builds strong bones and teeth, as well as protein and vitamin D. Young people need it most because their bones are growing. A serving is a glass of milk or a slice of cheese.');
  p = place(3, 0, 3);
  b.add(dr, G.profile([[0, 0], [0.03, 0], [0.032, 0.09], [0.015, 0.12], [0.012, 0.15], [0, 0.15]], { seg: 14 }), 'white', { p: [p[0], p[1], p[2]] });
  b.add(dr, G.cyl(0.014, 0.014, 0.015, 8), 'paint:#3b73d1', { p: [p[0], p[1] + 0.157, p[2]] });
  p = place(3, 1, 3);
  b.add(dr, G.at(G.extrude([[0, 0], [0.12, 0], [0.12, 0.07]], 0.08), {}), b.std('#f0c040', { rough: 0.6, name: 'cheese' }), { p: [p[0] - 0.06, p[1], p[2]] });
  p = place(3, 2, 3);
  b.add(dr, G.cyl(0.04, 0.03, 0.07, 14), b.std('#ffffff', { rough: 0.5, name: 'yogurt' }), { p: [p[0], p[1] + 0.035, p[2]] });
  b.add(dr, G.cyl(0.041, 0.041, 0.012, 14), b.std('#e86a9a', { rough: 0.5, name: 'yogurt_lid' }), { p: [p[0], p[1] + 0.075, p[2]] });

  const ft = tier(4, 'tier_fats_sweets', 'Fats, oils and sweets', 'The smallest group: use sparingly. Oil, butter, sweets, fizzy drinks and cakes give a lot of energy but few vitamins or minerals. Too much leads to weight gain and tooth decay. A little oil and a few nuts do the body good, since it needs some fat.');
  b.add(ft, G.torus(0.04, 0.018, 10, 20), b.std('#c88a4a', { rough: 0.6, name: 'donut' }), { p: [0.0, ledge(4).y + 0.03 + 0.0, 0.0], r: [Math.PI / 2, 0, 0] });
  b.add(ft, G.torus(0.04, 0.012, 8, 20), b.std('#e86a9a', { rough: 0.5, name: 'icing' }), { p: [0.0, ledge(4).y + 0.045, 0.0], r: [Math.PI / 2, 0, 0] });
  b.add(ft, G.cone(0.025, 0.07, 8), b.std('#d6453d', { rough: 0.4, name: 'candy' }), { p: [0.0, ledge(4).y + 0.1, 0.0] });
}

const T = ['part_tier_grains', 'part_tier_vegetables_fruit', 'part_tier_protein', 'part_tier_dairy', 'part_tier_fats_sweets'];
export const actions = [
  { id: 'eat_most', label: 'Eat most of these', description: 'The two bottom tiers glow, the foods to eat most of: grains and vegetables and fruit.', parts: [T[0], T[1]], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: T[0] }, { id: 'glow_pulse', part: T[1] }] },
  { id: 'protein_dairy', label: 'Eat some of these', description: 'The middle tiers glow: protein foods and dairy, a few servings a day.', parts: [T[2], T[3]], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: T[2] }, { id: 'glow_pulse', part: T[3] }] },
  { id: 'eat_least', label: 'Eat little of these', description: 'The top tier glows: fats, oils and sweets, a little only.', parts: [T[4]], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: T[4] }] },
];
