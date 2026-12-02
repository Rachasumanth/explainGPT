import * as THREE from 'three';
import { mix } from '../../anatomy.mjs';
import { noise3 } from '../../kit.mjs';

// The digestive system in a see-through torso, front view, one unit is a centimetre. Food goes down the food pipe into the
// stomach, through the duodenum and the coiled small intestine, through the large intestine round the edge and out at
// the rectum. The liver, gallbladder and pancreas pour their juices in at the duodenum.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A see-through torso with the food pipe, stomach, liver, gallbladder, pancreas, small intestine, large intestine and appendix in place. Follow a meal from the mouth to the rectum, see where the bile joins in and where the nutrients are absorbed.',
};

const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
const sm = (a, c, x) => { const u = Math.min(1, Math.max(0, (x - a) / (c - a))); return u * u * (3 - 2 * u); };

export async function build(b) {
  const { G } = b;
  const nz = noise3(63);
  const root = b.root;

  const base = b.part('base', root, { label: 'Base', info: 'A plate that holds the model.', fixed: true });
  b.add(base, G.rbox(40, 2, 22, 0.8), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 1, 0] });
  const body = b.part('torso', root, { label: 'Body outline', info: 'A see-through outline of the trunk, so the organs can be seen in their right places.', fixed: true });
  const prof = [[0, 2], [11, 2.5], [14, 6], [13.4, 20], [14.6, 36], [16.6, 50], [17, 56], [9, 60], [5.6, 64], [0, 65]];
  b.add(body, G.at(G.profile(prof, { seg: 36, smooth: 3 }), { s: [1, 1, 0.58] }), b.std('#b8d4e6', { alpha: 0.14, rough: 0.2, coat: 0.6, double: true, name: 'torso' }));

  // Stomach, a small J on the viewer's right
  const SC = curve([[8, 49], [11.4, 43], [11.6, 37], [8, 33.4], [2.2, 32], [-3, 33], [-6, 35]]);
  const rad = (t) => 1.1 + 2.5 * sm(0, 0.22, t) * (1 - 0.75 * sm(0.5, 1, t));
  const along = (c, t0, t1, n = 22) => Array.from({ length: n + 1 }, (_, i) => { const p = c.getPointAt(t0 + ((t1 - t0) * i) / n); return [p.x, p.y, p.z]; });
  const stomach = b.part('stomach', root, { label: 'Stomach', info: 'A stretchy bag of muscle that holds a meal for a few hours. It churns the food with acid and enzymes into a thick soup, and the acid also kills most germs.' });
  const sg = G.sweep(along(SC, 0.02, 1), (u) => rad(0.02 + 0.98 * u), { seg: 28, radial: 22 });
  G.paint(sg, (x, y, z) => mix([0.92, 0.62, 0.55], [0.82, 0.45, 0.4], Math.max(0, nz(x * 0.3, y * 0.3, z * 0.3))));
  b.add(stomach, sg, b.std('#ffffff', { rough: 0.5, coat: 0.25, name: 'stomach' }), { p: [0, 0, 1] });

  const gullet = b.part('esophagus', root, { label: 'Esophagus', info: 'The food pipe from the throat to the stomach, about 25 cm long. Waves of muscle push the food down.' });
  b.add(gullet, G.sweep([[0, 63, -0.6], [1, 57, -0.4], [4.4, 53.4, 0.2], [7.6, 50.4, 0.8], [8.4, 48.6, 1]], 0.95, { seg: 18, radial: 12 }), b.std('#c9707a', { rough: 0.5, coat: 0.3, name: 'esophagus' }));

  // Liver, gallbladder, pancreas
  const liver = b.part('liver', root, { label: 'Liver', info: 'The biggest organ inside the body, about 1.5 kg. It makes bile to break down fat, stores sugar, cleans the blood of poisons and does over 500 other jobs.' });
  const lv = G.blob(1, { seed: 5, amp: 0.04, ws: 28, hs: 20, squash: [9.6, 5.2, 6.4] });
  G.paint(lv, (x, y, z) => mix([0.5, 0.17, 0.14], [0.4, 0.12, 0.1], Math.max(0, nz(x * 0.4, y * 0.4, z * 0.4))));
  b.add(liver, lv, b.std('#ffffff', { rough: 0.5, coat: 0.25, name: 'liver' }), { p: [-7.6, 41.2, 1.2], r: [0, 0, 0.12] });
  b.add(liver, G.blob(1, { seed: 8, amp: 0.04, ws: 20, hs: 14, squash: [6, 3.0, 4.4] }), b.std('#6a2218', { rough: 0.5, coat: 0.25, name: 'liver_left' }), { p: [0.8, 40.4, 0.4], r: [0, 0, 0.14] });
  const gall = b.part('gallbladder', root, { label: 'Gallbladder', info: 'A small green bag under the liver that stores bile and squeezes it out into the duodenum when you eat a fatty meal.' });
  b.add(gall, G.blob(1, { seed: 3, amp: 0.05, ws: 14, hs: 12, squash: [1.4, 2.6, 1.3] }), b.std('#3f9a52', { rough: 0.5, coat: 0.25, name: 'gallbladder' }), { p: [-9.6, 34.6, 4.4], r: [0, 0, 0.3] });
  b.add(gall, G.sweep([[-9.4, 32.6, 4.4], [-8.2, 31.2, 3.2], [-6.8, 31.6, 1.2]], 0.28, { seg: 8, radial: 6 }), b.std('#3f9a52', { rough: 0.5, name: 'duct' }));
  const panc = b.part('pancreas', root, { label: 'Pancreas', info: 'A long gland behind the stomach. It makes enzymes that digest fats, starch and proteins and pours them into the duodenum. It also makes insulin, which controls blood sugar.' });
  b.add(panc, G.sweep([[-6, 30.4, -2.2], [0, 31.4, -2.8], [6, 32.4, -2.6], [12, 35, -2.2]], (t) => 1.8 - 0.8 * t, { seg: 18, radial: 12 }), b.std('#e8c47c', { rough: 0.5, coat: 0.2, name: 'pancreas' }));

  // Small intestine: duodenum then rows that wind back and forth
  const small = b.part('small_intestine', root, { label: 'Small intestine', info: 'A tube about six metres long, folded up in the middle of the belly. It is called small only because it is narrow. Its lining has millions of tiny fingers, villi, that soak up nutrients into the blood.' });
  const pts = [[-6.4, 34.6, 0.4], [-9.6, 36, 0], [-11, 31.5, 0], [-9, 28.6, 0], [-5, 28.6, -0.4]];
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    const y = 24.5 - r * 2.5;
    const dir = r % 2 ? -1 : 1;
    for (let k = 0; k <= 6; k++) pts.push([dir * (-8 + (k * 16) / 6) + 0, y + Math.sin(k * 1.3 + r) * 0.6, Math.sin(k + r) * 0.6]);
  }
  const SI = curve(pts);
  const sg2 = G.sweep(along(SI, 0, 1, 260), 1.12, { seg: 260, radial: 12 });
  G.paint(sg2, (x, y, z) => mix([0.95, 0.62, 0.5], [0.85, 0.45, 0.5], 1 - Math.min(1, Math.max(0, (y - 8) / 18))));
  b.add(small, sg2, b.std('#ffffff', { rough: 0.5, coat: 0.25, name: 'small_intestine' }));

  // Large intestine: up the right side, across, down the left, then the bend and the rectum. The ripples are the pouches.
  const large = b.part('large_intestine', root, { label: 'Large intestine', info: 'The colon, about 1.5 metres long, wraps round the small intestine. It takes back water from what is left and turns it into stool, which is stored in the rectum. Billions of helpful bacteria live in it.' });
  const LC = curve([[-9.6, 9.4, 0.6], [-11, 17, 0.6], [-11.4, 25, 0.6], [-10.6, 29.4, 0.6], [-7, 28, 0.6], [-2.5, 26.8, 0.8], [3, 26.8, 0.8], [8, 28, 0.6], [11.2, 29.8, 0.6], [11.8, 24, 0.6], [11.6, 16, 0.6], [10.6, 11, 0.6], [7.4, 8.8, 0.6], [4, 10.4, 0.4], [1.2, 8.6, 0.2], [0.4, 4.4, 0.2]]);
  const lg = G.sweep(along(LC, 0, 1, 300), (t) => 1.55 + 0.2 * Math.sin(t * 150), { seg: 300, radial: 14 });
  G.paint(lg, (x, y) => mix([0.86, 0.5, 0.42], [0.78, 0.4, 0.36], 0.5 + 0.5 * Math.sin(y * 3)));
  b.add(large, lg, b.std('#ffffff', { rough: 0.45, coat: 0.25, name: 'large_intestine' }));
  b.add(large, G.sweep([[0.4, 4.6, 0.2], [0.4, 3.2, 0.2]], 1.2, { seg: 3, radial: 12 }), b.std('#b8504a', { rough: 0.5, name: 'rectum' }));
  const app = b.part('appendix', root, { label: 'Appendix', info: 'A small worm-shaped pouch off the start of the large intestine, a few centimetres long. Nobody is sure what it is for. If it gets infected it must be taken out.' });
  b.add(app, G.sweep([[-10.4, 9.2, 1.8], [-12, 7.6, 2.2], [-11.8, 5.4, 2.4]], (t) => 0.52 - 0.15 * t, { seg: 10, radial: 8 }), b.std('#d98a7a', { rough: 0.5, coat: 0.25, name: 'appendix' }));

  // A little ball of food that travels from the mouth to the exit, hidden at rest
  const meal = b.moving('meal', root, { at: [0, 63, 0], label: 'Meal', info: 'A mouthful on its way through. The whole trip takes one to two days.' });
  b.add(meal.part, G.blob(1.3, { seed: 4, amp: 0.2, ws: 12, hs: 8 }), b.std('#d89a3c', { rough: 0.7, name: 'meal' }), { p: [0, 63, 0] });
  b.place(meal.pivot, { p: [0, 63, 0], s: 0.001 });
  b.clip('meal', [{
    node: meal.pivot,
    scale: [[0, [0.001, 0.001, 0.001]], [0.2, [1, 1, 1]], [5.6, [1, 1, 1]], [6, [0.001, 0.001, 0.001]]],
    move: [[0, [0, 0, 0]], [0.2, [0, 0, 0]], [1, [1, -6, 0]], [1.6, [7.6, -12.4, 1]], [2.2, [6, -20, 1]], [3.0, [-4, -30, 0]], [3.8, [-6, -36, 0]], [4.6, [0, -42, 0]], [5.6, [0.4, -58, 0]], [6, [0.4, -60, 0]]],
  }]);
}

