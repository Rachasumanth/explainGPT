import { coil, rod } from '../../mech.mjs';

// A balanced-arm desk lamp, one unit is a centimetre: 58 cm tall, reaching 40 cm forward (+X). The lower arm, the upper arm and the head are
// nested pivots, so moving the shoulder carries the elbow and the head with it.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A desk lamp with a round base, a lower arm and an upper arm joined by springs, a cone shade, a bulb and a push switch. Move the arms to aim the light, and switch it on to see the beam on the desk.',
};

const S = [-2, 4.5];
const E = [10, 36];
const W = [38, 46];

export async function build(b) {
  const { G } = b;
  const metal = b.std('#2f3a44', { rough: 0.45, metal: 0.3, coat: 0.3, double: true, name: 'lamp_paint' });
  const base = b.part('base', b.root, { label: 'Base', info: 'A heavy round foot, made of metal, that keeps the lamp from tipping when the arm reaches out. The weight sits low so the whole lamp stays stable.', fixed: true });
  b.add(base, G.rcyl(11, 3, 0.9, 40), metal, { p: [0, 1.5, 0] });
  b.add(base, G.rcyl(2.6, 4, 0.6, 20), metal, { p: [S[0], 4.5, 0] });
  b.add(base, G.rbox(3, 1.4, 2.2, 0.4), b.std('#d6453d', { rough: 0.5, name: 'switch_button' }), { p: [6.5, 3.6, 0] });
  const sw = b.part('switch', b.root, { label: 'Switch', info: 'A push button on the base. Pressing it closes a gap in the wire so electricity can flow to the bulb. Pressing again opens the gap and the light goes out.' });
  b.add(sw, G.cyl(0.9, 0.9, 0.6, 14), b.std('#f2cf2e', { rough: 0.45, name: 'switch_cap' }), { p: [8.5, 3.15, 0] });

  const low = b.moving('lower_arm', b.root, { at: [...S, 0], label: 'Lower arm', info: 'The first arm. It is hinged at the base, and it swings up and back. Its twin bars are joined at the ends so the pair stays parallel to each other.' });
  for (const z of [-0.9, 0.9]) b.add(low.part, rod([S[0], S[1], z], [E[0], E[1], z], 0.55, 10), metal);
  b.add(low.part, G.sphere(1.5, 14, 10), 'steel', { p: [S[0], S[1], 0] });
  const up = b.moving('upper_arm', low.part, { at: [...E, 0], label: 'Upper arm', info: 'The second arm. It is hinged at the elbow on the end of the lower arm, and holds the head out over the desk. The springs between the arms pull against the weight of the head, so the lamp stays where you leave it.' });
  for (const z of [-0.9, 0.9]) b.add(up.part, rod([E[0], E[1], z], [W[0], W[1], z], 0.5, 10), metal);
  b.add(up.part, G.sphere(1.4, 14, 10), 'steel', { p: [E[0], E[1], 0] });
  // A pair of balance springs along the lower arm (drawn as a straight coil).
  const spr = b.part('springs', low.part, { label: 'Springs', info: 'Stiff springs along the arm. They pull the arm up with a force that matches the weight of the head, so the lamp can be moved with one finger and then stays put.' });
  for (const z of [-2.2, 2.2]) b.add(spr, coil(0.9, 25, 14, 0.14), 'steel', { p: [S[0] + 3, S[1] + 3, z], r: [0, 0, -0.365] });
  const head = b.moving('head', up.part, { at: [...W, 0], label: 'Head and shade', info: 'The shade is a cone of metal that hides the bulb from your eyes and sends all the light down onto the desk. The inside is painted white so it reflects more of the light.' });
  b.add(head.part, G.profile([[1.4, 3], [4.5, 2.4], [9, -1.5], [11, -6], [10.4, -6.2], [8.4, -1.8], [4.2, 1.8], [1.4, 2.4]], { seg: 36, smooth: 4 }), metal, { p: [W[0] + 1, W[1], 0], r: [0, 0, 0.35] });
  b.add(head.part, G.profile([[0, 2.6], [4.2, 2.1], [8.4, -1.6], [10.2, -5.6], [9.6, -5.8]], { seg: 36, smooth: 4 }), b.std('#cfc8b4', { rough: 0.6, double: true, name: 'shade_inside' }), { p: [W[0] + 1, W[1] - 0.05, 0], r: [0, 0, 0.35] });
  const bulb = b.part('bulb', head.part, { label: 'Bulb', info: 'A small LED bulb. LED stands for light emitting diode: a chip that gives off light when current passes through it, and uses far less electricity than an old glass bulb that heated a thread.' });
  b.add(bulb, G.sphere(2.4, 18, 12), b.std('#fff3c8', { rough: 0.2, emissive: '#ffe08a', alpha: 0.92, name: 'bulb_glass', double: true }), { p: [W[0] + 2.2, W[1] - 3.8, 0] });
  b.add(bulb, G.cyl(1.1, 1.1, 2, 12), 'steel', { p: [W[0] + 1.6, W[1] + 0.4, 0], r: [0, 0, 0.35] });
  const beam = b.moving('beam', head.part, { at: [W[0] + 2.2, W[1] - 4, 0], label: 'Light beam', info: 'The cone of light the lamp throws. It spreads out as it goes down, so the further the shade is from the desk, the bigger the bright circle and the dimmer it is.' });
  b.add(beam.part, G.cone(13, 40, 28), b.std('#ffe27a', { alpha: 0.3, rough: 1, emissive: '#ffd24a', double: true, name: 'beam' }), { p: [W[0] + 2.2 + 6.8, W[1] - 4 - 18.8, 0], r: [0, 0, 0.35] });
  beam.pivot.setScale([0.001, 0.001, 0.001]);

  b.clip('light_on', [{ node: beam.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [1, 1, 1]]] }]);
  b.clip('adjust', [
    { node: low.pivot, rotate: [[0, [0, 0, 0]], [1, [0, 0, -0.4]], [2.2, [0, 0, 0.25]], [3.2, [0, 0, 0]]] },
    { node: up.pivot, rotate: [[0, [0, 0, 0]], [1, [0, 0, 0.75]], [2.2, [0, 0, -0.35]], [3.2, [0, 0, 0]]] },
    { node: head.pivot, rotate: [[0, [0, 0, 0]], [1, [0, 0, -0.45]], [2.2, [0, 0, 0.25]], [3.2, [0, 0, 0]]] },
  ]);
  b.clip('head_tilt', [{ node: head.pivot, rotate: [[0, [0, 0, 0]], [0.8, [0, 0, 0.5]], [1.6, [0, 0, -0.35]], [2.4, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'light_on', label: 'Switch on', description: 'The bulb glows and a cone of light grows out of the shade onto the desk.', parts: ['part_bulb', 'part_beam', 'part_switch'], durationSec: 0.5, loop: false, reversible: true, params: { clipLoop: false }, effects: [{ id: 'glow_pulse', part: 'part_bulb' }] },
  { id: 'adjust', label: 'Move the arms', description: 'The lower arm swings back, the upper arm folds forward and the head tips down, then they all return. The elbow and the head ride along with the arm below them.', parts: ['part_lower_arm', 'part_upper_arm', 'part_head', 'part_springs'], durationSec: 3.2, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'head_tilt', label: 'Tilt the head', description: 'Only the shade moves. It tips up, then down, to aim the light somewhere else.', parts: ['part_head', 'part_bulb'], durationSec: 2.4, loop: false, reversible: true, params: { clipLoop: false } },
];
