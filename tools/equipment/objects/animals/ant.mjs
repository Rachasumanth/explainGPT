import { displayStand } from '../../anatomy.mjs';
import { ell, limb } from '../../animalkit.mjs';

// A black garden ant worker at true size, one unit is a millimetre: 8 mm long. It faces +Z and stands on its six legs on a
// small base. The waist has one node, as in all ants.
export const meta = {
  grade: '3-5',
  unit: 0.001,
  description: 'A worker ant at true size on a stand: head with big jaws, bent feelers and eyes, the thorax with six legs, the waist node and the rounded rear, and inside the brain, the jaw muscles, the social stomach and the acid gland. Walk it, open its jaws, wave the feelers, cut it open.',
};

const Y0 = 3.4;
const dark = (b) => b.std('#2e1c14', { rough: 0.5, coat: 0.25, name: 'ant_body' });
const LEGS = [
  // z of the hip, reach out, forward lean, foot z
  { id: 'front', z: 6.2, out: 4.4, lean: 1.4 },
  { id: 'middle', z: 4.2, out: 4.8, lean: -0.2 },
  { id: 'hind', z: 2.4, out: 4.4, lean: -2.2 },
];

export async function build(b) {
  const { G } = b;
  displayStand(b, { radius: 14, top: 0.8, x: 0, z: -8, color: '#2f3540', label: 'Base', info: 'A round base. The ant stands on it, and a post behind holds the base up.' });
  const body = dark(b);

  const head = b.part('head', b.root, { label: 'Head', info: 'The head holds the brain, the eyes, the feelers and the jaws. It is large for the ant\'s size, because it also contains the powerful muscles that work the jaws. In some kinds of ant the soldiers have a head as big as the rest of the body.' });
  b.add(head, ell(G, 1.35, 1.2, 1.5, { amp: 0.02 }), body, { p: [0, Y0 + 3.2, 8.6] });
  const eyes = b.part('eyes', b.root, { label: 'Eyes', info: 'Two compound eyes at the sides of the head, each of about 100 lenses (a bee has 6,900), so an ant sees poorly, movement and shapes at a short distance. Some ants have no eyes at all. Many ants steer by smell and by the position of the Sun and the patterns of polarized light in the sky.' });
  for (const s of [-1, 1]) b.add(eyes, G.blob(0.42, { seed: 5, amp: 0.02, ws: 10, hs: 8 }), b.std('#0a0808', { rough: 0.15, coat: 0.9, name: 'eye' }), { p: [s * 1.25, Y0 + 3.5, 8.9] });
  const ant = b.moving('antennae', b.root, { at: [0, Y0 + 3.8, 9.7], label: 'Antennae', info: 'Two long, elbowed feelers. The first section is very long and the rest bend. Ants smell, taste and touch with them: they find each other, follow a trail of scent left by others, and tell friends from enemies by the smell of the nest on their body. Cut off the feelers and an ant is lost.' });
  for (const s of [-1, 1]) b.add(ant.part, limb(G, [[s * 0.4, Y0 + 3.9, 9.8], [s * 0.9, Y0 + 5.6, 11.2], [s * 1.0, Y0 + 6.2, 12.4], [s * 1.9, Y0 + 5.4, 13.8], [s * 2.8, Y0 + 4.6, 14.8]], 0.14, 0.09, { seg: 16, radial: 5 }), body);
  const jaw = b.moving('mandibles', b.root, { at: [0, Y0 + 2.4, 9.9], label: 'Mandibles', info: 'The jaws: two toothed blades that open and close sideways. An ant uses them as hands: to carry food, eggs and larvae, to dig, to cut leaves and to fight. A carrying ant can lift 50 times its own weight in them.' });
  for (const s of [-1, 1]) b.add(jaw.part, limb(G, [[s * 0.8, Y0 + 2.4, 9.9], [s * 1.0, Y0 + 2.3, 11.0], [s * 0.35, Y0 + 2.2, 11.8]], 0.3, 0.1, { seg: 8 }), b.std('#5a3a20', { rough: 0.5, coat: 0.25, name: 'mandible' }));

  const th = b.part('thorax', b.root, { label: 'Thorax (mesosoma)', info: 'The middle part of the body, to which all six legs are joined. It is made of three fused segments with powerful leg muscles. Workers have no wings. The queens and males have wings and lose them after the mating flight.' });
  b.add(th, ell(G, 1.0, 1.0, 2.6, { amp: 0.03 }), body, { p: [0, Y0 + 2.9, 4.4] });
  const wn = b.part('waist', b.root, { label: 'Waist (petiole)', info: 'A narrow stalk with a lump, a node, which joins the thorax to the abdomen. It lets the abdomen swing up and round to spray or sting, and one node is the sign of an ant. Termites, which look like ants, have no waist.' });
  b.add(wn, ell(G, 0.55, 0.8, 0.55), b.std('#3a2418', { rough: 0.5, coat: 0.25, name: 'ant_waist' }), { p: [0, Y0 + 3.2, 1.3] });
  const gaster = b.part('gaster', b.root, { label: 'Gaster (abdomen)', info: 'The rounded rear of the body, with the digestive organs and the glands. A black garden ant can squirt a spray of formic acid, which she makes in a gland, at enemies. The social stomach stores food to feed other ants, which is why the gaster swells.' });
  b.add(gaster, ell(G, 1.7, 1.6, 2.5, { amp: 0.02 }), body, { p: [0, Y0 + 2.8, -1.7] });

  const hips = [];
  for (const s of [-1, 1]) for (const L of LEGS) {
    const id = `${s < 0 ? 'right' : 'left'}_${L.id}_leg`;
    const hip = [s * 0.7, Y0 + 2.5, L.z - 0.4];
    const mv = b.moving(id, b.root, { at: hip, label: `${s < 0 ? 'Right' : 'Left'} ${L.id} leg`, info: 'Each leg has a coxa at the thorax, a short trochanter, a long thigh (femur), a shin (tibia) and a foot (tarsus) of five small pieces with two claws. Ants run on three legs at a time, as a tripod, with the other three swinging forward, so they are always stable. The leg also has a comb, to clean the feelers.' });
    b.add(mv.part, limb(G, [hip, [s * 2.4, Y0 + 3.9, L.z + L.lean * 0.1], [s * L.out, Y0 + 2.0, L.z + L.lean * 0.5], [s * (L.out + 0.9), 0.0 + 0.7, L.z + L.lean]], 0.2, 0.09, { seg: 12, radial: 5 }), body);
    hips.push({ pivot: mv.pivot, s, L });
  }

  // Inside
  const br = b.part('brain', b.root, { label: 'Brain', info: 'A mass of about 250,000 nerve cells, not much bigger than a pinhead, in the head. In an ant colony of millions the ants together can build, farm, and fight, though each one follows simple rules and has little memory.' });
  b.add(br, ell(G, 0.7, 0.55, 0.65), b.std('#e8a0a8', { rough: 0.5, coat: 0.3, name: 'brain' }), { p: [0, Y0 + 3.9, 8.6] });
  const jm = b.part('jaw_muscles', b.root, { label: 'Jaw muscles', info: 'The big muscles that fill most of the head and work the jaws. They are attached to a bony plate inside, and make the bite very fast: some trap-jaw ants can shut their jaws at over 100 km/h.' });
  for (const s of [-1, 1]) b.add(jm, ell(G, 0.45, 0.65, 0.95), b.std('#c04a52', { rough: 0.45, coat: 0.3, name: 'muscle' }), { p: [s * 0.62, Y0 + 3.0, 8.5] });
  const cr = b.part('social_stomach', b.root, { label: 'Social stomach (crop)', info: 'A stretchy bag in the abdomen that stores liquid food. A forager brings food home in it, and passes a drop by mouth to a nest-mate, a habit called trophallaxis. The second stomach behind digests food for the ant itself, so what is in the crop is shared with the colony.' });
  b.add(cr, ell(G, 1.2, 1.1, 1.7), b.std('#e8c060', { alpha: 0.7, rough: 0.2, coat: 0.6, name: 'crop' }), { p: [0, Y0 + 2.8, -1.6] });
  const ag = b.part('acid_gland', b.root, { label: 'Acid gland', info: 'A gland that makes formic acid, a sharp-smelling liquid, and stores it in a bag. The ant bends her abdomen forward and sprays it at attackers and uses it to disinfect the nest. The acid is named from formica, Latin for ant.' });
  b.add(ag, ell(G, 0.6, 0.55, 0.9), b.std('#9ad070', { alpha: 0.75, rough: 0.2, coat: 0.5, name: 'acid' }), { p: [0, Y0 + 2.6, -3.6] });

  const walk = (idx, phase) => {
    const h = hips[idx];
    return { node: h.pivot, rotate: [0, 1, 2, 3, 4].map((i) => [i * 0.4, [0, 0.3 * Math.sin((i / 4) * Math.PI * 2 + phase), 0.15 * Math.max(0, Math.cos((i / 4) * Math.PI * 2 + phase)) * h.s]]) };
  };
  // A tripod gait: front-left, middle-right, hind-left against front-right, middle-left, hind-right.
  const phaseOf = (i) => { const sideIdx = Math.floor(i / 3); const k = i % 3; return (sideIdx + k) % 2 === 0 ? 0 : Math.PI; };
  b.clip('walk', hips.map((_, i) => walk(i, phaseOf(i))));
  b.clip('feelers', [{ node: ant.pivot, rotate: [[0, [0, 0, 0]], [0.5, [0.2, 0.25, 0]], [1, [0, 0, 0]], [1.5, [0.2, -0.25, 0]], [2, [0, 0, 0]]] }]);
  b.clip('bite', [{ node: jaw.pivot, rotate: [[0, [0, 0, 0]], [0.4, [0, 0.45, 0]], [0.8, [0, 0, 0]], [1.2, [0, 0.45, 0]], [1.6, [0, 0, 0]]] }]);
}

const shell = ['part_head', 'part_thorax', 'part_waist', 'part_gaster'];
export const actions = [
  { id: 'walk', label: 'Walk', description: 'The ant walks with a tripod gait: three legs touch the ground while the other three swing forward, and then they change over. It can run about 40 body lengths a second.', parts: ['part_left_front_leg', 'part_right_front_leg', 'part_left_middle_leg', 'part_right_middle_leg', 'part_left_hind_leg', 'part_right_hind_leg'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'feelers', label: 'Wave the feelers', description: 'The two elbowed antennae sweep from side to side as the ant smells and feels the ground and the air in front of it.', parts: ['part_antennae'], durationSec: 2, loop: true, reversible: true },
  { id: 'bite', label: 'Open and close the jaws', description: 'The two jaws open sideways and snap shut, as the ant bites or cuts or picks something up.', parts: ['part_mandibles'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the ant open', description: 'Cuts the head, thorax, waist and gaster in half to show the brain, the jaw muscles, the social stomach and the acid gland.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
