import * as THREE from 'three';
import { noise3, rng } from '../../kit.mjs';

// A rainbow trout at true size, one unit is a centimetre: 40 cm from nose to tail, 9 cm deep. It rests on a stand with
// its head to +x, and the cutaway opens one side to show the muscle, backbone, ribs, gills and the organs. Positions of the
// organs follow a real trout but are simplified, and the number of vertebrae is cut from about 60 to 28.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A trout at true size, with scales and a lateral line, eyes, gill covers and all its fins, and inside it the muscle, backbone and ribs, brain, gills, heart, liver, gut, swim bladder and kidney. Swim it, open the gills, flap the fins, cut it open.',
};

const L = 40;
const CY = 6.4;
const KNOTS = [[0, 0.0], [0.02, 0.4], [0.07, 0.62], [0.16, 0.82], [0.3, 0.97], [0.4, 1.0], [0.55, 0.9], [0.72, 0.58], [0.85, 0.32], [0.93, 0.2], [1, 0.17]];
const env = (t) => {
  for (let i = 1; i < KNOTS.length; i++) if (t <= KNOTS[i][0]) {
    const [t0, v0] = KNOTS[i - 1];
    const [t1, v1] = KNOTS[i];
    const u = (t - t0) / (t1 - t0);
    return v0 + (v1 - v0) * (u * u * (3 - 2 * u));
  }
  return KNOTS.at(-1)[1];
};
const X = (t) => L / 2 - L * t;
const HH = 4.7;
const HW = 2.5;
const top = (t) => CY + HH * env(t);
const bot = (t) => CY - HH * 0.88 * env(t);
const nz = noise3(7);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const mixc = (p, q, t) => p.map((v, i) => v + (q[i] - v) * Math.min(1, Math.max(0, t)));

function skinGeo(G) {
  const NS = 72;
  const NR = 28;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= NS; i++) {
    const t = i / NS;
    const e = env(t);
    for (let k = 0; k < NR; k++) {
      const a = (k / NR) * Math.PI * 2;
      const s = Math.sin(a);
      const h = s > 0 ? HH * e : HH * 0.88 * e;
      pos.push(X(t), CY + h * s, HW * e * Math.cos(a) * (1 - 0.06 * Math.max(0, s)));
    }
  }
  for (let i = 0; i < NS; i++) for (let k = 0; k < NR; k++) { const a = i * NR + k; const b = i * NR + ((k + 1) % NR); idx.push(a, a + NR, b, b, a + NR, b + NR); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  G.paint(g, (x, y, z) => {
    const t = (L / 2 - x) / L;
    const e = Math.max(env(t), 0.12);
    const u = (y - CY) / (HH * e);
    const spots = nz(x * 1.3, y * 1.3, z * 1.3) > 0.28 && u > -0.1 ? 0.55 : 0;
    const back = mixc([0.35, 0.44, 0.3], [0.62, 0.7, 0.62], smooth(0.5, -0.15, u));
    const belly = mixc(back, [0.93, 0.92, 0.88], smooth(-0.1, -0.5, u));
    const stripe = Math.exp(-(((u - 0.05) / 0.12) ** 2)) * smooth(0.12, 0.3, t) * 0.7;
    const c = mixc(belly, [0.86, 0.45, 0.5], stripe);
    return mixc(c, [0.12, 0.14, 0.12], spots * smooth(0.12, 0.2, t));
  });
  return g;
}

