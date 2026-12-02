import { displayStand } from '../../anatomy.mjs';
import { ell, limb, radial, wingFan, mixc, hexRGB, smooth } from '../../animalkit.mjs';

// An adult monarch butterfly at true size, one unit is a millimetre: wingspan about 100 mm, body 38 mm. It faces +Z, and the
// wings are drawn as thin fans in a V. Wings are two layers of membrane covered with scales, drawn as a single sheet.
export const meta = {
  grade: '3-5',
  unit: 0.001,
  description: 'A monarch butterfly at true size on a stand: four orange wings with black veins and white-spotted margins, a head with compound eyes, feelers and a coiled tongue, a thorax with six legs and the flight muscles, and a long abdomen. Flap the wings, uncurl the tongue, cut the body open.',
};

const CY = 40;
const DEG = Math.PI / 180;
const FORE_R = radial([[-40, 22], [-20, 36], [0, 44], [30, 49], [58, 52], [78, 44], [96, 24]]);
const HIND_R = radial([[-115, 12], [-92, 22], [-62, 33], [-30, 38], [0, 34], [20, 20]]);
const VEINS_F = [-15, 5, 22, 40, 58, 74].map((d) => d * DEG);
const VEINS_H = [-95, -72, -50, -28, -8].map((d) => d * DEG);

const wingColour = (R, veins, apex) => (rho, th) => {
  const r = rho * R(th);
  let nearest = 9;
  for (const v of veins) nearest = Math.min(nearest, Math.abs(Math.sin(th - v)) * r);
  const base = mixc(hexRGB('#e06a14'), hexRGB('#f08a24'), smooth(0.1, 0.8, rho));
  if (rho > 0.9) { const spot = Math.sin(th * 24) > 0.55 && rho > 0.925 && rho < 0.975; return spot ? hexRGB('#ece6d6') : hexRGB('#1e1a18'); }
  if (nearest < 0.5 * (0.5 + rho) && rho > 0.05) return hexRGB('#241c18');
  if (rho > 0.78) return mixc(base, hexRGB('#241c18'), smooth(0.78, 0.9, rho));
  if (apex && th > 55 * DEG && rho > 0.62) return Math.sin(th * 40 + rho * 9) > 0.7 ? hexRGB('#e8a040') : hexRGB('#241c18');
  if (rho < 0.12) return hexRGB('#3a2a20');
  return base;
};

