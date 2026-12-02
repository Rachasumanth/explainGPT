import * as THREE from 'three';
import { between } from '../../bones.mjs';
import { displayStand, mix, pivotAt } from '../../anatomy.mjs';
import { noise3 } from '../../kit.mjs';

// The stomach, its food pipe and the first part of the small intestine, one unit is a centimetre. The wall is cut into
// the fundus, the body and the antrum, which squeeze in turn when it churns, and the cutaway shows the folds inside.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A J-shaped stomach with the food pipe above and the duodenum below. It has a muscular wall, folds inside, a half-digested meal and the ring muscle at the exit. Swallow food, watch the stomach churn, and cut it open.',
};

const LIFT = 7;
const CTRL = [[-3.2, 32], [-6.4, 25], [-7.2, 17], [-4.6, 10], [1.4, 6.6], [8, 7.4], [13, 11.6]];

export async function build(b) {
  const { G } = b;
  const nz = noise3(77);
  const root = b.root;

  displayStand(b, { radius: 20, top: 5, x: 0, z: -6 });
  const g = b.group('', root, { p: [0, LIFT, 0] });
  const curve = new THREE.CatmullRomCurve3(CTRL.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const at = (t) => { const p = curve.getPointAt(t); return [p.x, p.y, 0]; };
  const sm = (a, c, x) => { const u = Math.min(1, Math.max(0, (x - a) / (c - a))); return u * u * (3 - 2 * u); };
  const rad = (t) => 1.7 + 4.1 * sm(0, 0.22, t) * (1 - 0.8 * sm(0.5, 1, t));
  const seg = (t0, t1, k = 1, n = 18) => G.sweep(Array.from({ length: n + 1 }, (_, i) => at(t0 + ((t1 - t0) * i) / n)), (u) => rad(t0 + (t1 - t0) * u) * k, { seg: 28, radial: 26, caps: false });

  const pink = b.std('#e69a86', { rough: 0.5, coat: 0.25, double: true, name: 'stomach_wall' });
  const lining = b.std('#d85c4a', { rough: 0.5, coat: 0.25, double: true, name: 'mucosa' });
  const fold = (x, y, z) => -0.55 * (1 - Math.min(1, Math.abs(nz(x * 0.55, y * 0.55, z * 0.55)) / 0.16));

  // Three pieces of wall and lining that squeeze in turn.
  const parts = [
    { name: 'fundus', label: 'Fundus', t: [0.02, 0.32], info: 'The rounded top of the stomach. It collects the swallowed food and also any gas, which is what a burp is.' },
    { name: 'body', label: 'Body', t: [0.3, 0.68], info: 'The main part. Its wall has three layers of muscle that squeeze and churn the food with stomach acid until it is a thick soup called chyme.' },
    { name: 'antrum', label: 'Antrum', t: [0.66, 0.97], info: 'The lower part, narrowing towards the exit. Strong muscles here grind the food and push small squirts of it through into the intestine.' },
  ];
  const sets = parts.map((p) => {
    const piv = pivotAt(b, g, p.name, at((p.t[0] + p.t[1]) / 2));
    const part = b.part(p.name, piv.inner, { label: p.label, info: p.info });
    const geo = seg(p.t[0], p.t[1]);
    G.paint(geo, (x, y, z) => mix([0.9, 0.6, 0.52], [0.8, 0.42, 0.36], Math.max(0, nz(x * 0.3, y * 0.3, z * 0.3))));
    b.add(part, geo, b.std('#ffffff', { rough: 0.5, coat: 0.25, double: true, name: 'stomach_wall' }));
    const inner = G.displace(seg(p.t[0] + 0.003, p.t[1] - 0.003, 0.9), fold);
    b.add(part, inner, lining);
    return { ...p, ...piv, part };
  });
  // Rounded top of the fundus, a half sphere set on the start of the curve and pointing back along it.
  const t0 = curve.getTangentAt(0.02);
  const a0 = at(0.02);
  b.add(sets[0].part, between(G, G.hemi(rad(0.02), 26, 12), a0, [a0[0] - t0.x, a0[1] - t0.y, 0]), pink);

  const gullet = b.part('esophagus', g, { label: 'Esophagus', info: 'The food pipe, about 25 cm long. Rings of muscle squeeze in waves, so food reaches the stomach even if you swallow upside down.' });
  b.add(gullet, G.sweep([[-3.2, 50, 0], [-3.4, 41, 0], [-3.4, 30.5, 0]], 1.3, { seg: 14, radial: 14 }), b.std('#c9707a', { rough: 0.5, coat: 0.3, name: 'esophagus' }));
  const rings = [];
  for (let i = 0; i < 9; i++) rings.push(G.at(G.torus(1.3, 0.2, 5, 14), { p: [-3.3, 49 - i * 1.9, 0], r: [Math.PI / 2, 0, 0] }));
  b.add(gullet, G.merge(rings), b.std('#b35a64', { rough: 0.5, name: 'rings' }));

  const pend = at(1);
  const tan = curve.getTangentAt(1);
  const pyl = b.part('pylorus', g, { label: 'Pyloric sphincter', info: 'A ring of muscle at the exit, the gatekeeper. It stays shut to hold food in the stomach and opens for a few squirts at a time into the intestine.' });
  b.add(pyl, between(G, G.at(G.torus(1.65, 0.62, 8, 20), { r: [Math.PI / 2, 0, 0] }), pend.map((v, i) => v - [tan.x, tan.y, 0][i] * 0.2), pend.map((v, i) => v + [tan.x, tan.y, 0][i])), b.std('#bf4a4a', { rough: 0.5, coat: 0.25, name: 'sphincter' }));

  const duo = b.part('duodenum', g, { label: 'Duodenum', info: 'The first 25 cm of the small intestine, shaped like a C. Bile from the liver and juices from the pancreas pour in here and finish the digestion.' });
  b.add(duo, G.sweep([[pend[0] + tan.x * 0.7, pend[1] + tan.y * 0.7, 0], [17.4, 13.6, 0], [21, 11.4, 0], [21.8, 6.4, 0], [19, 3, 0], [14.4, 1.4, 0], [10, 1.8, 0]], 1.45, { seg: 28, radial: 16 }), b.std('#e8a07a', { rough: 0.45, coat: 0.3, double: true, name: 'duodenum' }));
  b.add(duo, G.sweep([[18.6, 14.4, 0], [19.2, 12, 0], [17.4, 9, 0]], 0.5, { seg: 6, radial: 8 }), b.std('#5ea060', { rough: 0.5, name: 'bile' }));

  // Food inside
  const food = b.part('chyme', g, { label: 'Food and stomach acid', info: 'The meal mixed with hydrochloric acid and enzymes. The acid is strong enough to dissolve metal, but a layer of mucus protects the wall.' });
  b.add(food, G.sweep([at(0.32), at(0.42), at(0.52), at(0.62), at(0.74), at(0.86)].map(([x, y, z]) => [x, y - 0.3, z]), (t) => 2.5 - 1.1 * t, { seg: 20, radial: 16 }), b.std('#d7a444', { alpha: 0.88, rough: 0.35, double: true, name: 'chyme' }));
  for (const [x, y, r] of [[-6.4, 21, 1.1], [-5.6, 14, 0.9], [-2, 9, 0.8]]) b.add(food, G.blob(r, { seed: x + 9, amp: 0.2, ws: 10, hs: 8 }), b.std('#b8803a', { rough: 0.7, name: 'crumb' }), { p: [x, y, 0.6] });

  // The mouthful on its way down
  const bolus = b.moving('bolus', g, { at: [-3.4, 47, 0], label: 'Swallowed food', info: 'A mouthful chewed into a ball, pushed down the food pipe by waves of muscle.' });
  b.add(bolus.part, G.blob(1.5, { seed: 6, amp: 0.15, ws: 14, hs: 10 }), b.std('#c4813c', { rough: 0.7, name: 'bolus' }), { p: [-3.4, 47, 0] });
  b.place(bolus.pivot, { p: [-3.4, 47, 0], s: 0.001 });

  const T = 2.4;
  const s = (a, c) => [a, c, a];
  const wave = (phase) => [0, 0.5, 1, 1.5, 2, 2.5].map((t) => [t, s(1 + 0.07 * Math.sin(((t - phase) / 2.5) * Math.PI * 2 * 2), 1 - 0.1 * Math.sin(((t - phase) / 2.5) * Math.PI * 2 * 2))]);
  b.clip('churn', sets.map((st, i) => ({ node: st.pivot, scale: [0, 0.4, 0.8, 1.2, 1.6, 2.0, 2.4].map((t) => [t, s(1 - 0.06 * Math.max(0, Math.sin(((t - 0.4 * i) / T) * Math.PI * 2)), 1 - 0.05 * Math.max(0, Math.sin(((t - 0.4 * i) / T) * Math.PI * 2)))]) })));
  b.clip('swallow', [{
    node: bolus.pivot,
    scale: [[0, [0.001, 0.001, 0.001]], [0.15, [1, 1, 1]], [3.2, [1, 1, 1]]],
    move: [[0, [0, 0, 0]], [0.15, [0, 0, 0]], [1.2, [0, -8, 0]], [2.2, [-0.5, -15, 0.5]], [3.2, [-3, -26, 1]]],
  }]);
  void wave;
}

const shell = ['part_fundus', 'part_body', 'part_antrum'];

export const actions = [
  { id: 'swallow', label: 'Swallow', description: 'A mouthful travels down the food pipe and drops into the top of the stomach.', parts: ['part_esophagus', 'part_bolus'], durationSec: 3.2, loop: false, reversible: true },
  { id: 'churn', label: 'Churn', description: 'The three parts of the stomach squeeze one after another, mixing the food with acid and pushing it down towards the exit.', parts: ['part_fundus', 'part_body', 'part_antrum'], durationSec: 2.4, loop: true, reversible: true },
  { id: 'acid', label: 'Stomach acid', description: 'Bubbles rise in the food as the acid and enzymes break it down.', parts: ['part_chyme'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'bubble_rise', part: 'part_chyme' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the front of the stomach wall to show the folds of the lining and the food inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
