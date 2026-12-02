import { displayStand } from '../../anatomy.mjs';
import { ell, limb, radial, wingFan, mixc, hexRGB } from '../../animalkit.mjs';

// A honey bee worker at true size, one unit is a millimetre: 12 mm long with a wingspan of 24 mm. It faces +Z. The wings are
// drawn spread, thin fans, with the forewing and the smaller hindwing, which hook together in flight, drawn as one sheet each side.
export const meta = {
  grade: '3-5',
  unit: 0.001,
  description: 'A honey bee worker at true size on a stand: fuzzy gold thorax, striped abdomen, big compound eyes, feelers, a tongue, two pairs of clear wings, six legs with a pollen basket on the hind pair, and inside, the honey stomach, venom sac and stinger. Beat the wings, wag the dance, sting, cut it open.',
};

const CY = 26;
const DEG = Math.PI / 180;
const FORE = radial([[-84, 3], [-66, 8], [-46, 11.4], [-26, 10], [-8, 6], [4, 2]]);
const HIND = radial([[-78, 2], [-60, 6], [-44, 8], [-26, 6.8], [-8, 3], [2, 1.5]]);
const membrane = (R, veins) => (rho, th) => {
  let near = 9;
  for (const v of veins) near = Math.min(near, Math.abs(Math.sin(th - v * DEG)) * rho * R(th));
  if (rho > 0.97 || near < 0.12) return hexRGB('#6a5a38');
  return mixc(hexRGB('#c8d4dc'), hexRGB('#b0bcc8'), rho);
};