const finGeo = (G, outline, depth = 0.1) => G.extrude(outline, depth);
function rays(G, from, tips, r = 0.03) {
  return G.merge(tips.map((p) => {
    const d = [p[0] - from[0], p[1] - from[1]];
    const len = Math.hypot(d[0], d[1]);
    return G.cyl(r, r, len, 4).rotateZ(Math.atan2(d[1], d[0]) - Math.PI / 2).translate((from[0] + p[0]) / 2, (from[1] + p[1]) / 2, 0);
  }));
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rand = rng('fish');

  const st = b.part('stand', root, { label: 'Display stand', info: 'A stand for the model. A real trout lives in cool, clear, fast streams and lakes and is held up by the water.', fixed: true });
  b.add(st, G.rcyl(8, 0.7, 0.2, 32), b.std('#2f3540', { rough: 0.5, name: 'stand' }), { p: [0, 0.35, 0] });
  b.add(st, G.cyl(0.4, 0.5, bot(0.4) - 0.7, 12), 'steel', { p: [2, 0.7 + (bot(0.4) - 0.7) / 2, 0] });

  const skin = b.part('body_skin', root, { label: 'Skin and scales', info: 'The outer skin, covered in small overlapping scales that grow a ring each year, as a tree does, so a fish\'s age can be read from them. A slime layer makes it slippery, cuts water drag and keeps out germs. The back is dark and the belly pale, so a fish is hard to see from above or below, and the pink stripe is a colour of the rainbow trout.' });
  b.add(skin, skinGeo(G), b.std('#ffffff', { rough: 0.35, coat: 0.5, double: true, name: 'fish_skin' }));

  const ll = b.part('lateral_line', root, { label: 'Lateral line', info: 'A line of tiny pores along each side. They lead to canals with sensitive hairs that feel pressure waves in the water, so the fish can sense a predator, its prey, or the fish next to it in a school, even in the dark.' });
  const llp = Array.from({ length: 14 }, (_, i) => { const t = 0.2 + i * 0.055; return [X(t), CY + 0.6 * env(t), HW * env(t) * 0.99]; });
  b.add(ll, G.merge([1, -1].map((s) => G.tube(llp.map(([x, y, z]) => [x, y, z * s]), 0.07, 40, 4))), b.std('#e8e2d0', { rough: 0.5, name: 'lateral_line' }));

  const eyes = b.part('eyes', root, { label: 'Eyes', info: 'The eyes sit on the sides, so a fish sees almost all the way round it. The lens is a hard ball, and the fish focuses by moving it back and forth rather than by squashing it, as we do. A fish has no eyelids.' });
  b.add(eyes, G.merge([1, -1].map((s) => G.sphere(0.95, 14, 10).translate(X(0.085), CY + 0.7, s * 1.45))), b.std('#d8c25a', { rough: 0.2, coat: 1, name: 'iris' }));
  b.add(eyes, G.merge([1, -1].map((s) => G.sphere(0.52, 10, 8).translate(X(0.085) + 0.2, CY + 0.7, s * 2.25))), 'black');

  const gills2 = [];
  const pecs = [];
  for (const [s, nm, lab] of [[1, 'gill_cover_left', 'Left gill cover'], [-1, 'gill_cover_right', 'Right gill cover']]) {
    const hx = X(0.17);
    const gc = b.moving(nm, root, { at: [hx, CY, s * 1.6], label: lab, info: 'The operculum, a hard plate of bone that covers the gills. It opens and closes as the fish breathes. When it opens, water is pushed out over the gills; when it closes, water is drawn in through the mouth.' });
    b.add(gc.part, G.sphere(1, 18, 12).scale(2.7, 3.4, 0.4).translate(hx - 2.5, CY - 0.3, s * (HW * env(0.2) * 0.86)), b.std('#a8b6b2', { metal: 0.3, rough: 0.3, coat: 0.7, double: true, name: 'operculum' }));
    b.place(gc.pivot, { p: [hx, CY, s * 1.6] });
    gills2.push(gc.pivot);
  }

  // Fins
  const mem = b.std('#cf9a8a', { rough: 0.55, alpha: 0.88, double: true, name: 'fin' });
  const ray = b.std('#a86a5c', { rough: 0.7, name: 'ray' });
  const dorsal = b.part('dorsal_fin', root, { label: 'Dorsal fin', info: 'The fin on the back, which stops the fish from rolling over and helps it steer. It is a skin web held up by stiff rays, which the fish can fold flat or spread. The small fatty one behind it is the adipose fin, whose job is still debated.' });
  const dT = top(0.4) - 0.5;
  b.add(dorsal, finGeo(G, [[3.5, dT], [2.8, dT + 3.2], [0.8, dT + 3.9], [-1.6, dT + 2.6], [-2.4, dT]]), mem);
  b.add(dorsal, rays(G, [0.5, dT], [[2.6, dT + 3.0], [1.4, dT + 3.6], [0.2, dT + 3.7], [-0.9, dT + 3.2], [-1.8, dT + 2.4]]), ray, { p: [0, 0, 0.06] });
  b.add(dorsal, finGeo(G, [[-9.5, top(0.62) - 0.3], [-10.2, top(0.62) + 1.2], [-11.6, top(0.64) - 0.2]], 0.15), b.std('#7a6a50', { rough: 0.6, name: 'adipose' }));

  const anal = b.part('anal_fin', root, { label: 'Anal fin', info: 'The fin under the tail end. It works like the dorsal fin: it keeps the fish upright and steady when swimming.' });
  const aB = bot(0.72) + 0.4;
  b.add(anal, finGeo(G, [[-6.6, aB], [-7.4, aB - 2.8], [-9.6, aB - 2.3], [-10.8, aB]]), mem);
  b.add(anal, rays(G, [-8.6, aB], [[-7.5, aB - 2.5], [-8.7, aB - 2.5], [-9.7, aB - 2.1]]), ray, { p: [0, 0, 0.06] });

  const pel = b.part('pelvic_fins', root, { label: 'Pelvic fins', info: 'A pair of fins on the belly. They work like the rudders and brakes: they hold the fish steady, and help it climb, dive and stop. They match the hind legs of land animals.' });
  const pB = bot(0.5) + 0.3;
  b.add(pel, G.merge([1, -1].map((s) => G.at(finGeo(G, [[3.4, pB], [2.0, pB - 2.2], [0.8, pB - 2.0], [0.6, pB]], 0.1), { p: [0, 0, s * 1.1], r: [0.5 * s, 0, 0] }))), mem);

  for (const [s, nm, lab] of [[1, 'pectoral_fin_left', 'Left pectoral fin'], [-1, 'pectoral_fin_right', 'Right pectoral fin']]) {
    const px = X(0.24);
    const py = CY - 1.9;
    const pf = b.moving(nm, root, { at: [px, py, s * HW * env(0.24) * 0.95], label: lab, info: 'A fin on the side behind the gill. It is the one used to steer and brake, and to hover. It matches the arm of land animals: the bones of the pectoral fin of some old fish are the ancestors of our own arm bones.' });
    b.add(pf.part, G.at(finGeo(G, [[0.2, 0], [-1.6, -1.9], [-3.8, -2.4], [-4.6, -0.6], [-3.6, 0.8], [-0.6, 0.9]], 0.08), { p: [px, py, s * HW * env(0.24) * 0.95], r: [0, 0.4 * s, 0] }), mem);
    b.place(pf.pivot, { p: [px, py, s * HW * env(0.24) * 0.95] });
    pecs.push(pf.pivot);
  }

  const cx = X(0.93);
  const cau = b.moving('caudal_fin', root, { at: [cx, CY, 0], label: 'Tail fin', info: 'The tail fin, the engine of the fish. Muscle bends the tail from side to side, and the wide fin pushes the water back. The notch of the trout\'s tail makes it fast. The rest of the body helps by bending in a wave that runs along it.' });
  b.add(cau.part, G.at(finGeo(G, [[0, 1.3], [-3.5, 4.8], [-6.4, 6.2], [-4.6, 2.8], [-3.6, 0], [-4.6, -2.8], [-6.4, -6.2], [-3.5, -4.8], [0, -1.3]], 0.1), { p: [cx, CY, 0] }), mem);
  b.add(cau.part, rays(G, [cx - 0.3, CY], [[cx - 5.4, CY + 5], [cx - 4.2, CY + 2.2], [cx - 3.6, CY], [cx - 4.2, CY - 2.2], [cx - 5.4, CY - 5]], 0.04), ray, { p: [0, 0, 0.06] });
  b.place(cau.pivot, { p: [cx, CY, 0] });

  // Inside
  const mus = b.part('muscle', root, { label: 'Muscle', info: 'Most of a fish is muscle: zigzag blocks of it, called myomeres, on each side of the backbone. They tighten one after the other, in a wave, to bend the body from side to side. This is the meat of a fish, the part we eat as fillets, and it is about 60 per cent of the weight.' });
  const chev = [];
  for (let i = 0; i < 22; i++) {
    const t = 0.15 + i * 0.037;
    const e = env(t);
    for (const s of [1, -1]) {
      chev.push(G.box(0.18, 2.3 * e * 1.9, 0.08).rotateZ(0.5).translate(X(t) + 0.5, CY + 0.2, s * HW * e * 0.55));
      chev.push(G.box(0.18, 2.3 * e * 1.9, 0.08).rotateZ(-0.5).translate(X(t) - 0.4, CY + 0.2, s * HW * e * 0.55));
    }
  }
  b.add(mus, G.merge(chev), b.std('#e68a6a', { rough: 0.65, double: true, name: 'muscle' }));

  const bb = b.part('backbone', root, { label: 'Backbone', info: 'A column of vertebrae, here 28 of a real trout\'s 60 or so. It is flexible and keeps the fish from shortening as the muscle pulls, so the muscle bends the body. Spines above and below each bone anchor the muscle and the fins.' });
  const SY = CY + 1.3;
  const vs = [];
  for (let i = 0; i < 28; i++) {
    const t = 0.1 + i * 0.03;
    const x = X(t);
    const e = env(t);
    vs.push(G.cyl(0.38 * Math.max(e, 0.5), 0.38 * Math.max(e, 0.5), 0.9, 10).rotateZ(Math.PI / 2).translate(x, SY, 0));
    vs.push(G.cone(0.06, 1.4 * e + 0.4, 4).translate(x, SY + 0.7 + 0.5 * e, 0));
    if (t > 0.5) vs.push(G.cone(0.06, 1.0 * e + 0.4, 4).rotateX(Math.PI).translate(x, SY - 0.7 - 0.3 * e, 0));
  }
  b.add(bb, G.merge(vs), b.std('#efe8d0', { rough: 0.55, name: 'bone' }));

  const ribs = b.part('ribs', root, { label: 'Ribs', info: 'Thin, curved bones that stick out of the backbone and wrap round the gut. Unlike our ribs they do not form a cage, and protect only the soft belly. The fine bones in the fillet are extra bones inside the muscle, called pin bones.' });
  const rb = [];
  for (let i = 0; i < 12; i++) {
    const x = X(0.26 + i * 0.026);
    const e = env(0.26 + i * 0.026);
    for (const s of [1, -1]) rb.push(G.tube([[x, SY - 0.4, 0.2 * s], [x, SY - 1.2, 1.3 * s * e], [x, SY - 3.0 * e, 1.8 * s * e], [x, SY - 4.4 * e, 1.1 * s * e]], 0.07, 12, 4));
  }
  b.add(ribs, G.merge(rb), b.std('#efe8d0', { rough: 0.55, name: 'bone' }));

  const skull = b.part('skull', root, { label: 'Skull', info: 'The head bones: a box of plates that protects the brain, carries the jaws with their teeth, and holds the gill arches. Fish skulls have 30 or more separate bones, many more than ours.' });
  b.add(skull, G.merge([G.sphere(1, 16, 12).scale(3.6, 2.2, 1.3).translate(X(0.09), CY + 0.4, 0), G.sphere(1, 12, 8).scale(1.6, 0.6, 1.0).translate(X(0.01), CY - 1.1, 0)]), b.std('#efe8d0', { rough: 0.6, alpha: 0.9, name: 'skull' }));

  const brain = b.part('brain', root, { label: 'Brain', info: 'A small brain: in a trout it weighs less than a gram. The front lobes handle smell, which is very sharp, and a fish can follow a river to the place where it was born. The big lobes behind handle sight and balance.' });
  b.add(brain, G.merge([G.sphere(0.5, 10, 8).translate(X(0.04), CY + 1.3, 0.0), G.sphere(0.8, 12, 8).scale(1, 0.9, 1.2).translate(X(0.09), CY + 1.4, 0), G.sphere(0.7, 12, 8).scale(1.2, 0.8, 0.9).translate(X(0.14), CY + 1.1, 0)]), b.std('#f0a8b0', { rough: 0.5, coat: 0.4, name: 'brain' }));

  const gil = b.part('gills', root, { label: 'Gills', info: 'Four pairs of red combs of thin, blood-filled filaments, behind the head. Oxygen dissolved in the water passes through their thin skin into the blood, and carbon dioxide passes out. Gills have a surface area bigger than the fish\'s skin, in a very small space.' });
  b.add(gil, G.merge([1, -1].flatMap((s) => [0, 1, 2, 3].map((k) => G.sphere(1, 14, 10).scale(0.35, 2.0, 0.9).translate(X(0.15) - k * 0.55, CY - 0.5, s * 1.0)))), b.std('#d63a3a', { rough: 0.5, name: 'gill' }));

  const heart = b.part('heart', root, { label: 'Heart', info: 'A heart with only two chambers, one to collect blood and one to push it out, lying under the gills. A fish has a single circuit: blood goes from the heart to the gills, then on to the body, and returns, with no second pump. It is why a fish has a slower, cooler circulation than we do.' });
  b.add(heart, G.merge([G.sphere(0.65, 12, 8).translate(X(0.24), CY - 2.9, 0), G.sphere(0.5, 10, 8).translate(X(0.265), CY - 2.5, 0)]), b.std('#c8202a', { rough: 0.4, coat: 0.5, name: 'heart' }));

  const liv = b.part('liver', root, { label: 'Liver', info: 'A brown organ that stores energy as fat and sugar, cleans the blood, and makes bile to digest fat. It is one of the biggest organs in the belly.' });
  b.add(liv, G.sphere(1, 14, 10).scale(2.1, 1.1, 1.1).translate(X(0.35), CY - 2.6, 0), b.std('#8a3a2a', { rough: 0.45, coat: 0.4, name: 'liver' }));

  const gut = b.part('gut', root, { label: 'Stomach and gut', info: 'The stomach, where food is dissolved in acid, then the intestine, where it is absorbed, and the vent, where waste leaves. A trout eats insects, small fish and snails, and has short guts because meat is quick to digest. Fish that eat plants have a longer one.' });
  b.add(gut, G.tube([[X(0.31), CY - 1.9, 0], [X(0.38), CY - 3.0, 0.3], [X(0.5), CY - 2.3, -0.3], [X(0.6), CY - 3.0, 0.3], [X(0.7), CY - 2.2, 0], [X(0.74), CY - 3.4, 0]], 0.5, 40, 8), b.std('#e0a0a0', { rough: 0.4, coat: 0.5, name: 'gut' }));

  const sb = b.part('swim_bladder', root, { label: 'Swim bladder', info: 'A silvery bag of gas under the backbone. The fish adds or takes out gas, through its blood, to make itself weigh the same as the water it displaces, so it floats at any depth without any effort. Sharks have none, and sink if they stop swimming.' });
  b.add(sb, G.sphere(1, 18, 12).scale(5.8, 1.1, 1.2).translate(X(0.5), CY + 0.2, 0), b.std('#dfe8f0', { rough: 0.15, coat: 1, alpha: 0.65, double: true, name: 'swim_bladder' }));

  const kid = b.part('kidney', root, { label: 'Kidney', info: 'A dark red strip under the backbone. It cleans the blood and gets rid of extra water. A trout in fresh water takes in water through its skin all the time, so its kidney makes a lot of dilute urine, the reverse of a fish in the sea.' });
  b.add(kid, G.sphere(1, 14, 8).scale(8.5, 0.28, 0.8).translate(X(0.5), SY - 0.55, 0), b.std('#7a1c24', { rough: 0.5, name: 'kidney' }));

  b.clip('swim', [
    { node: cau.pivot, rotate: Array.from({ length: 9 }, (_, i) => [i * 0.25, [0, Math.sin((i * Math.PI) / 2) * 0.5, 0]]) },
  ]);
  b.clip('breathe', gills2.map((node, k) => ({ node, rotate: Array.from({ length: 5 }, (_, i) => [i * 0.5, [0, (k ? -1 : 1) * (i % 2 ? 0.4 : 0), 0]]) })));
  b.clip('fins', pecs.map((node, k) => ({ node, rotate: Array.from({ length: 5 }, (_, i) => [i * 0.4, [0, (k ? -1 : 1) * (i % 2 ? 0.6 : -0.1), 0]]) })));
  void rand;
}

const shell = ['part_body_skin', 'part_muscle', 'part_ribs', 'part_gill_cover_left', 'part_gill_cover_right', 'part_lateral_line', 'part_pelvic_fins'];
export const actions = [
  { id: 'cutaway', label: 'Cut the fish open', description: 'Cuts away one side of the skin and muscle to show the backbone, ribs, brain, gills, heart, liver, gut, swim bladder and kidney.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'swim', label: 'Tail beats', description: 'The tail fin swings from side to side, which pushes the fish forward through the water.', parts: ['part_caudal_fin'], durationSec: 2, loop: true, reversible: true },
  { id: 'breathe', label: 'Gills open and close', description: 'The gill covers open and close, drawing water over the gills and out behind them.', parts: ['part_gill_cover_left', 'part_gill_cover_right', 'part_gills'], durationSec: 2, loop: true, reversible: true },
  { id: 'fins', label: 'Fins flap', description: 'The pectoral fins sweep out and back as the fish steers and brakes.', parts: ['part_pectoral_fin_left', 'part_pectoral_fin_right'], durationSec: 1.6, loop: true, reversible: true },
];
