// Smartphone propped up at 60 degrees on a small easel, screen facing the viewer (+z), one unit is a millimetre. 147 mm long, 71 mm wide, 8 mm thick. Long axis is Z.
export const meta = {
  grade: '6-8',
  unit: 0.001,
  description: 'A smartphone with its glass front, display, battery, logic board and processor chip, camera module, speaker, vibration motor, buttons and metal frame. Light up the screen, make it ring, flip it to the camera side and open it up.',
};

const L = 147;
const W = 71;
const T = 8;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const TILT = Math.PI / 3;
  const Yc = (L / 2) * Math.sin(TILT) + (T / 2 + 0.6) * Math.cos(TILT) + 6;
  const tilt = b.group('', root, { p: [0, Yc, 0], r: [TILT, 0, 0] });
  const ph = b.group('pivot_phone', tilt, { p: [0, 0, 0] });
  const easel = b.part('stand', root, { label: 'Phone stand', info: 'A small easel that props the phone up so you can read the screen. It is not part of the phone.', fixed: true });
  const sd = b.std('#d8dadf', { rough: 0.5, name: 'stand' });
  b.add(easel, G.rbox(70, 3, 125, 1.2), sd, { p: [0, 1.5, -12] });
  b.add(easel, G.rbox(66, 4, 7, 1), sd, { p: [0, 5, 41] });
  b.add(easel, G.rbox(12, 87, 2.4, 1), sd, { p: [0, 45, -30.4], r: [0.47, 0, 0] });
  const frame = b.part('frame', ph, { label: 'Metal frame', info: 'An aluminium frame round the edge. It holds the parts together and also works as the antenna, and the thin plastic lines in it are the gaps that let the radio signals out.' });
  b.add(frame, G.merge([[W, L / 2 - 0.8, 1.6, 0.8], [W, -L / 2 + 0.8, 1.6, 0.8]].map(([w, z, d]) => G.rbox(w, T - 0.8, d, 0.5).translate(0, 0, z)).concat([[-W / 2 + 0.8], [W / 2 - 0.8]].map(([x]) => G.rbox(1.6, T - 0.8, L, 0.5).translate(x, 0, 0)))), b.std('#8c9097', { metal: 1, rough: 0.35, double: true, name: 'frame' }));

  const back = b.part('back_cover', ph, { label: 'Back cover', info: 'A sheet of glass on the back. Glass lets radio waves through for wireless charging and for the antennas, which a metal back would block.' });
  b.add(back, G.rbox(W - 0.6, 0.8, L - 0.6, 0.3), b.std('#3b4a6b', { rough: 0.2, coat: 0.9, double: true, name: 'back_glass' }), { p: [0, -T / 2 + 0.6, 0] });

  const batt = b.part('battery', ph, { label: 'Battery', info: 'A flat lithium-ion pouch that takes up half of the phone. It stores about 15 watt-hours, enough for a day of typical use, and it swells and wears out slowly after a few years of charging.' });
  b.add(batt, G.rbox(W - 14, 3.8, 70, 0.8), b.std('#c8ccd2', { rough: 0.5, name: 'battery' }), { p: [0, -1.2, 18] });
  b.add(batt, G.rbox(W - 18, 0.3, 4, 0.1), 'copper', { p: [0, -1.2, -18.5] });

  const board = b.part('logic_board', ph, { label: 'Logic board', info: 'A small green circuit board packed with chips on both sides. It is folded around the battery to fit, and carries the processor, the memory and the radios.' });
  b.add(board, G.rbox(W - 10, 1.2, 46, 0.4), b.std('#2e7d4f', { rough: 0.5, name: 'board' }), { p: [0, -1.4, -50] });
  b.add(board, G.rbox(10, 1.4, 22, 0.3), b.std('#2e7d4f', { rough: 0.5, name: 'board' }), { p: [-W / 2 + 8, -1.4, -10] });
  const chip = b.part('processor', ph, { label: 'Processor chip', info: 'A single chip with billions of transistors that runs the apps, the graphics, the camera and the modem. Its memory chip sits right on top of it.' });
  b.add(chip, G.rbox(11, 1.2, 11, 0.3), b.std('#1b1c1f', { rough: 0.4, coat: 0.5, name: 'chip' }), { p: [-8, -0.2, -48] });
  b.add(chip, G.rbox(9, 0.7, 9, 0.2), b.std('#3a3d42', { rough: 0.4, name: 'memory' }), { p: [-8, 0.7, -48] });
  b.add(chip, G.merge([[10, -56], [-24, -44], [12, -42]].map(([x, z]) => G.rbox(6, 0.8, 6, 0.2).translate(x, -0.6, z))), b.std('#1b1c1f', { rough: 0.4, name: 'chip' }));

  const cam = b.part('camera', ph, { label: 'Camera module', info: 'A stack of tiny plastic lenses over a sensor chip with millions of light-sensing dots. A magnet and a coil move the lens to focus, and the bump on the back is where the lens stack sticks out.' });
  b.add(cam, G.rcyl(11, 4.8, 0.6, 24), b.std('#1b1c1f', { metal: 0.5, rough: 0.35, name: 'cam' }), { p: [-W / 2 + 16, -T / 2 - 0.4, -L / 2 + 16] });
  b.add(cam, G.cyl(7, 7, 0.4, 24), b.std('#0b1020', { rough: 0.05, coat: 1, name: 'lens' }), { p: [-W / 2 + 16, -T / 2 - 3, -L / 2 + 16] });
  b.add(cam, G.cyl(2, 2, 0.4, 14), b.std('#f2f2f0', { emissive: '#ffffff', rough: 0.4, name: 'flash' }), { p: [-W / 2 + 29, -T / 2 - 0.5, -L / 2 + 8] });
  const spk = b.part('speaker', ph, { label: 'Speaker', info: 'A tiny speaker with a coil and a magnet behind a paper-thin cone. It moves air back and forth to make sound, many hundreds of times a second.' });
  b.add(spk, G.rcyl(7, 3, 0.4, 20), 'black', { p: [0, -1.4, L / 2 - 10] });
  const mot = b.part('vibration_motor', ph, { label: 'Vibration motor', info: 'A small weight spinning off centre, which makes the phone shake. It is the buzz you feel when a call arrives on silent.' });
  b.add(mot, G.rcyl(4, 8, 0.6, 16), 'steel', { p: [W / 2 - 9, -1.2, 48], r: [0, 0, Math.PI / 2] });
  const btn = b.part('buttons', ph, { label: 'Side buttons', info: 'Metal keys on the side for power and volume. Each one presses a tiny switch inside the frame.' });
  b.add(btn, G.merge([[20, 14], [-4, 8], [-24, 8]].map(([z, l]) => G.rbox(0.9, 1.8, l, 0.3).translate(W / 2 + 0.4, 1, z))), b.std('#a4a9b0', { metal: 1, rough: 0.3, name: 'key' }));

  const disp = b.part('display', ph, { label: 'Display', info: 'A thin sheet of millions of coloured dots, each a tiny light that can be switched on and off. Red, green and blue dots side by side mix to make any colour you see.' });
  b.add(disp, G.rbox(W - 3.4, 0.8, L - 3.4, 0.3), b.std('#050608', { rough: 0.2, coat: 0.6, name: 'display' }), { p: [0, T / 2 - 1.4, 0] });
  const screen = b.part('screen_glass', ph, { label: 'Glass front', info: 'A sheet of tough glass about 0.7 millimetres thick. A grid of transparent wires under it feels the electric field of your finger, which is how the phone knows where you touch.' });
  b.add(screen, G.rbox(W - 1.2, 0.9, L - 1.2, 0.3), b.std('#101820', { alpha: 0.3, rough: 0.05, coat: 1, double: true, name: 'cover_glass' }), { p: [0, T / 2 - 0.45, 0] });
  const lit = b.moving('screen_light', ph, { at: [0, T / 2 + 0.1, 0], label: 'Screen picture', info: 'A picture shown on the display: a bright home screen.' });
  b.add(lit.part, G.rbox(W - 5, 0.1, L - 8, 0.05), b.std('#4a8fe8', { emissive: '#3070d0', rough: 0.3, name: 'lit' }), { p: [0, T / 2 + 0.1, 0] });
  b.add(lit.part, G.merge(Array.from({ length: 12 }, (_, i) => G.rbox(10, 0.12, 10, 2).translate(-20 + (i % 4) * 13.3, 0, -20 + Math.floor(i / 4) * 13.3 - 4))), b.std('#f2f2f0', { emissive: '#bbbbbb', rough: 0.3, name: 'icons' }), { p: [0, T / 2 + 0.2, 0] });

  const o = [0, 0, 0];
  b.clip('light_up', [{ node: lit.pivot, scale: [[0, [1, 1, 1]], [0.15, [0.001, 0.001, 0.001]], [0.5, [1, 1, 1]]] }]);
  const sh = (t, k) => [t, [Math.sin(t * 60) * 0.9 * k, 0, Math.cos(t * 47) * 0.6 * k]];
  b.clip('ring', [{ node: ph, move: Array.from({ length: 21 }, (_, i) => sh(i * 0.05, i % 20 === 0 ? 0 : 1)) }]);
  b.clip('flip', [{ node: ph, rotate: [[0, o], [1.5, [0, 0, Math.PI]]], move: [[0, o], [0.75, [0, 40, 0]], [1.5, o]] }]);
}

const shell = ['part_screen_glass', 'part_display', 'part_back_cover'];
export const actions = [
  { id: 'light_up', label: 'Wake the screen', description: 'The display switches off and comes back on with the home screen.', parts: ['part_screen_light', 'part_display'], durationSec: 0.5, loop: false, reversible: true },
  { id: 'ring', label: 'Ring', description: 'The vibration motor makes the whole phone buzz on the table.', parts: ['part_vibration_motor', 'part_speaker'], durationSec: 1, loop: true, reversible: true },
  { id: 'flip', label: 'Flip it over', description: 'The phone turns over to show the camera on the back.', parts: ['part_camera', 'part_back_cover'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Removes the glass front, the display and the back glass to show the battery and the logic board.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
