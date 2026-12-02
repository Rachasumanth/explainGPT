import { rod, sliderOffset, rodTilt, coil } from '../../mech.mjs';

// A one-cylinder petrol engine in clear plastic, one unit is a centimetre: 20 cm wide, 44 cm tall. Piston, connecting rod and crankshaft are a slider-crank
// driven from one crank angle; the valves open on their own cams' timing. The four_stroke clip turns the crank twice (8 s) and shows intake, compression,
// power and exhaust in order.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A single-cylinder petrol engine in clear plastic: piston with rings, connecting rod, crankshaft with a counterweight, two valves with springs, a spark plug and a crankcase. Run the four strokes, or cut the cylinder open.',
};

const CY = 10;
const CR = 3.5;
const L = 12;
const PIN = CY + CR + L;
const TOP = 31;
const T = 8;
const STEPS = 48;
const TWO_PI = Math.PI * 2;

export async function build(b) {
  const { G } = b;
  const clear = (c, a, name) => b.std(c, { alpha: a, rough: 0.15, double: true, name });
  const crankcase = b.part('crankcase', b.root, { label: 'Crankcase', info: 'The lower box that holds the crankshaft and a little oil. Here it is clear so you can see inside. In a real engine it is cast aluminium, and the oil in the bottom keeps the moving parts from wearing out.', fixed: true });
  b.add(crankcase, G.box(20, 14, 11), clear('#bcd7ea', 0.28, 'case_plastic'), { p: [0, 7.5, 0] });
  b.add(crankcase, G.box(22, 1.2, 12.2), b.std('#2f3237', { rough: 0.6, name: 'sump' }), { p: [0, 0.6, 0] });
  const cyl = b.part('cylinder', b.root, { label: 'Cylinder', info: 'A smooth round tube that the piston slides up and down in. The gap between piston and wall is only a fraction of a millimetre, and rings close it, so the gas cannot leak past.', fixed: true });
  b.add(cyl, G.cyl(5.2, 5.2, TOP - 14.5, 36, true), clear('#c9e2f2', 0.3, 'cylinder_plastic'), { p: [0, (TOP + 14.5) / 2, 0] });
  const headP = b.part('cylinder_head', b.root, { label: 'Cylinder head', info: 'The lid on top of the cylinder. It holds the two valves, the spark plug and the passages that bring air in and take exhaust gas out. The space under it is the combustion chamber.', fixed: true });
  b.add(headP, G.rbox(13, 5.6, 12, 0.8), b.std('#8a9098', { metal: 0.6, rough: 0.45, name: 'head_alloy' }), { p: [0, TOP + 2.8, 0] });
  b.add(headP, G.cyl(1.5, 1.5, 4, 14), b.std('#8a9098', { metal: 0.6, rough: 0.45, name: 'head_alloy' }), { p: [-5.8, TOP + 7, 0], r: [0, 0, 0.5] });
  b.add(headP, G.cyl(1.5, 1.5, 4, 14), b.std('#8a9098', { metal: 0.6, rough: 0.45, name: 'head_alloy' }), { p: [5.8, TOP + 7, 0], r: [0, 0, -0.5] });
  const plug = b.part('spark_plug', b.root, { label: 'Spark plug', info: 'A ceramic plug with a gap at the tip. A coil gives it about 20 000 volts for an instant, and a spark jumps the gap and sets the squeezed mix of petrol and air alight.', fixed: true });
  b.add(plug, G.cyl(0.9, 0.9, 5, 14), b.std('#f1ede4', { rough: 0.3, coat: 0.5, name: 'plug_ceramic' }), { p: [0, TOP + 8, 0] });
  b.add(plug, G.cyl(1.4, 1.4, 1.2, 6), 'steel', { p: [0, TOP + 5.6, 0] });
  b.add(plug, G.cyl(0.35, 0.35, 1.5, 8), 'steel', { p: [0, TOP + 11.2, 0] });

  const valves = [];
  for (const [id, x, name, col, info] of [['intake', -3, 'Intake valve', '#4a8fd1', 'Opens to let the mix of air and petrol in while the piston goes down. A spring shuts it tight again, and the gas pressure holds it shut during compression and the power stroke.'], ['exhaust', 3, 'Exhaust valve', '#d6453d', 'Opens at the end to let the burnt gas out as the piston pushes it up. It runs hot, red hot at times, so it is made of a special steel.']]) {
    const v = b.moving(`${id}_valve`, b.root, { at: [x, TOP, 0], label: name, info });
    b.add(v.part, G.cyl(0.3, 0.3, 9, 8), 'steel', { p: [x, TOP + 3.5, 0] });
    b.add(v.part, G.cyl(2.0, 0.5, 0.5, 20), col === '#4a8fd1' ? b.std('#4a8fd1', { metal: 0.5, rough: 0.4, name: 'valve_blue' }) : b.std('#d6453d', { metal: 0.5, rough: 0.4, name: 'valve_red' }), { p: [x, TOP + 0.15, 0] });
    b.add(v.part, G.cyl(1.0, 1.0, 0.5, 14), 'steel', { p: [x, TOP + 7.8, 0] });
    b.add(headP, coil(0.9, 3.6, 7, 0.1), 'steel', { p: [x, TOP + 3.6, 0] });
    valves.push(v);
  }

  const piston = b.moving('piston', b.root, { at: [0, PIN, 0], label: 'Piston', info: 'A cup-shaped plug that slides up and down in the cylinder. Burning gas shoves it down, and this push is where the engine gets its power. It is aluminium because that is light and carries heat away quickly.' });
  b.add(piston.part, G.cyl(5, 5, 7, 32), b.std('#b9bec6', { metal: 0.85, rough: 0.4, name: 'piston_alloy' }), { p: [0, PIN + 0.5, 0] });
  b.add(piston.part, G.merge([2.4, 1.2, 0].map((d) => G.cyl(5.12, 5.12, 0.4, 32).translate(0, PIN + 3.5 - 0.4 - d - 0.2, 0))), b.std('#2a2d31', { rough: 0.5, metal: 0.4, name: 'piston_ring' }));
  b.add(piston.part, G.cyl(1, 1, 8, 14).rotateX(Math.PI / 2), 'steel', { p: [0, PIN, 0] });
  const conrod = b.moving('connecting_rod', b.root, { at: [0, PIN, 0], label: 'Connecting rod', info: 'A strong steel arm that joins the piston to the crankshaft. It turns the straight up-and-down push into a turning motion, and it swings from side to side as it goes round.' });
  b.add(conrod.part, G.merge([rod([0, PIN, 0], [0, CY + CR, 0], 0.8, 10), G.cyl(1.7, 1.7, 3, 18).rotateX(Math.PI / 2).translate(0, CY + CR, 0)]), b.std('#6b717a', { metal: 0.8, rough: 0.4, name: 'rod_steel' }));

  const crank = b.moving('crankshaft', b.root, { at: [0, CY, 0], label: 'Crankshaft', info: 'A shaft with a bend, the crank, that the connecting rod pushes on. Each push turns it, like pushing a pedal of a bicycle. The weight opposite the crank balances it so the engine does not shake itself apart.' });
  b.add(crank.part, G.cyl(1.6, 1.6, 13, 20).rotateX(Math.PI / 2), b.std('#6b717a', { metal: 0.8, rough: 0.4, name: 'rod_steel' }), { p: [0, CY, 0] });
  b.add(crank.part, G.merge([-1, 1].map((s) => G.rbox(2.4, CR * 2 + 2.4, 1.2, 0.4).translate(0, CY + CR / 2 + 0.3 * 0, s * 2.4).translate(0, 0, 0))), b.std('#d6453d', { rough: 0.5, metal: 0.4, name: 'crank_web' }));
  b.add(crank.part, G.cyl(1.2, 1.2, 5.4, 14).rotateX(Math.PI / 2), 'steel', { p: [0, CY + CR, 0] });
  b.add(crank.part, G.cyl(3.6, 3.6, 1.2, 28).rotateX(Math.PI / 2), b.std('#2f3237', { rough: 0.6, metal: 0.5, name: 'flywheel' }), { p: [0, CY - 1, 5.8] });

  const flame = b.moving('flame', b.root, { at: [0, TOP - 0.2, 0], label: 'Burning gas', info: 'The burning mix of petrol and air. It heats up to over 2000 degrees and expands, so the pressure on the piston jumps and shoves it down the cylinder.' });
  b.add(flame.part, G.sphere(4.2, 20, 12), b.std('#ffb347', { emissive: '#ff8a1f', alpha: 0.7, rough: 1, double: true, name: 'flame' }), { p: [0, TOP - 1.8, 0], s: [1, 0.6, 1] });
  flame.pivot.setScale([0.001, 0.001, 0.001]);

  const turns = 2;
  const ks = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
  const th = (u) => u * turns * TWO_PI;
  const open = (a, a0, a1) => { const x = ((a % (4 * Math.PI)) + 4 * Math.PI) % (4 * Math.PI); return x > a0 && x < a1 ? Math.sin(((x - a0) / (a1 - a0)) * Math.PI) ** 0.5 : 0; };
  b.clip('four_stroke', [
    { node: crank.pivot, rotate: ks.map((u) => [u * T, [0, 0, th(u)]]) },
    { node: piston.pivot, move: ks.map((u) => [u * T, [0, sliderOffset(CR, L, th(u)), 0]]) },
    { node: conrod.pivot, move: ks.map((u) => [u * T, [0, sliderOffset(CR, L, th(u)), 0]]), rotate: ks.map((u) => [u * T, [0, 0, -rodTilt(CR, L, th(u))]]) },
    { node: valves[0].pivot, move: ks.map((u) => [u * T, [0, -1.0 * open(th(u), 0.05 * Math.PI, 0.95 * Math.PI), 0]]) },
    { node: valves[1].pivot, move: ks.map((u) => [u * T, [0, -1.0 * open(th(u), 3.05 * Math.PI, 3.95 * Math.PI), 0]]) },
    { node: flame.pivot, scale: ks.map((u) => { const a = th(u); const f = a > 2 * Math.PI && a < 2.9 * Math.PI ? Math.sin(((a - 2 * Math.PI) / (0.9 * Math.PI)) * Math.PI) ** 0.6 : 0; const s = Math.max(0.001, f); return [u * T, [s, s, s]]; }) },
  ]);
}

const shell = ['part_crankcase', 'part_cylinder'];
const moving = ['part_piston', 'part_connecting_rod', 'part_crankshaft', 'part_intake_valve', 'part_exhaust_valve', 'part_flame'];
export const actions = [
  { id: 'four_stroke', label: 'Run the four strokes', description: 'The crank turns twice. Intake: the piston goes down and the inlet valve lets in petrol and air. Compression: both valves shut and the piston squeezes the mix. Power: the spark fires and the burning gas pushes the piston down. Exhaust: the exhaust valve opens and the piston pushes the gas out.', parts: moving, durationSec: 8, loop: true, reversible: false },
  { id: 'spark', label: 'Spark', description: 'Blue sparks jump the gap at the tip of the spark plug.', parts: ['part_spark_plug'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'spark_arc', part: 'part_spark_plug' }] },
  { id: 'cutaway', label: 'Cut open', description: 'Cuts the cylinder and the crankcase in half from front to back so you see the piston, rod and crank inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
