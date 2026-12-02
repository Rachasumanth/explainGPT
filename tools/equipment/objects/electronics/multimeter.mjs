import { rng } from '../../kit.mjs';

// A handheld digital multimeter lying face up with its test leads, one unit is a millimetre: 96 mm wide, 186 mm long and 38 mm thick,
// the size of a typical 3.5 digit meter. The dial shows 7 settings, a real one has 12 or more.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'A digital multimeter lying on the bench with a red and a black test lead: the display, the rotary dial with its settings, buttons, three sockets, and inside, the circuit board, battery, fuse and the switch contacts. Turn the dial, take a reading, touch the probes together, cut the case open.',
};

const T = 36;
const DEG = Math.PI / 180;
const flat = [-Math.PI / 2, 0, 0];

export async function build(b) {
  const { G } = b;
  const rand = rng('multimeter');
  const hol = b.part('case', b.root, { label: 'Case and rubber holster', info: 'A tough plastic case with a yellow rubber holster that protects the meter from knocks and drops, and helps stop shocks reaching the hands. A good meter has a safety rating, such as CAT III 600 V, which tells how big the surge it can survive. Never use a meter in a place it is not rated for.' });
  b.add(hol, G.rbox(96, 14, 186, 6), b.std('#e8a820', { rough: 0.85, name: 'holster' }), { p: [0, 7, 0] });
  b.add(hol, G.rbox(90, 22, 180, 4), b.std('#e8a820', { rough: 0.85, name: 'holster' }), { p: [0, 18, 0] });
  b.add(hol, G.rbox(80, 12, 168, 4), b.std('#4a4e56', { rough: 0.55, coat: 0.3, name: 'meter_case' }), { p: [0, T - 5, 0] });

  const lcd = b.part('display', b.root, { label: 'LCD display', info: 'A liquid-crystal screen of 3.5 digits (the first can only be 1 or blank) that shows the reading, with the unit and the type of current (AC or DC). A small, signed, 4-digit number and a decimal point. A liquid crystal twists light only when a voltage is applied, and a tiny chip in the meter drives each of the segments.' });
  b.add(lcd, G.rbox(62, 2, 32, 2), b.std('#a8b8a0', { rough: 0.2, coat: 0.9, name: 'lcd' }), { p: [0, T + 0.8, -62] });
  b.add(lcd, G.text('V', { size: 6, depth: 0.4, weight: 0.8 }), b.std('#1c261e', { rough: 0.5, name: 'lcd_ink' }), { p: [24, T + 1.9, -52], r: flat });
  b.add(lcd, G.text('DC', { size: 5, depth: 0.4, weight: 0.7 }), b.std('#1c261e', { rough: 0.5, name: 'lcd_ink' }), { p: [-22, T + 1.9, -73], r: flat });
  const ra = b.moving('reading_a', b.root, { at: [0, T + 2, -62], label: 'Reading: 9.12 volts', info: 'The reading of a fresh 9 volt battery: 9.12 volts. A multimeter measures voltage by comparing it with an internal reference, and shows the answer as digits. A new 9 volt battery reads a little over 9 volts, and when it is flat it reads below 7.' });
  b.add(ra.part, G.text('9.12', { size: 18, depth: 0.4, weight: 2.2 }), b.std('#1c261e', { rough: 0.5, name: 'lcd_ink' }), { p: [-2, T + 1.9, -60], r: flat });
  const rb = b.moving('reading_b', b.root, { at: [0, T + 2, -62], label: 'Reading: 0.00 volts', info: 'The reading with the probes touching nothing, or touching each other: 0.00 volts. When the leads are shorted there is no voltage between them. On the continuity setting the meter would beep instead.' });
  b.add(rb.part, G.text('0.00', { size: 18, depth: 0.4, weight: 2.2 }), b.std('#1c261e', { rough: 0.5, name: 'lcd_ink' }), { p: [-2, T + 1.9, -60], r: flat });
  b.place(rb.pivot, { p: [0, T + 2, -62], s: 0.001 });

  const dial = b.moving('dial', b.root, { at: [0, T, 18], label: 'Rotary dial', info: 'The big knob that picks the function and the range. Inside, it turns a switch with metal contacts that joins the right resistors and amplifiers to the meter chip. The setting must match what you measure: if you set it to measure current and put it across a battery you can blow the fuse.' });
  b.add(dial.part, G.at(G.rcyl(22, 9, 2.5, 40), {}), b.std('#2a2c30', { rough: 0.45, coat: 0.35, name: 'dial' }), { p: [0, T + 4.5, 18] });
  b.add(dial.part, G.at(G.cyl(18, 18, 0.6, 40), {}), b.std('#5a5e66', { rough: 0.4, metal: 0.4, name: 'dial_face' }), { p: [0, T + 9.2, 18] });
  b.add(dial.part, G.rbox(3, 1, 20, 0.5), b.std('#e04a3a', { rough: 0.5, name: 'pointer' }), { p: [0, T + 9.8, 8], r: [0, 0, 0] });
  const lb = b.part('dial_labels', b.root, { label: 'Dial settings', info: 'The settings printed round the dial: V with a straight line is DC volts, V with a wave is AC volts, the omega sign is ohms for resistance (a sound sign beside it is continuity), A is amperes of current, and the OFF position turns the battery off. Each is split into ranges, like 200 mV or 20 V.' });
  [['OFF', -150], ['V', -100], ['V~', -50], ['Ω', 0], ['A', 50], ['HZ', 100], ['°C', 150]].forEach(([t, ang]) => {
    const a = ang * DEG;
    b.add(lb, G.text(t, { size: 6, depth: 0.3, weight: 0.8 }), b.std('#f2f2f0', { rough: 0.6, name: 'dial_label' }), { p: [Math.sin(a) * 34, T + 0.6, 18 - Math.cos(a) * 34], r: flat });
    b.add(lb, G.box(1.4, 0.4, 5), b.std('#f2f2f0', { rough: 0.6, name: 'dial_label' }), { p: [Math.sin(a) * 26.5, T + 0.4, 18 - Math.cos(a) * 26.5], r: [0, a, 0] });
  });
  const bt = b.part('buttons', b.root, { label: 'Buttons', info: 'HOLD freezes the number on the screen so it can be read when the probes are in an awkward place. RANGE picks the range by hand, instead of letting the meter find it itself, which it does on auto range. They press on contacts on the board beneath.' });
  for (const [x, txt] of [[-25, 'HOLD'], [25, 'RANGE']]) { b.add(bt, G.rbox(24, 5, 11, 2), b.std('#8a8e96', { rough: 0.5, coat: 0.3, name: 'button' }), { p: [x, T + 1, -28] }); b.add(bt, G.text(txt, { size: 4, depth: 0.2, weight: 0.5 }), b.std('#101214', { rough: 0.5, name: 'button_label' }), { p: [x, T + 3.6, -28], r: flat }); }
  const jk = b.part('sockets', b.root, { label: 'Input sockets', info: 'Three sockets for the leads. COM (black) is common, always used. The red lead goes to the one with V and the omega sign for voltage and resistance, which is protected by the fuse, or to the 10 A socket for big currents, which has its own thick shunt. A wrong socket for the setting gives a wrong reading, or a blown fuse.' });
  [[-30, '#1a1a1c', 'COM'], [0, '#d6232b', 'VΩ'], [30, '#d6232b', '10A']].forEach(([x, col, t]) => {
    b.add(jk, G.profile([[0, 0], [7, 0, 1], [7, 4], [4.6, 4], [4.6, -2]], { seg: 24 }), b.std(col, { rough: 0.5, coat: 0.4, name: 'socket_ring' }), { p: [x, T - 0.4, 74] });
    b.add(jk, G.cyl(3.2, 3.2, 1, 16), b.std('#0a0a0c', { rough: 0.7, name: 'hole' }), { p: [x, T + 3.6, 74] });
    b.add(jk, G.text(t, { size: 4.5, depth: 0.2, weight: 0.6 }), b.std('#f2f2f0', { rough: 0.6, name: 'socket_label' }), { p: [x, T + 0.6, 87], r: flat });
  });

  // Test leads
  const mkProbe = (id, label, info, side, col) => {
    const mv = b.moving(id, b.root, { at: [side * 38, 4, 150], label, info });
    b.add(mv.part, G.at(G.rcyl(4.5, 70, 2, 16), { r: [Math.PI / 2, 0, 0] }), b.std(col, { rough: 0.5, coat: 0.5, name: `${id}_handle` }), { p: [side * 38, 5, 140] });
    b.add(mv.part, G.at(G.cone(1.4, 38, 10), { r: [Math.PI / 2, 0, 0] }), b.std('#aeb4bb', { metal: 1, rough: 0.25, name: 'probe_tip' }), { p: [side * 38, 5, 194], s: [1, 1, 1] });
    b.add(mv.part, G.at(G.cyl(5.5, 5.5, 6, 16), { r: [Math.PI / 2, 0, 0] }), b.std('#1a1a1c', { rough: 0.8, name: 'guard' }), { p: [side * 38, 5, 176] });
    return mv;
  };
  const pr = mkProbe('red_probe', 'Red probe', 'The red test lead goes in the socket for volts, ohms or current, and is touched to the positive side of what is measured. The handle is insulated and has a finger guard, and a sharp metal tip. Always hold the probes by the handles, behind the guards.', 1, '#d6232b');
  const pk = mkProbe('black_probe', 'Black probe', 'The black test lead goes in the COM socket, and is touched to the negative side or ground. In a measurement of voltage the two probes are put across the part, in parallel, and in a measurement of current the meter is put in the line, in series.', -1, '#1a1a1c');
  const ld = b.part('leads', b.root, { label: 'Test leads', info: 'Two flexible cables of many fine copper strands inside thick silicone insulation, which stays soft in the cold, with a shrouded plug at each end that cannot be touched when plugged in. The wire is thick enough that its own resistance, a few hundredths of an ohm, does not change the reading.' });
  b.add(ld, G.sweep([[30, T + 3, 82], [58, 20, 110], [52, 4, 130], [38, 5, 100]], 2.2, { seg: 20, radial: 6 }), b.std('#d6232b', { rough: 0.8, name: 'lead_red' }));
  b.add(ld, G.sweep([[-30, T + 3, 82], [-58, 20, 110], [-52, 4, 125], [-38, 5, 100]], 2.2, { seg: 20, radial: 6 }), b.std('#1a1a1c', { rough: 0.8, name: 'lead_black' }));

  // Inside
  const pcb = b.part('circuit_board', b.root, { label: 'Circuit board', info: 'A green board under the front with the meter chip, a black blob of epoxy over a bare chip, the resistors and capacitors, and tracks of copper. The chip has a converter that turns the voltage into numbers and drives the screen, and it is where nearly all the work is done.' });
  b.add(pcb, G.rbox(72, 2, 150, 1), b.std('#1a6a3a', { rough: 0.5, coat: 0.5, name: 'pcb' }), { p: [0, T - 12, 0] });
  b.add(pcb, G.rbox(18, 3, 18, 1), b.std('#1a1a1c', { rough: 0.6, name: 'chip' }), { p: [0, T - 10, -36] });
  for (let i = 0; i < 12; i++) b.add(pcb, G.rbox(3, 2, 6, 0.5), b.std(['#c8a870', '#3a3a3e', '#a07830'][i % 3], { rough: 0.6, name: 'part' }), { p: [-28 + (i % 6) * 11, T - 10, 10 + Math.floor(i / 6) * 20 + rand() * 4], r: [0, (i % 2) * Math.PI / 2, 0] });
  const ba = b.part('battery', b.root, { label: '9 volt battery', info: 'A 9 V battery in a compartment at the back, which runs the chip and the screen. A multimeter takes very little current, so a battery lasts a year or more. Some meters use two AAA cells. The battery gives the power to measure resistance, by pushing a small current through the part.' });
  b.add(ba, G.rbox(26, 11, 48, 1.5), b.std('#2a2c30', { rough: 0.5, coat: 0.3, name: 'battery' }), { p: [0, T - 18, 36] });
  b.add(ba, G.rbox(22, 1.4, 14, 0.3), b.std('#c8ccd2', { metal: 1, rough: 0.3, name: 'battery_top' }), { p: [0, T - 11.8, 36] });
  const fu = b.part('fuse', b.root, { label: 'Fuse', info: 'A glass tube with a thin wire that melts if the current is too big, usually above 200 mA on the small ranges and 10 A on the big one. It stops a mistake, for example measuring the current of the mains, from wrecking the meter or hurting the user.' });
  b.add(fu, G.at(G.cyl(2.5, 2.5, 20, 12), { r: [0, 0, Math.PI / 2] }), b.std('#d8ecf8', { alpha: 0.5, rough: 0.05, coat: 1, double: true, name: 'fuse_glass' }), { p: [0, T - 8, 62] });
  b.add(fu, G.at(G.cyl(2.6, 2.6, 3, 12), { r: [0, 0, Math.PI / 2] }), 'steel', { p: [-9, T - 8, 62] });
  b.add(fu, G.at(G.cyl(2.6, 2.6, 3, 12), { r: [0, 0, Math.PI / 2] }), 'steel', { p: [9, T - 8, 62] });

  const turns = Array.from({ length: 5 }, (_, i) => [i * 0.8, [0, (i === 0 ? 0 : i === 1 ? -1.0 : i === 2 ? -2.0 : i === 3 ? -1.0 : 0), 0]]);
  b.clip('turn_dial', [{ node: dial.pivot, rotate: turns }]);
  b.clip('read', [
    { node: ra.pivot, scale: [[0, [1, 1, 1]], [0.6, [1, 1, 1]], [0.61, [0.001, 0.001, 0.001]], [2, [0.001, 0.001, 0.001]]] },
    { node: rb.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.6, [0.001, 0.001, 0.001]], [0.61, [1, 1, 1]], [2, [1, 1, 1]]] },
  ]);
  b.clip('touch', [
    { node: pr.pivot, move: [[0, [0, 0, 0]], [1, [-34, 0, 0]], [2, [-34, 0, 0]], [3, [0, 0, 0]]] },
    { node: pk.pivot, move: [[0, [0, 0, 0]], [1, [34, 0, 0]], [2, [34, 0, 0]], [3, [0, 0, 0]]] },
  ]);
}

const shell = ['part_case'];
export const actions = [
  { id: 'turn_dial', label: 'Turn the dial', description: 'The dial turns to different settings, one after the other, and back: each setting changes what the meter measures.', parts: ['part_dial', 'part_dial_labels'], durationSec: 3.2, loop: true, reversible: true },
  { id: 'read', label: 'Take a reading', description: 'The display changes from a reading of 9.12 volts to 0.00 volts, as the probes come off the battery. Play it backwards to see the reading come back.', parts: ['part_reading_a', 'part_reading_b', 'part_display'], durationSec: 2, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'touch', label: 'Touch the probes together', description: 'The two probes slide together until the tips touch and part again. On the continuity setting the meter would beep, since the circuit is closed.', parts: ['part_red_probe', 'part_black_probe'], durationSec: 3, loop: true, reversible: true },
  { id: 'cutaway', label: 'Open the case', description: 'Cuts the case through the middle, horizontally, to show the circuit board, the battery and the fuse inside.', parts: shell, params: { shell, axis: 'y' }, durationSec: 1.4, loop: false, reversible: true },
];
