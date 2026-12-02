import { noise3 } from '../../kit.mjs';
import { ell, limb, mixc, hexRGB } from '../../animalkit.mjs';

// An edible crab at true size, one unit is a centimetre: a carapace 14 cm wide, a claw span of 28 cm. It faces +Z and stands on sand on
// ten legs: two claws and four pairs of walking legs. Legs have the five main parts shown as three bends.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'An edible crab at true size on sand: a broad oval shell with a scalloped edge, eyes on stalks, two big claws with a moving finger, eight walking legs, and under the shell the gills, heart, stomach and digestive gland. Pinch the claws, scuttle sideways, lift the eyes, lift the shell off.',
};

const CY = 7.0;

export async function build(b) {
  const { G } = b;
  const nz = noise3(71);
  const sand = b.part('sand', b.root, { label: 'Sand', info: 'A patch of sand on the sea floor. A crab lives on sand, mud and rock, down to 100 m, and buries itself with only its eyes showing.', fixed: true });
  b.add(sand, G.rcyl(24, 1.0, 0.4, 40), b.std('#9a8658', { rough: 1, name: 'sand' }), { p: [0, 0.5, 0] });
  const shellM = b.std('#ffffff', { rough: 0.65, double: true, name: 'crab_shell' });
  const dark = b.std('#8a432a', { rough: 0.6, name: 'crab_leg' });
  const joint = b.std('#c27a4c', { rough: 0.6, name: 'crab_joint' });

  const carp = b.part('carapace', b.root, { label: 'Carapace (shell)', info: 'The hard shell on the back, which covers the head and chest (the cephalothorax) and the gills. It is made of chitin hardened with calcium carbonate, and is edged with nine rounded lobes on each side, like a pie crust, which gives this crab its name, the pie-crust crab. As a crab grows it sheds the shell, and its soft new skin hardens in a few days.' });
  const cg = G.blob(1, { seed: 9, amp: 0.03, freq: 4, ws: 36, hs: 22, squash: [7.4, 2.8, 5.6] });
  G.paint(cg, (x, y, z) => { const n = nz(x * 0.5, y * 0.5, z * 0.5); return mixc(hexRGB('#a8502e'), hexRGB('#c47a48'), 0.5 + n * 0.6 - (y < 0 ? 0.3 : 0)); });
  b.add(carp, cg, shellM, { p: [0, CY, 0] });
  const rim = [];
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const a = -0.55 + (i / 8) * 2.6; rim.push(G.sphere(0.68, 8, 6).translate(s * Math.sin(a) * 7.1 * 0.97, CY - 0.1, Math.cos(a) * 5.4 * 0.97 - 0.7)); }
  for (const x of [-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2]) rim.push(G.sphere(0.6, 8, 6).translate(x, CY + 0.2, 5.4 - Math.abs(x) * 0.2));
  b.add(carp, G.merge(rim), b.std('#b8603a', { rough: 0.55, coat: 0.3, name: 'lobe' }));

  const eyes = [];
  for (const s of [-1, 1]) {
    const mv = b.moving(s > 0 ? 'left_eye' : 'right_eye', b.root, { at: [s * 1.6, CY + 1.6, 5.0], label: s > 0 ? 'Left eye' : 'Right eye', info: 'A compound eye of thousands of lenses, on a movable stalk, so the crab can raise it above the sand or fold it into a groove in the shell to protect it. It sees movement all round, since the eye bulges out in every direction, but poorly for detail. The stalk is also home to a hormone gland that controls moulting.' });
    b.add(mv.part, limb(G, [[s * 1.6, CY + 1.5, 4.9], [s * 1.8, CY + 2.6, 5.5], [s * 1.9, CY + 3.3, 5.9]], 0.34, 0.3), dark);
    b.add(mv.part, G.sphere(0.62, 12, 10), b.std('#1a1814', { rough: 0.1, coat: 1, name: 'eye' }), { p: [s * 1.9, CY + 3.5, 6.0] });
    eyes.push(mv.pivot);
  }
  const ant = b.part('antennae', b.root, { label: 'Antennae', info: 'Two pairs of short feelers between the eyes. The long pair, the antennae, taste and touch, and the very short pair, the antennules, smell the water, and sense which way is down with a small chamber that holds a grain of sand, that works as a balance organ.' });
  for (const s of [-1, 1]) { b.add(ant, limb(G, [[s * 0.7, CY + 0.8, 5.6], [s * 1.0, CY + 1.4, 7.0], [s * 1.2, CY + 1.2, 8.4]], 0.14, 0.07), dark); b.add(ant, limb(G, [[s * 0.5, CY + 0.2, 5.8], [s * 0.6, CY + 0.2, 6.5]], 0.1, 0.06), dark); }

  const cl = [];
  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'left' : 'right';
    const arm = b.part(`${nm}_claw`, b.root, { label: `${s > 0 ? 'Left' : 'Right'} claw`, info: 'The big claw is the first of the ten legs, and is called the cheliped. The upper part has the muscle, the arm, the middle joint, the wrist, and the big hand, the propodus, which holds the muscle that closes the fingers. The left claw (on the crab\'s left) is a crusher, with blunt teeth, and the right is a cutter with sharp teeth.' });
    b.add(arm, limb(G, [[s * 4.4, CY + 0.3, 4.3], [s * 6.4, CY + 1.9, 5.8], [s * 8.4, CY + 1.2, 7.4]], 0.9, 0.8, { seg: 8, radial: 10 }), dark);
    b.add(arm, G.blob(1, { seed: 3, amp: 0.04, ws: 18, hs: 12, squash: [2.6, 1.6, 2.0] }), b.std('#c0603a', { rough: 0.6, name: 'claw' }), { p: [s * 9.6, CY + 1.0, 9.4], r: [0, s * -0.35, 0] });
    b.add(arm, G.cone(0.75, 4.4, 8), b.std('#c0603a', { rough: 0.6, name: 'claw' }), { p: [s * 10.6, CY + 0.5, 12.8], r: [Math.PI / 2, 0, s * 0.1] });
    const pin = b.moving(`${nm}_pincer`, b.root, { at: [s * 10.4, CY + 1.6, 10.6], label: `${s > 0 ? 'Left' : 'Right'} pincer finger`, info: 'The movable finger of the claw, hinged on the hand. It closes with a force of up to 1,000 newtons in a large crab, enough to crack a whelk shell, and the teeth on the inner edge grip the prey. The claws are also used to fight and signal, and to carry. A crab that loses a claw can grow a new one when it moults.' });
    b.add(pin.part, G.cone(0.6, 4.2, 8), b.std('#2a1a14', { rough: 0.5, coat: 0.25, name: 'pincer_tip' }), { p: [s * 10.4 - s * 0.7, CY + 1.9, 12.6], r: [Math.PI / 2, 0, s * -0.2] });
    cl.push(pin.pivot);
  }

  const legs = [];
  const Z = [2.8, 1.0, -0.9, -2.7];
  const SWEEP = [[3.2, 3.8], [1.6, 2.2], [-0.8, -1.2], [-3.6, -4.6]]; // knee and foot drift forward (+z) or back, per leg
  for (const s of [-1, 1]) Z.forEach((z, i) => {
    const hip = [s * 6.4, CY - 0.5, z];
    const knee = [s * 9.8, CY + 3.4, z + SWEEP[i][0] * 0.7];
    const ankle = [s * 13.4, CY - 0.8, z + SWEEP[i][1]];
    const foot = [s * 14.4, 1.1, z + SWEEP[i][1] * 1.08];
    const id = `${s > 0 ? 'left' : 'right'}_leg_${i + 1}`;
    const mv = b.moving(id, b.root, { at: hip, label: `${s > 0 ? 'Left' : 'Right'} walking leg ${i + 1}`, info: 'One of the eight walking legs, each with five bendy parts that bend one way only, out and down, like a knee. A crab walks sideways because its joints bend outwards: the legs on the side it moves to pull, and the legs on the other side push. A crab can move at 3 m per second in a sprint. The tip is a pointed claw that grips the sand.' });
    const r0 = 1.0 - i * 0.06;
    b.add(mv.part, limb(G, [hip, [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2 + 0.3, (hip[2] + knee[2]) / 2], knee], r0, r0 * 0.85, { seg: 8, radial: 8 }), dark);
    b.add(mv.part, limb(G, [knee, [(knee[0] + ankle[0]) / 2, (knee[1] + ankle[1]) / 2, (knee[2] + ankle[2]) / 2], ankle, foot], r0 * 0.8, 0.18, { seg: 12, radial: 8 }), dark);
    b.add(mv.part, G.sphere(r0 * 1.05, 10, 8), joint, { p: knee });
    b.add(mv.part, G.sphere(r0 * 0.8, 10, 8), joint, { p: ankle });
    legs.push({ pivot: mv.pivot, s, i });
  });

  const ab = b.part('abdomen_flap', b.root, { label: 'Abdomen flap', info: 'The tail, folded up under the body, as a small flat flap. In a male it is narrow and pointed and in a female it is wide and rounded, and carries the eggs that she lays in a clump, called a berry, under it. The crab is a descendant of animals with a long tail, like the lobster.' });
  b.add(ab, G.at(G.rbox(2.8, 0.4, 3.6, 0.3), { p: [0, CY - 2.4, -1.8] }), b.std('#d8a07a', { rough: 0.5, coat: 0.3, name: 'abdomen' }));

  // Inside
  const gl = b.part('gills', b.root, { label: 'Gills', info: 'Feathery gills in two chambers under the sides of the shell, 8 on each side. Water is drawn in at the base of the claws, passes over the gills, and is pumped out near the mouth by a flap, the scaphognathite. A crab can breathe out of water, as long as the gills stay wet, and keeps some water in the chamber.' });
  for (const s of [-1, 1]) b.add(gl, G.merge(Array.from({ length: 8 }, (_, i) => ell(G, 0.18, 1.1, 0.9, { ws: 8, hs: 6 }).translate(s * (4.4 - i * 0.1), CY - 0.3, 3.0 - i * 0.7))), b.std('#e0a8a0', { rough: 0.5, name: 'gill' }));
  const ht = b.part('heart', b.root, { label: 'Heart', info: 'A small six-sided heart under the middle of the back of the shell, with several holes and valves. The blood is not in blood vessels all the way, it flows into spaces round the organs, and is blue from copper in the protein that carries the oxygen. The heart pumps it forward and to the gills.' });
  b.add(ht, ell(G, 1.3, 0.6, 1.1, { ws: 12, hs: 8 }), b.std('#b8b8d0', { rough: 0.5, coat: 0.25, name: 'heart' }), { p: [0, CY + 1.8, -1.0] });
  const stm = b.part('stomach', b.root, { label: 'Stomach (gastric mill)', info: 'A two-part stomach at the front. The first part has three hard teeth, which make a gastric mill that chews the food after the crab swallows it. The second part filters the soup, and passes the fine bits to the gland and the rest to the gut. The crab has no teeth in its mouth, only the soft bits.' });
  b.add(stm, ell(G, 1.8, 1.1, 1.6, { ws: 12, hs: 8 }), b.std('#d8b070', { rough: 0.5, coat: 0.25, name: 'stomach' }), { p: [0, CY + 0.6, 2.6] });
  b.add(stm, G.merge([-0.5, 0, 0.5].map((x) => G.cone(0.2, 0.7, 5).translate(x, 0, 0))), b.std('#f0e0b8', { rough: 0.5, name: 'mill_tooth' }), { p: [0, CY + 0.6, 2.4] });
  const hp = b.part('hepatopancreas', b.root, { label: 'Digestive gland (hepatopancreas)', info: 'A big orange-yellow organ that fills much of the space in the shell, and is the liver and pancreas in one: it makes the enzymes, takes in the food, and stores fat and glycogen. It is the brown meat of an edible crab, rich and strongly flavoured.' });
  for (const s of [-1, 1]) b.add(hp, G.merge([[0, 0, 0], [0.5, 0.2, 1.2], [-0.4, 0.1, -1.2], [0.8, 0, -0.2]].map(([x, y, z]) => ell(G, 1.5, 0.9, 1.3, { ws: 10, hs: 7 }).translate(x, y, z))), b.std('#e8a040', { rough: 0.5, coat: 0.3, name: 'gland' }), { p: [s * 2.8, CY + 0.2, 0.4] });
  const ng = b.part('nerve_centre', b.root, { label: 'Nerve centre', info: 'A crab has a small brain by the eyes, and one big nerve mass, the thoracic ganglion, in the middle of the chest, that controls the legs and claws. Each of the ten legs has its own nerves, which make it easy to move them in a rhythm, and a crab can still run after its brain is removed.' });
  b.add(ng, ell(G, 1.4, 0.5, 1.4, { ws: 10, hs: 6 }), b.std('#f0e0a0', { rough: 0.5, name: 'ganglion' }), { p: [0, CY - 1.2, 0.2] });

  b.clip('pinch', cl.map((n, k) => ({ node: n, rotate: [[0, [0, 0, 0]], [0.4, [0, (k ? 1 : -1) * 0.55, 0]], [0.8, [0, 0, 0]], [1.2, [0, (k ? 1 : -1) * 0.55, 0]], [1.6, [0, 0, 0]]] })));
  b.clip('scuttle', legs.map((l) => ({ node: l.pivot, rotate: [0, 1, 2, 3, 4].map((t) => { const ph = (l.i + (l.s > 0 ? 1 : 0)) % 2 ? Math.PI : 0; return [t * 0.4, [0.14 * Math.max(0, Math.sin((t / 4) * Math.PI * 2 + ph)), 0, 0.12 * l.s * Math.cos((t / 4) * Math.PI * 2 + ph)]]; }) })));
  b.clip('eyes_up', eyes.map((n) => ({ node: n, rotate: [[0, [0, 0, 0]], [0.6, [-0.7, 0, 0]], [1.6, [-0.7, 0, 0]], [2.2, [0, 0, 0]]] })));
}

