import { noise3 } from '../../kit.mjs';
import { ell, limb, mixc, hexRGB, smooth } from '../../animalkit.mjs';

// A common octopus at true size, one unit is a centimetre: the mantle is 20 cm long and the eight arms are 60 cm, so it spans a
// metre. It faces +Z, sitting on a rock. Each arm has five joints, so it can curl. The suckers are drawn as 3 pairs on each joint, a real
// arm has over 200 in two rows.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A common octopus at true size on a rock: a soft mantle, a head with two big eyes, a funnel, eight arms covered in suckers that can curl and ripple, and inside, three hearts, gills, an ink sac and a brain wrapped round the gullet. Curl the arms, jet away, cut it open.',
};

const ARMS = 8;
const SEG = 5;
const SEGL = 12;
const BASE_H = 3.5;
const HY = 13;
const RADII = [2.7, 2.2, 1.7, 1.2, 0.75, 0.15];

export async function build(b) {
  const { G } = b;
  const nz = noise3(43);
  const rock = b.part('rock', b.root, { label: 'Rock', info: 'A flat rock on the sea floor. Octopuses live in dens between rocks, and come out to hunt, often at night. They can squeeze through any gap bigger than their beak, the only hard part of the body.', fixed: true });
  b.add(rock, G.rcyl(78, BASE_H, 1.2, 48), b.std('#6a665c', { rough: 0.95, name: 'rock' }), { p: [0, BASE_H / 2, 0] });
  b.add(rock, G.blob(14, { seed: 4, amp: 0.12, freq: 1.6, ws: 14, hs: 10, squash: [1.4, 0.5, 1.1] }), b.std('#7a766a', { rough: 0.95, name: 'rock' }), { p: [-45, BASE_H + 6, -34] });

  const skinG = (g, bias = 0) => G.paint(g, (x, y, z) => { const n = nz(x * 0.35, y * 0.35, z * 0.35) + 0.5 * nz(x * 1.1, y * 1.1, z * 1.1); return mixc(mixc(hexRGB('#a45a34'), hexRGB('#c47c4c'), 0.5 + n * 0.6), hexRGB('#8a4428'), smooth(0.35, 0.8, n) * 0.6 + bias); });
  const skin = b.std('#ffffff', { rough: 0.45, coat: 0.25, name: 'octopus_skin' });

  const jetP = b.moving('mantle', b.root, { at: [0, HY + 2, -4], label: 'Mantle', info: 'The big bag behind the head, which holds all the main organs. A common octopus has no shell. The wall is muscle, and it squeezes to push water out of the funnel, a form of jet propulsion; when it relaxes it draws water in, past the gills, which gives the octopus its breath. The skin changes colour and texture in a fraction of a second.' });
  const mg = G.blob(1, { seed: 9, amp: 0.05, freq: 1.8, ws: 30, hs: 22, squash: [8.8, 11, 8.8] });
  skinG(mg);
  b.add(jetP.part, mg, b.std('#ffffff', { rough: 0.45, coat: 0.25, double: true, name: 'octopus_skin_2s' }), { p: [0, HY + 7.5, -7.5], r: [0.55, 0, 0] });

  const hd = b.part('head', b.root, { label: 'Head', info: 'The head is joined to the arms, which is why octopuses are cephalopods, a word that means head-foot. It holds the brain, the eyes and the beak. With about 500 million nerve cells, much of them in the arms, the octopus is the cleverest of the invertebrates: it can open jars, learn from watching and recognize a human face.' });
  const hg = G.blob(1, { seed: 3, amp: 0.04, ws: 24, hs: 18, squash: [6.8, 5.6, 6.6] });
  skinG(hg, 0.05);
  b.add(hd, hg, skin, { p: [0, HY, 2.4] });

  const ey = b.part('eyes', b.root, { label: 'Eyes', info: 'Two large eyes with a slit-shaped pupil, built like ours, with a lens, an iris and a retina, but evolved separately. They see sharp images, and polarized light, but only in one colour, as the octopus is colourblind: it may sense colour with its skin. Because the nerves come in from behind the retina, the octopus has no blind spot.' });
  for (const s of [-1, 1]) {
    b.add(ey, G.blob(2.7, { seed: 5, amp: 0.02, ws: 18, hs: 14 }), b.std('#d8b040', { rough: 0.2, coat: 0.9, name: 'iris' }), { p: [s * 6.2, HY + 3.4, 4.4] });
    b.add(ey, G.box(2.7, 0.55, 0.5), b.std('#0a0808', { rough: 0.2, coat: 0.8, name: 'pupil' }), { p: [s * 7.7, HY + 3.4, 6.3], r: [0, s * 0.9, 0] });
    b.add(ey, G.torus(2.9, 0.4, 6, 20), skin, { p: [s * 6.3, HY + 3.4, 4.6], r: [0, s * 1.2, 0] });
  }
  const sp = b.moving('siphon', b.root, { at: [3.6, HY - 2.4, 4.8], label: 'Siphon (funnel)', info: 'A muscular tube under the head. Water drawn into the mantle is blown out through it, which drives the octopus backward, and it can steer by pointing the funnel. It also blows out waste and the ink. The octopus can jet at 40 km/h but tires quickly, so it prefers to crawl.' });
  b.add(sp.part, limb(G, [[3.6, HY - 1.4, 3.6], [4.6, HY - 3.0, 6.4], [5.4, HY - 4.0, 8.6]], 1.55, 1.0, { seg: 8, radial: 10 }), skin);

  // Eight arms with five joints each
  const arms = [];
  for (let a = 0; a < ARMS; a++) {
    const phi = ((a + 0.5) / ARMS) * Math.PI * 2 + Math.PI / 2;
    const out = [Math.cos(phi), Math.sin(phi)];
    const root = [out[0] * 5.4, HY - 4.2, 2.4 + out[1] * 5.2];
    const names = ['front right', 'right front', 'right back', 'back right', 'back left', 'left back', 'left front', 'front left'];
    const mv = b.moving(`arm_${a + 1}`, b.root, { at: root, label: `Arm ${a + 1}`, info: 'One of the eight arms. It is a bundle of muscles with no bones, which can bend at any point and stretch, shorten and twist. Each arm has its own mini-brain of about 40 million nerve cells, and can taste and smell with the suckers, and can move on its own even if cut off. They are used to crawl, to grab, to hold, to explore crevices and to pass food to the beak.' });
    void names;
    const restZ = [-0.3, 0.25, 0, 0.1, 0.3];
    const wob = a % 2 ? 1 : -1;
    const base = b.group('', mv.part, { p: root, r: [0, Math.atan2(-out[1], out[0]), 0] });
    let parent = base;
    const joints = [];
    for (let k = 0; k < SEG; k++) {
      const jt = b.group(`pivot_arm${a + 1}_j${k}`, parent, { p: k === 0 ? [0, 0, 0] : [SEGL, 0, 0], r: [0, wob * (k % 2 ? 0.28 : -0.2) * (k > 0 ? 1 : 0.5), restZ[k]] });
      const r0 = RADII[k];
      const r1 = RADII[k + 1];
      const gg = G.sweep([[0, 0, 0], [SEGL * 0.5, 0, 0], [SEGL, 0, 0]], (t) => r0 + (r1 - r0) * t, { seg: 4, radial: 8, caps: k === SEG - 1 });
      skinG(gg, 0);
      b.add(jt, gg, b.std('#ffffff', { rough: 0.45, coat: 0.25, name: 'arm_skin' }));
      const s = [];
      for (let i = 0; i < 3; i++) for (const side of [-1, 1]) { const t = (i + 0.5) / 3; const rr = r0 + (r1 - r0) * t; s.push(G.sphere(Math.max(0.2, rr * 0.34), 6, 4).translate(SEGL * t, -rr * 0.82, side * rr * 0.52)); }
      b.add(jt, G.merge(s), b.std('#e8c0a8', { rough: 0.5, coat: 0.3, name: 'sucker' }));
      joints.push(jt);
      parent = jt;
    }
    arms.push({ id: `arm_${a + 1}`, joints });
  }

  const beak = b.part('beak', b.root, { label: 'Beak', info: 'A hard, hooked beak of the protein chitin, like a parrot\'s, in the middle of the ring of arms. It is the only hard part of the octopus. It bites through the shell of crabs and clams, and injects saliva with venom. Behind it a toothed tongue, the radula, drags food into the throat.' });
  b.add(beak, G.cone(1.5, 3.2, 12), b.std('#2a1a14', { rough: 0.5, coat: 0.25, name: 'beak' }), { p: [0, HY - 4.2, 2.6], r: [Math.PI, 0.1, 0] });

  // Inside the mantle
  const mantlePos = (x, y, z) => [x, HY + 7.5 + y, -7.5 + z];
  const br = b.part('brain', b.root, { label: 'Brain', info: 'A doughnut of nerve tissue round the gullet, in the head, protected by a cartilage case. It has several lobes, including those for learning and memory. Octopuses can solve puzzles, play and use tools, e.g. carry coconut shells to use as a shelter.' });
  b.add(br, G.torus(2.0, 1.2, 10, 20), b.std('#e8a0a8', { rough: 0.5, coat: 0.3, name: 'brain' }), { p: [0, HY + 0.8, 2.4], r: [Math.PI / 2 + 0.2, 0, 0], s: [1.2, 1, 1] });
  const ht = b.part('hearts', b.root, { label: 'Three hearts', info: 'An octopus has three hearts. Two branchial hearts, one for each gill, pump blood through the gills to get oxygen, and a larger systemic heart then pumps the oxygen-rich blood round the body. The blood is blue, from copper in the haemocyanin that carries the oxygen. When it swims, the systemic heart stops, which is why octopuses prefer to crawl.' });
  b.add(ht, ell(G, 1.5, 1.7, 1.5), b.std('#4a78c8', { rough: 0.5, coat: 0.25, name: 'heart' }), { p: mantlePos(0, 0.6, 0.4) });
  for (const s of [-1, 1]) b.add(ht, ell(G, 1.0, 1.1, 1.0), b.std('#5a88d8', { rough: 0.5, coat: 0.25, name: 'heart' }), { p: mantlePos(s * 3.4, -2.2, 1.0) });
  const gl = b.part('gills', b.root, { label: 'Gills', info: 'Two feather-like gills inside the mantle cavity, with a large surface of thin folds. Water drawn into the mantle passes over them, and oxygen goes into the blood, while carbon dioxide goes out, and the water is then jetted out through the funnel. An octopus also takes up some oxygen through its skin.' });
  for (const s of [-1, 1]) b.add(gl, G.merge(Array.from({ length: 8 }, (_, i) => ell(G, 0.9, 0.12, 2.0).translate(0, 0, 0).translate(0, -i * 0.45 + 1.6, 0).rotateZ(0))), b.std('#e87a8a', { rough: 0.5, coat: 0.3, name: 'gill' }), { p: mantlePos(s * 4.6, -0.8, 1.0), r: [0, 0, s * 0.25] });
  const ink = b.part('ink_sac', b.root, { label: 'Ink sac', info: 'A silvery bag that holds a dark ink, of melanin and mucus. If the octopus is scared it squirts a cloud out through the funnel. The cloud of ink makes a decoy of the same size and shape, while the octopus changes colour and jets away. The ink also dulls the smell of the predator, such as a moray eel.' });
  b.add(ink, ell(G, 1.5, 2.0, 1.4), b.std('#3a3a48', { rough: 0.2, coat: 0.7, name: 'ink' }), { p: mantlePos(0, -3.2, -1.2) });
  const dg = b.part('digestive_gland', b.root, { label: 'Digestive gland', info: 'A large brown organ, like a liver and a pancreas in one, that makes the enzymes that digest food, takes up the food and stores it. The food goes down the gullet, past the brain, into the stomach and caecum, and is then taken up here. Octopuses eat crabs, clams and fish, and live only 1 to 2 years.' });
  b.add(dg, ell(G, 3.2, 3.8, 3.0), b.std('#9a5a30', { rough: 0.5, coat: 0.25, name: 'gland' }), { p: mantlePos(0, 3.2, -1.2) });

  // Clips
  b.clip('curl', arms.flatMap((a, ai) => a.joints.map((j, i) => ({ node: j, rotate: [[0, [0, 0, 0]], [1.4, [0, 0, 0.45 + i * 0.06]], [2.8, [0, 0, 0.45 + i * 0.06]], [4.2, [0, 0, 0]]] }))));
  b.clip('ripple', arms.flatMap((a, ai) => a.joints.map((j, i) => ({ node: j, rotate: Array.from({ length: 9 }, (_, t) => [t * 0.5, [0, 0.4 * Math.sin((t / 8) * Math.PI * 2 - i * 0.9 + ai), 0.15 * Math.cos((t / 8) * Math.PI * 2 - i * 0.9)]]) }))));
  b.clip('jet', [
    { node: jetP.pivot, scale: [[0, [1, 1, 1]], [0.5, [0.8, 0.85, 0.8]], [1.6, [1.0, 1.0, 1.0]]] },
    { node: sp.pivot, scale: [[0, [1, 1, 1]], [0.5, [1.3, 1.3, 1.5]], [1.6, [1, 1, 1]]] },
  ]);
}

const shell = ['part_mantle', 'part_head'];
const armIds = Array.from({ length: ARMS }, (_, i) => `part_arm_${i + 1}`);
export const actions = [
  { id: 'curl', label: 'Curl the arms', description: 'All eight arms curl up and in, then relax, as an octopus does when it grasps food or rolls itself up. The arms have no bones, so they can bend anywhere.', parts: armIds, durationSec: 4.2, loop: true, reversible: true },
  { id: 'ripple', label: 'Ripple the arms', description: 'A wave runs along every arm, the arms swaying one after another, like the movement when an octopus walks and explores.', parts: armIds, durationSec: 4, loop: true, reversible: true },
  { id: 'jet', label: 'Jet', description: 'The mantle squeezes in and the funnel blasts out a jet of water, which pushes the octopus the other way. This is the way it escapes.', parts: ['part_mantle', 'part_siphon'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the mantle open', description: 'Cuts the mantle and head in half to show the three hearts, the gills, the ink sac, the digestive gland and the brain.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
