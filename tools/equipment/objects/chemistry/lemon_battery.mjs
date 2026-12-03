// A lemon cell, one unit is a centimetre: a lemon on a saucer with a zinc nail and a copper strip pushed into it, wired to a small LED on a board.
// The juice is the electrolyte. The electron_flow path is drawn along the wires, in metres.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A lemon with a galvanised nail and a copper strip pushed into it, wired to a small red LED on a board. The acid juice makes a cell that lights the LED. Show the current flow, light the LED, or cut the lemon open to see the metals in the juice.',
};

const NAIL = [-1.6, 3];
const COPPER = [1.6, 3];

export async function build(b) {
  const { G } = b;
  const saucer = b.part('saucer', b.root, { label: 'Saucer', info: 'A saucer to catch any juice and stop the lemon rolling.', fixed: true });
  b.add(saucer, G.profile([[0, 0], [4.8, 0], [5.8, 0.35, 1], [6.2, 0.9], [5.6, 0.9], [0, 0.5]], { seg: 32, smooth: 1 }), 'ceramic:#e8e4d8');
  const skin = b.part('skin', b.root, { label: 'Lemon skin', info: 'The yellow peel. It is waxy so the lemon does not dry out. Lemon juice is acidic, which means it has a lot of hydrogen ions: the juice is about 5 per cent citric acid.' });
  b.add(skin, G.blob(1, { seed: 6, amp: 0.025, ws: 30, hs: 22, squash: [4.6, 3.1, 3.1] }), b.std('#efd22b', { rough: 0.62, coat: 0.2, double: true, name: 'lemon_skin' }), { p: [0, 3.4, 0] });
  b.add(skin, G.cone(0.65, 1.3, 10).rotateZ(-Math.PI / 2), b.std('#e5c61f', { rough: 0.7, name: 'lemon_tip' }), { p: [4.9, 3.4, 0] });
  const flesh = b.part('flesh', b.root, { label: 'Juicy flesh', info: 'Segments full of sour juice. The juice is the electrolyte, a liquid with ions in it that can carry charge between the two metals.' });
  b.add(flesh, G.blob(1, { seed: 6, amp: 0.02, ws: 28, hs: 20, squash: [4.35, 2.85, 2.85] }), b.std('#f4e27a', { rough: 0.6, coat: 0.15, double: true, name: 'lemon_flesh' }), { p: [0, 3.4, 0] });
  const nail = b.part('zinc_nail', b.root, { label: 'Zinc nail', info: 'A nail coated in zinc, called galvanised. Zinc atoms give up electrons easily and go into the juice as ions, so this is the negative terminal of the cell. The zinc is slowly used up.' });
  b.add(nail, G.cyl(0.24, 0.24, 6.2, 10), b.std('#7f8790', { metal: 0.9, rough: 0.45, name: 'zinc' }), { p: [NAIL[0], NAIL[1] + 2.6, 0] });
  b.add(nail, G.cyl(0.7, 0.7, 0.2, 14), b.std('#7f8790', { metal: 0.9, rough: 0.45, name: 'zinc' }), { p: [NAIL[0], 5.8, 0] });
  const cu = b.part('copper_strip', b.root, { label: 'Copper strip', info: 'A strip of copper. Copper holds on to electrons more tightly than zinc does, so electrons pushed out of the zinc are pulled round the wire to it. Hydrogen ions take them up here. This is the positive terminal.' });
  b.add(cu, G.box(2.0, 6.0, 0.16), b.std('#d27a46', { metal: 0.9, rough: 0.35, name: 'copper_strip' }), { p: [COPPER[0], COPPER[1] + 2.2, 0] });

  const board = b.part('board', b.root, { label: 'Board', info: 'A small wooden board with the LED on it.', fixed: true });
  b.add(board, G.rbox(10, 1, 5, 0.2), 'wood', { p: [0, 0.5, 9.5] });
  const led = b.part('led', b.root, { label: 'LED', info: 'A light emitting diode. It needs about 1.8 volts to light, and one lemon gives only about 0.9 volts, so a real one needs two or three lemons in a row. A low-power red LED does glow dimly.' });
  b.add(led, G.profile([[0, 0], [1, 0], [1, 0.4], [0.9, 1.6], [0.5, 2.1], [0, 2.2]], { seg: 20, smooth: 3 }), b.std('#d6453d', { alpha: 0.82, rough: 0.2, emissive: '#6a0f10', double: true, name: 'led_dome' }), { p: [0, 1, 9.5] });
  b.add(led, G.cyl(0.07, 0.07, 1, 6), 'steel', { p: [-0.35, 1.0, 9.5] });
  const wires = b.part('wires', b.root, { label: 'Wires', info: 'Copper wires covered in plastic, with a metal clip at each end. They carry electrons from the nail round to the LED and back to the copper strip, so the circuit is a loop.' });
  const nailTop = [NAIL[0], 6, 0];
  const cuTop = [COPPER[0], 6, 0];
  const w1 = [nailTop, [-3.2, 6.6, 3.5], [-3, 3.5, 7.5], [-0.5, 1.3, 9.5]];
  const w2 = [cuTop, [3.2, 6.8, 3.5], [3.4, 3.5, 7.5], [0.6, 1.3, 9.5]];
  b.add(wires, G.sweep(w1, 0.14, { seg: 30, radial: 6 }), b.std('#1f5fb0', { rough: 0.5, name: 'wire_blue' }));
  b.add(wires, G.sweep(w2, 0.14, { seg: 30, radial: 6 }), b.std('#d6453d', { rough: 0.5, name: 'wire_red' }));
  b.add(wires, G.merge([nailTop, cuTop].map((p) => G.rbox(0.9, 0.4, 0.5, 0.1).translate(...p))), b.std('#9aa0a8', { metal: 0.9, rough: 0.4, name: 'clip' }));
}

const shell = ['part_skin', 'part_flesh'];
const path = (pts) => pts.map((p) => p.map((v) => +(v * 0.01).toFixed(4)));
export const actions = [
  { id: 'current', label: 'Show the current', description: 'Dots of charge run out of the zinc nail, along the blue wire, through the LED and back along the red wire to the copper strip. Inside the lemon the juice carries ions between the two metals to finish the loop.', parts: ['part_zinc_nail', 'part_wires', 'part_copper_strip', 'part_led'], durationSec: 3, loop: true, reversible: true, effects: [
    { id: 'electron_flow', part: 'part_wires', params: { path: path([[-1.6, 6, 0], [-3.2, 6.6, 3.5], [-3, 3.5, 7.5], [-0.5, 1.3, 9.5], [0.6, 1.3, 9.5], [3.4, 3.5, 7.5], [3.2, 6.8, 3.5], [1.6, 6, 0]]), speed: 0.12 } },
    { id: 'glow_pulse', part: 'part_led' },
  ] },
  { id: 'light_led', label: 'Light the LED', description: 'The red LED glows faintly, powered by nothing but a lemon, a nail and a piece of copper.', parts: ['part_led'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_led' }] },
  { id: 'cutaway', label: 'Cut the lemon open', description: 'Cuts the lemon in half so you can see the zinc nail and the copper strip standing in the juice, not touching each other.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
