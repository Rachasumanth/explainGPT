import { rod, arrow } from '../../mech.mjs';
import { rng } from '../../kit.mjs';

// The life cycle of a monarch butterfly on a round board, one unit is a centimetre, every stage at true size: an egg 0.12 cm
// tall (with a magnified copy beside it), a caterpillar 5 cm long, a chrysalis 2.7 cm and an adult with a wingspan of 10 cm.
// Egg to adult takes about a month in summer. The milkweed plant in the middle is the only food of the caterpillar.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'The life cycle of a monarch butterfly on a round board, every stage at true size: egg (with a magnified egg beside it), striped caterpillar, jade-green chrysalis hanging from a twig, and the adult butterfly on a flower. Watch the caterpillar crawl, the chrysalis sway, the wings unfold and flap.',
};

const RING = 9.5;
const ANG = (i) => (i * Math.PI) / 2;
const at = (i, r = RING) => [Math.sin(ANG(i)) * r, 0, -Math.cos(ANG(i)) * r];
const TOP = 1.4;
const ell = (G, rx, ry, rz, p = [0, 0, 0]) => G.sphere(1, 16, 12).scale(rx, ry, rz).translate(...p);

const FORE = [[0.0, 0.9], [1.6, 2.1], [3.6, 2.6], [5.3, 1.7], [5.2, 0.3], [3.9, -0.8], [0.2, -0.6]];
const HIND = [[0.0, -0.2], [3.2, -0.5], [3.4, -2.2], [2.2, -3.4], [0.8, -3.2], [0.1, -1.6]];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rand = rng('butterfly');

  const board = b.part('board', root, { label: 'Board', info: 'A round board that holds the four stages of the cycle. Follow the arrows clockwise from the top.', fixed: true });
  b.add(board, G.profile([[0, 0], [16, 0], [16.3, 0.3], [16.3, 0.8], [16, 1], [0, 1]], { seg: 64 }), b.std('#6b4a2c', { rough: 0.7, name: 'board' }));
  for (let i = 0; i < 4; i++) b.add(board, G.cyl(3.9, 4.0, 0.4, 32), b.std('#5a8a3c', { rough: 0.95, name: 'leaf_pad' }), { p: [at(i)[0], 1.2, at(i)[2]] });

  const lab = b.part('stage_labels', root, { label: 'Stage names', info: 'The four stages of complete metamorphosis. Egg: laid by the female on a milkweed leaf. Caterpillar (larva): eats leaves and grows 2,000 times heavier in 2 weeks. Chrysalis (pupa): the caterpillar is rebuilt inside. Adult: the butterfly that comes out and lays eggs.' });
  ['1 EGG', '2 CATERPILLAR', '3 CHRYSALIS', '4 BUTTERFLY'].forEach((t, i) => b.add(lab, G.text(t, { size: 0.9, depth: 0.08, weight: 0.13 }), 'white', { p: [at(i, 14.3)[0], 1.3, at(i, 14.3)[2]], r: [-Math.PI / 2, 0, 0] }));

  const arrows = b.part('cycle_arrows', root, { label: 'Cycle arrows', info: 'The arrows show the order of the stages. The adult lays eggs, and the cycle starts over.' });
  const arr = [];
  for (let i = 0; i < 4; i++) {
    const a0 = ANG(i) + 0.55;
    const a1 = ANG(i) + 1.05;
    arr.push(arrow([Math.sin(a0) * RING, 1.15, -Math.cos(a0) * RING], [Math.sin(a1) * RING, 1.15, -Math.cos(a1) * RING], 0.14));
  }
  b.add(arrows, G.merge(arr), b.std('#ffd24a', { emissive: '#ffb21a', rough: 0.6, name: 'arrow' }));

  const plant = b.part('milkweed', root, { label: 'Milkweed plant', info: 'The host plant. A monarch lays an egg on milkweed and nothing else, because that is the only plant its caterpillar can eat. The leaves hold a bitter poison that the caterpillar stores, and it stays in the butterfly, which makes birds sick, and so they learn to avoid the orange and black.', fixed: true });
  b.add(plant, G.cyl(0.25, 0.35, 9, 10), b.std('#4a8a3a', { rough: 0.8, name: 'stem' }), { p: [0, 1 + 4.5, 0] });
  b.add(plant, G.merge([0, 1, 2, 3, 4, 5].map((i) => ell(G, 2.4, 0.12, 1.1, [2.0, 0, 0]).rotateZ(0.25).rotateY((i * Math.PI) / 3 + 0.3).translate(0, 3.5 + (i % 3) * 1.8, 0))), b.std('#3f9a4a', { rough: 0.7, double: true, name: 'leaf' }), { p: [0, 1, 0] });
  b.add(plant, G.merge(Array.from({ length: 14 }, (_, i) => G.sphere(0.35, 8, 6).translate(Math.cos(i) * 1.3 * rand(), 9.5 + Math.sin(i * 1.7) * 0.5, Math.sin(i) * 1.3 * rand()))), b.std('#e6567a', { rough: 0.6, name: 'bloom' }), { p: [0, 1, 0] });

  // 1 Egg and its magnified copy
  const [ex, , ez] = at(0);
  const egg = b.part('egg', root, { label: 'Egg', info: 'A cream-coloured egg 1.2 millimetres tall, the size of a pinhead, stuck by a dab of glue to a milkweed leaf. A female lays up to 500, one at a time. Inside, the caterpillar grows for 3 to 5 days, and you can see its dark head through the shell just before it hatches.' });
  b.add(egg, ell(G, 0.055, 0.065, 0.055, [ex - 1.2, 1.45, ez]), b.std('#f3ecc6', { rough: 0.6, name: 'egg' }));
  b.add(egg, G.at(G.box(2.6, 0.06, 1.7), { p: [ex - 1.2, 1.35, ez] }), b.std('#3f9a4a', { rough: 0.7, double: true, name: 'leaf' }));
  const mag = b.part('egg_magnified', root, { label: 'Egg, magnified 10 times', info: 'The same egg drawn ten times bigger. It is shaped like a cone with its top cut off, with fine ridges running up from the base.' });
  b.add(mag, G.lathe([[0, 0], [0.45, 0], [0.55, 0.2], [0.5, 0.9], [0.35, 1.2], [0, 1.25]], 24), b.std('#f3ecc6', { rough: 0.55, name: 'egg_big' }), { p: [ex + 1.4, 1.4, ez + 0.9] });
  b.add(mag, G.merge(Array.from({ length: 9 }, (_, i) => G.box(0.04, 1.0, 0.05).translate(0.5, 0.58, 0).rotateY((i * Math.PI * 2) / 9))), b.std('#d6caa0', { rough: 0.7, name: 'ridge' }), { p: [ex + 1.4, 1.4, ez + 0.9] });
  b.add(mag, G.torus(0.95, 0.05, 6, 32), b.std('#6a5a3a', { rough: 0.5, name: 'lens_ring' }), { p: [ex + 1.4, 1.5, ez + 0.9], r: [Math.PI / 2, 0, 0] });

  // 2 Caterpillar: segments with yellow, black and white bands
  const [cx, , cz] = at(1);
  const cat = b.moving('caterpillar', root, { at: [cx, TOP + 0.45, cz], label: 'Caterpillar', info: 'The larva, 5 centimetres long when full grown. It eats milkweed leaves most of the day and sheds its skin 4 times as it grows. The bands warn birds that it tastes bad. It crawls with 6 true legs at the front and 10 stumpy false legs behind, which grip the leaf.' });
  const bands = [[], [], []];
  for (let i = 0; i < 11; i++) bands[i % 3].push(G.sphere(0.38 * (1 - Math.abs(i - 4) * 0.025), 12, 8).scale(1, 1, 0.85).translate(cx, TOP + 0.45, cz + 2.4 - i * 0.44));
  const cm = [b.std('#f2d230', { rough: 0.55, name: 'yellow' }), b.std('#1b1c1f', { rough: 0.5, name: 'black' }), b.std('#f2f2ee', { rough: 0.55, name: 'white' })];
  bands.forEach((g, i) => b.add(cat.part, G.merge(g), cm[i]));
  b.add(cat.part, G.sphere(0.33, 12, 8).translate(cx, TOP + 0.5, cz + 2.9), b.std('#1b1c1f', { rough: 0.5, name: 'head' }));
  b.add(cat.part, G.merge([[0.12, 3.0], [-0.12, 3.0], [0.12, -2.4], [-0.12, -2.4]].map(([x, z], k) => G.cone(0.04, 0.9, 5).translate(x * 2, TOP + 0.45 + 0.6, cz + z * 0.0 + (k < 2 ? 2.7 : -2.3)))), b.std('#1b1c1f', { rough: 0.5, name: 'tentacle' }));
  b.add(cat.part, G.merge(Array.from({ length: 10 }, (_, i) => G.cyl(0.09, 0.1, 0.35, 5).translate(cx + (i % 2 ? 0.12 : -0.12), TOP + 0.1, cz + 2.0 - i * 0.44))), b.std('#8a7a3a', { rough: 0.8, name: 'prolegs' }));
  b.add(cat.part, G.at(G.box(5.6, 0.1, 2.3), { p: [cx, TOP - 0.02, cz - 0.2], r: [0, 0.2, 0] }), b.std('#3f9a4a', { rough: 0.7, double: true, name: 'leaf' }));
  b.place(cat.pivot, { p: [cx, TOP + 0.45, cz] });

  // 3 Chrysalis hanging from a twig
  const [px, , pz] = at(2);
  const Y = TOP + 6.2;
  const tw = b.part('twig', root, { label: 'Twig', info: 'A twig the caterpillar chose to hang from. It spins a pad of silk on it and hangs from the pad by its tail end before it sheds its skin for the last time.', fixed: true });
  b.add(tw, G.cyl(0.14, 0.14, 4.2, 8).rotateZ(Math.PI / 2), b.std('#6d4526', { rough: 0.9, name: 'twig' }), { p: [px, Y + 0.14, pz] });
  b.add(tw, G.merge([-2.0, 2.0].map((x) => G.cyl(0.12, 0.14, Y - 1.2, 8).translate(x, 0, 0))), b.std('#6d4526', { rough: 0.9, name: 'twig' }), { p: [px, 1.2 + (Y - 1.2) / 2, pz] });
  const ch = b.moving('chrysalis', root, { at: [px, Y, pz], label: 'Chrysalis', info: 'The pupa: a jade-green case 2.7 centimetres long, with a row of gold dots. It hangs for 8 to 15 days. Inside, almost the whole caterpillar breaks down into a soup of cells which reform into the legs, wings, eyes and antennae of a butterfly. Just before it comes out the case turns clear and the orange wings show through.' });
  b.add(ch.part, G.lathe([[0, -2.7], [0.28, -2.45], [0.62, -1.8], [0.72, -1.2], [0.6, -0.6], [0.35, -0.2], [0.1, -0.05], [0, 0]], 24, 0, Math.PI * 2), b.std('#8fd08a', { rough: 0.3, coat: 0.8, name: 'chrysalis' }), { p: [px, Y, pz] });
  b.add(ch.part, G.merge(Array.from({ length: 9 }, (_, i) => G.sphere(0.07, 6, 4).translate(Math.cos((i * Math.PI * 2) / 9) * 0.6, -0.65, Math.sin((i * Math.PI * 2) / 9) * 0.6))), b.std('#e8c030', { metal: 1, rough: 0.25, name: 'gold' }), { p: [px, Y, pz] });
  b.add(ch.part, G.torus(0.62, 0.04, 5, 24), b.std('#1b1c1f', { rough: 0.5, name: 'band' }), { p: [px, Y - 0.5, pz], r: [Math.PI / 2, 0, 0] });
  b.add(ch.part, G.cone(0.1, 0.25, 6), b.std('#c8c0a0', { rough: 0.8, name: 'silk' }), { p: [px, Y + 0.08, pz], r: [Math.PI, 0, 0] });

  // 4 Adult on a flower
  const [bx, , bz] = at(3);
  const fl = b.part('flower', root, { label: 'Flower', info: 'A flower with nectar. The adult drinks nectar through a long tongue, the proboscis, which it keeps coiled like a spring, and carries pollen from flower to flower.' });
  b.add(fl, G.cyl(0.14, 0.16, 3.2, 8), b.std('#4a8a3a', { rough: 0.8, name: 'stem' }), { p: [bx, 1.4 + 1.6, bz] });
  b.add(fl, G.merge(Array.from({ length: 9 }, (_, i) => ell(G, 0.9, 0.08, 0.35, [0.95, 0, 0]).rotateY((i * Math.PI * 2) / 9))), b.std('#e86abf', { rough: 0.6, double: true, name: 'petal' }), { p: [bx, 4.65, bz] });
  b.add(fl, G.sphere(0.4, 12, 8), b.std('#e8c030', { rough: 0.6, name: 'centre' }), { p: [bx, 4.72, bz] });
  const HY = 5.3;
  const bf = b.part('butterfly_body', root, { label: 'Butterfly body', info: 'The body of an insect: head, thorax and abdomen. The thorax carries the 6 legs and 4 wings, the head has two big compound eyes and two clubbed antennae for smell, and the abdomen holds the gut and the eggs. A butterfly tastes with its feet.' });
  b.add(bf, G.merge([ell(G, 0.2, 0.18, 0.55, [0, 0, 0.5]), ell(G, 0.14, 0.13, 1.5, [0, 0, -1.5])]), b.std('#1b1c1f', { rough: 0.6, name: 'body' }), { p: [bx, HY, bz] });
  b.add(bf, G.sphere(0.2, 10, 8), b.std('#1b1c1f', { rough: 0.5, name: 'head' }), { p: [bx, HY, bz + 1.15] });
  b.add(bf, G.merge([-1, 1].flatMap((s) => [rod([s * 0.12, 0.1, 1.3], [s * 0.7, 0.5, 2.4], 0.02, 4), G.sphere(0.06, 6, 4).translate(s * 0.7, 0.5, 2.4)])), b.std('#1b1c1f', { rough: 0.6, name: 'antenna' }), { p: [bx, HY, bz] });
  b.add(bf, G.merge([-1, 1].flatMap((s) => [0.3, 0.7, 1.0].map((z) => rod([s * 0.1, -0.12, z - 0.3], [s * 0.6, -0.5, z - 0.1], 0.025, 4)))), b.std('#1b1c1f', { rough: 0.6, name: 'leg' }), { p: [bx, HY, bz] });
  b.add(bf, G.merge([-1, 1].flatMap((s) => [0.2, 0.9, -0.4, -1.1].map((z, k) => G.sphere(0.04, 5, 4).translate(s * 0.12, 0.1, z + 0.2 - k * 0.0)))), 'white', { p: [bx, HY, bz] });

  const wingGeo = (s) => {
    const mk = (pts, k) => {
      const base = G.extrude(pts, 0.04).rotateX(Math.PI / 2);
      return base.scale(k, 1, k);
    };
    const all = [];
    for (const pts of [FORE, HIND]) {
      all.push([mk(pts, 1).translate(0, 0, 0), 'black']);
      all.push([mk(pts, 0.9).translate(0.0, 0.02, 0), 'orange']);
    }
    const dots = [];
    for (const [x, z] of [[4.8, 1.6], [5.0, 0.9], [4.6, 0.2], [3.4, 2.3], [2.2, 2.0], [3.1, -0.9], [2.8, -2.4], [1.7, -3.0], [3.2, -1.6]]) dots.push(G.cyl(0.08, 0.08, 0.05, 6).translate(x, 0.02, z));
    const veins = [];
    for (const [x, z] of [[3.5, 2.3], [5.0, 1.0], [4.0, -0.5], [3.0, -2.0], [1.4, -2.9]]) veins.push(rod([0.1, 0.05, 0], [x, 0.05, z], 0.03, 4));
    const flip = (g) => (s < 0 ? g.scale(-1, 1, 1) : g);
    return {
      black: flip(G.merge([all[0][0], all[2][0], G.merge(veins)])),
      orange: flip(G.merge([all[1][0], all[3][0]])),
      white: flip(G.merge(dots)),
    };
  };
  const wings = {};
  for (const [name, s, label] of [['wing_left', -1, 'Left wings'], ['wing_right', 1, 'Right wings']]) {
    const m = b.moving(name, root, { at: [bx, HY + 0.05, bz], label, info: 'A pair of wings, forewing and hindwing, 5 centimetres long each. The wings are thin membranes covered in thousands of tiny scales, like roof tiles, which make the colour and come off as a powder when touched. The black veins carry blood and air tubes to stiffen the wing.' });
    const g = wingGeo(s);
    b.add(m.part, g.orange, b.std('#e8751a', { rough: 0.55, double: true, name: 'orange' }), { p: [bx, HY + 0.06, bz] });
    b.add(m.part, g.black, b.std('#1b1c1f', { rough: 0.6, double: true, name: 'black' }), { p: [bx, HY + 0.05, bz] });
    b.add(m.part, g.white, 'white', { p: [bx, HY + 0.08, bz] });
    wings[name] = m;
    b.place(m.pivot, { p: [bx, HY + 0.05, bz], r: [0, 0, -s * 0.22] });
  }

  const ang = (s, v) => [0, 0, s * v];
  b.clip('crawl', [{ node: cat.pivot, scale: Array.from({ length: 9 }, (_, i) => [i * 0.5, [1, 1, i % 2 ? 0.8 : 1.0]]), move: Array.from({ length: 9 }, (_, i) => [i * 0.5, [0, 0, i * 0.15]]) }]);
  b.clip('sway', [{ node: ch.pivot, rotate: [[0, [0, 0, 0]], [0.5, [0.18, 0, 0.1]], [1, [0, 0, 0]], [1.5, [-0.18, 0, -0.1]], [2, [0, 0, 0]], [2.5, [0.1, 0.4, 0]], [3, [0, 0, 0]]] }]);
  const flap = (s) => Array.from({ length: 9 }, (_, i) => [i * 0.25, ang(s, i % 2 ? 0.85 : -0.2)]);
  b.clip('flap', [{ node: wings.wing_left.pivot, rotate: flap(-1).map(([t, [x, y, z]]) => [t, [x, y, -z]]) }, { node: wings.wing_right.pivot, rotate: flap(1).map(([t, [x, y, z]]) => [t, [x, y, -z]]) }]);
  b.clip('unfold', ['wing_left', 'wing_right'].map((n) => ({ node: wings[n].pivot, scale: [[0, [0.15, 0.3, 0.15]], [3, [1, 1, 1]], [3.5, [1, 1, 1]]] })));
}

export const actions = [
  { id: 'crawl', label: 'Caterpillar crawls', description: 'The caterpillar humps and stretches along the leaf, as it moves from one bite of leaf to the next.', parts: ['part_caterpillar'], durationSec: 4, loop: true, reversible: true },
  { id: 'sway', label: 'Chrysalis wriggles', description: 'The chrysalis hangs from its twig and twitches. It is not asleep: a lot is going on inside.', parts: ['part_chrysalis', 'part_twig'], durationSec: 3, loop: true, reversible: true },
  { id: 'unfold', label: 'Wings unfold', description: 'The new butterfly pumps blood into its crumpled wings, which open out and harden over a few hours.', parts: ['part_wing_left', 'part_wing_right'], durationSec: 3.5, loop: false, reversible: true },
  { id: 'flap', label: 'Wings flap', description: 'The butterfly flaps its wings, and they beat about 10 times a second.', parts: ['part_wing_left', 'part_wing_right', 'part_butterfly_body'], durationSec: 2, loop: true, reversible: true },
];
