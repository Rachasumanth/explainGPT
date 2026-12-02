import { pipe, spin } from '../../mech.mjs';

// A drinking-water treatment works, metres, 130 m by 50 m. Water goes left to right: screen and pump, mixing with a coagulant,
// settling, sand filtering, disinfection with chlorine, a storage tank and a water tower. Real plants for a town are several times
// bigger and each stage has many basins in parallel. The tanks are shown 4 m deep.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A water treatment works from river to tap: an intake screen and pump, a mixing tank with paddles, a settling basin with a slow scraper, a sand filter you can cut open, a chlorine contact tank, a storage tank and a water tower. The water is browner on the left and clear on the right.',
};

const Y = 2;
const POOL = (b, parent, w, d, color, x, z, level = 0.8, depth = 4) => {
  const { G } = b;
  b.add(parent, G.rbox(w, depth, d, 0.2), b.std('#b8b6b0', { rough: 0.9, double: true, name: 'concrete_tank' }), { p: [x, depth / 2, z] });
  b.add(parent, G.box(w - 1, 0.08, d - 1), b.std(color, { alpha: 0.8, rough: 0.05, double: true, name: 'water' }), { p: [x, depth + 0.04, z] });
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const gr = b.part('ground', root, { label: 'Site', info: 'The ground of the plant. Treatment works sit close to a river or reservoir and above the town they feed if possible, so gravity helps the water along.', fixed: true });
  b.add(gr, G.rbox(140, 0.8, 54, 0.3), b.std('#7a8a5a', { rough: 1, name: 'ground' }), { p: [0, 0.4, 0] });
  b.add(gr, G.box(26, 0.3, 54), b.mat('liquid:#7a5a38'), { p: [-62, 0.85, 0] });

  const lab = b.part('stage_labels', root, { label: 'Stage names', info: 'Names of the treatment stages, in the order the water goes through them.', fixed: true });
  [['SCREEN', -50], ['MIX', -32], ['SETTLE', -12], ['FILTER', 9], ['CHLORINE', 29], ['STORE', 46]].forEach(([s, x]) => b.add(lab, G.text(s, { size: 2.2, depth: 0.2, weight: 0.3 }), 'white', { p: [x, 0.9, 30], r: [-Math.PI / 2, 0, 0] }));

  const inl = b.part('intake', root, { label: 'Intake and screen', info: 'Water is drawn from the river through a screen of steel bars that keeps out branches, fish and rubbish, and then a finer screen. A pump lifts it into the works. The water here is brown with mud and carries germs.' });
  b.add(inl, G.merge(Array.from({ length: 14 }, (_, i) => G.box(0.2, 5, 0.2).translate(-52, 2.5, -9 + i * 1.4))), b.std('#6a6e74', { metal: 0.6, rough: 0.5, name: 'screen' }));
  b.add(inl, G.rbox(6, 4, 5, 0.3), b.std('#3b73d1', { rough: 0.5, name: 'pump_house' }), { p: [-46, 2.5, 14] });
  b.add(inl, pipe([[-52, 1.8, 14], [-44, 1.8, 14], [-40, 3, 8], [-36, 4.5, 0]], 0.6, { seg: 20, radial: 8 }), b.std('#6a6e74', { metal: 0.7, rough: 0.5, name: 'pipe' }));

  const cg = b.part('coagulation_tank', root, { label: 'Mixing tank', info: 'A chemical such as alum is added here and stirred in fast. It makes the tiny particles of mud and germs, which are too small to settle, clump together into larger lumps called floc.' });
  POOL(b, cg, 14, 12, '#8a7048', -32, 0, 0.8);
  const mixers = [-4, 4].map((z, i) => {
    const m = b.moving(`paddle_${i + 1}`, root, { at: [-32, 0, z], label: `Mixing paddle ${i + 1}`, info: 'A vertical shaft with flat paddles driven by a motor. In the mixing tank it turns fast to spread the chemical, and in a flocculation tank it turns slowly so that the floc grows without breaking.' });
    b.add(m.part, G.cyl(0.15, 0.15, 6, 8), 'steel', { p: [-32, 3, z] });
    b.add(m.part, G.merge([0, 1].map((k) => G.box(2.6, 1.8, 0.15).translate(0, 1.8 + k * 1.3, 0))), b.std('#8a8e94', { metal: 0.7, rough: 0.4, name: 'paddle' }), { p: [-32, 0, z] });
    return m;
  });

  const sb = b.part('sedimentation_basin', root, { label: 'Settling basin', info: 'A round basin where the water is almost still for two to four hours. The heavy floc slowly sinks to the bottom and forms sludge. The cleaner water flows out over a rim at the edge. This takes out about 90 percent of the mud.' });
  b.add(sb, G.profile([[0, 0.3], [9.2, 0.3], [9.2, 4.1], [8.8, 4.1], [8.8, 0.7], [0, 0.7]], { seg: 32 }), b.std('#b8b6b0', { rough: 0.9, double: true, name: 'concrete_tank' }), { p: [-12, 0, 0] });
  b.add(sb, G.cyl(8.7, 8.7, 3.0, 32), b.std('#7aa0b0', { alpha: 0.78, rough: 0.05, double: true, name: 'water' }), { p: [-12, 2.3, 0] });
  b.add(sb, G.cyl(3.5, 0.8, 0.7, 20), b.std('#5a4630', { rough: 1, name: 'sludge' }), { p: [-12, 0.8, 0] });
  const ca = b.moving('clarifier_arm', root, { at: [-12, 3.6, 0], label: 'Scraper arm', info: 'A slow-turning bridge that pushes the settled sludge across the sloping floor to a pit in the middle, from where it is pumped away. It takes about 20 minutes for one turn.' });
  b.add(ca.part, G.box(17.6, 0.3, 0.6), b.std('#d6453d', { rough: 0.5, name: 'scraper' }), { p: [-12, 3.6, 0] });
  b.add(ca.part, G.merge([-7, -3.5, 3.5, 7].map((x) => G.box(0.2, 3.2, 0.2).translate(x, 2, 0))), 'iron', { p: [-12, 0, 0] });
  b.add(ca.part, G.box(0.4, 0.8, 0.4), 'iron', { p: [-12, 3.5, 0] });

  const sf = b.part('sand_filter', root, { label: 'Filter box', info: 'A tank with glass-like walls here so that you can see inside. Water trickles through the bed from the top at about 5 metres an hour. A filter box this size makes enough water for a few thousand people.' });
  b.add(sf, G.box(14, 5, 12), b.std('#d8ecff', { alpha: 0.22, rough: 0.05, double: true, name: 'glass' }), { p: [9, 2.5, 0] });
  b.add(sf, G.box(14.2, 0.4, 12.2), 'concrete', { p: [9, 0.2, 0] });
  const fm = b.part('filter_media', root, { label: 'Sand and gravel bed', info: 'Layers of crushed coal, sand and gravel. Coarse coal at the top traps the larger flakes, the fine sand below traps very small bits, and the gravel at the bottom holds the sand up over the drains. Germs and the last particles stick to the grains. Every day or two the filter is washed by running water backwards through it.' });
  [['#2a2a2e', 3.4, 4.1, 0.85], ['#e8d49a', 2.4, 3.4, 1.0], ['#9a9a96', 1.7, 2.4, 1.0], ['#7a7a76', 0.8, 1.7, 1.0]].forEach(([c, y0, y1], i) => b.add(fm, G.box(13.8, y1 - y0, 11.8), b.std(c, { rough: 1, name: `media_${i}` }), { p: [9, (y0 + y1) / 2 + 0.4, 0] }));
  b.add(sf, G.box(13.8, 0.8, 11.8), b.std('#a0d0e0', { alpha: 0.5, rough: 0.05, double: true, name: 'water' }), { p: [9, 5.0, 0] });

  const dt = b.part('disinfection_tank', root, { label: 'Chlorine contact tank', info: 'Chlorine gas or bleach is added, and the water winds through a maze of baffles for half an hour to give it time to kill the remaining bacteria and viruses. A small amount of chlorine is left in the water so that it stays safe as it goes through the pipes to the tap.' });
  POOL(b, dt, 14, 12, '#9ad8f0', 29, 0, 0.8);
  b.add(dt, G.merge([-3, 0, 3].map((z, i) => G.box(11, 3.6, 0.3).translate(29 + (i % 2 ? 1.5 : -1.5), 2, z * 1.0 + (i - 1) * 0.5 + 1.2))), b.std('#b8b6b0', { rough: 0.9, name: 'baffle' }));
  b.add(dt, G.cyl(0.9, 0.9, 3, 14), b.std('#f2cf2e', { rough: 0.5, coat: 0.5, name: 'chlorine_cylinder' }), { p: [38, 1.5, 6] });
  b.add(dt, G.cyl(0.3, 0.3, 0.6, 8), 'steel', { p: [38, 3.2, 6] });

  const cw = b.part('clear_well', root, { label: 'Clear water tank', info: 'A covered tank for the finished water. It smooths out the difference between the steady flow of the plant and the changing demand of the town, which peaks in the morning and the evening, and holds a reserve for fires.' });
  b.add(cw, G.cyl(7, 7, 5, 28), b.std('#b8b6b0', { rough: 0.9, name: 'concrete_tank' }), { p: [46, 2.5, 0] });
  b.add(cw, G.profile([[7, 5], [5, 6], [0, 6.4]], { seg: 28 }), b.std('#9a9a96', { rough: 0.9, double: true, name: 'roof' }), { p: [46, 0, 0] });
  const wt = b.part('water_tower', root, { label: 'Water tower', info: 'A tank on a tower 20 metres high. The height gives the water its pressure: every 10 metres of height gives one atmosphere, enough to push it up to the taps of the houses nearby with no pumps. Pumps fill the tower at night when power is cheap.' });
  b.add(wt, G.merge([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => G.cyl(0.35, 0.35, 20, 6).translate(x * 3, 10, z * 3))), 'steel', { p: [62, 0, 0] });
  b.add(wt, G.profile([[0, 20], [5, 20], [5.6, 22.5], [5.6, 26], [4, 28], [0, 28.5]], { seg: 24, smooth: 2 }), b.std('#3b73d1', { rough: 0.4, coat: 0.5, double: true, name: 'tank' }), { p: [62, 0, 0] });

  const pp = b.part('pipes', root, { label: 'Pipes and channels', info: 'Pipes and channels that take the water from one stage to the next by gravity. Each stage is lower than the one before so the water flows down through the plant without pumps.' });
  b.add(pp, pipe([[-25, 2.2, 0], [-21, 2.2, 0]], 0.6, { seg: 6, radial: 8 }), b.std('#6a6e74', { metal: 0.7, rough: 0.5, name: 'pipe' }));
  b.add(pp, pipe([[-3, 2.2, 0], [2, 2.2, 0]], 0.6, { seg: 6, radial: 8 }), b.std('#6a6e74', { metal: 0.7, rough: 0.5, name: 'pipe' }));
  b.add(pp, pipe([[16, 2.2, 0], [22, 2.2, 0]], 0.6, { seg: 6, radial: 8 }), b.std('#6a6e74', { metal: 0.7, rough: 0.5, name: 'pipe' }));
  b.add(pp, pipe([[36, 2.2, 0], [39, 2.2, 0]], 0.6, { seg: 6, radial: 8 }), b.std('#6a6e74', { metal: 0.7, rough: 0.5, name: 'pipe' }));
  b.add(pp, pipe([[52, 2, 0], [56, 2, 6], [60, 3, 6], [62, 8, 0], [62, 20, 0]], 0.7, { seg: 24, radial: 8 }), b.std('#6a6e74', { metal: 0.7, rough: 0.5, name: 'pipe' }));

  b.clip('mix', [...mixers.map((m) => ({ node: m.pivot, rotate: spin(2, 1, 4, 1) })), { node: ca.pivot, rotate: spin(2, 1, 0.3, -1) }]);
}

