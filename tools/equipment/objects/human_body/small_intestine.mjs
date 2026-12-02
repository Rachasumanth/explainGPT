import * as THREE from 'three';
import { branchTree, displayStand, mix } from '../../anatomy.mjs';
import { rng, noise3 } from '../../kit.mjs';

// The small intestine, one unit is a centimetre. A real one is about 6 m long and 2.5 to 3 cm wide, folded into the belly.
// Schematic: the coil here is 3 m of tube (half its real length) so the loops can be told apart. The enlarged piece at the
// front is opened along its length and drawn about three times its size, with the villi much bigger than their 1 mm.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'The small intestine in its coils, with the duodenum, jejunum and ileum, the large intestine framing it, the blood vessels that carry food away, and a piece opened and enlarged to show the folds and villi that absorb it. Send a meal through, cut the tube open, make the villi glow.',
};

const CY = 28;

export async function build(b) {
  const { G } = b;
  const nz = noise3(37);
  const rand = rng('intestine');
  displayStand(b, { radius: 26, top: 8, color: '#2f3540', label: 'Stand', info: 'A base and a post that hold the model.' });
  const O = b.group('pivot_gut', b.root, { p: [0, CY, 0] });
  const P = (arr) => arr.map(([x, y, z = 0]) => [x, y, z]);

  // The path in three pieces that join: C-shaped duodenum, jejunum rows high in the belly, ileum rows lower down.
  const duo = P([[3, 14, 1], [9, 12.6, 0.6], [11.2, 8.4, 0], [10, 3.6, -0.6], [5.4, 1.8, -0.4], [0.6, 3, 0], [-3.4, 5.2, 0.4]]);
  const jej = P([[-3.4, 5.2, 0.4], [-8, 6.8, 1], [-10.4, 3, 2], [-6, 0.4, 3], [-1, 1.4, 2.6], [4, -0.4, 3], [8.6, -2.2, 2], [10.6, -5.6, 2.4], [6, -7.6, 3.2], [1, -6.4, 3], [-4, -8, 2.4], [-9, -9.2, 1.4]]);
  const ile = P([[-9, -9.2, 1.4], [-11, -13, 0.6], [-6.4, -15.6, 1.4], [-1.6, -14.2, 2.2], [3.2, -16.2, 1.6], [8, -14.4, 0.6], [10.6, -11, -0.4], [9.4, -7.4, -1.6]]);
  const tubeAt = (pts, r, seg = 90) => G.sweep(pts, typeof r === 'function' ? r : () => r, { seg, radial: 14 });
  const wall = (col, name) => b.std(col, { rough: 0.45, coat: 0.45, name });

  const d = b.part('duodenum', O, { label: 'Duodenum', info: 'The first 25 cm, shaped like a C round the head of the pancreas. The sour food from the stomach is mixed here with bile from the liver and juices from the pancreas, which make it alkaline and start to digest fats, proteins and starch. Most of the iron is taken up here.' });
  const dg = tubeAt(duo, (t) => 1.55 - 0.1 * t, 60);
  G.paint(dg, (x, y, z) => mix([0.92, 0.55, 0.55], [0.86, 0.46, 0.5], 0.5 + nz(x * 0.4, y * 0.4, z * 0.4) * 0.5));
  b.add(d, dg, b.std('#ffffff', { rough: 0.45, coat: 0.25, name: 'duodenum' }));
  const j = b.part('jejunum', O, { label: 'Jejunum', info: 'The middle part, about 2.5 m long in a real person, where most food is absorbed. Its wall is thick and rich in blood, so it is deep red. Inside are many circular folds and billions of villi. Sugars, amino acids and fatty acids pass here into the blood.' });
  const jg = tubeAt(jej, 1.55, 130);
  G.paint(jg, (x, y, z) => mix([0.86, 0.38, 0.42], [0.78, 0.3, 0.36], 0.5 + nz(x * 0.5, y * 0.5, z * 0.5) * 0.5));
  b.add(j, jg, b.std('#ffffff', { rough: 0.45, coat: 0.25, name: 'jejunum' }));
  const il = b.part('ileum', O, { label: 'Ileum', info: 'The last and longest part, 3 m in a real person. It is paler and thinner than the jejunum. It takes up what is left, vitamin B12 and bile salts, and ends at a valve which lets what remains pass into the large intestine and stops it from flowing back.' });
  const ig = tubeAt(ile, (t) => 1.5 - 0.15 * t, 110);
  G.paint(ig, (x, y, z) => mix([0.9, 0.62, 0.64], [0.84, 0.54, 0.58], 0.5 + nz(x * 0.5, y * 0.5, z * 0.5) * 0.5));
  b.add(il, ig, b.std('#ffffff', { rough: 0.45, coat: 0.25, name: 'ileum' }));

  const lg = b.part('large_intestine', O, { label: 'Large intestine (colon)', info: 'The wide tube that frames the small intestine: up the right side, across the top and down the left. It is 1.5 m long and takes the water out of what is left, with the help of the bacteria that live there, and makes the waste solid. Food spends 4 to 8 hours in the small intestine and over a day in this one.' });
  b.add(lg, G.sweep([[13.8, -17, 0.4], [14.2, -6, 0], [14.2, 8, 0], [13, 15.4, 0], [6, 18.4, 0.4], [-6, 18.8, 0.4], [-13, 15.4, 0], [-14.2, 8, 0], [-14.2, -8, 0], [-13, -16, 0]], 2.3, { seg: 60, radial: 16 }), b.std('#d6a878', { rough: 0.55, coat: 0.25, name: 'colon' }));
  b.add(lg, G.blob(2.6, { seed: 4, amp: 0.1, ws: 16, hs: 12, squash: [1, 1.2, 1] }), b.std('#d6a878', { rough: 0.55, coat: 0.25, name: 'colon' }), { p: [11.6, -19, 0.4] });
  b.add(lg, G.sweep([[11.6, -21, 0.4], [10, -24, 0.6], [8.8, -22.6, 0.4]], 0.5, { seg: 8, radial: 8 }), b.std('#c89a68', { rough: 0.55, name: 'appendix' }));

  const bv = b.part('blood_supply', O, { label: 'Blood vessels', info: 'The mesenteric artery brings blood to the intestine (red), and the mesenteric vein (blue) carries away what has been absorbed. It does not go to the heart: it goes to the liver first, which checks and stores the food molecules before the blood goes on round the body.' });
  b.add(bv, G.merge(branchTree(G, { from: [0, 20.4, -3], dir: [0, -1, 0.1], len: 10, r: 0.5, depth: 3, spread: 0.7, shrink: 0.8, thin: 0.72, seed: 3, radial: 6, seg: 5, minR: 0.12 })), b.std('#c42030', { rough: 0.5, name: 'artery' }));
  b.add(bv, G.merge(branchTree(G, { from: [1.2, 20.4, -3.6], dir: [0, -1, 0.1], len: 10, r: 0.55, depth: 3, spread: 0.7, shrink: 0.8, thin: 0.72, seed: 7, radial: 6, seg: 5, minR: 0.12 })), b.std('#3a58b8', { rough: 0.5, name: 'vein' }));

  // The opened, enlarged piece.
  const EX = 0;
  const EY = -20;
  const section = b.part('villi_section', O, { p: [0, 0, 14], label: 'Enlarged piece, opened (villi)', info: 'A short stretch of tube cut open and drawn 3 times too big. The wall is thrown into circular folds, and every fold is covered with villi, finger-like bumps about 1 mm tall, drawn much bigger here. Each villus has a network of blood capillaries and a lymph vessel in it, and its cells have a brush border of microvilli. Together they give an area of about 30 square metres, near the size of half a badminton court.' });
  const half = new THREE.CylinderGeometry(5, 5, 14, 36, 1, true, Math.PI, Math.PI);
  half.rotateZ(Math.PI / 2);
  b.add(section, half, b.std('#d98a90', { rough: 0.5, coat: 0.3, double: true, name: 'section_wall' }), { p: [EX, EY + 5.2, 0], r: [0, 0, 0] });
  const folds = [];
  for (let i = 0; i < 5; i++) folds.push(G.at(G.torus(4.5, 0.55, 6, 26, Math.PI), { p: [-5.6 + i * 2.8, 0, 0], r: [0, Math.PI / 2, Math.PI] }));
  b.add(section, G.at(G.merge(folds), { p: [EX, EY + 5.2, 0] }), b.std('#c06a78', { rough: 0.5, name: 'fold' }));
  const vs = [];
  for (let i = 0; i < 240; i++) {
    const x = (rand() - 0.5) * 12.6;
    const a = Math.PI + rand() * Math.PI;
    const ln = 0.9 + rand() * 0.35;
    const g = G.cone(0.22, ln, 5).translate(0, -ln / 2, 0); // tip points to -Y, base at origin
    g.rotateX(a - Math.PI / 2 + Math.PI); // turn -Y towards -radial
    g.translate(x, EY + 5.2 + Math.sin(a) * 4.55, Math.cos(a) * 4.55);
    vs.push(g);
  }
  b.add(section, G.merge(vs), b.std('#f0a8a0', { rough: 0.5, coat: 0.3, emissive: '#6a2a28', name: 'villi' }));

  const food = b.moving('food', O, { at: duo[0], label: 'Meal moving through', info: 'A lump of partly digested food, called chyme, being pushed along. Rings of muscle in the wall squeeze behind it one after the other, in a wave called peristalsis, which takes about 3 to 5 hours to move food down the small intestine.' });
  b.add(food.part, G.sphere(1.45, 16, 12), b.std('#e0b860', { rough: 0.7, name: 'chyme' }), { p: duo[0], s: [1.15, 1, 1] });
  const curve = new THREE.CatmullRomCurve3([...duo, ...jej.slice(1), ...ile.slice(1)].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const N = 36;
  b.clip('meal', [{ node: food.pivot, move: Array.from({ length: N + 1 }, (_, i) => { const p = curve.getPointAt(i / N); return [(i / N) * 12, [p.x - duo[0][0], p.y - duo[0][1], p.z - duo[0][2]]]; }) }]);
}

const tube = ['part_duodenum', 'part_jejunum', 'part_ileum'];
export const actions = [
  { id: 'meal', label: 'Send a meal through', description: 'A lump of food travels from the stomach end through the duodenum, jejunum and ileum to the large intestine, pushed by waves of muscle, in 12 seconds instead of a few hours.', parts: [...tube, 'part_food'], durationSec: 12, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the tube open', description: 'Slices the three parts of the small intestine and the large one along their length, to show the hollow inside.', parts: [...tube, 'part_large_intestine'], params: { shell: [...tube, 'part_large_intestine'], axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'absorb', label: 'Villi absorb', description: 'The villi in the enlarged piece glow in turn, to show where the food molecules pass through the wall into the blood.', parts: ['part_villi_section', 'part_blood_supply'], durationSec: 2.2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_villi_section' }] },
];
