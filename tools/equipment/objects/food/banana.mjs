import { noise3 } from '../../kit.mjs';
import { mixc, hexRGB } from '../../animalkit.mjs';
import { peelFlaps, openKeys } from '../../flaps.mjs';

// A ripe banana lying on its side, one unit is a centimetre: 18 cm of fruit and a 3 cm stalk. It is written standing up and then laid
// down, with a gentle bend along its length. The peel is cut at the middle: the lower half is fixed and the upper half is three flaps.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A ripe banana with a yellow peel, a brown tip, a green-brown stalk, soft cream flesh and a row of tiny dark seeds in the middle. Peel three strips back to see the fruit, or cut it along its length.',
};

const C = 0.045;
const bendG = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + C * (p.getY(i) - 9) ** 2); return g; };
const bendP = (p) => [p[0] + C * (p[1] - 9) ** 2, p[1], p[2]];
const PEEL = [[0, 0], [0.5, 0.2], [1.2, 1], [1.7, 4], [1.82, 9], [1.72, 14], [1.25, 16.5], [0.75, 17.6], [0, 17.9]];

export async function build(b) {
  const { G } = b;
  const nz = noise3(17);
  const lay = b.group('', b.root, { p: [10.2, 1.85, 0], r: [0, 0, Math.PI / 2] });
  const paint = (g) => G.paint(g, (x, y, z) => {
    const n = nz(x * 1.5, y * 0.5, z * 1.5) * 0.04;
    const tip = Math.max(0, 1 - y / 1.3);
    const top = Math.max(0, (y - 16) / 1.9);
    return mixc(mixc([0.93 + n, 0.78 + n, 0.2], [0.55, 0.62, 0.2], top), [0.22, 0.14, 0.08], tip);
  });
  const peelMat = b.std('#ffffff', { rough: 0.65, double: true, name: 'banana_peel' });

  const lower = b.part('peel', lay, { label: 'Peel (lower half)', info: 'The skin of a banana is a thick, tough wrapper that keeps the fruit clean and stops it drying. It is green when the fruit is unripe and turns yellow as the green chlorophyll breaks down. Brown spots show that the starch has turned to sugar.' });
  const lg = G.profile(PEEL.filter(([, y]) => y <= 9), { seg: 28, smooth: 2 });
  bendG(lg);
  paint(lg);
  b.add(lower, lg, peelMat);

  const flaps = peelFlaps(b, lay, {
    n: 3, profile: PEEL, hingeY: 9, material: peelMat, name: 'peel_flap', label: 'Peel strip',
    info: 'One of the three strips of peel at the stalk end. It is joined to the rest of the peel at the middle, and tears away from the fruit along its length. The thin strings you pull off with it are bundles of tubes that carried sap to the fruit.',
    bend: (g) => { bendG(g); paint(g); }, bendPoint: bendP,
  });

  const fl = b.part('flesh', lay, { label: 'Flesh', info: 'The soft part we eat, which is the wall of the fruit. It is about 75 per cent water and the rest is mostly starch and sugar. As the banana ripens, enzymes turn the starch into sugar, so it gets softer and sweeter.' });
  const fg = G.profile(PEEL.map(([r, y]) => [r * 0.86, y * 0.97 + 0.3]).filter((_, i) => i > 0 && i < PEEL.length - 1), { seg: 24, smooth: 2 });
  bendG(fg);
  b.add(fl, fg, b.std('#f6edc0', { rough: 0.7, double: true, name: 'banana_flesh' }));

  const sd = b.part('sugar_spots', lay, { label: 'Seeds', info: 'A row of tiny dark specks down the middle. They are the remains of the seeds. The wild banana has hard black seeds as big as peas, and the bananas we eat were bred over thousands of years without them.' });
  const dots = Array.from({ length: 9 }, (_, i) => G.sphere(0.13, 6, 4).translate(...bendP([((i % 3) - 1) * 0.18, 2.4 + i * 1.5, ((i % 2) - 0.5) * 0.3])));
  b.add(sd, G.merge(dots), b.std('#4a3524', { rough: 0.8, name: 'seed' }));

  const st = b.part('stalk', lay, { label: 'Stalk', info: 'The short stem that joined the fruit to the bunch (the hand). A banana plant is a giant herb, not a tree, and each stem makes one bunch and then dies back.' });
  b.add(st, G.sweep([[0, 17.5, 0], [0, 19.2, 0], [0, 20.8, 0]].map(bendP), (t) => 0.62 - 0.1 * t, { seg: 8, radial: 8 }), b.std('#8c8f3c', { rough: 0.85, name: 'banana_stalk' }));
  b.add(st, G.cyl(0.52, 0.52, 0.15, 8).translate(...bendP([0, 20.85, 0])), b.std('#4a3a22', { rough: 0.9, name: 'cut_stalk' }));
  const tp = b.part('blossom_end', lay, { label: 'Blossom end', info: 'The dark tip at the other end is where the flower was. A banana flower is a tall purple bud, and each fruit grows from one small flower in it.' });
  b.add(tp, G.sphere(0.42, 8, 6), b.std('#2a1c10', { rough: 0.8, name: 'blossom' }), { p: bendP([0, 0.1, 0]) });

  b.clip('peel', flaps.pivots.map((p, i) => ({ node: p, rotate: openKeys(2.2, 2.4, 0.25, i) })));
}

const shell = ['part_peel', 'part_peel_flap_1', 'part_peel_flap_2', 'part_peel_flap_3', 'part_flesh'];
export const actions = [
  { id: 'peel', label: 'Peel the banana', description: 'The three strips of peel at the stalk end fold back one after the other, which shows the cream flesh underneath. Play it backwards to wrap it up again.', parts: ['part_peel_flap_1', 'part_peel_flap_2', 'part_peel_flap_3', 'part_flesh'], durationSec: 2.4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut it along its length', description: 'Cuts the peel and the flesh in half from end to end to show the thick peel, the soft flesh and the row of seeds down the middle.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
