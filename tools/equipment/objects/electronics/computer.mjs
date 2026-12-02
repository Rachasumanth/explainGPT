import { rod, spin } from '../../mech.mjs';

// Desktop computer at a desk, one unit is a centimetre. The tower stands to the right with its glass side facing +Z.
// Tower: 45 cm deep, 20 cm wide, 43 cm tall. Monitor 27 inch, desk 120 by 60 cm.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A desktop computer: monitor, keyboard and mouse on a desk, and a tower you can open with its motherboard, processor and cooler, memory sticks, graphics card, power supply, solid state drive and cooling fans. Boot it, spin the fans and follow data between the parts.',
};

const TX = 86;
const DESKY = 74;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const black = b.std('#1b1c1f', { rough: 0.45, coat: 0.3, name: 'case_black' });

  const desk = b.part('desk', root, { label: 'Desk', info: 'A plain wooden desk 75 centimetres high, the usual height for working at a computer.', fixed: true });
  b.add(desk, G.rbox(120, 3, 60, 0.6), 'wood', { p: [-10, DESKY + 1.5, 0] });
  for (const [x, z] of [[-65, -26], [45, -26], [-65, 26], [45, 26]]) b.add(desk, G.rbox(4, DESKY, 4, 0.5), 'woodDark', { p: [x, DESKY / 2, z] });

  const mon = b.part('monitor', root, { label: 'Monitor', info: 'The screen. It has about two million tiny dots called pixels, each made of a red, a green and a blue light. The computer tells each one how bright to be 60 times a second.', fixed: true });
  b.add(mon, G.rcyl(11, 1.6, 0.4, 24), black, { p: [-10, DESKY + 3.8, -12] });
  b.add(mon, G.box(5, 18, 2).translate(-10, DESKY + 12, -13), black);
  b.add(mon, G.rbox(61, 36, 3, 0.6), black, { p: [-10, DESKY + 29, -12.5] });
  b.add(mon, G.rbox(58, 33, 0.3, 0.1), b.std('#0a0c12', { rough: 0.1, coat: 0.9, name: 'screen_off' }), { p: [-10, DESKY + 29, -10.9] });
  const scr = b.moving('screen', root, { at: [-10, DESKY + 29, -10.6], label: 'Screen picture', info: 'A desktop picture lit up: the screen is on.' });
  b.add(scr.part, G.rbox(58, 33, 0.1, 0.05), b.std('#3b73d1', { emissive: '#2a60c0', rough: 0.3, name: 'wallpaper' }), { p: [-10, DESKY + 29, -10.6] });
  b.add(scr.part, G.merge(Array.from({ length: 8 }, (_, i) => G.rbox(4, 4, 0.1, 0.5).translate(-33 + (i % 2) * 6, DESKY + 41 - Math.floor(i / 2) * 6, -10.5))), b.std('#f2f2f0', { emissive: '#aaaaaa', rough: 0.4, name: 'icons' }));
  b.place(scr.pivot, { p: [-10, DESKY + 29, -10.6], s: 0.001 });

  const kb = b.part('keyboard', root, { label: 'Keyboard', info: 'A grid of switches. Each key press closes a contact under it, and a small chip works out which key it was and sends the number to the computer.', fixed: true });
  b.add(kb, G.rbox(44, 2, 14, 1), b.std('#2a2d33', { rough: 0.5, name: 'kb' }), { p: [-12, DESKY + 4, 16] });
  const rows = Array.from({ length: 5 }, (_, r) => G.merge(Array.from({ length: 14 }, (_, c) => G.rbox(2.4, 0.8, 2.2, 0.3).translate(-19 + c * 2.9 + (r % 2) * 0.6, 5.4, 11.5 + r * 2.5))));
  b.add(kb, G.merge(rows).translate(-12, DESKY - 0.0, 0), 'white');
  const mouse = b.part('mouse', root, { label: 'Mouse', info: 'A small light and sensor under it photograph the desk thousands of times a second. The chip sees which way the pattern slides and moves the pointer the same way.', fixed: true });
  b.add(mouse, G.at(G.sphere(3, 16, 10), { p: [25, DESKY + 4, 17], s: [1, 0.55, 1.6] }), b.std('#2a2d33', { rough: 0.4, coat: 0.5, name: 'mouse' }));

  // tower
  const tw = b.group('pivot_tower', root, { p: [TX, 0, 0] });
  const W = 10;
  const H = 43;
  const D = 22.5;
  const wallM = b.std('#2a2d33', { rough: 0.5, coat: 0.3, double: true, name: 'case_steel' });
  const cs = b.part('case', tw, { label: 'Case', info: 'A steel box that holds everything and has holes for air. It is also a shield that keeps radio noise from getting in or out.' });
  b.add(cs, G.merge([G.box(2 * D, 0.4, 2 * W).translate(0, 0.2, 0), G.box(2 * D, 0.4, 2 * W).translate(0, H - 0.2, 0), G.box(0.4, H, 2 * W).translate(-D + 0.2, H / 2, 0), G.box(2 * D, H, 0.4).translate(0, H / 2, -W + 0.2)]), wallM);
  b.add(cs, G.merge([[-D + 4, 0], [D - 4, 0]].map(([x]) => G.cyl(1.2, 1.5, 1.2, 10).translate(x, -0.0 + 0.6, W - 3))), 'rubber');
  const front = b.part('front_panel', tw, { label: 'Front panel', info: 'A mesh front lets the cool air be pulled in. The power button and the USB sockets are here.' });
  b.add(front, G.rbox(0.8, H, 2 * W, 0.2), black, { p: [D - 0.4, H / 2, 0] });
  b.add(front, G.cyl(1, 1, 0.5, 14).rotateZ(Math.PI / 2).translate(D + 0.3, H - 5, 0), b.std('#5ad66a', { emissive: '#3ad050', rough: 0.4, name: 'power' }));
  const panel = b.part('side_panel', tw, { label: 'Glass side panel', info: 'A tinted glass window on the side, so the parts can be seen working.' });
  b.add(panel, G.box(2 * D, H, 0.4), b.std('#9ab0c0', { alpha: 0.2, rough: 0.05, coat: 1, double: true, name: 'panel' }), { p: [0, H / 2, W - 0.2] });

  const mb = b.part('motherboard', tw, { label: 'Motherboard', info: 'The main circuit board. Thin copper lines called traces join every part of the computer to every other, and sockets on it hold the processor, the memory and the graphics card.' });
  b.add(mb, G.rbox(30, 30, 0.35, 0.1), b.std('#1f4a36', { rough: 0.5, coat: 0.5, name: 'pcb' }), { p: [-8, 24, -W + 1.2] });
  b.add(mb, G.merge([[-14, 33], [-14, 29], [-14, 25]].map(([x, y]) => G.box(5, 3, 3).translate(x - 7, y, 0.8))), 'silver', { p: [0, 0, -W + 1.2] });
  b.add(mb, G.merge([[-3, 10], [-3, 6], [-3, 14]].map(([x, y]) => G.box(5, 1, 2.2).translate(x + 6, y + 21, 0.3))), b.std('#2a2d33', { rough: 0.5, name: 'chip' }), { p: [0, 0, -W + 1.2] });
  const cpu = b.part('processor_cooler', tw, { label: 'Processor and cooler', info: 'The processor is a chip the size of a postage stamp with billions of switches that do all the sums. It gets as hot as a hot plate, so a block of metal fins and a fan take the heat away.' });
  b.add(cpu, G.box(7, 12, 9).translate(-7, 28, -W + 6), b.std('#c8ccd2', { metal: 0.9, rough: 0.35, name: 'fins' }));
  b.add(cpu, G.merge(Array.from({ length: 7 }, (_, i) => G.box(0.2, 12.4, 9.4).translate(-9.4 + i * 0.8, 28, -W + 6))), 'aluminium');
  b.add(cpu, G.box(2.4, 2.4, 0.3).translate(-7, 28, -W + 1.3), 'gold');
  const fcpu = b.moving('cpu_fan', tw, { at: [-2.4, 28, -W + 6], label: 'Cooler fan', info: 'A 12 centimetre fan that pushes air through the fins and out of the back of the case.' });
  const fan = (ax) => { const bl = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; bl.push(G.at(G.box(0.2, 4.8, 2.6), { p: [0, Math.cos(a) * 2.8, Math.sin(a) * 2.8], r: [a, 0, 0.5] })); } return G.merge([...bl, G.cyl(1.5, 1.5, 0.6, 14).rotateZ(Math.PI / 2)]); };
  b.add(fcpu.part, fan().translate(-2.4, 28, -W + 6), b.std('#2a2d33', { rough: 0.5, name: 'fan' }));
  b.add(fcpu.part, G.merge([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([y, z]) => G.box(0.6, 1, 1).translate(0, y * 5.6, z * 5.6))).translate(-2.4, 28, -W + 6), b.std('#2a2d33', { rough: 0.5, name: 'fan' }));

  const ram = b.part('memory', tw, { label: 'Memory (RAM)', info: 'Two memory sticks. Memory is the computer\'s short-term workspace: whatever you are working on is held here, because it can be read thousands of times faster than from a drive. It forgets everything when the power goes off.' });
  b.add(ram, G.merge([0, 1.3].map((dx) => G.box(0.7, 13.3, 0.15).translate(5 + dx, 31, -W + 1.9))), b.std('#2e7d4f', { rough: 0.5, name: 'ram' }));
  b.add(ram, G.merge([0, 1.3].map((dx) => G.merge([0, 1, 2, 3].map((i) => G.box(0.8, 2.6, 0.5).translate(5 + dx, 27.5 + i * 3.1, -W + 2.0))))), b.std('#1b1c1f', { rough: 0.4, name: 'memory_chip' }));

  const gpu = b.part('graphics_card', tw, { label: 'Graphics card', info: 'A second computer on a plug-in card, built just to draw pictures. It has thousands of small processors that work on all the pixels at once. A shroud and two fans cool it.' });
  b.add(gpu, G.rbox(26, 4, 11, 0.5), b.std('#2a2d33', { rough: 0.4, coat: 0.4, name: 'gpu' }), { p: [-3, 14.5, -W + 7.2] });
  b.add(gpu, G.box(2, 0.3, 6).translate(7, 12.3, -W + 3), 'gold');
  const gf = [];
  for (const dx of [-8, 2]) {
    const pv = b.moving(`gpu_fan_${dx < 0 ? 'a' : 'b'}`, tw, { at: [dx, 12.4, -W + 7.2], label: dx < 0 ? 'Graphics fan A' : 'Graphics fan B', info: 'A fan on the graphics card, pushing air through the metal fins under the shroud.' });
    b.add(pv.part, G.at(fan(), { r: [0, 0, Math.PI / 2] }).translate(dx, 12.4, -W + 7.2), b.std('#17181a', { rough: 0.5, name: 'gpu_fan' }));
    gf.push(pv);
  }
  const psu = b.part('power_supply', tw, { label: 'Power supply', info: 'It changes the 230 volt mains electricity from the wall into the low voltages, 12, 5 and 3.3 volts, that the chips use. It sits at the bottom, and its own fan blows hot air out.' });
  b.add(psu, G.rbox(16, 8.6, 14, 0.4), b.std('#1b1c1f', { rough: 0.5, coat: 0.3, name: 'psu' }), { p: [-D + 10, 4.8, -W + 8.0] });
  b.add(psu, G.merge([[-1, 0], [1, 1]].map(([s, i]) => rod([-D + 15 + i * 0, 6 + i, -W + 8], [-D + 20, 10 + i * 4, -W + 4 + i], 0.35, 5))), b.std('#f0902b', { rough: 0.5, name: 'cable' }));
  const ssd = b.part('solid_state_drive', tw, { label: 'Solid state drive', info: 'Long-term storage. Instead of a spinning disc it has flash memory chips that keep their data even with the power off. Your files and programs are kept here.' });
  b.add(ssd, G.rbox(10, 7, 0.9, 0.2), b.std('#8c9097', { metal: 0.8, rough: 0.4, name: 'ssd' }), { p: [14, 22, -W + 1.2] });
  const cf = b.moving('case_fan', tw, { at: [D - 2, 22, 0], label: 'Case fan', info: 'A fan behind the mesh front that pulls cool air in. The warm air leaves by the cooler fan at the back, so air flows through the whole tower.' });
  b.add(cf.part, fan().translate(D - 2, 22, 0), b.std('#17181a', { rough: 0.5, name: 'case_fan' }));

  b.clip('boot', [{ node: scr.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.2, [1, 1, 1]]] }]);
  b.clip('fans', [
    { node: fcpu.pivot, rotate: spin(1, 0, 4, 1, 32) },
    { node: cf.pivot, rotate: spin(1, 0, 4, -1, 32) },
    ...gf.map((pv) => ({ node: pv.pivot, rotate: spin(1, 1, 4, 1, 32) })),
  ]);
}