const shell = ['part_carapace', 'part_left_eye', 'part_right_eye', 'part_antennae'];
export const actions = [
  { id: 'pinch', label: 'Pinch the claws', description: 'Both pincer fingers open and snap shut against the fixed finger of the claw, as a crab does when it threatens or crushes food.', parts: ['part_left_pincer', 'part_right_pincer', 'part_left_claw', 'part_right_claw'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'scuttle', label: 'Scuttle', description: 'The eight walking legs swing in alternate sets, which gives the sideways run of a crab, with the claws held up in front.', parts: ['part_left_leg_1', 'part_left_leg_2', 'part_left_leg_3', 'part_left_leg_4', 'part_right_leg_1', 'part_right_leg_2', 'part_right_leg_3', 'part_right_leg_4'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'eyes_up', label: 'Raise the eyes', description: 'The eyes on their stalks lift up and look round, like periscopes, as a crab does to look out from the sand.', parts: ['part_left_eye', 'part_right_eye'], durationSec: 2.2, loop: true, reversible: true },
  { id: 'cutaway', label: 'Lift off the shell', description: 'Cuts the carapace away from above, to show the gills, heart, stomach, digestive gland and the nerve centre under it.', parts: shell, params: { shell, axis: 'y' }, durationSec: 1.4, loop: false, reversible: true },
];
