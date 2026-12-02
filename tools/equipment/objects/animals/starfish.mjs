import { noise3 } from '../../kit.mjs';
import { ell, mixc, hexRGB } from '../../animalkit.mjs';

// A common sea star at true size, one unit is a centimetre: 22 cm across, five arms, lying on sand and a flat rock. The arms are
// tapered and flattened, drawn as one soft body: each arm has a base that stays and two bendable sections, so the whole arm curls.
// The tube feet are shown as one row of 15 on each side of each arm, a real arm has hundreds.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A sea star at true size, lying on sand and rock: five tapered arms joined to a bumpy central disc, a sieve plate on top, a red eye spot on every arm tip and tube feet along the underside, and inside the stomach, digestive glands and water canals. Curl the arms, cut it open.',
};

const ARMS = 5;
const BASE_TOP = 0.7;
const FOOT = 0.55;
const YB = BASE_TOP + FOOT; // underside of the body
const R = (x) => 2.7 * Math.pow(Math.max(0, 1 - x / 11.6), 0.75) + 0.14; // arm radius at distance x from the centre
const YAX = (x) => YB + 0.55 * R(x); // height of the arm axis
const SEG = [[0, 4.5], [4.1, 7.6], [7.2, 10.8]]; // sections of an arm, with a little overlap

