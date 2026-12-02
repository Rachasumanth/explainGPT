import * as THREE from 'three';
import { boneBetween } from '../../bones.mjs';

// A generic four-legged vertebrate skeleton (dog sized), metres, 0.95 m from nose to tail tip, facing +x on a display
// stand. It shows the plan every mammal, reptile and bird shares: skull and jaw, a backbone in five regions, ribs and
// breastbone, a pelvis, and four limbs with the same bones in the same order, from one upper bone to two lower bones to the foot.
export const meta = {
  grade: '6-8',
  description: 'A four-legged vertebrate skeleton: skull with a hinged jaw, backbone in neck, chest, lower back, hip and tail, a rib cage with breastbone, shoulder blades, pelvis, and four limbs. Make it walk, open the jaw or wag the tail.',
};

const G0 = 0.03;
const bone = { rough: 0.7, name: 'bone' };
const SPINE = [[-0.4, 0.36], [-0.3, 0.5], [-0.22, 0.56], [-0.12, 0.56], [0.05, 0.55], [0.18, 0.57], [0.27, 0.6], [0.35, 0.63], [0.41, 0.62]].map(([x, y]) => new THREE.Vector3(x, y + G0, 0));
const curve = new THREE.CatmullRomCurve3(SPINE);
const lerp = (a, c, t) => a + (c - a) * t;
const X = new THREE.Vector3(1, 0, 0);
const up = (p) => [p[0], p[1] + G0, p[2]];