export async function build(b) {
  const { G } = b;
  displayStand(b, { radius: 34, top: CY - 5, z: 4, color: '#2f3540', label: 'Stand', info: 'A base and a post under the body that hold the butterfly at the height of a flower.' });
  const dark = b.std('#2a2220', { rough: 0.7, name: 'body_dark' });
  const fur = b.std('#1e1a18', { rough: 0.85, name: 'hair' });

  const head = b.part('head', b.root, { label: 'Head', info: 'The head carries the eyes, the feelers and the mouth. It is black with white spots, a warning that monarchs taste bad. Butterflies have no jaws that bite: they only drink.' });
  b.add(head, ell(G, 2.7, 2.6, 2.6), dark, { p: [0, CY, 20.2] });
  b.add(head, G.merge([[-1.6, 1.3, 22.2], [1.6, 1.3, 22.2], [-2.5, 0.2, 21.6], [2.5, 0.2, 21.6], [0, -1.6, 22.4]].map(([x, y, z]) => G.sphere(0.45, 6, 4).translate(x, y, z))), b.std('#ece6d6', { rough: 0.7, name: 'spot' }), { p: [0, CY, 0] });
  const eyes = b.part('compound_eyes', b.root, { label: 'Compound eyes', info: 'Two big eyes, each made of about 12,000 tiny lenses, called ommatidia. Each lens sees one dot of the picture, so the butterfly sees a coarse mosaic, but it sees very quick movement and also ultraviolet light, which we cannot. It cannot see red well.' });
  for (const s of [-1, 1]) b.add(eyes, G.blob(1.55, { seed: 3, amp: 0.02, ws: 18, hs: 12 }), b.std('#1a2820', { rough: 0.15, coat: 0.9, name: 'eye' }), { p: [s * 2.1, CY + 0.7, 21.2], s: [0.85, 1.05, 1] });
  const ant = b.part('antennae', b.root, { label: 'Antennae', info: 'Two long feelers with a club at the tip. They smell, which is how the butterfly finds food and mates, and they feel the air and keep balance in flight. A monarch also uses them with its internal clock to steer by the Sun on its 4,000 km journey to Mexico.' });
  for (const s of [-1, 1]) {
    b.add(ant, limb(G, [[s * 0.9, CY + 2.3, 22.3], [s * 4.2, CY + 9, 29], [s * 8.5, CY + 15, 35.5]], 0.18, 0.12), dark);
    b.add(ant, ell(G, 0.55, 0.55, 1.5), dark, { p: [s * 9.2, CY + 15.9, 36.6], r: [-0.8, s * -0.3, 0] });
  }
  const pr = b.moving('proboscis_coiled', b.root, { at: [0, CY - 1.5, 22.6], label: 'Proboscis (coiled)', info: 'The tongue: a hollow tube made of two halves zipped together, 15 to 20 mm long, which is curled up like a watch spring. To feed, blood pressure straightens it, and the butterfly sucks nectar up it like a straw. It also drinks water and fruit juice.' });
  const coil = [];
  for (let i = 0; i <= 40; i++) { const a = i * 0.5; const r = 1.8 - i * 0.032; coil.push([Math.cos(a) * r, CY - 1.5 + Math.sin(a) * r * 0.25 - 1.6, 22.6 + Math.sin(a) * r * 0.2 + 0.4]); }
  const coilG = G.tube(coil.map(([x, y, z]) => [x * 0.5, y, z + x * 0.0]), 0.2, 60, 5);
  b.add(pr.part, coilG, b.std('#6a4a30', { rough: 0.5, name: 'proboscis' }));
  const ext = b.moving('proboscis', b.root, { at: [0, CY - 1.5, 22.6], label: 'Proboscis (straight)', info: 'The tongue straightened out to sip nectar. It is about 17 mm long on a monarch.' });
  b.add(ext.part, limb(G, [[0, CY - 1.5, 22.6], [0, CY - 5, 31], [0, CY - 9, 38]], 0.28, 0.16, { seg: 8 }), b.std('#6a4a30', { rough: 0.5, name: 'proboscis' }));
  b.place(ext.pivot, { p: [0, CY - 1.5, 22.6], s: 0.001 });

  const th = b.part('thorax', b.root, { label: 'Thorax', info: 'The middle part of the body, where all the moving parts are fixed: four wings above and six legs below. It is full of muscle and is covered with fine hairs that keep the butterfly warm. The wings are worked by muscles that push the thorax in and out, not by muscles at the wings themselves.' });
  b.add(th, ell(G, 3.9, 3.7, 6.6, { amp: 0.04 }), fur, { p: [0, CY, 11.5] });
  b.add(th, G.merge([[-2.6, 3.0, 10], [2.6, 3.0, 10], [-2.9, 2.2, 14], [2.9, 2.2, 14], [0, 3.4, 12]].map(([x, y, z]) => G.sphere(0.55, 6, 4).translate(x, y, z))), b.std('#ece6d6', { rough: 0.7, name: 'spot' }), { p: [0, CY, 0] });
  const ab = b.part('abdomen', b.root, { label: 'Abdomen', info: 'The long hind part of the body, in ten segments. It holds the gut, the heart, the breathing tubes and the organs for making eggs or sperm. Butterflies breathe through small holes along the sides, called spiracles. A female lays her eggs one at a time on milkweed.' });
  const abg = ell(G, 2.3, 2.2, 14, { amp: 0.0, ws: 22, hs: 16 });
  G.paint(abg, (x, y, z) => (Math.sin(z * 1.25) > 0.78 ? [0.78, 0.74, 0.66] : [0.17, 0.14, 0.13]));
  b.add(ab, abg, b.std('#ffffff', { rough: 0.7, name: 'abdomen' }), { p: [0, CY - 0.4, -5.2] });

  const lg = b.part('legs', b.root, { label: 'Legs', info: 'Six legs, as in every insect, each in five parts. The front pair of a monarch is tiny and held folded up under the head, so a monarch walks on four legs. Its feet have taste sensors, so it can taste a leaf by standing on it, which is how a female chooses where to lay her eggs.' });
  for (const s of [-1, 1]) for (const [z, out] of [[15, 0.2], [11, 0.8], [7.5, 0.9]]) b.add(lg, limb(G, [[s * 1.8, CY - 2.8, z], [s * (3 + out * 4), CY - 6.4, z - 0.8], [s * (3.2 + out * 6), CY - 11, z - 2.5]], 0.34, 0.14), dark);

  const wf = (id, label, info, side, hinge) => {
    const mv = b.moving(id, b.root, { at: [side * 2.6, CY + 1.4, hinge], label, info });
    return mv;
  };
  const fR = wf('right_forewing', 'Right forewing', 'The big front wing. It is orange with black veins, which are hollow tubes that carry blood to the wing, and brace it, and its black edge is dotted with white. The forewings do most of the pushing in flight. Monarchs can glide for long distances on warm air, saving energy on their 4,000 km journey.', 1, 11);
  const fL = wf('left_forewing', 'Left forewing', 'The matching front wing on the left. Both sides flap at the same time and the same speed, about 10 times a second, which is slow for an insect.', -1, 11);
  const hR = wf('right_hindwing', 'Right hindwing', 'The smaller rear wing. It is overlapped by the forewing, and they hook together in flight so the two work as one. Male monarchs have a black spot of scent scales on it that females do not have.', 1, 7.5);
  const hL = wf('left_hindwing', 'Left hindwing', 'The matching rear wing on the left. Its scales are like roof tiles, in overlapping rows, and give the colour: they are made of chitin and pigment. Rub them and they come off as dust.', -1, 7.5);
  const mkw = (mv, side, base, R, th0, th1, veins, apex) => {
    const g = wingFan(G, { base: [side * 2.6, base], th0, th1, R, side, colorAt: wingColour(R, veins, apex), lift: 0, nu: 44, nv: 14 });
    g.translate(0, CY, 0);
    b.add(mv.part, g, b.std('#ffffff', { rough: 0.6, double: true, name: 'wing' }));
  };
  mkw(fR, 1, 11, FORE_R, -40 * DEG, 96 * DEG, VEINS_F, true);
  mkw(fL, -1, 11, FORE_R, -40 * DEG, 96 * DEG, VEINS_F, true);
  mkw(hR, 1, 7.5, HIND_R, -115 * DEG, 20 * DEG, VEINS_H, false);
  mkw(hL, -1, 7.5, HIND_R, -115 * DEG, 20 * DEG, VEINS_H, false);

  // Inside: flight muscles, heart tube, gut and nerve cord.
  const mu = b.part('flight_muscles', b.root, { label: 'Flight muscles', info: 'Two big sets of muscle in the thorax, one running from top to bottom and one front to back. They do not pull on the wings: they squeeze the thorax in and out, and the wings, which are hinged on the thorax, go up and down. They take up almost all of the room in the thorax.' });
  for (const s of [-1, 1]) b.add(mu, ell(G, 1.4, 2.6, 4.3), b.std('#c04a52', { rough: 0.45, coat: 0.3, name: 'muscle' }), { p: [s * 1.5, CY + 0.2, 11.2] });
  b.add(mu, ell(G, 1.0, 1.0, 4.8), b.std('#a8383e', { rough: 0.45, coat: 0.3, name: 'muscle' }), { p: [0, CY + 1.6, 11.2] });
  const ht = b.part('heart_tube', b.root, { label: 'Heart (dorsal vessel)', info: 'A long tube along the back that is the heart and the main artery in one. It pumps pale, clear-green blood, hemolymph, forwards, and it flows back through the body cavity, not in vessels. Blood does not carry oxygen in insects, as the air tubes do that.' });
  b.add(ht, limb(G, [[0, CY + 1.6, 6], [0, CY + 1.7, -6], [0, CY + 1.5, -16]], 0.5, 0.35, { seg: 14, radial: 8 }), b.std('#d0a0a8', { rough: 0.5, coat: 0.3, name: 'heart' }));
  const gut = b.part('gut', b.root, { label: 'Gut', info: 'The food tube. Sugary nectar goes through the long gullet into a crop, a store, and on into the stomach, where it is digested and absorbed. A monarch drinks about its own weight of nectar each day to fuel its flight, and stores fat to survive the winter.' });
  b.add(gut, limb(G, [[0, CY - 1, 20], [0, CY - 0.6, 12], [0.8, CY - 0.4, 2], [-0.8, CY - 0.6, -6], [0.6, CY - 0.6, -12], [0, CY - 0.8, -17]], 0.7, 0.5, { seg: 24, radial: 8 }), b.std('#d6b678', { rough: 0.45, coat: 0.3, name: 'gut' }));
  const nc = b.part('nerve_cord', b.root, { label: 'Nerve cord', info: 'A double cord of nerves along the belly, with a swelling, a ganglion, in each segment, that controls that part of the body. The brain is a small ball of nerve cells in the head. A butterfly can still move its legs and wings for a while after losing its head.' });
  b.add(nc, limb(G, [[0, CY - 2.2, 20], [0, CY - 2.4, 5], [0, CY - 2.0, -16]], 0.25, 0.2, { seg: 14, radial: 6 }), b.std('#f0e0a0', { rough: 0.5, name: 'nerve' }));
  b.add(nc, G.merge([20, 14, 9, 2, -4, -10, -15].map((z) => G.sphere(0.55, 8, 6).translate(0, -2.3, z))), b.std('#f0e0a0', { rough: 0.5, name: 'nerve' }), { p: [0, CY, 0] });

  const flap = (side, delay) => Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI * 2; return [i * 0.1, [0, 0, side * (0.2 + 0.7 * Math.sin(t - delay))]]; });
  b.clip('flap', [
    { node: fR.pivot, rotate: flap(1, 0) }, { node: fL.pivot, rotate: flap(-1, 0) },
    { node: hR.pivot, rotate: flap(1, 0.5) }, { node: hL.pivot, rotate: flap(-1, 0.5) },
  ]);
  b.clip('feed', [
    { node: pr.pivot, scale: [[0, [1, 1, 1]], [0.8, [0.001, 0.001, 0.001]]] },
    { node: ext.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] },
  ]);
}

const shell = ['part_thorax', 'part_abdomen', 'part_head', 'part_legs'];
export const actions = [
  { id: 'flap', label: 'Flap the wings', description: 'The four wings beat up and down together, the hindwings a little after the forewings. A monarch beats its wings only about 10 times a second, so it flies in a bobbing, gliding way.', parts: ['part_right_forewing', 'part_left_forewing', 'part_right_hindwing', 'part_left_hindwing'], durationSec: 0.8, loop: true, reversible: true },
  { id: 'feed', label: 'Uncurl the tongue', description: 'The coiled tongue straightens out into a straw, the way a butterfly reaches into a flower for nectar. Play it backwards to curl it up again.', parts: ['part_proboscis_coiled', 'part_proboscis'], durationSec: 0.8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the body open', description: 'Cuts the head, thorax and abdomen in half to show the flight muscles, the heart tube, the gut and the nerve cord inside.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
