// A fertilised hen's egg about 10 days into incubation, one unit is a centimetre. The egg is 5.7 cm tall and 4.4 cm across
// and stands pointed end down in an egg cup. The embryo is shown larger than it is at this age (about 2 cm) so its parts can be seen.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A hen\'s egg ten days into incubation, cut open: shell, membranes, air cell, thick and thin white, yolk, chalazae, and the chick embryo in its amnion with its beating heart, eye, beak, wing and leg buds, linked by blood vessels to the yolk and to the allantois that breathes through the shell.',
};

const BASE = 2.0;
const H = 5.7;
const prof = (k = 0, dy = 0) => [[0, 0.0], [0.5, 0.05], [1.0, 0.12], [1.5, 0.25], [1.95, 0.4], [2.15, 0.55], [2.2, 0.65], [2.15, 0.75], [1.9, 0.85], [1.4, 0.93], [0.8, 0.98], [0, 1.0]].map(([r, t]) => [Math.max(0, r - k * (r > 0 ? 1 : 0)), t * H + dy * (t < 0.5 ? 1 : -1) * 0 + BASE]);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const cup = b.part('egg_cup', root, { label: 'Egg cup', info: 'A small cup that holds the egg with its pointed end down. The cup is not part of the egg.', fixed: true });
  b.add(cup, G.profile([[0, 0], [1.9, 0], [1.95, 0.2], [1.5, 0.6], [1.15, 1.6], [1.6, 2.1], [1.75, 2.2], [1.1, 2.2]], { seg: 28, smooth: 3 }), b.std('#c9ccd0', { rough: 0.3, coat: 0.6, double: true, name: 'cup' }));

  const shell = b.part('shell', root, { label: 'Shell', info: 'A hard shell of calcium carbonate, about 0.3 millimetres thick, with up to 8,000 tiny pores. It keeps the egg safe and lets oxygen in and carbon dioxide and water vapour out. The chick uses some of the calcium to build its bones.' });
  b.add(shell, G.profile(prof(0), { seg: 40, smooth: 2 }), b.std('#f2e6d0', { rough: 0.6, double: true, alpha: 0.9, name: 'shell' }));

  const mem = b.part('membranes', root, { label: 'Shell membranes', info: 'Two thin sheets of protein just inside the shell. They stop bacteria getting in, and they split apart at the blunt end to make the air cell.' });
  b.add(mem, G.profile(prof(0.07), { seg: 40, smooth: 2 }), b.std('#fbf6ee', { alpha: 0.35, rough: 0.5, double: true, name: 'membrane' }));

  const air = b.part('air_cell', root, { label: 'Air cell', info: 'A pocket of air at the blunt end, where the two membranes separate. It grows as water evaporates. A day or two before hatching the chick pokes its beak into it and takes its first breath of air.' });
  b.add(air, G.profile([[0, BASE + H - 0.95], [1.25, BASE + H - 0.8], [1.0, BASE + H - 0.3], [0.5, BASE + H - 0.1], [0, BASE + H - 0.1]], { seg: 28, smooth: 2 }), b.std('#ffffff', { alpha: 0.25, rough: 0.3, double: true, name: 'air' }));

  const alb = b.part('albumen', root, { label: 'Egg white', info: 'The albumen is about 90 percent water and 10 percent protein. A thick layer holds the yolk in place and a thin layer cushions it and feeds the embryo with water and protein.' });
  b.add(alb, G.profile(prof(0.2), { seg: 40, smooth: 2 }), b.std('#f4f2e0', { alpha: 0.4, rough: 0.2, double: true, name: 'albumen' }));

  const yc = [0, BASE + 2.6, 0];
  const yolk = b.part('yolk', root, { label: 'Yolk', info: 'The yellow part is the chick\'s food store: fat, protein, vitamins and minerals. The embryo sits on top of it and lives on it for the 21 days of incubation. The yolk that is left is drawn into the chick just before hatching.' });
  b.add(yolk, G.blob(1.45, { ws: 24, hs: 16, amp: 0.02, squash: [1, 0.95, 1] }), b.std('#f2b01c', { rough: 0.5, coat: 0.25, name: 'yolk' }), { p: yc });

  const chal = b.part('chalazae', root, { label: 'Chalazae', info: 'Two twisted white cords on either side of the yolk. They fix it to the ends of the shell like guy ropes so that the yolk, and the embryo on it, stay up as the egg is turned.' });
  for (const s of [-1, 1]) b.add(chal, G.sweep([[0, yc[1] + s * 1.35, 0], [0.18, yc[1] + s * 1.9, 0.1], [-0.15, yc[1] + s * 2.3, -0.1], [0.05, yc[1] + s * 2.6, 0]], 0.09, { seg: 12, radial: 5 }), b.std('#fbf8ee', { rough: 0.7, name: 'chalaza' }));

  // Embryo on top of the yolk, inside its amnion
  const ec = [0.35, yc[1] + 1.8, 0.1];
  const am = b.part('amnion', root, { label: 'Amnion', info: 'A thin clear bag of fluid round the embryo. The fluid cushions it against knocks and keeps it from drying out or sticking to its own membranes.' });
  b.add(am, G.blob(1.05, { ws: 16, hs: 12, amp: 0.02, squash: [1.05, 0.85, 0.9] }), b.std('#cfe8ff', { alpha: 0.25, rough: 0.05, double: true, name: 'amnion' }), { p: ec });

  const emb = b.moving('embryo', root, { at: ec, label: 'Chick embryo', info: 'At ten days the chick has a head with a large eye and a beak, wing and leg buds with toes starting, and the first feather tracts. Its backbone is curled. Over the next eleven days it grows to fill the egg.' });
  const bd = b.std('#e8a89a', { rough: 0.5, coat: 0.3, name: 'embryo' });
  b.add(emb.part, G.blob(0.5, { ws: 14, hs: 10, amp: 0.05, squash: [1.25, 0.9, 0.85] }), bd, { p: [ec[0] - 0.05, ec[1] - 0.1, ec[2]] });
  b.add(emb.part, G.blob(0.4, { ws: 14, hs: 10, amp: 0.05 }), bd, { p: [ec[0] + 0.55, ec[1] + 0.25, ec[2] + 0.05] });
  b.add(emb.part, G.sphere(0.17, 10, 8), 'black', { p: [ec[0] + 0.75, ec[1] + 0.38, ec[2] + 0.36] });
  b.add(emb.part, G.cone(0.1, 0.3, 6), b.std('#e8c070', { rough: 0.5, name: 'beak' }), { p: [ec[0] + 1.0, ec[1] + 0.18, ec[2] + 0.2], r: [0, 0, -Math.PI / 2] });
  b.add(emb.part, G.sweep([[ec[0] - 0.55, ec[1] - 0.1, ec[2]], [ec[0] - 0.95, ec[1] - 0.25, ec[2] + 0.05], [ec[0] - 1.1, ec[1] - 0.5, ec[2]]], (t) => 0.12 * (1 - t * 0.7), { seg: 8, radial: 6 }), bd);
  for (const z of [-1, 1]) {
    b.add(emb.part, G.blob(0.16, { ws: 8, hs: 6, squash: [1.5, 0.5, 1] }), bd, { p: [ec[0] + 0.1, ec[1] + 0.1, ec[2] + z * 0.45] });
    b.add(emb.part, G.sweep([[ec[0] - 0.3, ec[1] - 0.35, ec[2] + z * 0.3], [ec[0] - 0.2, ec[1] - 0.7, ec[2] + z * 0.45], [ec[0] - 0.05, ec[1] - 0.85, ec[2] + z * 0.45]], 0.09, { seg: 6, radial: 5 }), bd);
  }

  const heart = b.moving('heart', root, { at: [ec[0] + 0.3, ec[1] - 0.15, ec[2] + 0.35], label: 'Heart', info: 'The heart starts beating at about 40 hours, long before it is finished. It is first a bent tube and then forms four chambers. At ten days it beats about 250 times a minute and pumps blood out into the vessels on the yolk.' });
  b.add(heart.part, G.sphere(0.17, 10, 8), b.std('#c8283a', { emissive: '#6a0a14', rough: 0.5, name: 'heart' }), { p: [ec[0] + 0.3, ec[1] - 0.15, ec[2] + 0.35] });

  const ves = b.part('blood_vessels', root, { label: 'Blood vessels', info: 'A network of red vessels spreads over the yolk surface. They take dissolved food from the yolk to the embryo, and bring back waste. They are the first organ system to work.' });
  const vg = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const dir = [Math.cos(a), Math.sin(a)];
    vg.push(G.sweep([[ec[0], yc[1] + 1.2, ec[2]], [dir[0] * 0.9, yc[1] + 1.2 * 0.9 - 0.1, dir[1] * 0.9], [dir[0] * 1.28, yc[1] + 0.2, dir[1] * 1.28], [dir[0] * 1.3, yc[1] - 0.4, dir[1] * 1.3]], (t) => 0.06 * (1 - t * 0.6), { seg: 10, radial: 4 }));
  }
  b.add(ves, G.merge(vg), b.std('#c8283a', { rough: 0.5, name: 'vessel' }));

  const all = b.part('allantois', root, { label: 'Allantois', info: 'A sac that grows from the embryo\'s gut and spreads under the shell. It collects waste, and its blood vessels lie close to the shell so oxygen can pass in through the pores. It works as a lung before the chick can breathe.' });
  b.add(all, G.blob(1.0, { ws: 16, hs: 12, amp: 0.06, squash: [0.9, 0.5, 1.0] }), b.std('#f2c4b8', { alpha: 0.3, rough: 0.3, double: true, name: 'allantois' }), { p: [ec[0] + 0.6, ec[1] + 0.9, ec[2] - 0.9] });

  b.clip('beat', [{ node: heart.pivot, scale: [[0, [1, 1, 1]], [0.12, [1.5, 1.5, 1.5]], [0.3, [1, 1, 1]], [0.5, [1, 1, 1]]] }]);
  b.clip('grow', [{ node: emb.pivot, scale: [[0, [0.6, 0.6, 0.6]], [2.5, [1, 1, 1]]] }]);
}

const shell = ['part_shell', 'part_membranes', 'part_albumen', 'part_air_cell'];
export const actions = [
  { id: 'beat', label: 'Heartbeat', description: 'The tiny red heart swells and shrinks in time with its beat, about four times a second.', parts: ['part_heart', 'part_blood_vessels'], durationSec: 0.5, loop: true, reversible: true },
  { id: 'grow', label: 'Grow', description: 'The embryo grows from its size a few days earlier to its size at ten days.', parts: ['part_embryo', 'part_amnion'], durationSec: 2.5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cut the egg open', description: 'Cuts the egg in half down the middle: shell, membranes and white drop away on the front to show the yolk, the embryo and the allantois.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.3, loop: false, reversible: true },
];