const shell = ['part_sand_filter'];
export const actions = [
  { id: 'mix', label: 'Mix and scrape', description: 'The paddles stir the chemical into the water and the scraper arm turns slowly in the settling basin.', parts: ['part_paddle_1', 'part_paddle_2', 'part_clarifier_arm'], durationSec: 2, loop: true, reversible: true },
  { id: 'flow', label: 'Follow the water', description: 'Water goes from the intake through the mixing, settling, filter and chlorine stages to the storage tank and the water tower.', parts: ['part_intake', 'part_pipes', 'part_clear_well', 'part_water_tower'], durationSec: 8, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_pipes', params: { path: [[-52, 2.5, 14], [-36, 4.5, 0], [-25, 2.8, 0], [-3, 2.8, 0], [16, 3, 0], [36, 2.8, 0], [52, 2.5, 0], [62, 8, 0], [62, 22, 0]], speed: 12 } }] },
  { id: 'chlorinate', label: 'Add chlorine', description: 'Bubbles of chlorine gas rise in the contact tank as it kills the germs.', parts: ['part_disinfection_tank'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'bubble_rise', part: 'part_disinfection_tank' }] },
  { id: 'cutaway', label: 'Look into the filter', description: 'The walls of the filter box are cut away to show the top layers of coal and sand and the gravel at the bottom.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