function vertebra(G, u, r, len, spineH) {
  const p = curve.getPointAt(u);
  const t = curve.getTangentAt(u).normalize();
  const parts = [G.cyl(r, r * 0.95, len, 8).rotateZ(Math.PI / 2)];
  if (spineH) parts.push(G.box(len * 0.5, spineH, r * 0.4).translate(0, r + spineH / 2 - 0.002, 0));
  parts.push(G.box(len * 0.4, r * 0.4, r * 3.2).translate(0, r * 0.4, 0));
  return G.merge(parts).applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(X, t), new THREE.Vector3(1, 1, 1)));
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const bm = b.std('#e8dfc8', bone);
  const stand = b.part('stand', root, { label: 'Stand', info: 'A base and four steel rods that hold the skeleton up, as in a museum mount.', fixed: true });
  b.add(stand, G.rbox(1.0, G0, 0.32, 0.008), b.std('#3a3d42', { rough: 0.6, name: 'plinth' }), { p: [-0.02, G0 / 2, 0] });
  for (const [x, h] of [[-0.3, 0.5], [0.0, 0.5], [0.22, 0.54]]) b.add(stand, G.cyl(0.004, 0.004, h, 6), 'steel', { p: [x, G0 + h / 2, 0] });

  const skull = b.part('skull', root, { label: 'Skull', info: 'The skull protects the brain in the rounded cranium and holds the eyes, nose and teeth. The long snout of a dog holds a large area of smell receptors. All mammals have the same set of skull bones, shaped differently.' });
  const hx = 0.455;
  const hy = 0.6 + G0;
  b.add(skull, G.blob(0.045, { ws: 14, hs: 10, squash: [1.2, 0.9, 0.85], amp: 0.03 }), bm, { p: [hx, hy, 0] });
  b.add(skull, G.at(G.cone(0.032, 0.12, 8), { r: [0, 0, -Math.PI / 2], s: [1, 1, 0.8] }), bm, { p: [hx + 0.1, hy - 0.012, 0] });
  b.add(skull, G.merge([-1, 1].map((z) => G.sphere(0.011, 8, 6).translate(hx + 0.035, hy + 0.012, z * 0.032))), 'black');
  b.add(skull, G.merge(Array.from({ length: 6 }, (_, i) => G.cone(0.0035, 0.012, 4).rotateX(Math.PI).translate(hx + 0.07 + i * 0.012, hy - 0.04, 0.02).clone()).concat(Array.from({ length: 6 }, (_, i) => G.cone(0.0035, 0.012, 4).rotateX(Math.PI).translate(hx + 0.07 + i * 0.012, hy - 0.04, -0.02)))), bm);
  const jaw = b.moving('jaw', root, { at: [hx - 0.01, hy - 0.025, 0], label: 'Lower jaw', info: 'The only skull bone that moves. It swings on a hinge in front of the ear and shuts the teeth against the upper row. A dog bites with great force but moves its jaw only up and down.' });
  b.add(jaw.part, G.merge([-1, 1].map((z) => G.sweep([[hx - 0.01, hy - 0.025, z * 0.025], [hx + 0.06, hy - 0.052, z * 0.02], [hx + 0.13, hy - 0.052, z * 0.008]], 0.0045, { seg: 8, radial: 5 }))), bm);
  b.add(jaw.part, G.merge(Array.from({ length: 5 }, (_, i) => G.cone(0.003, 0.01, 4).translate(hx + 0.08 + i * 0.012, hy - 0.044, i % 2 ? 0.012 : -0.012))), bm);

  const parts = { cerv: [], thor: [], lumb: [], sacr: [], tail: [] };
  const ranges = [['tail', 0.0, 0.34, 16], ['sacr', 0.34, 0.4, 3], ['lumb', 0.4, 0.55, 7], ['thor', 0.55, 0.8, 13], ['cerv', 0.8, 0.97, 7]];
  for (const [k, u0, u1, n] of ranges) for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const u = lerp(u0, u1, f);
    parts[k].push(vertebra(G, u, k === 'tail' ? 0.013 * (1 - f * 0.7) + 0.003 : k === 'cerv' ? 0.017 : 0.016, k === 'tail' ? 0.032 : 0.028, k === 'thor' ? 0.045 * (1 - f * 0.5) : k === 'lumb' ? 0.025 : k === 'cerv' ? 0.015 : 0.012));
  }
  const tail = b.moving('tail', root, { at: up([-0.32, 0.5, 0]), label: 'Tail vertebrae', info: 'The last vertebrae, small and simple. A dog uses its tail for balance and to signal how it feels. Whales and cats have very different tails but the same bones.' });
  b.add(tail.part, G.merge(parts.tail), bm);
  const mk = (name, label, info, geos) => { const p = b.part(name, root, { label, info }); b.add(p, G.merge(geos), bm); return p; };
  mk('neck_vertebrae', 'Neck vertebrae', 'Seven bones, the same number as in a giraffe or a human. They are only longer or shorter. The first one lets the head nod and the second lets it turn.', parts.cerv);
  mk('chest_vertebrae', 'Chest vertebrae', 'Thirteen bones with tall spines that muscles pull on to hold the back up. Each one carries a pair of ribs.', parts.thor);
  mk('lumbar_vertebrae', 'Lower back vertebrae', 'Seven strong bones without ribs. They let the back flex and extend, which makes the stride of a running dog longer.', parts.lumb);
  mk('sacrum', 'Sacrum', 'Three vertebrae fused into one block. The pelvis is joined to it, so the push of the hind legs goes into the backbone.', parts.sacr);

  const rb = [];
  for (let i = 0; i < 13; i++) {
    const u = lerp(0.57, 0.78, i / 12);
    const p = curve.getPointAt(u);
    const s = 0.7 + 0.3 * Math.sin((i / 12) * Math.PI);
    for (const z of [-1, 1]) rb.push(G.sweep([[p.x, p.y - 0.006, z * 0.012], [p.x + 0.004, p.y - 0.05 * s, z * 0.06 * s], [p.x + 0.014, p.y - 0.13 * s, z * 0.055 * s], [p.x + 0.025, p.y - 0.19 * s, z * 0.012]], 0.0032, { seg: 8, radial: 5 }));
  }
  mk('rib_cage', 'Rib cage', 'Thirteen pairs of ribs curve round the heart and lungs. They are joined to the chest vertebrae at the back and mostly to the breastbone in front, and they move to pull air into the lungs.', rb);
  const sg = [];
  for (let i = 0; i < 8; i++) sg.push(G.at(G.rbox(0.028, 0.012, 0.016, 0.004), { p: [0.2 - i * 0.032, 0.35 + G0, 0] }));
  mk('breastbone', 'Breastbone', 'A row of eight small bones joined end to end under the chest. The front ribs end on it, so the ribs form a closed cage.', sg);

  const pel = b.part('pelvis', root, { label: 'Pelvis', info: 'The hip bone is made of three bones on each side, fused. It joins the hind legs to the sacrum. The cup in the middle holds the round top of the thigh bone.' });
  for (const z of [-1, 1]) {
    b.add(pel, G.at(G.extrudeB([[0, 0], [0.08, 0.04], [0.14, 0.005], [0.06, -0.04], [0.02, -0.075], [-0.02, -0.04]].map(([x, y]) => [x - 0.07, y]), 0.008, { bevel: 0.002 }), { p: [-0.3, 0.5 + G0, z * 0.05], r: [0, z * 0.25, 0] }), bm);
  }

  // Limbs. Each leg swings about its own shoulder or hip.
  const limb = (name, label, info, hip, knee, ankle, toe, z, front) => {
    const m = b.moving(name, root, { at: up([hip[0], hip[1], z]), label, info });
    const H = up([hip[0], hip[1], z]); const K = up([knee[0], knee[1], z]); const A = up([ankle[0], ankle[1], z]); const P = up([toe[0], toe[1], z]);
    b.add(m.part, boneBetween(G, H, K, 0.0065, 0.011), bm);
    b.add(m.part, boneBetween(G, K, A, 0.005, 0.009), bm);
    b.add(m.part, boneBetween(G, K.map((v, i) => v + (i === 2 ? 0.01 : 0)), A.map((v, i) => v + (i === 2 ? 0.008 : 0)), 0.0035, 0.006), bm);
    b.add(m.part, boneBetween(G, A, P, 0.004, 0.006), bm);
    b.add(m.part, G.merge([0, 1, 2].map((i) => G.at(G.rbox(0.008, 0.006, 0.014, 0.002), { p: [P[0] + 0.01 * i, P[1] + 0.003, P[2] + (i - 1) * 0.008] }))), bm);
    b.add(m.part, G.sphere(0.011, 8, 6), bm, { p: H });
    if (front) b.add(m.part, G.at(G.extrudeB([[0, 0], [0.01, 0.1], [0.06, 0.12], [0.03, 0.01]].map(([x, y]) => [x - 0.03, y]), 0.003, { bevel: 0.001 }), { p: [hip[0] + 0.01, hip[1] + G0 - 0.02, z * 1.2], r: [0, 0, 0.4] }), bm);
    return m;
  };
  const fl = limb('foreleg_left', 'Left foreleg', 'The front leg. A shoulder blade, one upper arm bone, two forearm bones, the wrist, the foot and the toes. Your own arm has the same bones in the same order.', [0.22, 0.53], [0.19, 0.34], [0.22, 0.17], [0.23, 0.04], 0.075, true);
  const fr = limb('foreleg_right', 'Right foreleg', 'The other front leg. Dogs, like most four-legged animals, move opposite legs together, left front with right hind.', [0.22, 0.53], [0.19, 0.34], [0.22, 0.17], [0.23, 0.04], -0.075, true);
  const hl = limb('hindleg_left', 'Left hind leg', 'The hind leg, built like the front one but with a long thigh bone, a shin with two bones and a high ankle called the hock. It pushes the animal forward.', [-0.3, 0.5], [-0.22, 0.33], [-0.32, 0.17], [-0.29, 0.04], 0.085, false);
  const hr = limb('hindleg_right', 'Right hind leg', 'The other hind leg, a mirror image of the left one.', [-0.3, 0.5], [-0.22, 0.33], [-0.32, 0.17], [-0.29, 0.04], -0.085, false);

  const keys = Array.from({ length: 9 }, (_, i) => i / 8);
  const sw = (ph, a = 0.35) => keys.map((k) => [k * 1.6, [0, 0, a * Math.sin(k * Math.PI * 2 + ph)]]);
  b.clip('walk', [{ node: fl.pivot, rotate: sw(0) }, { node: hr.pivot, rotate: sw(0) }, { node: fr.pivot, rotate: sw(Math.PI) }, { node: hl.pivot, rotate: sw(Math.PI) }]);
  b.clip('open_jaw', [{ node: jaw.pivot, rotate: [[0, [0, 0, 0]], [0.6, [0, 0, -0.5]], [1.4, [0, 0, -0.5]], [2, [0, 0, 0]]] }]);
  b.clip('wag', [{ node: tail.pivot, rotate: keys.map((k) => [k * 1.2, [0.5 * Math.sin(k * Math.PI * 4), 0, 0]]) }]);
}

export const actions = [
  { id: 'walk', label: 'Walk', description: 'The legs swing in pairs, left front with right hind, as a dog walks. Every leg bone moves as one rigid piece here.', parts: ['part_foreleg_left', 'part_foreleg_right', 'part_hindleg_left', 'part_hindleg_right'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'open_jaw', label: 'Open the jaw', description: 'The lower jaw swings down on its hinge and back, the only moving bone of the skull.', parts: ['part_jaw', 'part_skull'], durationSec: 2, loop: false, reversible: true },
  { id: 'wag', label: 'Wag the tail', description: 'The tail vertebrae swing side to side.', parts: ['part_tail'], durationSec: 1.2, loop: true, reversible: true },
];