export async function build(b) {
  const { G } = b;
  displayStand(b, { radius: 22, top: CY - 5, z: -1, label: 'Stand', info: 'A base and a post under the body that hold the bee at the height of a flower.' });
  const fuzz = b.std('#d29a20', { rough: 0.95, name: 'fuzz' });
  const dark = b.std('#2a2018', { rough: 0.6, coat: 0.2, name: 'bee_dark' });
  const gold = b.std('#e0a82a', { rough: 0.55, coat: 0.3, name: 'bee_gold' });

  const head = b.part('head', b.root, { label: 'Head', info: 'A triangular head with the eyes, feelers and mouth. The mouthparts do two jobs: a pair of jaws, the mandibles, chew wax and pollen, and a hairy tongue sucks nectar. The brain is only about a cubic millimetre but it can learn colours and shapes and remember where a flower is.' });
  b.add(head, ell(G, 2.0, 2.2, 1.9), dark, { p: [0, CY, 7.4] });
  b.add(head, ell(G, 1.0, 0.7, 0.9), gold, { p: [0, CY - 1.4, 8.9] });
  const eyes = b.part('compound_eyes', b.root, { label: 'Compound eyes and ocelli', info: 'Two big eyes of about 6,900 lenses each, which see ultraviolet and flicker, but not red. The three small simple eyes, the ocelli, on top of the head sense the level of light, and help in flight. The bee sees the pattern of polarized light in the sky and finds the way from the Sun even on a cloudy day.' });
  for (const s of [-1, 1]) b.add(eyes, G.blob(1.0, { seed: 5, amp: 0.02, ws: 16, hs: 12, squash: [0.85, 1.35, 1.0] }), b.std('#4a3a24', { rough: 0.15, coat: 0.9, name: 'eye' }), { p: [s * 1.7, CY + 0.2, 7.7] });
  b.add(eyes, G.merge([[-0.55, 2.0, 8.2], [0.55, 2.0, 8.2], [0, 2.3, 8.6]].map(([x, y, z]) => G.sphere(0.24, 8, 6).translate(x, y, z))), b.std('#c8b878', { rough: 0.2, coat: 0.6, name: 'ocellus' }), { p: [0, CY, 0] });
  const ant = b.part('antennae', b.root, { label: 'Antennae', info: 'Two elbowed feelers of 10 sections (12 in the males). They smell with thousands of pits and detect touch, wind and the shape of the comb in the dark hive. Bees pass news to each other by tapping antennae, and smell the scent of their own hive to stop strangers entering.' });
  for (const s of [-1, 1]) b.add(ant, limb(G, [[s * 0.6, CY + 1.4, 8.5], [s * 1.2, CY + 2.6, 11], [s * 2.8, CY + 3.4, 13.6], [s * 4.2, CY + 2.6, 14.8]], 0.2, 0.15, { seg: 12 }), dark);
  const mouth = b.moving('mandibles', b.root, { at: [0, CY - 1.4, 8.9], label: 'Mandibles and tongue', info: 'The jaws, which open sideways, and the long hairy tongue between them. The jaws shape wax, carry dead bees out, and bite. The tongue (proboscis), 6 mm long, is held folded up and slides out to lap nectar, which is taken to the honey stomach.' });
  for (const s of [-1, 1]) b.add(mouth.part, limb(G, [[s * 0.6, CY - 1.4, 9.0], [s * 0.7, CY - 1.9, 9.9], [s * 0.2, CY - 2.0, 10.6]], 0.3, 0.12), b.std('#8a5a20', { rough: 0.5, name: 'mandible' }));
  b.add(mouth.part, limb(G, [[0, CY - 1.8, 9], [0, CY - 3.0, 10.2], [0, CY - 4.2, 11.4]], 0.18, 0.1), b.std('#a87a30', { rough: 0.7, name: 'tongue' }));

  const th = b.part('thorax', b.root, { label: 'Thorax', info: 'The middle part, where wings and legs are attached and where the flight muscles are. It is covered in branched hairs that hold static charge, so pollen jumps from a flower onto the bee, and the hairs keep the flight muscles warm: they must be above 30 degrees Celsius for the bee to fly.' });
  b.add(th, ell(G, 2.6, 2.5, 2.7, { amp: 0.03 }), fuzz, { p: [0, CY, 3.6] });
  b.add(th, ell(G, 2.0, 0.45, 0.9), b.std('#3a2a18', { rough: 0.9, name: 'scutum' }), { p: [0, CY + 2.2, 3.4] });
  const wa = b.moving('waist', b.root, { at: [0, CY, 1.0], label: 'Waist (petiole)', info: 'A narrow waist that joins the thorax to the abdomen and lets the abdomen swing about to sting and to waggle. The wasp waist is the mark of bees, wasps and ants.' });
  b.add(wa.part, ell(G, 0.7, 0.7, 0.8), dark, { p: [0, CY - 0.2, 1.0] });

  const abp = b.moving('abdomen', b.root, { at: [0, CY - 0.2, 0.6], label: 'Abdomen', info: 'The hind part, with six visible segments marked with stripes of brown and gold hairs. Wax scales are made from glands on the underside and they breathe through holes called spiracles along its sides. The abdomen holds the honey stomach, the gut, and the sting.' });
  const abg = ell(G, 2.4, 2.3, 4.6, { amp: 0.0, ws: 22, hs: 16 });
  G.paint(abg, (x, y, z) => { const k = Math.sin(z * 2.0 + 0.8) > 0.1 ? [0.88, 0.62, 0.14] : [0.2, 0.14, 0.1]; return z < -2.8 ? [0.18, 0.12, 0.09] : k; });
  b.add(abp.part, abg, b.std('#ffffff', { rough: 0.7, coat: 0.2, name: 'abdomen' }), { p: [0, CY - 0.4, -3.8] });
  const sting = b.moving('stinger', b.root, { at: [0, CY - 0.6, -8.2], label: 'Stinger', info: 'A sharp tube with barbs, joined to the venom sac. It is made from the egg-laying tube of the female ancestors of the bee, so only females can sting. A worker\'s sting stays in the skin of a mammal with a barb, and tears out part of her body, so she dies. She can sting insects without dying.' });
  b.add(sting.part, G.cone(0.28, 2.4, 8).rotateX(-Math.PI / 2).translate(0, CY - 0.6, -9.2), b.std('#5a3a18', { rough: 0.35, coat: 0.5, name: 'stinger' }));
  b.place(sting.pivot, { p: [0, CY - 0.6, -8.2], s: [1, 1, 0.5] });

  const mkWings = (id, label, info, side) => {
    const mv = b.moving(id, b.root, { at: [side * 1.8, CY + 2.0, 4.0], label, info });
    const f = wingFan(G, { base: [side * 1.8, 4.0], th0: -84 * DEG, th1: 4 * DEG, R: FORE, side, colorAt: membrane(FORE, [-70, -52, -34, -16]), nu: 36, nv: 12 });
    f.translate(0, CY + 2.0, 0);
    const h = wingFan(G, { base: [side * 1.8, 2.6], th0: -78 * DEG, th1: 2 * DEG, R: HIND, side, colorAt: membrane(HIND, [-62, -44, -26]), nu: 28, nv: 10 });
    h.translate(0, CY + 2.0 - 0.05, 0);
    const mat = b.std('#ffffff', { rough: 0.2, alpha: 0.5, double: true, name: 'bee_wing' });
    b.add(mv.part, f, mat);
    b.add(mv.part, h, mat);
    return mv;
  };
  const wR = mkWings('right_wings', 'Right wings', 'The forewing and the smaller hindwing on the right. A row of tiny hooks on the front edge of the hindwing, the hamuli, catches on a fold on the back of the forewing so that the two beat as one. The wings beat 230 times a second, which makes the hum, and carry a bee at 25 km/h.', 1);
  const wL = mkWings('left_wings', 'Left wings', 'The same pair on the left. The wing beat is so fast that it traces a small figure of eight in the air, which twists the wing as it swings and gives lift on both the up and down strokes.', -1);

  const legsOf = (side) => {
    const out = [];
    for (const [z, k] of [[5.0, 0], [3.6, 1], [2.2, 2]]) {
      const out0 = 0.9 + k * 0.5;
      out.push([[side * 1.4, CY - 1.9, z], [side * (2.4 + k * 0.5), CY - 3.4, z + 0.4 - k * 0.8], [side * (3.4 + k * 1.2), CY - 5.2 - k * 0.4, z - 0.4 - k * 1.6], [side * (3.6 + k * 1.4), CY - 8.2, z - 0.6 - k * 2.0]]);
      void out0;
    }
    return out;
  };
  const lg = b.part('legs', b.root, { label: 'Legs', info: 'Six legs in three pairs. The front pair has a notch to clean the feelers, the middle pair collects pollen from the body, and the hind pair carries it. Each ends in two claws and a sticky pad, so the bee can walk on glass or on the ceiling.' });
  for (const s of [-1, 1]) for (const pts of legsOf(s)) b.add(lg, limb(G, pts, 0.28, 0.14), dark);
  const pb = b.part('pollen_baskets', b.root, { label: 'Pollen baskets', info: 'A smooth hollow edged with stiff hairs on the hind legs, called the corbicula. The bee packs pollen, mixed with nectar, into it, and carries a load of up to a third of its own weight. Pollen is the protein food for the larvae. The colour of the pellets shows which flower it came from.' });
  for (const s of [-1, 1]) {
    b.add(pb, ell(G, 0.55, 1.55, 0.9), b.std('#e8a020', { rough: 0.85, name: 'pollen' }), { p: [s * 3.9, CY - 6.4, -0.4], r: [0, 0, s * 0.1] });
    b.add(pb, ell(G, 0.6, 1.8, 1.0), b.std('#6a4a20', { rough: 0.8, alpha: 0.7, name: 'basket' }), { p: [s * 3.9, CY - 6.4, -0.4], r: [0, 0, s * 0.1] });
  }

  // Inside
  const mu = b.part('flight_muscles', b.root, { label: 'Flight muscles', info: 'Large muscles inside the thorax, squeezing it up and down and front to back, which makes the wings beat. They are fed by a stream of air tubes and their cells are rich in mitochondria. The muscle can twitch much quicker than the nerve can order it, with a stretch reflex, called asynchronous.' });
  b.add(mu, ell(G, 1.5, 1.4, 1.5), b.std('#c04a52', { rough: 0.45, coat: 0.3, name: 'muscle' }), { p: [0, CY + 0.8, 3.4] });
  b.add(mu, ell(G, 0.9, 0.9, 1.9), b.std('#a8383e', { rough: 0.45, coat: 0.3, name: 'muscle' }), { p: [0, CY - 0.6, 3.8] });
  const hs = b.part('honey_stomach', b.root, { label: 'Honey stomach', info: 'A stretchy bag, the crop, that holds up to 70 mg of nectar, nearly her own weight. A worker brings it home in the crop and passes it by mouth to another bee in the hive, who adds enzymes, and fans it dry as honey. A valve keeps food for the bee herself from joining it.' });
  b.add(hs, ell(G, 1.7, 1.6, 2.6), b.std('#f0c040', { alpha: 0.7, rough: 0.2, coat: 0.6, name: 'honey' }), { p: [0, CY - 0.3, -2.6] });
  const vs = b.part('venom_sac', b.root, { label: 'Venom sac', info: 'A small bag at the base of the stinger that holds the venom, mostly a protein called melittin, which hurts, and which swells the skin. A worker has about 0.15 mg of it. The pain is the warning, and the hive also smells of an alarm scent given off from near the stinger, which calls other bees.' });
  b.add(vs, limb(G, [[0, CY + 0.4, -5.2], [0, CY - 0.1, -6.8], [0, CY - 0.5, -8.0]], 0.5, 0.3), b.std('#c0d8a0', { alpha: 0.8, rough: 0.2, coat: 0.5, name: 'venom' }));
  const ht = b.part('heart', b.root, { label: 'Heart', info: 'A tube that runs along the back, with five chambers and openings in the sides. It pushes pale blood forwards, to the head, from where it flows back through the body. The blood carries food and wastes, and does not carry oxygen: the air tubes (tracheae) take the air straight to the tissue.' });
  b.add(ht, limb(G, [[0, CY + 2.0, -1], [0, CY + 1.9, -4.6], [0, CY + 1.7, -7.8]], 0.3, 0.22, { seg: 10 }), b.std('#d0a0a8', { rough: 0.4, coat: 0.3, name: 'heart' }));

  const flap = (side) => Array.from({ length: 9 }, (_, i) => [i * 0.025, [0, 0, side * (0.1 + 0.55 * Math.sin((i / 8) * Math.PI * 2))]]);
  b.clip('flap', [{ node: wR.pivot, rotate: flap(1) }, { node: wL.pivot, rotate: flap(-1) }]);
  b.clip('waggle', [{ node: abp.pivot, rotate: Array.from({ length: 9 }, (_, i) => [i * 0.04, [0, 0.35 * Math.sin((i / 8) * Math.PI * 2), 0]]) }]);
  b.clip('sting', [{ node: sting.pivot, scale: [[0, [1, 1, 0.5]], [0.4, [1, 1, 1.9]], [1.2, [1, 1, 1.9]], [2, [1, 1, 0.5]]] }]);
  b.clip('chew', [{ node: mouth.pivot, rotate: [[0, [0, 0, 0]], [0.3, [0, 0.3, 0]], [0.6, [0, 0, 0]], [0.9, [0, 0.3, 0]], [1.2, [0, 0, 0]]] }]);
  void wa;
}

