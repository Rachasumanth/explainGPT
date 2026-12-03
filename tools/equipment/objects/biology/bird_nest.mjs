import * as THREE from 'three';
import { rng } from '../../kit.mjs';

// A cup nest of woven twigs in a forked branch, one unit is a centimetre: the nest is 14 cm across with three pale blue eggs. The branch stands on a small stump. The
// 'hatch' clip lifts the top of each egg, shows a chick in each, and the twigs are the cutaway shell.
export const meta = {
  grade: 'K-2',
  unit: 0.01,
  description: 'A bird nest of woven twigs with a soft lining, held in the fork of a branch, with three speckled blue eggs. Watch the eggs hatch into hungry chicks, or cut the nest open to see the lining and the eggs.',
};

const NEST_Y = 8;

export async function build(b) {
  const { G } = b;
  const rand = rng(21);
  const bark = b.std('#6b4a30', { rough: 1, name: 'branch_bark' });
  const branch = b.part('branch', b.root, { label: 'Branch', info: 'A forked branch that holds the nest. Birds pick a fork because it holds the nest in place from three sides and is hidden by leaves.', fixed: true });
  b.add(branch, G.cyl(7, 8, 4, 24), bark, { p: [0, 2, 0] });
  b.add(branch, G.sweep([[0, 3, 0], [0, 4.2, 0], [-1, 5.8, 0.2], [-4.4, NEST_Y - 1, 0]], 2.6, { seg: 14, radial: 10 }), bark);
  b.add(branch, G.sweep([[0, 4, 0], [1, 5.4, 0], [3, 6.6, 0.4], [5.6, NEST_Y - 1.2, 0.2]], 2.0, { seg: 14, radial: 10 }), bark);
  b.add(branch, G.sweep([[0, 4, 0], [1, 5.4, -1], [2, 6.8, -3], [3.8, NEST_Y - 0.5, -4.5]], 1.4, { seg: 14, radial: 8 }), bark);

  const twigs = b.part('twigs', b.root, { label: 'Woven twigs', info: 'Dry twigs, grass stems and roots woven round and round into a cup. The bird bends each one with its beak, and tucks the ends in. A nest can take thousands of trips and a week or two to finish.' });
  const tw = [];
  for (let layer = 0; layer < 5; layer++) {
    const y = NEST_Y + layer * 0.75;
    const rr = 6.6 + 1.3 * Math.sin((layer / 4) * Math.PI * 0.7) - (layer > 3 ? 0.4 : 0);
    for (let k = 0; k < 15; k++) {
      const a = (k / 15) * Math.PI * 2 + layer * 0.4 + rand() * 0.3;
      const len = 2.4 + rand() * 1.6;
      const x0 = Math.cos(a) * rr;
      const z0 = Math.sin(a) * rr;
      const tang = [-Math.sin(a), 0, Math.cos(a)];
      tw.push(G.sweep([[x0 - tang[0] * len / 2, y + (rand() - 0.5) * 0.4, z0 - tang[2] * len / 2], [x0, y + 0.2, z0], [x0 + tang[0] * len / 2, y + (rand() - 0.5) * 0.4, z0 + tang[2] * len / 2]], 0.17 + rand() * 0.1, { seg: 6, radial: 5 }));
    }
  }
  for (let k = 0; k < 24; k++) {
    const a = rand() * Math.PI * 2;
    const r = 7 + rand() * 1.4;
    tw.push(G.sweep([[Math.cos(a) * 3, NEST_Y + 0.3 + rand(), Math.sin(a) * 3], [Math.cos(a) * r, NEST_Y + 1 + rand() * 2, Math.sin(a) * r], [Math.cos(a + 0.3) * (r + 2.5), NEST_Y + 2.2 + rand() * 2, Math.sin(a + 0.3) * (r + 2.5)]], 0.15, { seg: 6, radial: 5 }));
  }
  b.add(twigs, G.merge(tw), b.std('#9a7545', { rough: 1, name: 'nest_twig' }));
  const base = b.part('nest_base', b.root, { label: 'Nest base', info: 'A mat of twigs at the bottom that holds the whole nest together.' });
  b.add(base, G.profile([[0, NEST_Y - 0.6], [5, NEST_Y - 0.6], [7, NEST_Y + 0.5], [0, NEST_Y + 0.7]], { seg: 24, smooth: 1 }), b.std('#7e6038', { rough: 1, double: true, name: 'nest_mat' }));
  const lining = b.part('lining', b.root, { label: 'Soft lining', info: 'A cup of mud, moss, soft grass, feathers and animal hair on the inside. The female presses her breast into it to shape it. It keeps the eggs warm and stops them rolling.' });
  b.add(lining, G.profile([[0, NEST_Y + 0.7], [3.4, NEST_Y + 0.9], [5.2, NEST_Y + 1.8], [5.8, NEST_Y + 2.9], [5.3, NEST_Y + 3.2]], { seg: 28, smooth: 3 }), b.std('#cdbb98', { rough: 1, double: true, name: 'nest_lining' }));

  const pos = [[-2.3, 0.5], [2.1, 1.4], [0.1, -2.5]];
  const tops = [];
  const eggs = b.part('eggs', b.root, { label: 'Eggs', info: 'Three eggs, pale blue with brown speckles. The speckles make them harder for crows to see. The shell is mostly calcium carbonate, which is strong yet lets air pass in through tiny pores so the chick can breathe.' });
  const eggGeo = (from, to) => { const g = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, from, to - from); g.scale(1.35, 1.8, 1.35); return g; };
  pos.forEach(([x, z], i) => {
    const eg = eggGeo(Math.PI * 0.4, Math.PI);
    G.paint(eg, (px, py, pz) => (Math.sin(px * 9 + py * 7 + i) * Math.sin(pz * 11 - py * 5) > 0.72 ? [0.35, 0.28, 0.2] : [0.5, 0.78, 0.82]));
    b.add(eggs, eg, b.std('#ffffff', { rough: 0.55, coat: 0.15, double: true, name: 'egg_shell' }), { p: [x, NEST_Y + 2.4, z], r: [0.1 * i, i, 0.1] });
    const tp = b.moving(`egg_top_${i + 1}`, b.root, { at: [x, NEST_Y + 3.1, z], label: `Egg top ${i + 1}`, info: 'The cap of the shell. The chick breaks it with a small hard point on its beak called the egg tooth, which falls off a few days after it hatches.' });
    const tg = eggGeo(0, Math.PI * 0.4);
    G.paint(tg, (px, py, pz) => (Math.sin(px * 9 + py * 7 + i) * Math.sin(pz * 11 - py * 5) > 0.72 ? [0.35, 0.28, 0.2] : [0.5, 0.78, 0.82]));
    b.add(tp.part, tg, b.std('#ffffff', { rough: 0.55, coat: 0.15, double: true, name: 'egg_shell' }), { p: [x, NEST_Y + 2.4, z], r: [0.1 * i, i, 0.1] });
    tops.push([tp, x, z]);
  });
  const chicks = b.moving('chicks', b.root, { at: [0, NEST_Y + 2.2, 0], label: 'Chicks', info: 'Newly hatched chicks are blind, almost bald and cannot keep warm alone. They open their big beaks wide and cheep whenever a parent comes, and the parents bring them insects all day.' });
  pos.forEach(([x, z], i) => {
    b.add(chicks.part, G.blob(1, { seed: i + 4, amp: 0.1, ws: 12, hs: 9, squash: [1.4, 1.3, 1.2] }), b.std('#e3a77a', { rough: 0.9, name: 'chick_skin' }), { p: [x, NEST_Y + 2.0, z] });
    b.add(chicks.part, G.cone(0.6, 1.6, 8), b.std('#f2b83a', { rough: 0.6, name: 'chick_beak' }), { p: [x, NEST_Y + 3.8, z], r: [-0.4, i, 0] });
    b.add(chicks.part, G.merge([-0.5, 0.5].map((dz) => G.sphere(0.2, 6, 5).translate(x + dz * Math.cos(i), NEST_Y + 3.5, z + dz * Math.sin(i)))), b.std('#17181a', { rough: 0.4, name: 'chick_eye' }));
  });
  chicks.pivot.setScale([0.001, 0.001, 0.001]);

  b.clip('hatch', [
    ...tops.map(([tp, x, z], i) => ({ node: tp.pivot, move: [[0, [0, 0, 0]], [0.8 + i * 0.4, [0, 0, 0]], [1.6 + i * 0.4, [x * 0.2, 2.2, z * 0.2]], [3.5, [x * 0.5, 2.2, z * 0.5]]], rotate: [[0, [0, 0, 0]], [0.8 + i * 0.4, [0, 0, 0]], [1.6 + i * 0.4, [0.7, 0, 0.5]], [3.5, [0.7, 0, 0.5]]] })),
    { node: chicks.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.4, [0.001, 0.001, 0.001]], [2.6, [1, 1, 1]], [3.5, [1, 1, 1]]] },
  ]);
}

const shell = ['part_twigs', 'part_nest_base'];
export const actions = [
  { id: 'hatch', label: 'Hatch the eggs', description: 'The three eggs crack open one after another, the cap of each lifts off and a chick pushes up inside.', parts: ['part_eggs', 'part_egg_top_1', 'part_egg_top_2', 'part_egg_top_3', 'part_chicks'], durationSec: 3.5, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'warm', label: 'Warm the eggs', description: 'The eggs glow gently, to show the heat the parent gives from her body. The eggs must stay at about 37 degrees for two weeks.', parts: ['part_eggs', 'part_lining'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_eggs' }] },
  { id: 'cutaway', label: 'Cut the nest open', description: 'Cuts the nest in half to show the soft lining and the eggs resting in the cup.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
