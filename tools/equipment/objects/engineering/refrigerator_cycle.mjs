

// A domestic refrigerator drawn with see-through walls so that the refrigeration cycle can be followed, metres, true size: 0.6 m wide, 0.65 m deep
// and 1.7 m tall. Refrigerant is compressed in the compressor at the bottom, loses heat in the condenser on the back, drops in
// pressure through the capillary tube, and takes heat from the inside in the evaporator in the freezer. The pipes are shown
// about twice as thick as real.
export const meta = {
  grade: '9-12',
  unit: 1,
  description: 'A refrigerator with see-through walls: a compressor, red condenser coils on the back, a capillary tube, a blue evaporator in the freezer, and the food compartment with shelves and food. Watch the refrigerant go round, open the door, or cut the cabinet to see the insulation.',
};

const W = 0.6;
const D = 0.65;
const H = 1.7;
const T = 0.05;
const SERP = (x0, x1, y0, y1, z, n) => { const pts = []; for (let i = 0; i <= n; i++) { const y = y0 + ((y1 - y0) * i) / n; pts.push([i % 2 ? x1 : x0, y, z], [i % 2 ? x0 : x1, y, z]); } return pts; };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const Y0 = 0.06;
  const feet = b.part('feet', root, { label: 'Feet', info: 'Four adjustable feet that level the fridge and let air flow underneath, which helps cool the compressor.', fixed: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(feet, G.cyl(0.03, 0.035, Y0, 10), 'rubber', { p: [sx * 0.25, Y0 / 2, sz * 0.27] });

  const wallMat = b.std('#f2f4f6', { rough: 0.3, alpha: 0.32, double: true, coat: 0.6, name: 'cabinet' });
  const cab = b.part('cabinet', root, { label: 'Cabinet and insulation', info: 'Thick walls of plastic over foam insulation, 5 centimetres thick. The foam is full of tiny closed bubbles of gas that conducts heat badly, so it keeps the cold in and the heat out. The walls here are drawn see-through.' });
  b.add(cab, G.box(W, H, T), wallMat, { p: [0, Y0 + H / 2, -D / 2 + T / 2] });
  for (const sx of [-1, 1]) b.add(cab, G.box(T, H, D), wallMat, { p: [sx * (W / 2 - T / 2), Y0 + H / 2, 0] });
  b.add(cab, G.box(W, T, D), wallMat, { p: [0, Y0 + H - T / 2, 0] });
  b.add(cab, G.box(W, T * 2, D), wallMat, { p: [0, Y0 + T, 0] });
  b.add(cab, G.box(W - 2 * T, 0.03, D - T), b.std('#e8eef2', { rough: 0.4, alpha: 0.5, double: true, name: 'divider' }), { p: [0, Y0 + 1.22, -0.02] });

  const doorW = W;
  const door = b.moving('door', root, { at: [-W / 2, Y0 + 0.9, D / 2], label: 'Door', info: 'The door has a rubber seal that holds on with a magnet. A closed door has a light switch that turns the lamp off. Each time the door is opened, warm moist air goes in, and the fridge has to work to cool it again.' });
  b.add(door.part, G.box(doorW, H - 0.1, T), wallMat, { p: [0, Y0 + 0.85, D / 2 - T / 2 + 0.025] });
  b.add(door.part, G.cyl(0.015, 0.015, 0.4, 8), 'steel', { p: [W / 2 - 0.04, Y0 + 1.0, D / 2 + 0.05] });
  b.add(door.part, G.box(0.02, H - 0.1, 0.05), 'rubber', { p: [-W / 2 + 0.02, Y0 + 0.85, D / 2 - 0.01] });

  const sh = b.part('shelves_and_food', root, { label: 'Shelves and food', info: 'Glass shelves with milk, eggs, fruit and jars. The fridge is kept at 3 to 5 degrees Celsius, cold enough to slow the growth of bacteria that spoil food, but above freezing so the food does not turn to ice. The freezer above is at minus 18.' });
  for (const y of [0.45, 0.78, 1.05]) b.add(sh, G.box(W - 2 * T - 0.02, 0.012, D - 0.1), b.std('#cfe8f5', { alpha: 0.5, rough: 0.05, double: true, name: 'glass_shelf' }), { p: [0, Y0 + y, 0.02] });
  b.add(sh, G.profile([[0, 0], [0.04, 0], [0.04, 0.17], [0.018, 0.21], [0.018, 0.25], [0, 0.25]], { seg: 16 }), 'white', { p: [-0.15, Y0 + 0.456, 0.05] });
  b.add(sh, G.merge([0, 1, 2, 3].map((i) => G.blob(0.027, { ws: 8, hs: 6, squash: [0.8, 1.1, 0.8] }).translate(0.0 + i * 0.06, 0.03, 0))), b.std('#f4eee0', { rough: 0.5, name: 'eggs' }), { p: [0.02, Y0 + 0.79, 0.05] });
  b.add(sh, G.sphere(0.04, 12, 10), b.std('#d6302a', { rough: 0.4, coat: 0.5, name: 'apple' }), { p: [0.1, Y0 + 1.09, 0.05] });
  b.add(sh, G.cyl(0.04, 0.04, 0.1, 12), b.std('#c88a30', { rough: 0.5, name: 'jar' }), { p: [-0.12, Y0 + 1.1, 0.0] });
  b.add(sh, G.rbox(0.18, 0.1, 0.15, 0.02), b.std('#6aa0e0', { rough: 0.5, name: 'frozen_food' }), { p: [0.08, Y0 + 1.29, 0.0] });
  b.add(sh, G.rbox(0.15, 0.12, 0.12, 0.02), b.std('#d8a040', { rough: 0.5, name: 'frozen_food2' }), { p: [-0.1, Y0 + 1.3, -0.02] });

  const ev = b.part('evaporator', root, { label: 'Evaporator', info: 'A coil of tubing at the back of the freezer. The refrigerant arrives here as a cold liquid at low pressure and boils, and the boiling takes in heat from the freezer air, as a pan on a stove takes it from the flame. This is where the cooling happens. Frost builds up on it.' });
  const evPts = SERP(-0.2, 0.2, Y0 + 1.3, Y0 + 1.6, -D / 2 + T + 0.03, 6).map(([x, y, z]) => [x, y, z]);
  b.add(ev, G.sweep(evPts, 0.012, { seg: 60, radial: 6 }), b.std('#3b9ae0', { metal: 0.6, rough: 0.35, name: 'evaporator' }));
  b.add(ev, G.box(0.46, 0.34, 0.005), b.std('#e8f4ff', { alpha: 0.4, rough: 0.2, name: 'frost' }), { p: [0, Y0 + 1.45, -D / 2 + T + 0.015] });

  const co = b.part('compressor', root, { label: 'Compressor', info: 'A small sealed electric pump at the bottom back. It squeezes the refrigerant gas to about 10 times the pressure, which also heats it to 80 degrees Celsius. It is the one moving part of the cycle, and the humming noise of a fridge is its motor.' });
  b.add(co, G.rcyl(0.085, 0.2, 0.03, 20), b.std('#1c1c1e', { rough: 0.5, coat: 0.3, name: 'compressor' }), { p: [-0.15, Y0 + 0.15, -0.2] });
  b.add(co, G.cyl(0.02, 0.02, 0.06, 8), 'steel', { p: [-0.15, Y0 + 0.29, -0.2] });

  const cd = b.part('condenser', root, { label: 'Condenser', info: 'A black grid of tubing on the back of the fridge. The hot gas from the compressor loses its heat to the kitchen air through it, and cools and condenses into a liquid. That is why the back of a fridge feels warm and why it needs room to breathe.' });
  const cdPts = SERP(-0.22, 0.22, Y0 + 0.4, Y0 + 1.5, -D / 2 - 0.02, 12);
  b.add(cd, G.sweep(cdPts, 0.012, { seg: 120, radial: 6 }), b.std('#d6453d', { metal: 0.5, rough: 0.4, name: 'condenser' }));
  b.add(cd, G.merge(Array.from({ length: 10 }, (_, i) => G.box(0.46, 0.003, 0.003).translate(0, Y0 + 0.4 + i * 0.12, -D / 2 - 0.026))), b.std('#1c1c1e', { rough: 0.6, name: 'fin' }));

  const cap = b.part('capillary_tube', root, { label: 'Expansion tube', info: 'A very thin tube, 1 millimetre across, coiled up. The liquid refrigerant is forced through it from the high pressure side and its pressure drops sharply, which makes some of it flash to vapour and the rest cool to well below zero. Many larger systems use an expansion valve.' });
  b.add(cap, G.sweep(Array.from({ length: 40 }, (_, i) => { const a = i * 0.9; return [0.2 + Math.cos(a) * 0.03, Y0 + 0.4 + 0.015 * i / 4, -D / 2 - 0.05 + Math.sin(a) * 0.03]; }), 0.005, { seg: 80, radial: 5 }), b.std('#c0703f', { metal: 1, rough: 0.35, name: 'capillary' }));

  const ln = b.part('refrigerant_lines', root, { label: 'Refrigerant pipes', info: 'The copper pipes join the four parts into a closed loop. The warm pipe from the compressor to the condenser is drawn red and the cold pipe back from the evaporator to the compressor is drawn blue. The refrigerant never leaves the pipes, it only changes between gas and liquid.' });
  b.add(ln, G.sweep([[-0.15, Y0 + 0.3, -0.2], [-0.15, Y0 + 0.5, -D / 2 - 0.02], [-0.22, Y0 + 0.4, -D / 2 - 0.02]], 0.01, { seg: 12, radial: 6 }), b.std('#d6453d', { metal: 1, rough: 0.35, name: 'hot_pipe' }));
  b.add(ln, G.sweep([[0.22, Y0 + 1.5, -D / 2 - 0.02], [0.22, Y0 + 1.62, -D / 2 - 0.05], [0.22, Y0 + 1.7, -D / 2 + T + 0.03], [0.2, Y0 + 1.6, -D / 2 + T + 0.03]], 0.008, { seg: 16, radial: 6 }), b.std('#b86a30', { metal: 1, rough: 0.35, name: 'liquid_pipe' }));
  b.add(ln, G.sweep([[-0.2, Y0 + 1.3, -D / 2 + T + 0.03], [-0.24, Y0 + 1.2, -D / 2 + 0.03], [-0.24, Y0 + 0.6, -0.26], [-0.18, Y0 + 0.3, -0.22]], 0.012, { seg: 30, radial: 6 }), b.std('#3b9ae0', { metal: 1, rough: 0.35, name: 'cold_pipe' }));

  const lamp = b.part('lamp', root, { label: 'Lamp', info: 'A small light that comes on when the door is opened and goes out when it shuts, thanks to a switch pressed by the door.' });
  b.add(lamp, G.sphere(0.025, 10, 8), b.std('#fff4c0', { emissive: '#ffe890', rough: 0.4, name: 'lamp' }), { p: [0, Y0 + 1.2, -D / 2 + 0.2] });

  b.clip('open_door', [{ node: door.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, 1.6, 0]]] }]);
}