const shell = ['part_thorax', 'part_abdomen', 'part_head', 'part_waist'];
export const actions = [
  { id: 'flap', label: 'Beat the wings', description: 'Both pairs of wings beat up and down together very fast. The real rate is 230 beats a second, so this is a slow-motion picture.', parts: ['part_right_wings', 'part_left_wings'], durationSec: 0.2, loop: true, reversible: true },
  { id: 'waggle', label: 'Waggle dance', description: 'The abdomen swings from side to side, as the bee does in the waggle run of its dance in the hive. The direction of the run tells the other bees the direction of food compared to the Sun, and the length of the run tells how far it is.', parts: ['part_abdomen'], durationSec: 0.32, loop: true, reversible: true },
  { id: 'sting', label: 'Sting', description: 'The stinger slides out of the end of the abdomen, and goes back. It has barbs, so in the skin of a mammal it stays in place.', parts: ['part_stinger', 'part_venom_sac'], durationSec: 2, loop: false, reversible: true },
  { id: 'chew', label: 'Chew', description: 'The jaws open and close sideways, as the bee shapes wax or bites.', parts: ['part_mandibles'], durationSec: 1.2, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the bee open', description: 'Cuts the head, thorax and abdomen in half to show the flight muscles, the honey stomach, the heart and the venom sac inside.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
