import { mandibleGeo, skullGeos, teethGeo } from '../../bones.mjs';
import { displayStand } from '../../anatomy.mjs';

// The adult human skull, one unit is a centimetre (cranium 19 cm front to back, 14 wide). Faces +Z. Skull bone is drawn as
// two solid pieces (cranium, face) with the lower jaw hinged on its own. The sinuses and the brain are inside, for the cutaway.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A human skull on a stand with the cranium, facial bones, hinged lower jaw, teeth, eye sockets, nose opening and the sutures where the plates join. Inside are the brain and the air-filled sinuses. Open the jaw, cut the skull in half.',
};

const HEAD = [0, 16, 0];
const A = 6.9;
const Bv = 6.2;
const C = 8.4;

export async function build(b) {
  const { G } = b;
  const bone = b.std('#cfc0a0', { rough: 0.8, name: 'bone' });
  const dark = b.std('#2a2420', { rough: 0.9, name: 'socket' });
  const teethM = b.std('#f7f2e4', { rough: 0.5, name: 'teeth' });
  displayStand(b, { radius: 10, top: 6.2, label: 'Stand', info: 'A base and a post that hold the skull at the height of a head.' });
  const { cranium, face } = skullGeos(G);

  const cr = b.part('cranium', b.root, { label: 'Cranium', info: 'The domed case of the skull, made of eight bones: the frontal at the front, two parietals on top, two temporals at the sides, the occipital at the back, and the sphenoid and ethmoid at the base. It is made of two thin layers of hard bone with spongy bone between, and protects the brain.' });
  b.add(cr, cranium, b.std('#cfc0a0', { rough: 0.8, double: true, name: 'bone_2s' }), { p: HEAD });
  const fc = b.part('facial_bones', b.root, { label: 'Facial bones', info: 'Fourteen bones that make the face: the two cheekbones (zygomatic), the upper jaw (maxilla), the nasal bones that form the bridge of the nose, and smaller ones. They hold the teeth, form the eye sockets and give the face its shape.' });
  b.add(fc, face, bone, { p: HEAD });

  const eyes = b.part('eye_sockets', b.root, { label: 'Eye sockets (orbits)', info: 'Two deep bony cups, made from seven bones, that hold the eyeballs, the muscles that move them and the optic nerve. The bone is thick round the rim to take a blow. The nerve goes to the brain through a small hole at the back of each socket.' });
  for (const s of [-1, 1]) b.add(eyes, G.sphere(1.7, 14, 10), dark, { p: [HEAD[0] + s * 2.9, HEAD[1] + 0.2, HEAD[2] + 6.6], s: [1, 1.05, 0.6] });
  const nose = b.part('nasal_opening', b.root, { label: 'Nose opening', info: 'The pear-shaped hole where the nose is. The bridge is bone, but the rest of the nose is made of cartilage, which is gone from a skull. Behind the opening, thin scroll-shaped bones warm and wet the air as you breathe in.' });
  b.add(nose, G.cone(1.15, 2.6, 3), dark, { p: [HEAD[0], HEAD[1] - 2.6, HEAD[2] + 8.1], r: [Math.PI, 0, 0], s: [1, 1, 0.5] });

  const teeth = b.part('upper_teeth', b.root, { label: 'Upper teeth', info: 'Sixteen teeth set in sockets in the upper jaw bone: four incisors for cutting, two canines for tearing, four premolars and six molars for grinding. They are covered with enamel, the hardest substance in the body.' });
  b.add(teeth, teethGeo(G, { y: -7.4, r: 3.0, zc: 5.6 }), teethM, { p: HEAD });

  const jaw = b.moving('mandible', b.root, { at: [HEAD[0], HEAD[1] + 0.4, HEAD[2] - 1.2], label: 'Lower jaw (mandible)', info: 'The only bone of the skull that moves. It hinges just in front of each ear and is worked by the powerful chewing muscles. It is the biggest, strongest bone of the face and holds the sixteen lower teeth. Babies are born with two halves that join in the first year.' });
  b.add(jaw.part, mandibleGeo(G), bone, { p: HEAD });
  // Solid ramus plates behind the tooth row and a chin, so the jaw reads as bone and not as a wire.
  b.add(jaw.part, G.merge([-1, 1].map((sx) => G.at(G.rbox(0.9, 6.2, 3.4, 0.4, 2), { p: [sx * 6.0, -3.6, -0.8], r: [0.18, 0, 0] }))), bone, { p: HEAD });
  b.add(jaw.part, G.merge([-1, 1].map((sx) => G.at(G.rbox(1.0, 2.2, 7.2, 0.45, 2), { p: [sx * 4.3, -7.8, 2.6], r: [0, sx * -0.38, 0] }))), bone, { p: HEAD });
  b.add(jaw.part, G.at(G.rbox(4.4, 2.2, 1.6, 0.6, 2), { p: [0, -8.2, 6.4] }), bone, { p: HEAD });
  b.add(jaw.part, teethGeo(G, { y: -7.7, r: 2.9, zc: 5.5, up: -1 }), teethM, { p: HEAD });

  // Sutures, the zigzag joins. Points are on the cranium ellipsoid, a little outside.
  const su = b.part('sutures', b.root, { label: 'Sutures', info: 'The joins between the plates of the cranium: the coronal suture across the top from ear to ear, the sagittal suture along the middle, and the lambdoid suture at the back. In a baby they are soft gaps, so the head can be squeezed at birth and the brain can grow. They knit together as an adult.' });
  const arcZ = (z0, n = 22) => { const s = Math.sqrt(1 - (z0 / C) ** 2); return Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * Math.PI; return [HEAD[0] + A * s * Math.cos(t) * 1.012, HEAD[1] + Bv * s * Math.sin(t) * 1.012, HEAD[2] + z0 * 1.0]; }); };
  const sag = Array.from({ length: 24 }, (_, i) => { const z = -C * 0.88 + (i / 23) * C * 1.55; return [HEAD[0], HEAD[1] + Bv * Math.sqrt(1 - (z / C) ** 2) * 1.012, HEAD[2] + z]; });
  b.add(su, G.merge([G.tube(arcZ(2.6).filter((p, i) => i > 2 && i < 20), 0.13, 40, 5), G.tube(sag, 0.13, 40, 5), G.tube(arcZ(-5.4).filter((p, i) => i > 3 && i < 19), 0.13, 40, 5)]), b.std('#8a7a60', { rough: 0.8, name: 'suture' }));

  const brain = b.part('brain', b.root, { label: 'Brain', info: 'Inside the cranium sits the brain, about 1.3 kg of soft tissue with the folds that give it a big surface. The skull protects it, and between the two lie three membranes and a cushion of fluid. Only the half that stays when the skull is cut is drawn, as a solid shape, and the brain object has all its parts.' });
  // The brain is not in the cutaway shell. It is built as the half that stays when the skull is cut (x < 0), with a flat cut face, so the
  // cut shows a solid brain and not an empty shell.
  const bg = G.blob(1, { seed: 7, amp: 0.07, freq: 5, ws: 36, hs: 24, squash: [A * 0.9, Bv * 0.88, C * 0.9] });
  const bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) if (bp.getX(i) > -0.08) bp.setX(i, -0.08);
  bg.computeVertexNormals();
  G.paint(bg, (x, y, z) => (x > -0.1 ? '#f2b4b4' : (y > 0 ? '#e79ca2' : '#d98a94')));
  b.add(brain, bg, b.std('#ffffff', { rough: 0.6, double: true, name: 'brain' }), { p: [HEAD[0], HEAD[1] + 0.3, HEAD[2] - 0.2] });
  b.add(brain, G.at(G.blob(1, { seed: 3, amp: 0.05, freq: 6, ws: 20, hs: 14, squash: [A * 0.3, Bv * 0.28, C * 0.32] }), { s: 1 }), b.std('#c97c88', { rough: 0.6, double: true, name: 'cerebellum' }), { p: [HEAD[0] - A * 0.31, HEAD[1] - Bv * 0.55, HEAD[2] - C * 0.55] });

  const sin = b.part('sinuses', b.root, { label: 'Sinuses', info: 'Air-filled spaces in the bones of the face and forehead, lined with mucus-making skin: the frontal sinus above the eyes and the maxillary sinuses in the cheeks. They make the skull lighter, give the voice its tone and warm the air. When they are blocked with a cold they ache.' });
  const sg = [G.at(G.sphere(1, 14, 10), { p: [-2.4, 3.2, 5.2], s: [1.7, 0.9, 0.7] }), G.at(G.sphere(1, 14, 10), { p: [2.4, 3.2, 5.2], s: [1.7, 0.9, 0.7] }), G.at(G.sphere(1, 14, 10), { p: [-3.4, -3.8, 5.0], s: [1.0, 1.3, 1.0] }), G.at(G.sphere(1, 14, 10), { p: [3.4, -3.8, 5.0], s: [1.0, 1.3, 1.0] })];
  b.add(sin, G.merge(sg), b.std('#8ecbe8', { alpha: 0.6, rough: 0.2, double: true, name: 'sinus' }), { p: HEAD });

  const fm = b.part('foramen_magnum', b.root, { label: 'Foramen magnum', info: 'The big hole in the base of the skull, whose name means "great opening". The spinal cord goes through it to join the brain. The skull sits on the top bone of the spine, the atlas, through two knuckles on either side of the hole, which let you nod.' });
  b.add(fm, G.at(G.torus(1.5, 0.35, 6, 20), { r: [Math.PI / 2, 0, 0], s: [1, 1.15, 1] }), b.std('#3a322c', { rough: 0.9, name: 'foramen' }), { p: [HEAD[0], HEAD[1] - 6.0, HEAD[2] - 2.2] });

  b.clip('open_jaw', [{ node: jaw.pivot, rotate: [[0, [0, 0, 0]], [1.2, [0.42, 0, 0]], [1.8, [0.42, 0, 0]], [3, [0, 0, 0]]] }]);
  b.clip('chew', [{ node: jaw.pivot, rotate: [[0, [0, 0, 0]], [0.4, [0.2, 0, 0]], [0.8, [0, 0, 0]], [1.2, [0.2, 0, 0]], [1.6, [0, 0, 0]]] }]);
}

const shell = ['part_cranium', 'part_facial_bones', 'part_sinuses', 'part_eye_sockets', 'part_nasal_opening', 'part_upper_teeth', 'part_mandible', 'part_sutures'];
export const actions = [
  { id: 'open_jaw', label: 'Open the jaw', description: 'The lower jaw swings down on its hinge in front of the ear, the way it does when you speak or yawn, and then closes.', parts: ['part_mandible'], durationSec: 3, loop: false, reversible: true },
  { id: 'chew', label: 'Chew', description: 'The lower jaw moves up and down so the lower teeth meet the upper ones, as when biting and grinding food.', parts: ['part_mandible', 'part_upper_teeth'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the skull in half', description: 'Cuts the cranium and the facial bones in half from front to back, and the sinuses with it. The solid half of the brain stays in place, filling the cranium, and the nose passage and the sinuses show.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
