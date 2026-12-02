import { noise3 } from '../../kit.mjs';
import { ell, mixc, hexRGB } from '../../animalkit.mjs';
import { displayStand } from '../../anatomy.mjs';

// A common sea star at true size, one unit is a centimetre: 20 cm across, five arms. It faces up on a post, and can be turned over to
// show the underside. The arms are in two parts, a base and a tip that can curl. The tube feet are shown as 10 per arm on each
// side of the groove, a real arm has hundreds.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A sea star at true size: five spiny arms round a central disc, a sieve plate on top, an eye spot on every arm tip, rows of tube feet underneath, and inside the stomach, digestive glands and water canals. Flip it over to see the mouth and feet, curl the arm tips, cut it open.',
};

const CY = 17;
const ARMS = 5;
const BASE_END = 6.2;
const TIP_END = 10;

const skinRad = (x) => (x < BASE_END ? 2.3 - ((x - 2.5) / (BASE_END - 2.5)) * 0.7 : 1.6 - ((x - BASE_END) / (TIP_END - BASE_END)) * 1.25);

export async function build(b) {
  const { G } = b;
  const nz = noise3(61);
  displayStand(b, { radius: 9, top: CY - 3.4, color: '#2f3540', label: 'Stand', info: 'A base and a short post at the centre of the underside. The sea star can be turned over on it.' });
  const turn = b.group('pivot_flip', b.root, { p: [0, CY, 0] });
  const skin = (g) => G.paint(g, (x, y, z) => { const n = nz(x * 0.6, y * 0.6, z * 0.6); return mixc(hexRGB('#d8561e'), hexRGB('#ee8a3a'), 0.5 + n * 0.7); });
  const skinMat = b.std('#ffffff', { rough: 0.7, coat: 0.15, double: true, name: 'star_skin' });
  const spineMat = b.std('#f0d0a0', { rough: 0.7, name: 'spine' });
  const feetMat = b.std('#e8c070', { rough: 0.5, coat: 0.3, name: 'tube_foot' });

  const disc = b.part('central_disc', turn, { label: 'Central disc', info: 'The middle of the body, to which the five arms are joined without a join. The mouth is under it and the anus, a tiny hole, is on top. The disc holds the stomach, the ring canal of the water system and the nerve ring, and a sea star has no brain, no heart and no blood.' });
  const dg = ell(G, 3.5, 1.9, 3.5, { ws: 24, hs: 14 });
  skin(dg);
  b.add(disc, dg, skinMat);
  const mad = b.part('madreporite', turn, { label: 'Madreporite (sieve plate)', info: 'A light, grooved plate on top of the disc, between two of the arms. It is a sieve with many pores, and lets sea water into the water vascular system, a network of canals. It works as the water inlet and as a pressure valve of the hydraulic system that moves the tube feet.' });
  b.add(mad, G.cyl(0.62, 0.7, 0.2, 16), b.std('#f0dcc0', { rough: 0.6, name: 'madreporite' }), { p: [Math.cos(0.63) * 1.8, 1.82, Math.sin(0.63) * 1.8], r: [0, 0, 0.0] });
  b.add(mad, G.merge(Array.from({ length: 6 }, (_, i) => G.box(1.0, 0.06, 0.07).rotateY((i / 6) * Math.PI).translate(0, 0.12, 0))), b.std('#a07848', { rough: 0.7, name: 'grooves' }), { p: [Math.cos(0.63) * 1.8, 1.9, Math.sin(0.63) * 1.8] });

  const bases = b.part('arms', turn, { label: 'Arms', info: 'Five arms joined to the disc, each with a groove underneath for tube feet. A sea star has five-fold symmetry, as an adult, and it does not have a front or a back: any arm can lead. Each arm contains part of the gut, the gonads and the water canals. A sea star can lose an arm to a predator, and regrow it, and in some species an arm with a bit of the disc can grow a whole new star.' });
  const spines = b.part('spines', turn, { label: 'Spines', info: 'Short, hard spines of calcium carbonate set in the skin, in rows along the arms. They protect the sea star from predators and algae, and tiny pincers, the pedicellariae, between them keep the skin clean of larvae and other things that might settle. The skeleton is made of plates under the skin, like a flexible suit of armour.' });
  const feet = b.part('tube_feet', turn, { label: 'Tube feet', info: 'Hundreds of little feet in two rows in a groove under each arm. Each is a tube filled with water, with a sucker at the end. A muscular bulb, the ampulla, inside the arm squeezes water into it, and the foot extends, grips and pulls. The sea star walks and pulls open mussels with hundreds of them at once, and can exert a pull of several kilograms.' });
  const tips = [];
  for (let a = 0; a < ARMS; a++) {
    const th = (a / ARMS) * Math.PI * 2;
    const yaw = [0, -th, 0];
    // Base segment, lying along +X and then turned to its place.
    const bg = G.at(G.sweep([[2.3, 0, 0], [4.2, 0, 0], [BASE_END, 0, 0]], (t) => skinRad(2.5 + t * 3.7), { seg: 8, radial: 12, caps: false }), { s: [1, 0.62, 1] });
    skin(bg);
    b.add(bases, G.at(bg, { r: yaw }), skinMat);
    // Tip segment: a moving part whose pivot sits at the end of the base and turns about the arm's own horizontal axis.
    const joint = b.group('', turn, { p: [Math.cos(th) * BASE_END, 0, Math.sin(th) * BASE_END], r: yaw });
    const tp = b.moving(`arm_tip_${a + 1}`, joint, { at: [0, 0, 0], label: `Arm tip ${a + 1}`, info: 'The outer part of an arm. It is thinner, and ends in the eye spot, a patch of red pigment with many simple eyes that sense light and dark, and a short feeler that smells. The tip can curl up, and the star uses this to turn itself back over if it is upside down.' });
    const L2 = TIP_END - BASE_END;
    const tg = G.at(G.sweep([[0, 0, 0], [L2 / 2, 0, 0], [L2, 0, 0]], (t) => skinRad(BASE_END + t * L2), { seg: 8, radial: 10, caps: true }), { s: [1, 0.62, 1] });
    skin(tg);
    b.add(tp.part, tg, skinMat);
    b.add(tp.part, G.sphere(0.34, 8, 6), b.std('#d81818', { rough: 0.4, coat: 0.4, emissive: '#600808', name: 'eye_spot' }), { p: [L2 - 0.15, 0.3, 0] });
    const tf = [];
    for (let i = 0; i < 8; i++) for (const z of [-1, 1]) tf.push(G.cyl(0.1, 0.12, 0.8, 5).translate(0.3 + i * 0.42, -0.9, z * 0.35));
    b.add(tp.part, G.merge(tf), feetMat);
    tips.push(tp.pivot);
    const sp = [];
    for (let i = 0; i < 7; i++) for (const z of [-0.9, 0, 0.9]) { const x = 2.7 + i * 0.5; const r = skinRad(x); sp.push(G.at(G.cone(0.1, 0.45, 5), { p: [x, 0.62 * Math.sqrt(Math.max(0.05, r * r - z * z * 0.8)) * 0.98 + 0.1, z * 0.75 * (r / 2.2)] })); }
    b.add(spines, G.at(G.merge(sp), { r: yaw }), spineMat);
    const bf = [];
    for (let i = 0; i < 10; i++) for (const z of [-1, 1]) bf.push(G.cyl(0.1, 0.13, 0.9, 5).translate(2.6 + i * 0.36, -1.15, z * 0.42));
    b.add(feet, G.at(G.merge(bf), { r: yaw }), feetMat);
  }
  const mouth = b.part('mouth', turn, { label: 'Mouth', info: 'In the middle of the underside. A sea star eats mussels and clams by climbing on to them, pulling them open a crack with its tube feet, and pushing its stomach out of its mouth, and through the gap, to digest the animal inside the shell. It then pulls the stomach back.' });
  b.add(mouth, G.torus(0.85, 0.22, 6, 20), b.std('#c8582a', { rough: 0.5, name: 'mouth' }), { p: [0, -1.78, 0], r: [Math.PI / 2, 0, 0] });
  b.add(mouth, G.merge(Array.from({ length: 5 }, (_, i) => G.cone(0.25, 0.7, 5).rotateZ(Math.PI / 2).rotateY(-(i / 5) * Math.PI * 2 + 0.3).translate(Math.cos((i / 5) * Math.PI * 2 + 0.3) * 0.5, -1.78, Math.sin((i / 5) * Math.PI * 2 + 0.3) * 0.5))), b.std('#e8a060', { rough: 0.5, name: 'mouth_plate' }));

  // Inside
  const cs = b.part('cardiac_stomach', turn, { label: 'Stomach', info: 'A baglike stomach in the disc in two parts. The lower, the cardiac stomach, can be pushed out through the mouth over food, which it covers with digestive juices. The upper, the pyloric stomach, receives the liquid food and sends it on to the digestive glands in the arms.' });
  b.add(cs, G.blob(1.6, { seed: 3, amp: 0.2, ws: 16, hs: 10, squash: [1, 0.7, 1] }), b.std('#e0b040', { rough: 0.4, coat: 0.5, name: 'stomach' }), { p: [0, -0.2, 0] });
  const pc = b.part('digestive_glands', turn, { label: 'Pyloric caeca (digestive glands)', info: 'Two feathery brown glands in each arm, 10 in all, that make the digestive enzymes and take up the food. They hang from the roof of the arm on thin sheets and fill most of the room inside it. They are the biggest organs of the sea star, and also store food.' });
  b.add(pc, G.merge(Array.from({ length: ARMS }, (_, a) => { const th = (a / ARMS) * Math.PI * 2; const gs = []; for (let i = 0; i < 6; i++) for (const z of [-0.6, 0.6]) gs.push(ell(G, 0.5, 0.42, 0.34, { ws: 8, hs: 6 }).translate(2.6 + i * 0.55, 0.3, z)); return G.at(G.merge(gs), { r: [0, -th, 0] }); })), b.std('#8a5a28', { rough: 0.5, coat: 0.3, name: 'caeca' }));
  const gn = b.part('gonads', turn, { label: 'Gonads', info: 'Two tufts of branching tubes in each arm, that make the eggs or the sperm. The sexes are separate, but look alike. A female can shed 2.5 million eggs in a season, into the sea, where they are fertilised and grow into swimming larvae with two-sided symmetry.' });
  b.add(gn, G.merge(Array.from({ length: ARMS }, (_, a) => { const th = (a / ARMS) * Math.PI * 2; return G.at(G.merge([G.sphere(0.35, 8, 6).translate(2.4, 0.2, -0.75), G.sphere(0.35, 8, 6).translate(2.4, 0.2, 0.75), G.sphere(0.28, 8, 6).translate(3.0, 0.1, -0.75), G.sphere(0.28, 8, 6).translate(3.0, 0.1, 0.75)]), { r: [0, -th, 0] }); })), b.std('#f0a050', { rough: 0.4, name: 'gonad' }));
  const wv = b.part('water_canals', turn, { label: 'Water vascular system', info: 'A network of canals filled with sea water. The water enters at the sieve plate, goes down the stone canal to a ring canal round the mouth, and out along a radial canal into each arm, to the ampullae and tube feet. It is a hydraulic system, and the pressure extends the feet. It moves them without any bone or muscle pulling a long way.' });
  b.add(wv, G.torus(1.3, 0.14, 6, 24), b.std('#6ab8e8', { rough: 0.3, coat: 0.5, name: 'canal' }), { p: [0, -1.1, 0], r: [Math.PI / 2, 0, 0] });
  b.add(wv, G.merge(Array.from({ length: ARMS }, (_, a) => { const th = (a / ARMS) * Math.PI * 2; return G.at(G.merge([G.tube([[1.3, -1.0, 0], [3.5, -0.9, 0], [BASE_END, -0.8, 0]], 0.1, 10, 4), ...Array.from({ length: 8 }, (_, i) => G.sphere(0.22, 6, 4).translate(2.6 + i * 0.4, -0.7, 0.5)), ...Array.from({ length: 8 }, (_, i) => G.sphere(0.22, 6, 4).translate(2.6 + i * 0.4, -0.7, -0.5))]), { r: [0, -th, 0] }); })), b.std('#6ab8e8', { rough: 0.3, coat: 0.5, name: 'canal' }));

  b.clip('curl_tips', tips.map((n) => ({ node: n, rotate: [[0, [0, 0, 0]], [1.2, [0, 0, 0.9]], [2.4, [0, 0, 0.9]], [3.6, [0, 0, 0]]] })));
  b.clip('flip', [{ node: turn, rotate: [[0, [0, 0, 0]], [1.6, [Math.PI, 0, 0]]] }]);
}

