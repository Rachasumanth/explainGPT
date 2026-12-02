
// A microcontroller development board (Arduino Uno style) at true size, one unit is a millimetre: 68.6 mm by 53.3 mm. A microcontroller
// is a whole small computer on one chip, with a processor, memory and input and output pins. The chip is cut open to show the die, which in
// reality is about 3 mm across, and the blocks on it are drawn in sketch form, not as the real layout.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'A microcontroller board with a 28-pin chip in a socket, USB and power connectors, a voltage regulator, a crystal, a reset button, rows of pin sockets and status LEDs. Cut the chip open to see the processor, memory and input-output blocks on its die. Blink the LED, send data from the USB, or press reset.',
};

const BX = 68.6;
const BZ = 53.3;
const PY = 6;
const PT = 1.6;
const TOP = PY + PT;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const so = b.part('standoffs', root, { label: 'Standoffs', info: 'Four small spacers that keep the solder points under the board off the table.', fixed: true });
  for (const [x, z] of [[-30, -20], [30, -20], [-30, 22], [31, 22]]) b.add(so, G.cyl(2.2, 2.2, PY, 6), 'brass', { p: [x, PY / 2, z] });

  const pcb = b.part('board', root, { label: 'Circuit board', info: 'A flat board of fibreglass with copper tracks on both faces that join the parts. The blue is a protective lacquer. The printed white names the pins. The small copper tracks carry signals and the wider ones carry power.' });
  b.add(pcb, G.rbox(BX, PT, BZ, 0.6), b.std('#1a5a9a', { rough: 0.4, coat: 0.6, name: 'pcb' }), { p: [0, PY + PT / 2, 0] });
  b.add(pcb, G.merge(Array.from({ length: 20 }, (_, i) => G.box(18 + (i % 4) * 5, 0.05, 0.4).translate(-8 + (i % 5) * 4, 0, -15 + i * 1.5))), b.std('#c9a868', { metal: 1, rough: 0.4, name: 'trace' }), { p: [0, TOP + 0.03, 0] });

  const chip = b.part('chip', root, { label: 'Microcontroller chip', info: 'The black chip with 28 legs. It is a whole computer: a processor that runs the program, flash memory that stores it and keeps it with the power off, RAM for working data, and circuits that read pins, count time and talk over serial links. This chip, the ATmega328, runs at 16 million steps a second.' });
  const CX = 12;
  const CZ = -4;
  b.add(chip, G.rbox(34.8, 4, 7.6, 0.4), b.std('#1c1c1e', { rough: 0.5, double: true, name: 'package' }), { p: [CX, TOP + 4.5, CZ] });
  b.add(chip, G.cyl(1.2, 1.2, 0.3, 10), b.std('#3a3a3e', { rough: 0.6, name: 'notch' }), { p: [CX - 15, TOP + 6.55, CZ + 2] });
  b.add(chip, G.merge(Array.from({ length: 14 }, (_, i) => [-1, 1].map((s) => G.box(0.5, 4.2, 1.4).translate(-16.5 + i * 2.54, 0, s * 4.4)).map((g) => g)).flat()), b.std('#c9ccd0', { metal: 1, rough: 0.3, name: 'pins' }), { p: [CX, TOP + 4.0, CZ] });
  b.add(chip, G.rbox(36, 2.5, 9, 0.3), b.std('#2a2a2e', { rough: 0.6, name: 'socket' }), { p: [CX, TOP + 1.25, CZ] });
  const die = b.part('die', root, { label: 'Silicon die', info: 'The real chip is a sliver of silicon about 3 millimetres square with millions of transistors in layers, wired together by tiny aluminium or copper lines. It is joined to the pins by wires thinner than a hair, called bond wires.' });
  b.add(die, G.box(9, 0.5, 4.4), b.std('#6a6a78', { metal: 0.6, rough: 0.3, name: 'silicon' }), { p: [CX, TOP + 4.0, CZ] });
  const blocks = [['cpu', '#e86a3a', -2.8, -1.1, 2.8, 1.8], ['flash', '#4a9ae8', 1.0, -1.1, 3.6, 1.8], ['ram', '#6ad06a', -3.8, 1.1, 2.4, 1.3], ['adc', '#e8c83a', -1.2, 1.1, 1.6, 1.3], ['io', '#b06ae8', 1.2, 1.1, 3.8, 1.3]];
  for (const [n, c, x, z, w, d] of blocks) b.add(die, G.box(w, 0.2, d), b.std(c, { rough: 0.5, name: `die_${n}` }), { p: [CX + x, TOP + 4.35, CZ + z] });
  b.add(die, G.merge([-3.5, 3.5].map((x) => [-1.6, 1.6].map((z) => G.sweep([[CX + x, TOP + 4.3, CZ + z], [CX + x * 1.4, TOP + 5.1, CZ + z * 1.8], [CX + x * 2.0, TOP + 4.0, CZ + z * 2.5]], 0.08, { seg: 8, radial: 4 }))).flat()), b.std('#d8b848', { metal: 1, rough: 0.3, name: 'bond_wire' }));

  const usb = b.part('usb_connector', root, { label: 'USB connector', info: 'A square metal socket for a USB cable. It brings in 5 volts of power and a serial link to a computer so that a new program can be loaded and the board can print messages.' });
  b.add(usb, G.rbox(16, 11, 12, 0.5), b.std('#c9ccd0', { metal: 1, rough: 0.3, name: 'usb' }), { p: [-BX / 2 + 4, TOP + 5.5, -13.5] });
  const pj = b.part('power_jack', root, { label: 'Power jack', info: 'A round socket for a battery or a plug-in supply of 7 to 12 volts. A regulator on the board brings it down to 5 volts and 3.3 volts for the chips.' });
  b.add(pj, G.rbox(14, 11, 9, 0.5), b.std('#1c1c1e', { rough: 0.5, name: 'jack' }), { p: [-BX / 2 + 3, TOP + 5.5, 14] });
  b.add(pj, G.cyl(2.6, 2.6, 4, 10).rotateZ(Math.PI / 2), 'steel', { p: [-BX / 2 - 3, TOP + 5.5, 14] });
  const vr = b.part('voltage_regulator', root, { label: 'Voltage regulator', info: 'A chip that turns the changing input voltage into a steady 5 volts. The extra voltage is lost as heat, so the metal tab gets warm. A stable supply matters since the chip would crash if it dipped.' });
  b.add(vr, G.rbox(6.5, 2.4, 9, 0.3), b.std('#1c1c1e', { rough: 0.5, name: 'regulator' }), { p: [-18, TOP + 1.2, 16] });
  b.add(vr, G.box(6.5, 0.5, 5.5), 'steel', { p: [-18, TOP + 2.65, 15] });
  const xt = b.part('crystal', root, { label: 'Crystal', info: 'A tiny slice of quartz in a metal can that vibrates 16 million times a second when a voltage is put across it. It is the clock: each vibration is a beat that the chip uses to time its steps.' });
  b.add(xt, G.rbox(11, 3.4, 4.7, 0.9), 'steel', { p: [0, TOP + 1.7, 16] });
  const rb = b.moving('reset_button', root, { at: [-28, TOP + 4.5, -3], label: 'Reset button', info: 'A small switch that connects the reset pin to ground. Pressing it restarts the program from the beginning.' });
  b.add(rb.part, G.box(7, 3.4, 7), b.std('#2a2a2e', { rough: 0.5, name: 'switch' }), { p: [-26, TOP + 1.7, 4] });
  b.add(rb.part, G.cyl(2.2, 2.2, 2.2, 10), b.std('#d6453d', { rough: 0.5, name: 'button' }), { p: [-26, TOP + 4.5, 4] });
  const hd = b.part('pin_headers', root, { label: 'Pin sockets', info: 'Rows of sockets along the edges. The long rows on top carry the digital pins, which can be set to output or read a high or low voltage, and the shorter rows below have the analogue inputs and the power pins. Wires and add-on boards plug in here.' });
  for (const [x0, n, z] of [[-14, 10, -BZ / 2 + 2.5], [8, 8, -BZ / 2 + 2.5], [-8, 6, BZ / 2 - 2.5], [10, 8, BZ / 2 - 2.5]]) b.add(hd, G.rbox(n * 2.54, 8.5, 2.54, 0.2), b.std('#1c1c1e', { rough: 0.5, name: 'header' }), { p: [x0 + (n * 2.54) / 2 - 8, TOP + 4.25, z] });
  const led = b.part('status_leds', root, { label: 'Status LEDs', info: 'Small lights: one that shows power, two that flash when data is going over the serial link and one linked to a pin so that a simple program can blink it. A blinking light is the first program everyone writes.' });
  b.add(led, G.rbox(3.2, 1.2, 1.7, 0.2), b.std('#3a9a3a', { emissive: '#1a6a1a', rough: 0.4, name: 'led_on' }), { p: [24, TOP + 0.6, 21] });
  const bl = b.moving('led_pin13', root, { at: [26, TOP + 1, 15], label: 'Blink LED', info: 'The LED joined to digital pin 13. A program turns the pin high and low once a second, and the light blinks.' });
  b.add(bl.part, G.rbox(3.2, 1.2, 1.7, 0.2), b.std('#ff9a1a', { emissive: '#ff6a00', rough: 0.4, name: 'led_blink' }), { p: [26, TOP + 0.6, 15] });
  b.add(bl.part, G.sphere(3, 10, 8), b.std('#ffb040', { emissive: '#ff8a1a', alpha: 0.3, rough: 1, name: 'led_light' }), { p: [26, TOP + 2, 15] });
  b.place(bl.pivot, { p: [26, TOP + 1, 15], s: 0.001 });

  b.clip('blink', [{ node: bl.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [1, 1, 1]], [1, [1, 1, 1]], [1.01, [0.001, 0.001, 0.001]], [2, [0.001, 0.001, 0.001]]] }]);
  b.clip('press_reset', [{ node: rb.pivot, move: [[0, [0, 0, 0]], [0.2, [0, -1.6, 0]], [0.5, [0, 0, 0]]] }]);
}

const shell = ['part_chip'];
export const actions = [
  { id: 'blink', label: 'Blink the LED', description: 'The program sets pin 13 high and then low once a second and the orange LED goes on and off.', parts: ['part_led_pin13', 'part_chip', 'part_status_leds'], durationSec: 2, loop: true, reversible: true },
  { id: 'data', label: 'Send data over USB', description: 'Data flows from the USB connector to the chip, where the program is stored, and the status lights flicker.', parts: ['part_usb_connector', 'part_chip', 'part_board', 'part_status_leds'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_board', params: { path: [[-30, 12, -13.5], [-18, 8, -10], [-5, 8, -6], [-5, 8, -4], [12, 11, -4]], speed: 18 } }, { id: 'glow_pulse', part: 'part_status_leds' }] },
  { id: 'press_reset', label: 'Press reset', description: 'The reset button is pressed and let go. The chip restarts its program from the beginning.', parts: ['part_reset_button'], durationSec: 0.5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Open the chip', description: 'Cuts the black plastic of the chip in half to show the silicon die: processor, flash, RAM, converter and input-output blocks, joined to the pins by bond wires.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
