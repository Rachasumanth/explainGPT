import { ell, limb, envelope, streamBody, fin, mixc, smooth } from '../../animalkit.mjs';
import { displayStand } from '../../anatomy.mjs';

// A bottlenose dolphin seen from the side, one unit is a centimetre: 250 cm nose to fluke tip, on a stand. It faces +X. The skeleton
// has 30 vertebrae (a real one has about 60) and the sound rings are a picture of the clicks, not a measurement.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A bottlenose dolphin at true size on a stand: smooth grey skin, the forehead melon, the beak with teeth, a blowhole, flippers, a dorsal fin and tail flukes. Inside are a thick layer of blubber, lungs, a three-part stomach and a skeleton with the finger bones in the flipper. Swim it, send out clicks, cut it open.',
};

const L = 250;
const CY = 66;
const env = envelope([[0, 0], [0.01, 0.2], [0.07, 0.22], [0.1, 0.34], [0.15, 0.6], [0.24, 0.84], [0.38, 1.0], [0.5, 0.95], [0.64, 0.72], [0.78, 0.4], [0.9, 0.2], [1, 0.1]]);
const X = (t) => L / 2 - L * t;

export async function build(b) {
  const { G } = b;
  displayStand(b, { radius: 80, top: CY - 19, x: -10, color: '#2f3540', label: 'Stand', info: 'A base and a post that hold the dolphin up. A dolphin is held up by the sea, and has a thick layer of blubber that floats it.' });
  const skinM = b.std('#ffffff', { rough: 0.25, coat: 0.7, double: true, name: 'dolphin_skin' });
  const greyM = b.std('#6a7480', { rough: 0.3, coat: 0.6, double: true, name: 'dolphin_fin' });

  const skin = b.part('skin', b.root, { label: 'Skin', info: 'Smooth, rubbery skin with no hair, that is shed and replaced every two hours, so that no algae or barnacles can stick and the skin stays smooth. Dark grey on the back and pale below, as for a shark, so that the dolphin is hard to see from above and from below. A dolphin has no sweat glands and a skin with a thin outer layer, which is why it dries and cracks out of the water.' });
  b.add(skin, streamBody(G, { L, cy: CY, env, hh: 20, hw: 15, belly: 0.9, ns: 72, nr: 28, paint: (x, y, z, t, u) => mixc([0.82, 0.82, 0.8], mixc([0.46, 0.5, 0.56], [0.36, 0.4, 0.46], smooth(0.3, 1, u)), smooth(-0.3, 0.05, u)) }), skinM);

  const blub = b.part('blubber', b.root, { label: 'Blubber', info: 'A layer of fat, as much as 5 cm thick, under the skin, which can be 30 percent of the weight of the dolphin. It keeps the body at 36 degrees Celsius in cold water, stores energy and floats the animal. It is also what keeps it streamlined.' });
  b.add(blub, streamBody(G, { L: L * 0.97, cy: CY, env: (t) => env(t) * 0.88, hh: 20, hw: 15, belly: 0.9, ns: 48, nr: 20 }), b.std('#e8d078', { rough: 0.5, coat: 0.3, double: true, name: 'blubber' }));

  const melon = b.part('melon', b.root, { label: 'Melon', info: 'The round bulge of the forehead, a lump of special oily fat. It works as an acoustic lens, which focuses the clicks made deeper in the nose into a narrow beam in front of the dolphin, like a torch lens. Its shape can be changed to steer the beam.' });
  b.add(melon, ell(G, 12, 7.5, 8.5), b.std('#7a848e', { rough: 0.35, coat: 0.5, name: 'melon' }), { p: [X(0.1), CY + 3.2, 0] });
  const bl = b.part('blowhole', b.root, { label: 'Blowhole', info: 'The nose, moved to the top of the head, so that the dolphin can breathe by lifting only a small part of its head out of the water. A muscular flap closes it under water. A dolphin takes about a third of the air in the lungs with each breath, in a fifth of a second, a lot more than we do, and it breathes only when it chooses to, because it is a conscious breather.' });
  b.add(bl, G.at(G.torus(2.8, 0.55, 6, 20, Math.PI), { r: [-Math.PI / 2, 0, Math.PI / 2], p: [0, 0, 0] }), b.std('#1c2028', { rough: 0.5, name: 'blowhole' }), { p: [X(0.2), CY + 17.2, 0] });
  const ey = b.part('eyes', b.root, { label: 'Eyes', info: 'Small dark eyes at the side of the head, which see well above and below water, since the lens is almost round and the pupil closes to a slit in the bright air. The dolphin can look forward and back with each eye and sees over a wide angle. It weeps an oily fluid, which keeps the eye wet and clean.' });
  for (const s of [-1, 1]) b.add(ey, G.sphere(2.3, 14, 10), b.std('#14181c', { rough: 0.1, coat: 1, name: 'eye' }), { p: [X(0.175), CY + 3.5, s * 9.2] });

  const jaw = b.moving('lower_jaw', b.root, { at: [X(0.2), CY - 4.5, 0], label: 'Beak and teeth', info: 'The long narrow jaws, the rostrum, with 80 to 100 cone-shaped teeth, which are all alike. They are not for chewing: they grip a slippery fish, which is swallowed whole and head first. A dolphin\'s teeth do not get replaced. The tongue is thick, and the mouth always seems to smile because of the line of the jaw.' });
  const tg = [];
  for (let i = 0; i < 20; i++) for (const s of [-1, 1]) tg.push(G.cone(0.5, 2.2, 6).translate(X(0.03 + i * 0.0065), CY - 5.8 + 2.2 * i * 0.0, s * 2.2));
  b.add(jaw.part, G.merge(tg), b.std('#f2ecd8', { rough: 0.3, coat: 0.5, name: 'tooth' }), { p: [0, 0, 0] });
  b.add(jaw.part, limb(G, [[X(0.045), CY - 5.2, 0], [X(0.12), CY - 6.4, 0], [X(0.2), CY - 7.2, 0]], 2.4, 5.6, { seg: 10, radial: 12 }), b.std('#9aa2aa', { rough: 0.3, coat: 0.6, name: 'jaw' }));

  const dor = b.part('dorsal_fin', b.root, { label: 'Dorsal fin', info: 'A curved fin of tough fibre, with no bone. It acts like a keel and keeps the dolphin upright. It is also a heat exchanger, with arteries and veins close together, which cools the blood in warm water. The fin of each dolphin has its own marks and nicks, which scientists use to tell them apart.' });
  b.add(dor, G.at(fin(G, [[14, 0], [-1, 24], [-10, 25.5], [-3, 10], [-22, 0]], 2.2), { p: [X(0.46), CY + 18, 0] }), greyM);
  const fl = [];
  for (const s of [-1, 1]) {
    const px = X(0.25);
    const py = CY - 10;
    const mv = b.moving(s > 0 ? 'left_flipper' : 'right_flipper', b.root, { at: [px, py, s * 13], label: s > 0 ? 'Left flipper' : 'Right flipper', info: 'A paddle for steering and braking, not for swimming. Inside it are the same bones as in our arm and hand: an upper arm, two forearm bones and five fingers, hidden in the paddle. The dolphin\'s ancestors walked on land, and the flipper is their front leg. It has no nails, and the finger bones have extra joints.' });
    b.add(mv.part, G.at(fin(G, [[8, 0], [-4, -20], [-14, -22], [-12, -4], [-6, 2]], 2.4), { p: [px, py, s * 13], r: [s * 1.0, 0, 0] }), greyM);
    fl.push(mv.pivot);
  }
  const cx = X(0.93);
  const fluke = b.moving('flukes', b.root, { at: [cx, CY, 0], label: 'Tail flukes', info: 'The two lobes of the tail, flat and wide, drawn out sideways, with no bones in them, but only tough fibres. A dolphin\'s tail moves up and down, not from side to side as a fish\'s does, since the backbone of a mammal bends up and down, like a galloping horse. This stroke is the engine, and can drive the dolphin at 30 km/h.' });
  b.add(fluke.part, G.at(fin(G, [[4, 0], [-10, 38], [-18, 36], [-12, 4], [-14, 0], [-12, -4], [-18, -36], [-10, -38]], 2.0), { p: [cx, CY, 0], r: [Math.PI / 2, 0, 0] }), greyM);
  b.add(fluke.part, limb(G, [[cx + 12, CY, 0], [cx, CY, 0], [cx - 4, CY, 0]], 3.6, 3.4), skinM);

  // Echolocation clicks drawn as rings in front of the melon
  const ec = b.moving('echolocation', b.root, { at: [X(0.04), CY + 8, 0], label: 'Echolocation clicks', info: 'A dolphin makes clicks in the air passages of its nose, aims them with the melon, and listens to the echoes that come back through the fat of its lower jaw. The echo tells it the distance, size, shape and even what the inside of an object is made of, so it can find a fish in dark water, 100 m away. A dolphin can do this faster than any human sonar.' });
  for (let i = 0; i < 3; i++) b.add(ec.part, G.torus(8 + i * 4, 0.5, 5, 28, Math.PI * 1.2), b.std('#5ab8f0', { emissive: '#2a78b8', alpha: 0.7, rough: 0.3, double: true, name: 'ring' }), { p: [X(0.04) + 14 + i * 14, CY + 8, 0], r: [0, Math.PI / 2, Math.PI * 0.4] });
  b.place(ec.pivot, { p: [X(0.04), CY + 8, 0], s: [0.001, 0.001, 0.001] });

  // Inside
  const sk = b.part('skeleton', b.root, { label: 'Skeleton', info: 'A skeleton like that of other mammals, with a skull, spine, ribs and limb bones, but with no hind legs: just two small bones that are left of the hips. The neck bones are short and some are fused, so the head cannot turn much, in exchange for stability. The flipper contains the five finger bones.' });
  const vs = [];
  for (let i = 0; i < 30; i++) { const t = 0.2 + i * 0.0245; const e = Math.max(env(t), 0.2); vs.push(G.cyl(3.0 * e, 3.0 * e, 4.8, 8).rotateZ(Math.PI / 2).translate(X(t), CY + 4.0 * e, 0)); if (t > 0.5) vs.push(G.cone(0.6, 8 * e, 4).translate(X(t), CY + 4 * e + 5 * e + 2, 0)); }
  for (let i = 0; i < 10; i++) { const t = 0.27 + i * 0.022; const e = env(t); for (const s of [-1, 1]) vs.push(G.tube([[X(t), CY + 6 * e, s * 2], [X(t), CY + 1 * e, s * 12 * e], [X(t), CY - 13 * e, s * 7 * e]], 0.7, 12, 4)); }
  vs.push(G.at(G.rbox(22, 12, 14, 3), { p: [X(0.1) - 4, CY + 3, 0] }));
  vs.push(limb(G, [[X(0.045), CY - 1.2, 0], [X(0.09), CY - 1.6, 0], [X(0.14), CY - 1.8, 0]], 1.2, 2.2));
  b.add(sk, G.merge(vs), b.std('#d6cbb0', { rough: 0.6, coat: 0.15, name: 'bone' }));
  const lu = b.part('lungs', b.root, { label: 'Lungs', info: 'Two lungs, short and stiff, with strong walls and very elastic air sacs, so that they can empty almost completely at each breath. Deep dives squeeze the lungs flat, which keeps nitrogen from entering the blood and causing the bends. A dolphin can hold its breath for 10 minutes and dive to 300 m.' });
  b.add(lu, G.merge([1, -1].map((s) => ell(G, 22, 8, 7).translate(X(0.34), CY + 2, s * 7))), b.std('#e69aa0', { rough: 0.4, coat: 0.4, name: 'lung' }));
  const ht = b.part('heart', b.root, { label: 'Heart', info: 'A four-chambered heart, like ours, but proportionally bigger and with strong walls, at about 100 beats a minute at rest. When diving, the heart slows to 30 beats and blood is kept for the brain and the heart, and the muscle stores oxygen on a protein, myoglobin, which makes it dark.' });
  b.add(ht, ell(G, 6, 7, 5), b.std('#c8202a', { rough: 0.4, coat: 0.5, name: 'heart' }), { p: [X(0.3), CY - 7, 0] });
  const st = b.part('stomachs', b.root, { label: 'Stomach chambers', info: 'Three stomach chambers: the first, the forestomach, stores and grinds the whole fish with muscle, the second, the main stomach, has the acid and digests it, and the third passes it into the intestine. A dolphin eats 5 to 15 kg of fish a day.' });
  for (const [t, y, r] of [[0.46, -6.5, 6.5], [0.54, -6.0, 5.5], [0.6, -5.5, 4.2]]) b.add(st, ell(G, r * 1.4, r, r), b.std('#e0a0a0', { rough: 0.4, coat: 0.5, name: 'stomach' }), { p: [X(t), CY + y, 0] });

  b.clip('swim', [{ node: fluke.pivot, rotate: Array.from({ length: 9 }, (_, i) => [i * 0.25, [0, 0, Math.sin((i * Math.PI) / 2) * 0.35]]) }, ...fl.map((n, k) => ({ node: n, rotate: Array.from({ length: 9 }, (_, i) => [i * 0.25, [0, 0, (k ? 1 : -1) * 0.1 * Math.sin((i * Math.PI) / 2)]]) }))]);
  b.clip('clicks', [{ node: ec.pivot, scale: [[0, [0.2, 0.2, 0.2]], [0.4, [1, 1, 1]], [1.2, [1.3, 1.3, 1.3]], [1.6, [0.001, 0.001, 0.001]]], move: [[0, [0, 0, 0]], [1.6, [60, 0, 0]]] }]);
  b.clip('open', [{ node: jaw.pivot, rotate: [[0, [0, 0, 0]], [0.5, [0, 0, -0.35]], [1.1, [0, 0, -0.35]], [1.6, [0, 0, 0]]] }]);
}

const shell = ['part_skin', 'part_blubber', 'part_melon', 'part_dorsal_fin', 'part_left_flipper', 'part_right_flipper', 'part_lower_jaw'];
export const actions = [
  { id: 'swim', label: 'Swim', description: 'The tail flukes beat up and down, a movement of the whole rear body, with the flippers held out to steer. A bottlenose dolphin cruises at 10 km/h, with bursts to 35 km/h.', parts: ['part_flukes', 'part_left_flipper', 'part_right_flipper'], durationSec: 2, loop: true, reversible: true },
  { id: 'clicks', label: 'Send out clicks', description: 'Rings of sound spread out in front of the melon, and fade, as the dolphin sends a click beam to hunt. It makes up to 1,000 clicks a second.', parts: ['part_echolocation', 'part_melon'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'open', label: 'Open the beak', description: 'The lower jaw drops, to show the rows of cone-shaped teeth, and closes again.', parts: ['part_lower_jaw'], durationSec: 1.6, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cut the dolphin open', description: 'Cuts away the skin and the blubber of one side to show the skeleton, lungs, heart and three-part stomach.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