const cm = (pts) => pts.map(([x, y, z = 0]) => [x * 0.01, y * 0.01, z * 0.01]);
const FOOD = cm([[0, 63], [1, 57], [4.4, 53.4], [8, 49], [11.4, 43], [11.6, 37], [8, 33.4], [2.2, 32], [-3, 33], [-6.4, 34.6], [-9.6, 36], [-11, 31.5], [-9, 28.6], [-5, 28.6], [-7, 24.5], [7, 22], [-7, 19], [7, 16.5], [-7, 14], [7, 11.5], [-9.6, 9.4], [-11, 17], [-11.4, 25], [-10.6, 29.4], [-2.5, 26.8], [3, 26.8], [11.2, 29.8], [11.6, 16], [10.6, 11], [4, 10.4], [0.4, 4.4]]);
const BILE = cm([[-9.6, 34.4, 3.6], [-9.4, 32.6, 4.2], [-8.2, 31.2, 3.2], [-6.8, 31.6, 1.2], [-6.4, 34.6, 0.4], [-9.6, 36, 0], [-11, 31.5, 0], [-9, 28.6, 0]]);

export const actions = [
  { id: 'meal', label: 'Follow a meal', description: 'A ball of food travels from the mouth down the food pipe, into the stomach, through the small intestine and the large intestine to the rectum.', parts: ['part_meal', 'part_esophagus', 'part_stomach', 'part_small_intestine', 'part_large_intestine'], durationSec: 6, loop: false, reversible: true },
  { id: 'food_path', label: 'Show the route', description: 'Dots flow along the whole digestive tube, from the food pipe through the stomach and the intestines.', parts: ['part_esophagus', 'part_stomach', 'part_small_intestine', 'part_large_intestine'], durationSec: 6, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_small_intestine', params: { path: FOOD, speed: 0.17 } }] },
  { id: 'bile', label: 'Bile and enzymes', description: 'The liver, gallbladder and pancreas glow and bile runs from the gallbladder into the duodenum, where it helps to digest fat.', parts: ['part_liver', 'part_gallbladder', 'part_pancreas'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_gallbladder' }, { id: 'glow_pulse', part: 'part_pancreas' }, { id: 'electron_flow', part: 'part_gallbladder', params: { path: BILE, speed: 0.07 } }] },
  { id: 'absorb', label: 'Absorb nutrients', description: 'The small intestine glows while its lining soaks up the nutrients from the food into the blood.', parts: ['part_small_intestine'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_small_intestine' }] },
];
