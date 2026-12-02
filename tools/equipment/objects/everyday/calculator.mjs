
// A pocket calculator lying on a desk, one unit is a centimetre: 8.4 by 14.2 cm and 1.5 cm thick, with 19 keys in five rows and a
// solar cell. Inside, a circuit board, a chip and a button battery. The display reads 12345.67.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A pocket calculator with a grey display, a solar cell, five rows of number and operator keys, and a circuit board and battery inside. Press the keys row by row, light up the display, or lift the top off to see the chip.',
};

const ROWS = [
  [['C', 'r'], ['M', 'o'], ['%', 'o'], ['/', 'o']],
  [['7'], ['8'], ['9'], ['X', 'o']],
  [['4'], ['5'], ['6'], ['-', 'o']],
  [['1'], ['2'], ['3'], ['+', 'o']],
  [['0', 'w'], ['.'], ['=', 'e']],
];
const COL = { r: '#d8453a', o: '#e8892a', e: '#3b73d1' };

export async function build(b) {
  const { G } = b;
  const body = b.part('body', b.root, { label: 'Case', info: 'A shell of hard plastic, in two halves held by screws. It protects the circuit board and holds the keys in place. The case is thin because the parts inside are very small.' });
  b.add(body, G.rbox(8.4, 1.5, 14.2, 0.6), b.std('#2b2f36', { rough: 0.55, name: 'calc_case' }), { p: [0, 0.75, 0] });
  b.add(body, G.rbox(7.4, 0.12, 13.2, 0.3), b.std('#3a3f48', { rough: 0.5, name: 'calc_face' }), { p: [0, 1.5, 0] });
  const dp = b.part('display', b.root, { label: 'Display', info: 'A liquid crystal display. Seven small bars make up each digit, and a bar goes dark when a voltage is put across it. It reflects light, not makes it, so it uses almost no power. This one shows 12345.67.' });
  b.add(dp, G.rbox(6.8, 0.2, 2.2, 0.1), b.std('#b6c8a2', { rough: 0.35, name: 'lcd' }), { p: [0, 1.62, -4.5] });
  b.add(dp, G.text('12345.67', { size: 0.95, depth: 0.04, weight: 0.17 }).rotateX(-Math.PI / 2), b.std('#232a1c', { rough: 0.5, name: 'lcd_digits' }), { p: [0.05, 1.74, -4.4] });
  const sol = b.part('solar_cell', b.root, { label: 'Solar cell', info: 'A strip of silicon that turns light into a little electricity. In light it powers the chip, so the calculator needs no battery change, while the battery inside holds the memory in the dark.' });
  b.add(sol, G.rbox(4.6, 0.12, 0.9, 0.04), b.std('#3a2a1c', { rough: 0.35, name: 'solar' }), { p: [0, 1.58, -6.1] });
  b.add(sol, G.merge([-1.5, -0.5, 0.5, 1.5].map((x) => G.box(0.04, 0.02, 0.8).translate(x, 0, 0))), b.std('#b8b8c0', { metal: 0.6, rough: 0.4, name: 'solar_line' }), { p: [0, 1.65, -6.1] });
  const rows = [];
  ROWS.forEach((row, r) => {
    const z = -1.3 + r * 1.95;
    const mv = b.moving(`key_row_${r + 1}`, b.root, { at: [0, 2.0, z], label: ['Top row keys', 'Second row keys', 'Third row keys', 'Fourth row keys', 'Bottom row keys'][r], info: ['The clear key, the memory key and the percent and divide operators.', 'The digits 7, 8 and 9 and the multiply key.', 'The digits 4, 5 and 6 and the minus key.', 'The digits 1, 2 and 3 and the plus key.', 'The zero key, the decimal point and the equals key, which shows the answer.'][r] });
    let x = -3.0;
    for (const [ch, kind] of row) {
      const w = kind === 'w' ? 3.55 : 1.65;
      const cx = x + w / 2;
      const col = kind ? COL[kind] ?? '#e8e8ea' : '#e8e8ea';
      const g = G.rbox(w, 0.5, 1.5, 0.2);
      b.add(mv.part, g, b.std(kind === 'w' ? '#e8e8ea' : col, { rough: 0.5, name: `key_${kind ?? 'n'}` }), { p: [cx, 1.8, z] });
      b.add(mv.part, G.text(ch, { size: 0.7, depth: 0.04, weight: 0.12 }).rotateX(-Math.PI / 2), b.std(kind && kind !== 'w' ? '#f6f6f6' : '#2a2a2e', { rough: 0.6, name: 'key_print' }), { p: [cx - (ch === '0' ? 0 : 0.0), 2.07, z + 0.05] });
      x += w + 0.3;
    }
    rows.push(mv.pivot);
  });
  const ci = b.part('circuit_board', b.root, { label: 'Circuit board', info: 'A green board of fibreglass with copper tracks. A chip about the size of a fingernail does all the sums: it adds in binary, using only 0 and 1, and the tracks join it to the keys and the display. The battery keeps a small current for the memory.' });
  b.add(ci, G.rbox(7.4, 0.16, 12.8, 0.05), b.std('#2f7a4a', { rough: 0.5, name: 'pcb' }), { p: [0, 0.5, 0] });
  b.add(ci, G.rbox(2.2, 0.3, 2.2, 0.1), b.std('#1a1c20', { rough: 0.5, name: 'chip' }), { p: [0, 0.73, -1.5] });
  b.add(ci, G.merge(Array.from({ length: 8 }, (_, i) => G.box(0.12, 0.04, 0.4).translate(-1.35 + (i % 4) * 0.9 + (i > 3 ? 0 : 0), 0.62, -2.9 + (i > 3 ? 2.8 : 0)))), b.std('#d8c8a0', { metal: 0.4, rough: 0.5, name: 'chip_pins' }));
  b.add(ci, G.cyl(1.1, 1.1, 0.3, 20), b.std('#c8ccd2', { metal: 0.5, rough: 0.5, name: 'battery' }), { p: [0, 0.73, 3.8] });
  b.clip('press_keys', rows.map((n, i) => ({ node: n, move: [[0, [0, 0, 0]], [0.2 + i * 0.5, [0, 0, 0]], [0.45 + i * 0.5, [0, -0.28, 0]], [0.8 + i * 0.5, [0, 0, 0]], [3.2, [0, 0, 0]]] })));
}

const shell = ['part_body', 'part_display', 'part_solar_cell', 'part_key_row_1', 'part_key_row_2', 'part_key_row_3', 'part_key_row_4', 'part_key_row_5'];
export const actions = [
  { id: 'press_keys', label: 'Press the keys', description: 'The five rows of keys are pressed down one after the other from the top row to the bottom row, as the keys are used to type a sum.', parts: ['part_key_row_1', 'part_key_row_2', 'part_key_row_3', 'part_key_row_4', 'part_key_row_5'], durationSec: 3.2, loop: true, reversible: true },
  { id: 'light_display', label: 'Light up the display', description: 'The display and the solar cell glow, to show which part shows the answer and which part collects the light that powers it.', parts: ['part_display', 'part_solar_cell'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_display' }] },
  { id: 'cutaway', label: 'Lift the top off', description: 'Cuts the top half of the case, the keys, the display and the solar cell away to show the circuit board, the chip and the battery.', parts: shell, params: { shell, axis: 'y' }, durationSec: 1.4, loop: false, reversible: true },
];
