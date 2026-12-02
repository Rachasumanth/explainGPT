import { mixc } from '../../animalkit.mjs';

// A bunch of black grapes hanging from a wooden hook, one unit is a centimetre: berries 2.5 cm wide, a bunch 17 cm long. One extra grape
// lies halved on the base to show the inside. A real bunch has 50 to 100 berries, this one has 31.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A bunch of dark purple grapes hanging from a hook, with the main stalk and the little stalks that hold each berry, and one grape cut in half to show the juicy flesh and the seeds. Make the bunch sway, or point out the seeds.',
};

const LEVELS = [[22, 1], [20.2, 3], [18.2, 5], [16.2, 6], [14.2, 6], [12.2, 5], [10.2, 3], [8.4, 2]];

export async function build(b) {
  const { G } = b;
  const st = b.part('stand', b.root, { label: 'Hook stand', info: 'A wooden base, post and arm with a hook, so the bunch hangs as it does on the vine.', fixed: true });
  b.add(st, G.rcyl(8, 1.2, 0.3, 32), 'woodDark', { p: [0, 0.6, 0] });
  b.add(st, G.cyl(0.6, 0.7, 28, 12), 'wood', { p: [-6, 15.2, 0] });
  b.add(st, G.rbox(7, 0.9, 0.9, 0.2), 'wood', { p: [-2.7, 29.2, 0] });
  b.add(st, G.torus(0.7, 0.14, 6, 14, Math.PI * 1.5), 'brass', { p: [0.8, 28.4, 0], r: [0, 0, Math.PI * 0.5] });

  const bunch = b.moving('bunch', b.root, { at: [0.8, 28.2, 0], label: 'Bunch', info: 'The whole bunch, called a cluster. It hangs from the vine by the main stalk and the berries ripen from the top down.' });
  const berries = [];
  const pedicels = [];
  let k = 0;
  for (const [y, n] of LEVELS) {
    for (let i = 0; i < n; i++) {
      const R = (n === 1 ? 0 : 1.9 + 0.2 * n) * (y < 10 ? 0.7 : 1);
      const a = (i / n) * Math.PI * 2 + y;
      const p = [0.8 + Math.cos(a) * Math.min(R, 3.6), y + 5.2, Math.sin(a) * Math.min(R, 3.6)];
      const g = G.at(G.blob(1.25, { seed: k, amp: 0.01, ws: 14, hs: 10, squash: [1, 1.1, 1] }), { p });
      const t = ((k * 37) % 10) / 10;
      G.paint(g, (x, yy) => mixc(mixc([0.2, 0.09, 0.32], [0.34, 0.17, 0.5], t), [0.5, 0.42, 0.62], Math.max(0, (yy - p[1]) / 1.4) * 0.35));
      berries.push(g);
      pedicels.push(G.sweep([[p[0], p[1] + 1.2, p[2]], [(p[0] + 0.8) / 2, p[1] + 2.2, p[2] / 2], [0.8, Math.min(p[1] + 3.4, 27.4), 0]], 0.09, { seg: 3, radial: 4 }));
      k++;
    }
  }
  const be = b.part('berries', bunch.part, { label: 'Grapes (berries)', info: 'Each grape is a berry: a skin, juicy flesh and seeds. The dusty white bloom on the skin is a natural wax that keeps the water in. Dark grapes get their colour from anthocyanin pigments, the same family that colours blueberries.' });
  b.add(be, G.merge(berries), b.std('#ffffff', { rough: 0.6, coat: 0.2, name: 'grape_skin' }));
  const sm = b.part('stalk', bunch.part, { label: 'Stalk and branches', info: 'The woody stalk is called the rachis. It branches into little stalks, the pedicels, one for each berry, which carry water and sugar to the fruit.' });
  b.add(sm, G.sweep([[0.8, 28.2, 0], [0.8, 24, 0.3], [0.8, 18, -0.2], [0.8, 12, 0.2], [0.8, 8.8, 0]], (t) => 0.32 - 0.16 * t, { seg: 10, radial: 6 }), b.std('#7a7a38', { rough: 0.85, name: 'rachis' }));
  b.add(sm, G.merge(pedicels), b.std('#7a8a3c', { rough: 0.85, name: 'pedicel' }));

  const hv = b.part('halved_grape', b.root, { label: 'Halved grape', info: 'A grape cut in half. The flesh is green and translucent whatever the skin colour, and the juice is clear. Most grapes have two to four seeds, and "seedless" ones have only tiny soft traces.' });
  const half = [[0, -1.25], [0.7, -1.1], [1.1, -0.65], [1.25, 0]];
  b.add(hv, G.profile(half.map(([r, y]) => [r, y * 1.1]), { seg: 24, smooth: 2 }), b.std('#3a1c5a', { rough: 0.6, double: true, name: 'grape_skin_half' }), { p: [3.6, 2.7, 3.4], r: [0, 0, 0] });
  b.add(hv, G.cyl(1.2, 1.2, 0.05, 24), b.std('#c8e090', { rough: 0.5, name: 'grape_flesh' }), { p: [3.6, 2.72, 3.4] });
  b.add(hv, G.merge([-1, 1].map((s) => G.at(G.blob(0.28, { seed: 3, amp: 0.02, ws: 8, hs: 6, squash: [0.7, 0.35, 1.2] }), { p: [3.6 + s * 0.38, 2.74, 3.4 + s * 0.1], r: [0, s * 0.5, 0] }))), b.std('#6a4a2a', { rough: 0.6, name: 'grape_seed' }));

  b.clip('sway', [{ node: bunch.pivot, rotate: [[0, [0, 0, 0]], [1, [0.06, 0, 0.12]], [2, [0, 0, 0]], [3, [-0.06, 0, -0.12]], [4, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'sway', label: 'Sway the bunch', description: 'The bunch swings gently on its hook like a pendulum, with the berries held together by the branching stalk.', parts: ['part_bunch', 'part_berries', 'part_stalk'], durationSec: 4, loop: true, reversible: true },
  { id: 'show_seeds', label: 'Look inside a grape', description: 'The halved grape glows, to show the skin, the clear green flesh and the seeds inside.', parts: ['part_halved_grape'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_halved_grape' }] },
];
