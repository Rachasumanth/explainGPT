import { noise3, rng } from '../../kit.mjs';
import { fish } from '../../critters.mjs';

// A coral reef in a block of sea, metres: 1.6 m by 1 m. The corals are drawn about 5 times bigger than real colonies, and
// the polyp on the stand at the front is magnified about 100 times (a real polyp is a few millimetres wide).
export const meta = {
  grade: '6-8',
  description: 'A coral reef: sandy floor, staghorn, brain, table and fan corals, an anemone with clownfish, a school of fish, a turtle, a starfish and urchin, and in front a magnified coral polyp you can cut open to see the algae living in its tissue.',
};

const nz = noise3(5);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rnd = rng('reef');
  const sand = b.part('sand_bed', root, { label: 'Sea floor', info: 'Sand and broken coral on a shallow shelf. Reef corals need clear, warm, sunlit water, usually less than 30 metres deep, which is why reefs grow near tropical coasts.', fixed: true });
  const g = G.terrain(1.6, 1.0, (x, z) => 0.1 + 0.03 * nz(x * 4, 0, z * 4) + 0.05 * Math.exp(-((x * x) / 0.4)), { nx: 48, nz: 30 });
  G.paint(g, (x, y) => (y > 0.12 ? [0.85, 0.68, 0.42] : [0.75, 0.6, 0.38]));
  b.add(sand, g, b.std('#ffffff', { rough: 1, double: true, name: 'sand' }));
  b.add(sand, G.box(1.6, 0.1, 1.0), b.std('#b89a68', { rough: 1, name: 'sand_block' }), { p: [0, 0.045, 0] });

  const water = b.part('sea_water', root, { label: 'Sea water', info: 'Warm, clear tropical water, 23 to 29 degrees Celsius. A few degrees hotter for a few weeks makes corals bleach.' });
  b.add(water, G.box(1.6, 0.5, 1.0), b.std('#3a9ad6', { alpha: 0.2, rough: 0.05, double: true, name: 'sea' }), { p: [0, 0.35, 0] });

  const stag = b.part('branching_coral', root, { label: 'Staghorn coral', info: 'Branching coral that grows like antlers. It grows fast, up to 20 centimetres a year, and gives small fish a place to hide. It breaks easily in storms.' });
  const bg = [];
  for (const [bx, bz, bh] of [[-0.45, -0.28, 0.28], [-0.25, -0.1, 0.2], [-0.6, -0.1, 0.22]]) {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      const tip = [bx + Math.cos(a) * 0.1, bh * (0.7 + 0.3 * ((i * 3) % 4) / 3) + 0.1, bz + Math.sin(a) * 0.1];
      bg.push(G.sweep([[bx, 0.1, bz], [bx + Math.cos(a) * 0.04, 0.1 + bh * 0.4, bz + Math.sin(a) * 0.04], tip], (t) => 0.013 * (1 - t * 0.6), { seg: 6, radial: 6 }));
      const mid = [bx + Math.cos(a) * 0.05, 0.1 + bh * 0.5, bz + Math.sin(a) * 0.05];
      bg.push(G.sweep([mid, [mid[0] + Math.cos(a + 1) * 0.04, mid[1] + 0.05, mid[2] + Math.sin(a + 1) * 0.04], [mid[0] + Math.cos(a + 1) * 0.08, mid[1] + 0.09, mid[2] + Math.sin(a + 1) * 0.08]], 0.008, { seg: 4, radial: 5 }));
    }
  }
  b.add(stag, G.merge(bg), b.std('#e0884a', { rough: 0.7, name: 'staghorn' }));

  const brain = b.part('brain_coral', root, { label: 'Brain coral', info: 'A rounded boulder coral with winding grooves like a brain. Each groove is a row of connected polyps. It grows very slowly, a centimetre a year, and a big one can be 900 years old.' });
  const bc = G.displace(G.sphere(0.13, 32, 22), (x, y, z) => 0.008 * Math.sin(Math.hypot(x * 1.0, z * 1.0) * 70 + 4 * nz(x * 12, y * 12, z * 12)));
  b.add(brain, G.at(bc, { s: [1, 0.7, 1] }), b.std('#8fbf5a', { rough: 0.6, name: 'brain' }), { p: [0.15, 0.13, -0.25] });

  const table = b.part('table_coral', root, { label: 'Table coral', info: 'A flat plate on a short stalk. The plate catches sunlight for the algae inside it, and shades the sea floor so small fish shelter under it.' });
  b.add(table, G.cyl(0.03, 0.05, 0.14, 10), b.std('#b86ac0', { rough: 0.6, name: 'table' }), { p: [0.55, 0.17, -0.2] });
  b.add(table, G.at(G.profile([[0, 0.012], [0.16, 0.01], [0.19, 0.0], [0.17, -0.012], [0, -0.01]], { seg: 28 }), {}), b.std('#b86ac0', { rough: 0.6, name: 'table' }), { p: [0.55, 0.26, -0.2] });

  const fan = b.moving('fan_coral', root, { at: [-0.1, 0.1, 0.35], label: 'Sea fan', info: 'A soft coral shaped like a lace fan. It faces across the current so the water brings it plankton, and it sways with the waves.' });
  const fg = [];
  for (let i = 0; i < 7; i++) { const x = -0.1 + (i - 3) * 0.025; fg.push(G.sweep([[-0.1, 0.1, 0.35], [x, 0.2, 0.35], [-0.1 + (i - 3) * 0.045, 0.32 + 0.02 * (i % 2), 0.35]], 0.004, { seg: 6, radial: 4 })); }
  for (const y of [0.2, 0.26, 0.3]) fg.push(G.at(G.box(0.2, 0.003, 0.003), { p: [-0.1, y, 0.35] }));
  b.add(fan.part, G.merge(fg), b.std('#d6453d', { rough: 0.8, name: 'fan' }));

  const an = b.part('anemone_clownfish', root, { label: 'Anemone and clownfish', info: 'A sea anemone with stinging tentacles. The clownfish are covered in mucus that protects them. They live safely among the tentacles and keep the anemone clean, a partnership that helps both.' });
  b.add(an, G.cyl(0.03, 0.04, 0.05, 12), b.std('#c06a8a', { rough: 0.7, name: 'anemone' }), { p: [0.35, 0.125, 0.25] });
  b.add(an, G.merge(Array.from({ length: 24 }, (_, i) => { const a = i * 0.9; const r = 0.015 + (i % 3) * 0.01; return G.at(G.cone(0.006, 0.07, 5), { p: [Math.cos(a) * r, 0.04, Math.sin(a) * r], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5] }); })), b.std('#f0a0c0', { rough: 0.7, name: 'tentacle' }), { p: [0.35, 0.15, 0.25] });
  fish(b, an, { p: [0.4, 0.2, 0.28], s: 0.05, color: '#f07a1a', stripe: '#ffffff', r: [0, 0.6, 0] });
  fish(b, an, { p: [0.32, 0.22, 0.23], s: 0.035, color: '#f07a1a', stripe: '#ffffff', r: [0, -0.5, 0] });

  const echo = b.part('starfish_urchin', root, { label: 'Starfish and sea urchin', info: 'Animals of the reef floor. The urchin grazes algae off the rock, which stops the algae overgrowing the coral. The starfish eats clams and sponges.' });
  b.add(echo, G.merge(Array.from({ length: 5 }, (_, i) => G.at(G.cone(0.014, 0.07, 6), { p: [Math.cos(i * 1.2566) * 0.03, 0, Math.sin(i * 1.2566) * 0.03], r: [Math.PI / 2, 0, -i * 1.2566 + Math.PI / 2] }))), b.std('#e86a2a', { rough: 0.8, name: 'starfish' }), { p: [0.0, 0.115, 0.3] });
  b.add(echo, G.merge(Array.from({ length: 30 }, (_, i) => { const a = i * 2.4; const y = Math.cos(i * 0.9); return G.at(G.cone(0.003, 0.04, 4), { p: [Math.sin(a) * Math.sqrt(1 - y * y) * 0.025, 0.01 + Math.abs(y) * 0.025, Math.cos(a) * Math.sqrt(1 - y * y) * 0.025], r: [Math.cos(a) * 1.0, 0, -Math.sin(a) * 1.0] }); })), b.std('#3a2a4a', { rough: 0.5, name: 'urchin' }), { p: [0.5, 0.12, 0.2] });

  // School of fish that circles over the reef
  const sc = b.moving('fish_school', root, { at: [0, 0.38, 0], label: 'School of fish', info: 'Small reef fish swimming together. A school is safer than being alone: a predator finds it hard to pick out one fish from many moving at once.' });
  const sfish = [[0.2, 0], [0.26, 0.04], [0.14, -0.05], [0.22, -0.06], [0.3, -0.02], [0.17, 0.05]];
  sfish.forEach(([x, z], i) => fish(b, sc.part, { p: [x - 0.1, 0.38 + (i % 3) * 0.02, z + 0.2], s: 0.045, color: i % 2 ? '#f2cf2e' : '#3b9ae0', r: [0, 0, 0] }));
  const pts = Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI * 2; return [(i / 12) * 6, [0, Math.sin(t) * 0.01, 0, t]]; });
  b.clip('swim', [{ node: sc.pivot, move: pts.map(([t, [x, y, z, a]]) => [t, [0.28 * Math.sin(a), y, 0.2 * (Math.cos(a) - 1) * 0.5]]), rotate: pts.map(([t, [, , , a]]) => [t, [0, a, 0]]) }]);

  const tt = b.moving('turtle', root, { at: [-0.5, 0.45, -0.3], label: 'Green turtle', info: 'A sea turtle that comes to the reef to graze on seagrass and algae and to rest. Turtles breathe air and have to come up to the surface every few hours.' });
  b.add(tt.part, G.blob(0.05, { ws: 12, hs: 8, squash: [1.3, 0.55, 1] }), b.std('#6a7a3a', { rough: 0.6, name: 'shell' }), { p: [-0.5, 0.45, -0.3] });
  b.add(tt.part, G.sphere(0.02, 8, 6), b.std('#8a9a4a', { rough: 0.7, name: 'turtle_skin' }), { p: [-0.43, 0.45, -0.3] });
  for (const z of [-1, 1]) { b.add(tt.part, G.at(G.sphere(0.04, 8, 5), { s: [1, 0.12, 0.4] }), b.std('#8a9a4a', { rough: 0.7, name: 'turtle_skin' }), { p: [-0.47, 0.44, -0.3 + z * 0.06], r: [z * 0.4, 0, 0] }); }
  b.clip('glide', [{ node: tt.pivot, move: [[0, [0, 0, 0]], [3, [0.4, 0.04, 0.15]], [6, [0.8, 0, 0.3]]] }]);
  b.clip('sway', [{ node: fan.pivot, rotate: Array.from({ length: 9 }, (_, i) => [(i / 8) * 3, [0, 0, 0.12 * Math.sin((i / 8) * Math.PI * 2)]]) }]);

  // Magnified polyp on its own stand
  const pc = [-0.58, 0, 0.32];
  const stand = b.part('polyp_stand', root, { label: 'Polyp stand', info: 'A round plinth under the magnified polyp. The polyp is shown about 100 times its real size.', fixed: true });
  b.add(stand, G.cyl(0.14, 0.15, 0.03, 24), 'iron', { p: [pc[0], 0.015, pc[2]] });
  const skel = b.part('polyp_skeleton', root, { label: 'Limestone cup', info: 'The polyp builds a hard cup of limestone round its base and slowly adds to it. Millions of these cups, built up over thousands of years, are the rock of a reef.' });
  b.add(skel, G.profile([[0.0, 0.03], [0.07, 0.03], [0.08, 0.08], [0.09, 0.12], [0.075, 0.12], [0.065, 0.09], [0, 0.06]], { seg: 24 }), b.std('#efe6d2', { rough: 0.8, double: true, name: 'limestone' }), { p: [pc[0], 0, pc[2]] });
  const tis = b.part('polyp_tissue', root, { label: 'Polyp body', info: 'The soft body of the polyp, a sac with one opening, a mouth ringed with stinging tentacles. It catches plankton at night and passes food to its neighbours through connected tissue.' });
  b.add(tis, G.profile([[0.062, 0.11], [0.066, 0.2], [0.058, 0.25], [0.03, 0.26]], { seg: 24, smooth: 3 }), b.std('#f0b8c0', { alpha: 0.5, rough: 0.3, double: true, name: 'tissue_glass' }), { p: [pc[0], 0, pc[2]] });
  b.add(tis, G.merge(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return G.sweep([[Math.cos(a) * 0.055, 0.26, Math.sin(a) * 0.055], [Math.cos(a) * 0.075, 0.31, Math.sin(a) * 0.075], [Math.cos(a) * 0.065, 0.37, Math.sin(a) * 0.065]], (t) => 0.007 * (1 - t * 0.8), { seg: 6, radial: 5 }); })), b.std('#f08aa0', { rough: 0.6, name: 'polyp_tentacle' }), { p: [pc[0], 0, pc[2]] });
  b.add(tis, G.cyl(0.02, 0.03, 0.012, 12), b.std('#8a3a4a', { rough: 0.5, name: 'mouth' }), { p: [pc[0], 0.26, pc[2]] });
  const alg = b.part('zooxanthellae', root, { label: 'Algae inside', info: 'Tiny golden-brown algae called zooxanthellae live inside the polyp\'s cells. They photosynthesise and give the coral up to 90 percent of its food, and the coral gives them shelter and nutrients. When the water is too warm they leave or die and the coral turns white: bleaching.' });
  b.add(alg, G.merge(Array.from({ length: 40 }, (_, i) => { const a = i * 2.4; const rr = 0.045 * Math.sqrt(((i * 13) % 10) / 10); return G.at(G.icosa(0.006), { p: [Math.cos(a) * rr, 0.13 + ((i * 7) % 12) * 0.009, Math.sin(a) * rr] }); })), b.std('#a8b22a', { emissive: '#6a7a10', rough: 0.5, name: 'algae' }), { p: [pc[0], 0, pc[2]] });
}

const shell = ['part_polyp_tissue'];
export const actions = [
  { id: 'swim', label: 'School swims', description: 'The school of small fish swims a wide loop over the reef.', parts: ['part_fish_school'], durationSec: 6, loop: true, reversible: true },
  { id: 'glide', label: 'Turtle glides', description: 'The turtle glides across the reef towards the sea fan.', parts: ['part_turtle'], durationSec: 6, loop: false, reversible: true },
  { id: 'sway', label: 'Sea fan sways', description: 'The sea fan sways with the waves as the water carries plankton past it.', parts: ['part_fan_coral'], durationSec: 3, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the polyp open', description: 'Opens the soft body of the magnified polyp to show the golden algae inside it and the limestone cup beneath.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
