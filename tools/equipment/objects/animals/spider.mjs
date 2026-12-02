import { displayStand } from '../../anatomy.mjs';
import { ell, limb } from '../../animalkit.mjs';
import { mixc, hexRGB } from '../../planets.mjs';

// A European garden spider (an orb-weaver) female at true size, one unit is a millimetre: body 17 mm, with legs a span of about
// 45 mm. It faces +Z. A spider has two parts, eight legs and no wings or feelers. The silk thread is drawn as a line.
export const meta = {
  grade: '3-5',
  unit: 0.001,
  description: 'A garden spider at true size on a stand: the front body with eight eyes, fangs and eight legs, the round abdomen with a white cross, the spinnerets that make silk, and inside, the venom glands, the sucking stomach, a long heart and the book lungs. Walk it, strike with the fangs, spin a thread, cut it open.',
};

const CY = 10;
const GROUND = 1.0;
const LEGS = [
  { id: 'first', z: 7.0, th: 38, L: 24 },
  { id: 'second', z: 5.6, th: 78, L: 21 },
  { id: 'third', z: 4.2, th: 118, L: 19 },
  { id: 'fourth', z: 2.8, th: 152, L: 24 },
];

export async function build(b) {
  const { G } = b;
  displayStand(b, { radius: 30, top: 0.8, x: 0, z: -2, color: '#2f3540', label: 'Base', info: 'A round base that the spider stands on, with a post behind it.' });
  const brown = b.std('#5a3a24', { rough: 0.7, coat: 0.2, name: 'spider_body' });
  const legMat = b.std('#6a4630', { rough: 0.6, coat: 0.2, name: 'spider_leg' });

  const ct = b.part('cephalothorax', b.root, { label: 'Cephalothorax (front body)', info: 'The head and chest joined in one hard shield, the front body. It carries the eyes, the fangs, the pedipalps and all eight legs, and contains the brain, the sucking stomach and the venom glands. A spider has no antennae and no wings, and breathes with book lungs, not through its legs.' });
  const cg = ell(G, 3.7, 2.6, 5.0, { amp: 0.02 });
  G.paint(cg, (x, y, z) => mixc(hexRGB('#4a2e1c'), hexRGB('#7a5236'), 0.5 + 0.5 * Math.cos(z * 0.8) * (1 - Math.abs(x) / 5)));
  b.add(ct, cg, b.std('#ffffff', { rough: 0.6, coat: 0.2, name: 'cephalothorax' }), { p: [0, CY, 5.2] });
  b.add(ct, limb(G, [[0, CY - 0.4, 0], [0, CY - 0.4, -0.8], [0, CY - 0.4, -1.6]], 0.7, 0.7), brown);

  const eyes = b.part('eyes', b.root, { label: 'Eyes', info: 'Eight simple eyes in two rows of four. Most spiders see poorly, and mostly movement and light; garden spiders hardly see at all and feel their web instead. Jumping spiders have two big eyes with sharp sight. The lenses are fixed, and the spider moves its whole body to look.' });
  const e = [[-0.7, 2.0, 9.6, 0.5], [0.7, 2.0, 9.6, 0.5], [-2.0, 1.3, 9.2, 0.45], [2.0, 1.3, 9.2, 0.45], [-1.2, 2.7, 8.7, 0.4], [1.2, 2.7, 8.7, 0.4], [-2.6, 2.1, 8.2, 0.4], [2.6, 2.1, 8.2, 0.4]];
  b.add(eyes, G.merge(e.map(([x, y, z, r]) => G.sphere(r, 10, 8).translate(x, y, z))), b.std('#0c0a0a', { rough: 0.1, coat: 1, name: 'eye' }), { p: [0, CY, 0] });

  const ch = b.moving('chelicerae', b.root, { at: [0, CY - 1.0, 9.8], label: 'Chelicerae and fangs', info: 'Two strong jaws in front of the mouth, each with a hollow fang that folds in like a pocket knife. The fang is hollow, and venom goes through it from a gland in the head. The spider bites, injects the venom to paralyse the prey, and the juices are drawn out. Garden spiders are no danger to people.' });
  for (const s of [-1, 1]) {
    b.add(ch.part, ell(G, 0.9, 1.1, 1.3), brown, { p: [s * 0.95, CY - 1.0, 10.4] });
    b.add(ch.part, limb(G, [[s * 0.95, CY - 1.6, 11.2], [s * 0.85, CY - 3.2, 11.8], [s * 0.6, CY - 4.4, 11.4]], 0.4, 0.07, { seg: 8, radial: 6 }), b.std('#2a1a10', { rough: 0.5, coat: 0.25, name: 'fang' }));
  }
  const pp = b.part('pedipalps', b.root, { label: 'Pedipalps', info: 'A pair of short leg-like feelers by the mouth, used to hold food, to taste and to feel. In males the tips are swollen, like boxing gloves, and are used to pass sperm to the female. You can tell a male spider from a female by them.' });
  for (const s of [-1, 1]) b.add(pp, limb(G, [[s * 1.8, CY - 1.0, 9.6], [s * 3.0, CY - 1.4, 11.4], [s * 2.2, CY - 3.0, 12.6]], 0.34, 0.2, { seg: 8, radial: 6 }), legMat);

  const ab = b.part('abdomen', b.root, { label: 'Abdomen (opisthosoma)', info: 'The big round rear body. Here it is marked with a cross of white spots, which is why the garden spider is also called the cross spider. It is soft and swells with eggs, and can hold a meal many times its weight. It holds the silk glands, the heart, the gut and the book lungs.' });
  const ag = ell(G, 6.6, 5.8, 7.6, { amp: 0.02, ws: 28, hs: 20 });
  G.paint(ag, (x, y, z) => {
    const top = y > 0.5;
    const cross = top && ((Math.abs(x) < 0.7 && z > -4 && z < 4.6) || (Math.abs(z - 1.2) < 0.7 && Math.abs(x) < 2.8)) ? 1 : 0;
    const spots = top && Math.sin(x * 2.6) * Math.sin(z * 2.2) > 0.82 ? 1 : 0;
    const base = mixc(hexRGB('#8a6a3c'), hexRGB('#6a4a28'), 0.5 + 0.5 * Math.sin(z * 1.1 + x * 0.3));
    return cross || spots ? hexRGB('#e8e0c8') : base;
  });
  b.add(ab, ag, b.std('#ffffff', { rough: 0.6, coat: 0.15, name: 'abdomen' }), { p: [0, CY + 0.6, -6.6] });
  const sp = b.part('spinnerets', b.root, { label: 'Spinnerets', info: 'Six finger-like nozzles at the end of the abdomen, each with hundreds of tiny spigots, from which silk, a liquid protein, is drawn out and becomes solid thread as it is pulled. A spider can make up to seven kinds of silk: for the frame of the web, the sticky spiral, the cocoon for eggs, and the wrapping of prey.' });
  for (const [x, y, z] of [[-0.9, 0.4, 0], [0.9, 0.4, 0], [-0.5, -0.5, 0.2], [0.5, -0.5, 0.2], [0, 0.2, 0.5], [0, -0.1, -0.2]]) b.add(sp, G.cone(0.45, 1.6, 8), b.std('#8a6a4a', { rough: 0.6, name: 'spinneret' }), { p: [x, CY - 0.4 + y, -14.4 + z], r: [-Math.PI / 2 - 0.4, 0, 0] });
  const th = b.moving('silk_thread', b.root, { at: [0, CY - 0.4, -15.4], label: 'Silk thread (dragline)', info: 'The safety line that a spider pays out as it goes, like a climber\'s rope. It is a single strand about a thousandth of a millimetre thick, and is five times stronger than steel of the same thickness, and can be stretched by a third. The spider can climb back up it. Drawn here much thicker than it is.' });
  b.add(th.part, limb(G, [[0, CY - 0.4, -15.4], [0.3, CY - 4.5, -16], [0.2, CY - 8.4, -16.2]], 0.16, 0.12, { seg: 10, radial: 5 }), b.std('#e8e4d4', { rough: 0.3, alpha: 0.85, name: 'silk' }));

  // Eight legs
  const hips = [];
  for (const s of [-1, 1]) LEGS.forEach((L, i) => {
    const id = `${s < 0 ? 'right' : 'left'}_${L.id}_leg`;
    const hip = [s * 3.0, CY - 0.4, L.z];
    const d = [s * Math.sin((L.th * Math.PI) / 180), Math.cos((L.th * Math.PI) / 180)];
    const knee = [hip[0] + d[0] * L.L * 0.3, CY + 7.5, hip[2] + d[1] * L.L * 0.3];
    const mid = [hip[0] + d[0] * L.L * 0.62, CY + 5.2, hip[2] + d[1] * L.L * 0.62];
    const foot = [hip[0] + d[0] * L.L * 0.92, GROUND, hip[2] + d[1] * L.L * 0.92];
    const mv = b.moving(id, b.root, { at: hip, label: `${s < 0 ? 'Right' : 'Left'} ${L.id} leg`, info: 'A spider\'s leg has seven parts: coxa, trochanter, femur, patella, tibia, metatarsus and tarsus, which ends in three claws. Spiders have no muscles to straighten the leg, they do it by blood pressure: the leg is pushed out by the fluid pumped in from the body, which is why a dead spider\'s legs curl up. The legs are covered with sensitive hairs that feel vibration and smell.' });
    b.add(mv.part, limb(G, [hip, knee, mid, foot], 0.42, 0.14, { seg: 16, radial: 6 }), legMat);
    hips.push({ pivot: mv.pivot, s, i });
  });

  // Inside
  const br = b.part('brain', b.root, { label: 'Brain', info: 'A ring of nerve tissue round the gullet, in the front body, which is also joined to a big mass of nerve tissue in the chest. A spider\'s brain is small, but a web spider builds a perfect web without being taught. The brain of a spider fills the whole head in a very small one.' });
  b.add(br, ell(G, 1.5, 0.9, 1.3), b.std('#e8a0a8', { rough: 0.5, coat: 0.3, name: 'brain' }), { p: [0, CY + 1.0, 6.4] });
  const vg = b.part('venom_glands', b.root, { label: 'Venom glands', info: 'Two glands in the front body, with a duct going down each fang. Venom is a mix of proteins that attack the nervous system of the prey. The spider can choose how much venom to use. A garden spider\'s venom is weak, and its bite is like a nettle sting to a person.' });
  for (const s of [-1, 1]) b.add(vg, ell(G, 0.8, 0.9, 2.2), b.std('#a8d070', { alpha: 0.75, rough: 0.2, coat: 0.5, name: 'venom' }), { p: [s * 1.5, CY + 0.2, 7.6] });
  const ss = b.part('sucking_stomach', b.root, { label: 'Sucking stomach', info: 'A strong muscular pump in the front body. Spiders cannot swallow solid food. They pour digestive juices into the prey, which dissolve it, then suck the liquid up through a tiny opening, and the pump drives it on to the gut, leaving the dry husk behind.' });
  b.add(ss, ell(G, 0.9, 0.8, 1.5), b.std('#d8a850', { rough: 0.5, coat: 0.25, name: 'stomach' }), { p: [0, CY - 0.3, 3.4] });
  const ht = b.part('heart', b.root, { label: 'Heart', info: 'A long tube along the back of the abdomen with openings in its sides, that pumps blue-green blood, haemolymph, to the legs, and the blood pressure moves the legs. The blue colour is from copper, haemocyanin, in the blood and not iron.' });
  b.add(ht, limb(G, [[0, CY + 4.4, -2], [0, CY + 4.7, -6.5], [0, CY + 4.2, -11]], 0.6, 0.45, { seg: 12, radial: 8 }), b.std('#c06070', { rough: 0.5, coat: 0.3, name: 'heart' }));
  const bl = b.part('book_lungs', b.root, { label: 'Book lungs', info: 'Two folded organs on the underside of the abdomen, each with about 15 thin plates like pages of a book. Air flows past the pages through a slit, and oxygen goes into the blood in the plates. Many spiders also have air tubes, like insects.' });
  for (const s of [-1, 1]) b.add(bl, G.merge(Array.from({ length: 7 }, (_, i) => G.at(G.box(1.8, 1.6, 0.12), { p: [0, 0, -0.4 + i * 0.13] }))), b.std('#e0c0c0', { rough: 0.5, name: 'lamella' }), { p: [s * 1.7, CY - 2.8, -2.8] });
  const sg = b.part('silk_glands', b.root, { label: 'Silk glands', info: 'Several kinds of gland in the abdomen, each making a different silk, for example the sticky glue or the strong thread of the frame. Each has a duct that leads to its own nozzle on the spinnerets. Up to 600 metres of silk can be made from a spider\'s body in a day.' });
  b.add(sg, G.merge([[-1.8, -1.6], [1.8, -1.6], [-1.2, -4.6], [1.2, -4.6]].map(([x, y]) => ell(G, 0.9, 0.9, 2.4).translate(x, y, 0))), b.std('#f0e8c8', { alpha: 0.8, rough: 0.3, coat: 0.5, name: 'gland' }), { p: [0, CY + 0.8, -10.4] });

  b.clip('walk', hips.map((h, idx) => ({ node: h.pivot, rotate: [0, 1, 2, 3, 4].map((k) => [k * 0.4, [0.16 * Math.max(0, Math.cos((k / 4) * Math.PI * 2 + ((h.i + (h.s > 0 ? 1 : 0)) % 2 ? Math.PI : 0))), 0.3 * h.s * Math.sin((k / 4) * Math.PI * 2 + ((h.i + (h.s > 0 ? 1 : 0)) % 2 ? Math.PI : 0)), 0]]) })));
  b.clip('strike', [{ node: ch.pivot, rotate: [[0, [0, 0, 0]], [0.25, [0.8, 0, 0]], [0.5, [0.8, 0, 0]], [1.2, [0, 0, 0]]] }]);
  b.clip('spin_silk', [{ node: th.pivot, scale: [[0, [1, 0.3, 1]], [1.6, [1, 1.4, 1]], [3, [1, 1, 1]]] }]);
}

const shell = ['part_cephalothorax', 'part_abdomen', 'part_chelicerae', 'part_eyes'];
const allLegs = ['right', 'left'].flatMap((s) => ['first', 'second', 'third', 'fourth'].map((n) => `part_${s}_${n}_leg`));
export const actions = [
  { id: 'walk', label: 'Walk', description: 'The legs move in alternate sets of four: the first and third on one side with the second and fourth on the other, while the others swing forward.', parts: allLegs, durationSec: 1.6, loop: true, reversible: true },
  { id: 'strike', label: 'Strike with the fangs', description: 'The fangs swing down and forward from their folded rest, as they do when a spider bites its prey, and fold back.', parts: ['part_chelicerae'], durationSec: 1.2, loop: false, reversible: true },
  { id: 'spin_silk', label: 'Pay out the silk', description: 'The thread of silk grows longer from the spinnerets, as the spider lowers itself and spins its dragline, and then it is drawn back.', parts: ['part_silk_thread', 'part_spinnerets'], durationSec: 3, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cut the spider open', description: 'Cuts the front body and the abdomen in half to show the brain, venom glands, sucking stomach, heart, book lungs and silk glands.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