const shell = ['part_central_disc', 'part_madreporite', 'part_arms', 'part_spines', 'part_arm_tip_1', 'part_arm_tip_2', 'part_arm_tip_3', 'part_arm_tip_4', 'part_arm_tip_5'];
export const actions = [
  { id: 'flip', label: 'Turn it over', description: 'The sea star rolls over, to show the underside with the mouth in the middle and the rows of tube feet in the groove of each arm. Play it backwards to turn it right way up.', parts: ['part_central_disc', 'part_arms', 'part_mouth', 'part_tube_feet'], durationSec: 1.6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'curl_tips', label: 'Curl the arm tips', description: 'The tips of all five arms curl up, as they do when the sea star is turned over and curls its arms to right itself, or when it lifts the arm tips to feel the water.', parts: ['part_arm_tip_1', 'part_arm_tip_2', 'part_arm_tip_3', 'part_arm_tip_4', 'part_arm_tip_5'], durationSec: 3.6, loop: true, reversible: true },
  { id: 'feet', label: 'Tube feet work', description: 'The tube feet glow, to show where the hydraulic feet grip and pull as the sea star walks and opens shells.', parts: ['part_tube_feet', 'part_water_canals'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_tube_feet' }] },
  { id: 'cutaway', label: 'Cut the sea star open', description: 'Cuts the upper skin of the disc and the arms in half to show the stomach, the feathery digestive glands, the gonads and the water canals.', parts: shell, params: { shell, axis: 'y' }, durationSec: 1.4, loop: false, reversible: true },
];