export async function build(b) {
  const { G } = b;
  const nz = noise3(61);
  b.root.setTranslation([0, 0.003, 0]);
  const skinMat = b.std('#ffffff', { rough: 0.78, double: true, name: 'star_skin' });
  const bumpMat = b.std('#f2b070', { rough: 0.8, name: 'star_bump' });
  const feetMat = b.std('#e8a868', { rough: 0.7, name: 'tube_foot' });
  const skin = (g) => G.paint(g, (x, y, z) => { const n = nz(x * 0.7, y * 0.7, z * 0.7); const ring = 0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 5); return mixc(hexRGB('#cf4a1c'), hexRGB('#ee8c3c'), 0.45 + n * 0.55 + (y - YB) * 0.12 + ring * 0.0); });

  const ground = b.part('sand_and_rock', b.root, { label: 'Sand and rock', info: 'A patch of sandy sea floor with a flat rock. Sea stars live on rocky shores and sandy bottoms from the tide line to deep water, and stay in the same place when the tide goes out by holding on with their tube feet.', fixed: true });
  b.add(ground, G.rcyl(15, BASE_TOP, 0.3, 40), b.std('#b8975c', { rough: 1, name: 'sand' }), { p: [0, BASE_TOP / 2, 0] });
  b.add(ground, G.at(G.blob(1, { seed: 5, amp: 0.12, ws: 20, hs: 12, squash: [7, 1.1, 5] }), { p: [-6.5, BASE_TOP + 0.3, -7.5] }), b.std('#8a857c', { rough: 0.95, name: 'rock' }));
  b.add(ground, G.at(G.blob(1, { seed: 8, amp: 0.1, ws: 16, hs: 10, squash: [3.2, 0.8, 2.6] }), { p: [9, BASE_TOP + 0.1, 6.5] }), b.std('#9b948a', { rough: 0.95, name: 'rock_light' }));
  b.add(ground, G.merge([[-9, 4], [-5, 9], [3, -10], [11, -3], [6, 10]].map(([x, z], i) => G.sphere(0.5 + (i % 3) * 0.2, 8, 6).translate(x, BASE_TOP + 0.2, z))), b.std('#a49b8c', { rough: 0.95, name: 'pebble' }));

  const turn = b.group('', b.root, {});
  const disc = b.part('central_disc', turn, { label: 'Central disc', info: 'The middle of the body, to which the five arms are joined without a join. The mouth is under it and the anus, a tiny hole, is on top. The disc holds the stomach, the ring canal of the water system and the nerve ring, and a sea star has no brain, no heart and no blood.' });
  const dg = G.blob(1, { seed: 4, amp: 0.03, ws: 28, hs: 16, squash: [3.4, 1.8, 3.4] });
  skin(G.at(dg, { p: [0, YB + 0.6, 0] }));
  b.add(disc, G.at(dg, { p: [0, YB + 0.6, 0] }), skinMat);
  const dbump = [];
  for (let i = 0; i < 14; i++) { const a = i * 2.4; const rr = 0.4 + (i % 5) * 0.45; dbump.push(G.at(G.sphere(0.3, 8, 6), { p: [Math.cos(a) * rr, YB + 2.0 - rr * rr * 0.07, Math.sin(a) * rr], s: [1, 0.7, 1] })); }
  b.add(disc, G.merge(dbump), bumpMat);
  const mad = b.part('madreporite', turn, { label: 'Madreporite (sieve plate)', info: 'A light, grooved plate on top of the disc, between two of the arms. It is a sieve with many pores, and lets sea water into the water vascular system, a network of canals. It works as the water inlet and as a pressure valve of the hydraulic system that moves the tube feet.' });
  const mp = [Math.cos(0.63 + 0.63) * 1.7, YB + 1.95, Math.sin(0.63 + 0.63) * 1.7];
  b.add(mad, G.cyl(0.7, 0.78, 0.22, 16), b.std('#f6e4c4', { rough: 0.7, name: 'madreporite' }), { p: mp });
  b.add(mad, G.merge(Array.from({ length: 5 }, (_, i) => G.box(1.2, 0.06, 0.08).rotateY((i / 5) * Math.PI))), b.std('#a07848', { rough: 0.8, name: 'grooves' }), { p: [mp[0], mp[1] + 0.13, mp[2]] });

  const joints = [];
  for (let a = 0; a < ARMS; a++) {
    const th = (a / ARMS) * Math.PI * 2;
    const yaw = b.group('', turn, { r: [0, -th, 0] });
    const arm = b.part(`arm_${a + 1}`, yaw, { label: `Arm ${a + 1}`, info: a === 0 ? 'One of five arms, joined to the disc and tapering to a tip. A sea star has five-fold symmetry as an adult and no front: any arm can lead. Each arm holds part of the gut, the gonads and the water canals, a groove with the tube feet under it, and an eye spot at the tip. It can lose an arm to a predator and regrow it.' : 'One of five arms, all alike. It tapers to a tip with a red eye spot, has rows of tube feet underneath and holds a pair of digestive glands. The arm bends along its whole length when the sea star curls it.' });
    let parent = arm;
    let origin = [0, 0, 0];
    const nodes = [];
    SEG.forEach(([x0, x1], k) => {
      let holder = parent;
      let jo = origin;
      if (k > 0) {
        jo = [x0 + 0.4, YAX(x0 + 0.4), 0];
        holder = b.group('', parent, { p: [jo[0] - origin[0], jo[1] - origin[1], 0] });
        nodes.push(holder);
      }
      const off = { p: [-jo[0], -jo[1], 0] };
      const pts = Array.from({ length: 4 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / 3; return [x, R(x), 0]; });
      const tube = G.at(G.sweep(pts, (t) => R(x0 + t * (x1 - x0)), { seg: 10, radial: 14, caps: k === 2 }), { s: [1, 0.55, 1], p: [0, YB, 0] });
      skin(tube);
      b.add(holder, tube, skinMat, off);
      if (k > 0) { const sp = G.at(G.sphere(R(x0 + 0.4), 12, 8), { s: [1, 0.55, 1], p: [x0 + 0.4, YAX(x0 + 0.4), 0] }); skin(sp); b.add(holder, sp, skinMat, off); }
      const bumps = [];
      for (let x = Math.max(x0 + (k ? 0.5 : 2.6), 2.6); x < x1 - 0.2; x += 0.75) {
        const r = R(x);
        bumps.push(G.at(G.sphere(0.2 + r * 0.1, 8, 6), { p: [x, YB + r * 1.08, 0], s: [1, 0.75, 1] }));
        for (const z of [-1, 1]) bumps.push(G.at(G.sphere(0.14 + r * 0.06, 8, 6), { p: [x + 0.35, YB + r * 1.0, z * r * 0.5], s: [1, 0.75, 1] }));
      }
      if (bumps.length) b.add(holder, G.merge(bumps), bumpMat, off);
      const feet = [];
      for (let x = Math.max(x0 + (k ? 0.6 : 1.9), 1.9); x < x1 - 0.1; x += 0.62) for (const z of [-1, 1]) feet.push(G.cyl(0.2, 0.24, FOOT + 0.1, 6).translate(x, BASE_TOP + FOOT / 2 + 0.02, z * R(x) * 0.72));
      b.add(holder, G.merge(feet), feetMat, off);
      if (k === 2) b.add(holder, G.sphere(0.34, 10, 8), b.std('#d81818', { rough: 0.5, emissive: '#500606', name: 'eye_spot' }), { p: [x1 - 0.25 - jo[0], YB + 0.5 - jo[1], 0] });
      parent = holder;
      origin = jo;
    });
    joints.push(nodes);
  }
  const mouth = b.part('mouth', turn, { label: 'Mouth', info: 'In the middle of the underside, hidden by the body when it lies on the rock. A sea star eats mussels and clams by climbing on to them, pulling them open a crack with its tube feet, and pushing its stomach out of its mouth, and through the gap, to digest the animal inside the shell. It then pulls the stomach back.' });
  b.add(mouth, G.torus(0.85, 0.22, 6, 20), b.std('#c8582a', { rough: 0.6, name: 'mouth' }), { p: [0, YB - 0.1, 0], r: [Math.PI / 2, 0, 0] });

  // Inside, in the disc and the base of the arms
  const inner = b.group('', turn, { p: [0, YB + 0.7, 0] });
  const cs = b.part('cardiac_stomach', inner, { label: 'Stomach', info: 'A baglike stomach in the disc in two parts. The lower, the cardiac stomach, can be pushed out through the mouth over food, which it covers with digestive juices. The upper, the pyloric stomach, receives the liquid food and sends it on to the digestive glands in the arms.' });
  b.add(cs, G.blob(1.5, { seed: 3, amp: 0.15, ws: 16, hs: 10, squash: [1, 0.6, 1] }), b.std('#e0b040', { rough: 0.6, name: 'stomach' }), { p: [0, -0.1, 0] });
  const pc = b.part('digestive_glands', inner, { label: 'Pyloric caeca (digestive glands)', info: 'Two feathery brown glands in each arm, 10 in all, that make the digestive enzymes and take up the food. They hang from the roof of the arm and fill most of the room inside it. They are the biggest organs of the sea star, and also store food.' });
  b.add(pc, G.merge(Array.from({ length: ARMS }, (_, a) => { const th = (a / ARMS) * Math.PI * 2; const gs = []; for (let i = 0; i < 5; i++) for (const z of [-0.55, 0.55]) gs.push(ell(G, 0.45, 0.4, 0.34, { ws: 8, hs: 6 }).translate(2.4 + i * 0.4, 0.1, z)); return G.at(G.merge(gs), { r: [0, -th, 0] }); })), b.std('#8a5a28', { rough: 0.65, name: 'caeca' }));
  const gn = b.part('gonads', inner, { label: 'Gonads', info: 'Two tufts of branching tubes in each arm, that make the eggs or the sperm. The sexes are separate, but look alike. A female can shed 2.5 million eggs in a season, into the sea, where they are fertilised and grow into swimming larvae with two-sided symmetry.' });
  b.add(gn, G.merge(Array.from({ length: ARMS }, (_, a) => { const th = (a / ARMS) * Math.PI * 2; return G.at(G.merge([G.sphere(0.3, 8, 6).translate(2.0, 0.3, -0.7), G.sphere(0.3, 8, 6).translate(2.0, 0.3, 0.7), G.sphere(0.25, 8, 6).translate(2.8, 0.3, -0.6), G.sphere(0.25, 8, 6).translate(2.8, 0.3, 0.6)]), { r: [0, -th, 0] }); })), b.std('#f0a050', { rough: 0.6, name: 'gonad' }));
  const wv = b.part('water_canals', inner, { label: 'Water vascular system', info: 'A network of canals filled with sea water. The water enters at the sieve plate, goes down the stone canal to a ring canal round the mouth, and out along a radial canal into each arm, to the tube feet. It is a hydraulic system, and the pressure extends the feet.' });
  b.add(wv, G.torus(1.2, 0.13, 6, 24), b.std('#6ab8e8', { rough: 0.5, name: 'canal' }), { p: [0, -0.4, 0], r: [Math.PI / 2, 0, 0] });
  b.add(wv, G.merge(Array.from({ length: ARMS }, (_, a) => { const th = (a / ARMS) * Math.PI * 2; return G.at(G.tube([[1.2, -0.4, 0], [3.0, -0.4, 0], [4.3, -0.4, 0]], 0.1, 10, 4), { r: [0, -th, 0] }); })), b.std('#6ab8e8', { rough: 0.5, name: 'canal' }));

  const curl = (k) => [[0, [0, 0, 0]], [1.2, [0, 0, k]], [2.4, [0, 0, k]], [3.6, [0, 0, 0]]];
  b.clip('curl_arms', joints.flatMap((nodes) => nodes.map((n, i) => ({ node: n, rotate: curl(i ? 0.95 : 0.55) }))));
  b.clip('wave', joints.flatMap((nodes, a) => nodes.map((n, i) => ({ node: n, rotate: [0, 1, 2, 3, 4].map((t) => [t * 0.8, [0, 0, (0.25 + 0.2 * i) * Math.max(0, Math.sin((t / 4) * Math.PI * 2 + a * 1.26))]]) }))));
}

const arms = ['part_arm_1', 'part_arm_2', 'part_arm_3', 'part_arm_4', 'part_arm_5'];
const shell = ['part_central_disc', 'part_madreporite', ...arms];
export const actions = [
  { id: 'curl_arms', label: 'Curl the arms', description: 'All five arms bend upwards along their whole length, tip first, as a sea star does when it is turned over and curls its arms to right itself.', parts: arms, durationSec: 3.6, loop: true, reversible: true },
  { id: 'wave', label: 'Ripple the arms', description: 'The arms lift one after the other in a wave, as a sea star feels the water with its arm tips and the eye spots.', parts: arms, durationSec: 3.2, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the sea star open', description: 'Cuts the upper skin of the disc and the arms away to show the stomach, the feathery digestive glands, the gonads and the water canals.', parts: shell, params: { shell, axis: 'y' }, durationSec: 1.4, loop: false, reversible: true },
];