const shell = ['part_case', 'part_side_panel', 'part_front_panel'];
const PATH = [[-0.08, 0.22, -0.05], [-0.0, 0.26, -0.05], [0.05, 0.3, -0.05], [-0.0, 0.2, -0.05], [-0.02, 0.145, -0.05]].map(([x, y, z]) => [x + 0.86, y + 0.09, z]);
export const actions = [
  { id: 'boot', label: 'Switch on', description: 'The screen lights up with the desktop picture after the computer has started.', parts: ['part_screen', 'part_monitor'], durationSec: 1.2, loop: false, reversible: true },
  { id: 'fans', label: 'Spin the fans', description: 'The cooler fan, the two graphics card fans and the front case fan turn, so that air flows over the hot parts.', parts: ['part_cpu_fan', 'part_gpu_fan_a', 'part_gpu_fan_b', 'part_case_fan'], durationSec: 1, loop: true, reversible: true },
  { id: 'data', label: 'Show the data flow', description: 'Dots move between the processor, the memory, the graphics card and the drive along the traces of the motherboard.', parts: ['part_motherboard', 'part_processor_cooler', 'part_memory', 'part_graphics_card'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_motherboard', params: { path: PATH, speed: 0.3 } }, { id: 'glow_pulse', part: 'part_processor_cooler' }] },
  { id: 'cutaway', label: 'Open the tower', description: 'Removes the glass side, the front and the case walls on one side of the tower to show the parts inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
