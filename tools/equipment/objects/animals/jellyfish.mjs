import { ell, limb, mixc, hexRGB, smooth } from '../../animalkit.mjs';
import { displayStand } from '../../anatomy.mjs';

// A moon jelly (Aurelia aurita) at true size, one unit is a centimetre: a bell 25 cm across with four oral arms and 400 fringe
// tentacles, drawn as 64. It hangs from a post. The jelly is 95 percent water and has no brain, heart or bones.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A moon jelly at true size: a clear bell with four horseshoe rings, a ring of fine tentacles, four frilly arms under it and a stomach with canals inside. It has no brain, bones or heart. Pulse the bell to swim, wave the tentacles and arms, cut the bell open.',
};

const R = 12.5;
const CY = 34;

export async function build(b) {
  const { G } = b;
  const stand = displayStand(b, { radius: 22, top: 6, x: 0, z: 0, color: '#2f3540', label: 'Stand', info: 'A base and a post with a clear holder that supports the jellyfish from under the bell. In the sea it is held up by the water, and out of the water a jellyfish collapses under its own weight.' });
  b.add(stand, G.cyl(0.5, 0.5, CY - 6 - 8, 8), b.std('#c8d8e8', { alpha: 0.5, rough: 0.1, name: 'holder' }), { p: [0, 6 + (CY - 14) / 2, 0] });

  const pulse = b.group('pivot_bell', b.root, { p: [0, CY, 0] });
  const bell = b.part('bell', pulse, { label: 'Bell', info: 'The umbrella-shaped body, a dome of jelly 25 cm across. It is 95 percent water: a clear jelly called mesoglea between a thin skin outside and a thin lining inside. The edge pulses to drive it along, about 60 times a minute, and the bell is both a muscle and a spring.' });
  const dome = G.lathe(Array.from({ length: 22 }, (_, i) => { const a = (i / 21) * (Math.PI / 2) * 1.0; return [Math.sin(a) * R + 0.001, Math.cos(a) * R * 0.52 - R * 0.02 - (i === 21 ? 0 : 0)]; }).reverse().map(([x, y]) => [x, y]), 40);
  b.add(bell, G.smooth(dome), b.std('#bfd8ee', { alpha: 0.38, rough: 0.12, coat: 0.8, double: true, name: 'bell_jelly' }));
  b.add(bell, G.at(G.torus(R * 0.98, 0.5, 8, 48), { r: [Math.PI / 2, 0, 0] }), b.std('#d8e8f4', { alpha: 0.6, rough: 0.2, coat: 0.6, name: 'bell_rim' }), { p: [0, -R * 0.05, 0] });

  const gp = b.part('gonads', pulse, { label: 'Gonads (the four rings)', info: 'The four pink or purple horseshoe rings that can be seen through the top of the bell are the gonads. They make the eggs or sperm: the sex of the jelly can be told by their colour. The eggs are caught by the frilly arms, and develop into small larvae that settle on a rock and grow into polyps.' });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; b.add(gp, G.torus(2.6, 0.55, 8, 28, Math.PI * 1.6), b.std('#c880c8', { alpha: 0.8, rough: 0.3, coat: 0.5, name: 'gonad' }), { p: [Math.cos(a) * 4.3, -0.4, Math.sin(a) * 4.3], r: [Math.PI / 2, 0, a] }); }
  const canals = b.part('canals', pulse, { label: 'Radial canals and stomach', info: 'The stomach in the middle of the bell has a network of 16 canals that run out like the spokes of a wheel to the edge, and carry food from the stomach to the whole body. It is a gut and a blood system in one, since it has no heart and no blood.' });
  const lines = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; lines.push(G.tube([[Math.cos(a) * 2, -0.6, Math.sin(a) * 2], [Math.cos(a) * 6, -1.5, Math.sin(a) * 6], [Math.cos(a) * 11, -3.4, Math.sin(a) * 11]], 0.1, 10, 4)); }
  b.add(canals, G.merge(lines), b.std('#e8a8d0', { rough: 0.5, name: 'canal' }));
  b.add(canals, G.merge([G.at(G.torus(11.2, 0.12, 4, 48), { r: [Math.PI / 2, 0, 0], p: [0, -3.4, 0] })]), b.std('#e8a8d0', { rough: 0.5, name: 'canal' }));
  const st = b.part('stomach', pulse, { label: 'Stomach', info: 'A small central sac, the gastric cavity, that opens to the outside at the mouth, which is also the anus: waste leaves the way food enters. Food from the arms goes in through the mouth, and enzymes are poured onto it. It then passes out through the canals.' });
  b.add(st, ell(G, 2.4, 1.2, 2.4), b.std('#f0d0e0', { alpha: 0.8, rough: 0.3, coat: 0.5, name: 'stomach' }), { p: [0, -1.2, 0] });
  const rh = b.part('rhopalia', pulse, { label: 'Sense organs (rhopalia)', info: 'Eight tiny clubs at the edge of the bell, each holding a little weight, a statolith, which senses which way is down, and a simple eye that senses light and dark. They set the rate at which the bell beats. They are the nearest thing to a brain: a net of nerves that joins them.' });
  b.add(rh, G.merge(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return G.sphere(0.38, 8, 6).translate(Math.cos(a) * R * 0.98, -R * 0.09, Math.sin(a) * R * 0.98); })), b.std('#e86a4a', { rough: 0.5, coat: 0.25, name: 'rhopalium' }));

  const tentG = [];
  const tent = b.moving('tentacles', pulse, { at: [0, -R * 0.06, 0], label: 'Fringe tentacles', info: 'Fine, short tentacles along the edge of the bell, 400 or more, covered with stinging cells, cnidocytes, that fire a tiny coiled harpoon when touched. Moon jellies catch zooplankton, and the sting is too weak for a person to feel. The tentacles pass food to the arms.' });
  for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; tentG.push(limb(G, [[Math.cos(a) * R * 0.97, -R * 0.06, Math.sin(a) * R * 0.97], [Math.cos(a) * R * 1.0, -R * 0.2, Math.sin(a) * R * 1.0], [Math.cos(a) * R * 1.0, -R * 0.38 - (i % 3), Math.sin(a) * R * 1.0]], 0.13, 0.04, { seg: 5, radial: 4 })); }
  b.add(tent.part, G.merge(tentG), b.std('#d8c0e8', { alpha: 0.7, rough: 0.3, name: 'tentacle' }));
  const arms = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const mv = b.moving(`oral_arm_${k + 1}`, pulse, { at: [Math.cos(a) * 2, -1.8, Math.sin(a) * 2], label: `Oral arm ${k + 1}`, info: 'One of the four long frilly arms hanging from the mouth. They are covered with mucus and tiny hairs, which pick up the plankton the tentacles have caught, and move it to the mouth. The edges are frilled to give the largest area. The arms also bring the eggs to the pouches on them, where larvae are held.' });
    b.add(mv.part, limb(G, [[Math.cos(a) * 2, -1.8, Math.sin(a) * 2], [Math.cos(a) * 3.4, -8, Math.sin(a) * 3.4], [Math.cos(a) * 4.4 + Math.cos(a + 1.5) * 1.6, -15, Math.sin(a) * 4.4 + Math.sin(a + 1.5) * 1.6]], 0.8, 0.3, { seg: 14, radial: 8 }), b.std('#e0b0e0', { alpha: 0.75, rough: 0.35, coat: 0.4, double: true, name: 'oral_arm' }));
    b.add(mv.part, G.merge(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return G.sphere(0.5 - t * 0.2, 6, 4).translate(Math.cos(a) * (2 + 2.4 * t) + Math.cos(a + 1.5) * 1.0 * t * 1.2, -1.8 - 13.2 * t, Math.sin(a) * (2 + 2.4 * t) + Math.sin(a + 1.5) * 1.0 * t * 1.2); })), b.std('#f0c8f0', { alpha: 0.7, rough: 0.4, name: 'oral_frill' }));
    arms.push(mv.pivot);
  }
  b.clip('pulse', [{ node: pulse, scale: [[0, [1, 1, 1]], [0.5, [0.8, 1.22, 0.8]], [1.4, [1, 1, 1]], [2, [1, 1, 1]]] }]);
  b.clip('drift', [{ node: tent.pivot, rotate: Array.from({ length: 9 }, (_, i) => [i * 0.4, [0.1 * Math.sin((i / 8) * Math.PI * 2), 0, 0.1 * Math.cos((i / 8) * Math.PI * 2)]]) }, ...arms.map((n, k) => ({ node: n, rotate: Array.from({ length: 9 }, (_, i) => [i * 0.4, [0.2 * Math.sin((i / 8) * Math.PI * 2 + k), 0, 0.15 * Math.cos((i / 8) * Math.PI * 2 + k)]]) }))]);
}

const shell = ['part_bell'];
export const actions = [
  { id: 'pulse', label: 'Pulse the bell', description: 'The bell squeezes in, pushing a jet of water out from under it, and then relaxes and springs back out. Each pulse moves the jelly up and forward. It is the simplest form of swimming.', parts: ['part_bell', 'part_gonads', 'part_canals', 'part_stomach'], durationSec: 2, loop: true, reversible: true },
  { id: 'drift', label: 'Sway the tentacles', description: 'The fringe tentacles and the four oral arms sway in the current, as they sweep the water for plankton.', parts: ['part_tentacles', 'part_oral_arm_1', 'part_oral_arm_2', 'part_oral_arm_3', 'part_oral_arm_4'], durationSec: 3.2, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the bell open', description: 'Cuts the jelly of the bell in half to show the stomach, the gonads, the canals to the edge and the eight sense organs.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