const shell = ['part_cabinet'];
export const actions = [
  { id: 'run_cycle', label: 'Run the cycle', description: 'The refrigerant is compressed and heated in the compressor, cools and condenses in the back coil, loses pressure in the thin tube and boils in the evaporator, taking heat from the food.', parts: ['part_compressor', 'part_condenser', 'part_capillary_tube', 'part_evaporator', 'part_refrigerant_lines'], durationSec: 6, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_refrigerant_lines', params: { path: [[-0.15, 0.2, -0.2], [-0.15, 0.56, -0.345], [0.22, 0.6, -0.345], [-0.22, 0.9, -0.345], [0.22, 1.2, -0.345], [-0.22, 1.5, -0.345], [0.22, 1.56, -0.345], [0.22, 1.76, -0.3], [-0.2, 1.64, -0.265], [-0.2, 1.4, -0.265], [0.2, 1.5, -0.265], [-0.24, 1.26, -0.3], [-0.24, 0.66, -0.26], [-0.15, 0.2, -0.2]], speed: 0.12 } }, { id: 'glow_pulse', part: 'part_compressor' }] },
  { id: 'cooling', label: 'Heat flows out', description: 'The evaporator glows blue where it takes heat in and the condenser glows red where it gives heat out.', parts: ['part_evaporator', 'part_condenser'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_evaporator' }, { id: 'glow_pulse', part: 'part_condenser' }] },
  { id: 'open_door', label: 'Open the door', description: 'The door swings open on its hinge and shows the shelves, the food and the lamp. Warm air flows in and the fridge has to cool it again.', parts: ['part_door', 'part_shelves_and_food', 'part_lamp'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cut the cabinet open', description: 'Slices through the middle of the cabinet and the walls so that you see the foam insulation and the cooling parts.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
