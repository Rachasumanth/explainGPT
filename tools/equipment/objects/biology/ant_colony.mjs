import { grid } from '../../shapes.mjs';
import { noise3 } from '../../kit.mjs';
import { ant } from '../../critters.mjs';

// An ant farm, metres: soil 0.56 m wide and 0.5 m tall between two panes of glass, on a wooden stand. Real chambers are
// a few centimetres across and tunnels about 1 cm, and ants are about 1 cm long, so the farm is drawn at table-top size
// with the ants about twice life size.
export const meta = {
  grade: '3-5',
  description: 'An ant colony seen through glass: tunnels in the soil that join a queen chamber, a nursery with eggs, larvae and pupae, a food store and a waste chamber, and a mound at the top where workers go in and out. Watch workers march along the trail, or take the glass off.',
};

const nz = noise3(3);
const W = 0.56;
const SY0 = 0.045;
const SY1 = 0.53;
const SW = SY1 - 0.045;
const TW = 0.0145;
// Tunnels as polylines in the soil plane (x, y), and chambers as discs
const tunnels = [
  [[0, 0.56], [0, 0.46], [0, 0.4]],
  [[0, 0.4], [-0.1, 0.38], [-0.2, 0.36]],
  [[0, 0.4], [0.08, 0.36], [0.16, 0.34]],
  [[0, 0.4], [0, 0.3], [-0.05, 0.2], [-0.12, 0.14], [-0.18, 0.11]],
  [[-0.05, 0.2], [0.05, 0.15], [0.18, 0.15]],
];
const chambers = { queen: [-0.19, 0.11, 0.052], nursery: [0.18, 0.15, 0.052], food: [0.17, 0.34, 0.04], waste: [-0.21, 0.36, 0.036] };
const dSeg = (x, y, a, c) => {
  const dx = c[0] - a[0]; const dy = c[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
};
const tunnelDist = (x, y) => {
  let d = 9;
  for (const pl of tunnels) for (let i = 1; i < pl.length; i++) d = Math.min(d, dSeg(x, y, pl[i - 1], pl[i]) - TW);
  for (const [cx, cy, r] of Object.values(chambers)) d = Math.min(d, Math.hypot((x - cx) * 1.0, (y - cy) * 1.4) - r);
  return d;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const fr = b.part('frame', root, { label: 'Wooden frame and stand', info: 'A wooden frame that holds the two glass panes a few centimetres apart, so the ants can only dig in a flat layer where every tunnel can be seen.', fixed: true });
  b.add(fr, G.rbox(0.7, 0.03, 0.2, 0.006), 'woodDark', { p: [0, 0.015, 0] });
  for (const sx of [-1, 1]) b.add(fr, G.rbox(0.035, 0.67, 0.07, 0.006), 'woodDark', { p: [sx * 0.3, 0.03 + 0.335, 0] });
  b.add(fr, G.rbox(0.64, 0.035, 0.07, 0.006), 'woodDark', { p: [0, 0.03 + 0.67 - 0.0175, 0] });

  const soil = b.part('soil', root, { label: 'Soil', info: 'Sand and fine soil that the ants dig through, damp enough to hold the shape of a tunnel. In nature the nest can go a metre or more down. The darker the soil colour, the deeper it is.' });
  const face = grid(110, 100, (u, v) => [-W / 2 + W * u, SY0 + SW * v, 0.02]);
  G.paint(face, (x, yy) => {
    const y = yy;
    const d = tunnelDist(x, y);
    const deep = (y - SY0) / SW;
    const n = 0.5 + 0.5 * nz(x * 30, y * 30, 0);
    if (d < 0) return [0.14 + 0.03 * n, 0.09 + 0.02 * n, 0.06];
    if (d < 0.004) return [0.28, 0.18, 0.1];
    return [0.55 + 0.1 * n - 0.15 * (1 - deep), 0.4 + 0.08 * n - 0.1 * (1 - deep), 0.25 + 0.05 * n - 0.06 * (1 - deep)];
  });
  b.add(soil, face, b.std('#ffffff', { rough: 1, double: true, name: 'soil' }));
  b.add(soil, G.box(W, SW, 0.036), b.std('#6a4a2e', { rough: 1, name: 'soil_core' }), { p: [0, SY0 + SW / 2, -0.001] });
  b.add(soil, G.box(W, 0.012, 0.05), b.std('#5aa84a', { rough: 1, name: 'turf' }), { p: [0, SY1 + 0.006, 0] });

  const mound = b.part('mound', root, { label: 'Mound and entrance', info: 'The pile of soil the workers dig out when they make the nest. The entrance hole is small so that few enemies can get in and the nest stays damp and warm.' });
  b.add(mound, G.at(G.profile([[0.09, 0], [0.06, 0.02], [0.03, 0.035], [0.012, 0.04]], { seg: 20, smooth: 3 }), { p: [0, SY1 + 0.012, 0] }), b.std('#7a5a38', { rough: 1, name: 'mound' }));

  const q = b.part('queen_chamber', root, { label: 'Queen chamber', info: 'A deep, safe room. The queen is the only ant that lays eggs, up to thousands a day in a big colony, and she may live for 15 years or more. She is larger than the workers and is fed and groomed by them.' });
  const [qx, qy] = chambers.queen;
  ant(b, q, { p: [qx, qy - 0.012, 0.025], s: 0.016, color: '#4a2a18' });
  b.add(q, G.merge([[0.012, -0.01], [0.022, 0.0], [0.016, -0.02]].map(([x, y]) => G.sphere(0.0045, 6, 5).translate(qx + x - 0.03, qy + y - 0.015, 0.025))), b.std('#fbf6e8', { rough: 0.6, name: 'egg' }));

  const nur = b.part('nursery', root, { label: 'Nursery', info: 'Where the young grow. Eggs hatch into legless larvae that the workers feed, the larvae spin a cocoon and turn into pupae, and a new ant comes out. Workers move the young up or down to keep them at the right temperature.' });
  const [nx, ny] = chambers.nursery;
  const eggs = [];
  for (let i = 0; i < 7; i++) eggs.push(G.at(G.sphere(0.0045, 6, 5), { p: [nx - 0.035 + (i % 4) * 0.01, ny - 0.03 + Math.floor(i / 4) * 0.01, 0.025] }));
  b.add(nur, G.merge(eggs), b.std('#fbf6e8', { rough: 0.6, name: 'egg' }));
  const larvae = [];
  for (let i = 0; i < 4; i++) larvae.push(G.sweep([[nx - 0.025 + i * 0.018, ny + 0.012, 0.025], [nx - 0.02 + i * 0.018, ny + 0.025, 0.025], [nx - 0.01 + i * 0.018, ny + 0.03, 0.025]], 0.0045, { seg: 6, radial: 5 }));
  b.add(nur, G.merge(larvae), b.std('#f2e8c0', { rough: 0.7, name: 'larva' }));
  b.add(nur, G.merge([-1, 0, 1].map((i) => G.sphere(1, 8, 6).scale(0.01, 0.007, 0.007).translate(nx + i * 0.02 + 0.01, ny - 0.04, 0.025))), b.std('#e8d8a0', { rough: 0.7, name: 'pupa' }));

  const fd = b.part('food_store', root, { label: 'Food store', info: 'A chamber where workers keep seeds, dead insects and sweet droplets. The colony eats from it when little can be found outside.' });
  const [fx, fy] = chambers.food;
  const seeds = [];
  for (let i = 0; i < 12; i++) seeds.push(G.at(G.sphere(0.005, 6, 4), { p: [fx - 0.025 + (i % 5) * 0.012, fy - 0.022 + Math.floor(i / 5) * 0.012, 0.025], s: [1.4, 0.8, 1] }));
  b.add(fd, G.merge(seeds), b.std('#c8a040', { rough: 0.7, name: 'seed' }));

  const ws = b.part('waste_chamber', root, { label: 'Waste chamber', info: 'A small room far from the nursery where dead ants and rubbish go. Keeping it separate stops disease spreading in the nest.' });
  const [wx, wy] = chambers.waste;
  b.add(ws, G.merge([[0, 0], [0.012, 0.004], [-0.01, 0.006], [0.004, 0.012]].map(([x, y]) => G.blob(0.008, { ws: 6, hs: 5, amp: 0.3 }).translate(wx + x, wy - 0.018 + y, 0.025))), b.std('#3a3a2a', { rough: 1, name: 'rubbish' }));

  // Workers marching along the main trail to the nursery
  const trail = [[0, 0.5], [0, 0.4], [0, 0.3], [-0.05, 0.2], [0.05, 0.15], [0.15, 0.15]];
  const keys = trail.map((p, i) => [i * 1.1, [p[0] - trail[0][0], p[1] - trail[0][1], 0]]);
  const heading = (i) => { const a = trail[Math.min(i + 1, trail.length - 1)]; const c = trail[Math.max(i - (i === trail.length - 1 ? 1 : 0), 0)]; const nxt = i === trail.length - 1 ? [trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]] : [a[0] - c[0], a[1] - c[1]]; return Math.atan2(nxt[1], nxt[0]); };
  const workers = [0, 1, 2].map((k) => {
    const w = b.moving(`worker_${k + 1}`, root, { at: [0, 0.5, 0.025], label: `Worker ${k + 1}`, info: 'A worker. Workers are all females. They dig, forage, feed the queen and the young, and defend the nest. They find the way by smell, following a trail of scent others have left.' });
    ant(b, w.part, { p: [0, 0.5, 0.025], s: 0.0065, r: [0, 0, heading(0)] });
    return w;
  });
  const lag = (list, k) => (k ? [[0, list[0][1]], ...list.map(([t, v]) => [t + k * 0.7, v])] : list);
  b.clip('march', workers.map((w, k) => ({ node: w.pivot, move: lag(keys, k), rotate: lag(trail.map((_, i) => [i * 1.1, [0, 0, heading(i) - heading(0)]]), k) })));

  const gl = b.part('glass_panes', root, { label: 'Glass panes', info: 'Two clear panes keep the ants and soil in and let us look in. Ants avoid bright light, so farms are often covered with dark card when nobody is watching.' });
  for (const z of [-1, 1]) b.add(gl, G.box(0.62, 0.66, 0.006), b.std('#d8ecff', { alpha: 0.18, rough: 0.05, double: true, name: 'glass' }), { p: [0, 0.03 + 0.33, z * 0.032] });
}

const shell = ['part_glass_panes'];
export const actions = [
  { id: 'march', label: 'Workers march', description: 'Three workers go down the main tunnel in a line, following the scent trail, from the entrance to the nursery.', parts: ['part_worker_1', 'part_worker_2', 'part_worker_3'], durationSec: 6.9, loop: true, reversible: true },
  { id: 'scent_trail', label: 'Scent trail', description: 'A trail of scent lights up along the tunnel. Ants leave a chemical trail that others follow, and the trail gets stronger the more ants use it.', parts: ['part_soil', 'part_nursery'], durationSec: 4, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_soil', params: { path: [[0, 0.54, 0.03], [0, 0.4, 0.03], [0, 0.3, 0.03], [-0.05, 0.2, 0.03], [0.05, 0.15, 0.03], [0.17, 0.15, 0.03]], speed: 0.1 } }] },
  { id: 'cutaway', label: 'Take the glass off', description: 'The front pane of glass is removed so the tunnels and the chambers can be seen without reflections.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1, loop: false, reversible: true },
];
