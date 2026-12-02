// Four-cylinder petrol engine with two overhead camshafts, one unit is a centimetre. The crankshaft lies along X and
// the cylinders stand up along Y. The run clip is two turns of the crankshaft, one full four-stroke cycle for every
// cylinder, with pistons, rods, cams and valves moving from the real geometry.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'An inline four-cylinder car engine with crankshaft, pistons, connecting rods, two camshafts, sixteen valves, spark plugs and manifolds. Cut it open and run it to see the four strokes.',
};

const XS = [-15, -5, 5, 15];
const PIN = [0, Math.PI, Math.PI, 0]; // crank pin angle of each throw, so pistons 1 and 4 rise together
const FIRE = [0, 540, 180, 360]; // crank angle at which each cylinder fires: firing order 1-3-4-2
const AXIS_Y = 14;
const CR = 4; // crank radius
const ROD = 14;
const T = 3;
const STEPS = 48;
const LIFT = 0.9;

const rad = (d) => (d * Math.PI) / 180;
const pinY = (th) => AXIS_Y + CR * Math.cos(th) + Math.sqrt(ROD * ROD - CR * CR * Math.sin(th) ** 2);
const bump = (psi, a, c) => (psi > a && psi < c ? Math.sin((Math.PI * (psi - a)) / (c - a)) ** 2 : 0);
const hull = (pts) => {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  const up = [];
  for (const q of [...p].reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
};
const circle = (cx, cy, r, n = 14) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r]);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const alu = 'aluminium';
  const castIron = b.std('#5b5f66', { metal: 0.8, rough: 0.55, name: 'cast_iron' });
  const shellMat = (c) => b.std(c, { metal: 0.7, rough: 0.5, coat: 0.3, double: true, name: 'casting' });
  // Outline in the plane of the cylinder axis and the crank (Y up, Z across), extruded along X.
  const yz = (outline, width, bevel = 0.2) => G.at(G.extrudeB(outline.map(([y, z]) => [-z, y]), width, { bevel }), { r: [0, Math.PI / 2, 0] });

  const pan = b.part('oil_pan', root, { label: 'Oil pan', info: 'The sump under the crankshaft. It holds the oil that the pump sends round the engine to cut friction.' });
  b.add(pan, G.rbox(44, 10, 22, 1.2), shellMat('#3a3d42'), { p: [0, 5.0, 0] });
  b.add(pan, G.rbox(10, 3, 14, 0.6), shellMat('#2c2e32'), { p: [-6, 1.5, 0] });
  const block = b.part('engine_block', root, { label: 'Engine block', info: 'The big casting that forms the cylinders and holds the crankshaft. Passages inside carry coolant and oil.' });
  b.add(block, G.rbox(46, 28, 21, 1.4), shellMat('#6c7077'), { p: [0, 23, 0] });
  for (const x of [-22, -11, 0, 11, 22]) b.add(block, G.rbox(1.4, 6, 8, 0.3), 'steel', { p: [x, 9.6, 11.2] });
  // Oil filter, head bolts and the dipstick give the casting something to look at
  b.add(block, G.rcyl(4.2, 11, 0.8, 24), b.std('#2a63b8', { rough: 0.4, coat: 0.6, name: 'filter' }), { p: [-14, 14, 14.5], r: [Math.PI / 2, 0, 0] });
  b.add(block, G.rcyl(2.2, 3, 0.4, 16), 'black', { p: [-14, 14, 20.4], r: [Math.PI / 2, 0, 0] });
  const bolts = [];
  for (const x of [-20, -10, 0, 10, 20]) for (const z of [-9, 9]) bolts.push(G.at(G.cyl(0.8, 0.8, 0.7, 6), { p: [x, 46.2, z] }));
  b.add(block, G.merge(bolts), 'steel');
  b.add(block, G.sweep([[19.5, 36, 10.9], [20.5, 36.6, 12.5], [20.5, 40, 12.5]], 0.28, { seg: 8, radial: 6 }), 'brass');
  const liners = b.part('cylinder_liners', root, { label: 'Cylinder liners', info: 'Smooth steel sleeves the pistons slide in. The gap between piston and liner is sealed by the piston rings.' });
  for (const x of XS) b.add(liners, G.at(G.profile([[4.15, 17.5], [4.15, 37]], { seg: 28 }), { p: [x, 0, 0] }), b.std('#aab0b8', { metal: 1, rough: 0.3, double: true, name: 'liner' }));
  const head = b.part('cylinder_head', root, { label: 'Cylinder head', info: 'Closes the top of the cylinders and holds the valves, the spark plugs and the camshafts.' });
  b.add(head, G.rbox(46, 9, 21, 1.2), shellMat('#8a8f97'), { p: [0, 41.5, 0] });
  const cover = b.part('valve_cover', root, { label: 'Valve cover', info: 'A lid over the camshafts. It keeps the oil in and the dirt out.' });
  b.add(cover, G.rbox(44, 7, 19, 1.4), shellMat('#b8402f'), { p: [0, 49.5, 0] });
  b.add(cover, G.text('DOHC 16V', { size: 3.2, depth: 0.25, weight: 0.5 }), 'white', { p: [0, 53.15, 0], r: [-Math.PI / 2, 0, 0] });
  for (const x of [-18, -6, 6, 18]) b.add(cover, G.cyl(1.7, 1.7, 1.2, 14), 'black', { p: [x, 53.4, 6.5] });

  // Crankshaft with webs, counterweights, the pulley and the flywheel
  const crankPivot = b.group('pivot_crank', root, { p: [0, AXIS_Y, 0] });
  const crankInner = b.group('', crankPivot, { p: [0, -AXIS_Y, 0] });
  const crank = b.part('crankshaft', crankInner, { label: 'Crankshaft', info: 'Turns the up and down push of the pistons into rotation. Offset crank pins are why the pistons move one after another.' });
  for (const x of [-22, -10, 0, 10, 22]) b.add(crank, G.at(G.cyl(2.4, 2.4, 3.4, 16), { r: [0, 0, Math.PI / 2], p: [x, AXIS_Y, 0] }), 'steel');
  XS.forEach((x, i) => {
    const p = PIN[i];
    b.add(crank, G.at(G.cyl(1.9, 1.9, 5.2, 16), { r: [0, 0, Math.PI / 2], p: [x, AXIS_Y + CR * Math.cos(p), CR * Math.sin(p)] }), 'chrome');
    for (const dx of [-3.4, 3.4]) {
      const a0 = p + Math.PI;
      const weight = [];
      for (let k = 0; k <= 8; k++) { const a = a0 - 0.95 + (k / 8) * 1.9; weight.push([AXIS_Y + 6.4 * Math.cos(a), 6.4 * Math.sin(a)]); }
      const pinEnd = circle(AXIS_Y + CR * Math.cos(p), CR * Math.sin(p), 2.4, 10);
      const o = hull([...weight, [AXIS_Y, 0], ...pinEnd, ...circle(AXIS_Y, 0, 2.6, 10)]);
      b.add(crank, G.at(yz(o, 1.5, 0.25), { p: [x + dx, 0, 0] }), castIron);
    }
  });
  b.add(crank, G.at(G.rcyl(9.5, 3.2, 0.4, 40), { r: [0, 0, Math.PI / 2], p: [26.5, AXIS_Y, 0] }), 'iron');
  const teeth = [];
  for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; teeth.push(G.at(G.box(2.8, 0.7, 0.55), { p: [26.5, AXIS_Y + Math.cos(a) * 9.7, Math.sin(a) * 9.7], r: [a, 0, 0] })); }
  b.add(crank, G.merge(teeth), 'steel');
  b.add(crank, G.at(G.rcyl(5.2, 3, 0.4, 28), { r: [0, 0, Math.PI / 2], p: [-25.5, AXIS_Y, 0] }), 'black');
  b.add(crank, G.at(G.cyl(1.1, 1.1, 3.4, 12), { r: [0, 0, Math.PI / 2], p: [-28.4, AXIS_Y, 0] }), 'steel');

  // Pistons and rods, each in a pivot that follows the piston pin
  const pistons = b.part('pistons', root, { label: 'Pistons', info: 'Each is pushed down by the burning gas, and pushes up the exhaust and fresh air in the other strokes. Three rings seal the gap and scrape the oil.' });
  const rods = b.part('connecting_rods', root, { label: 'Connecting rods', info: 'Steel arms that join each piston to the crankshaft. They tilt a little as the crank swings.' });
  const pistonPivots = [];
  const rodPivots = [];
  const rodOutline = hull([...circle(0, 0, 1.6, 12), ...circle(-ROD, 0, 2.5, 14)]);
  XS.forEach((x, i) => {
    const y0 = pinY(PIN[i]);
    const pp = b.group(`pivot_piston_${i + 1}`, pistons, { p: [x, y0, 0] });
    b.add(pp, G.rcyl(3.95, 7, 0.5, 28), alu, { p: [0, 0.4, 0] });
    for (const dy of [2.6, 1.4, 0.2]) b.add(pp, G.torus(3.95, 0.16, 5, 28), 'steel', { p: [0, dy + 1.0, 0], r: [Math.PI / 2, 0, 0] });
    b.add(pp, G.at(G.cyl(0.95, 0.95, 6.4, 14), { r: [0, 0, Math.PI / 2] }), 'steel');
    pistonPivots.push(pp);
    // The rod gets its own pivot, parked at the piston pin and driven by the same move track plus a tilt
    const rp = b.group(`pivot_rod_${i + 1}`, rods, { p: [x, y0, 0] });
    b.add(rp, yz(rodOutline, 1.5, 0.3), castIron);
    rodPivots.push(rp);
  });

  // Camshafts with lobes, valves in pairs, springs
  const cams = b.part('camshafts', root, { label: 'Camshafts', info: 'Two shafts with egg-shaped lobes. Each lobe pushes a valve open as it passes. They turn at half the speed of the crankshaft.' });
  const valves = b.part('valves', root, { label: 'Valves', info: 'Intake valves let the air and fuel in, exhaust valves let the burnt gas out. Springs close them again.' });
  const springs = b.part('valve_springs', root, { label: 'Valve springs', info: 'Coils that push each valve shut after the cam has passed.' });
  const camPivots = [];
  const valvePivots = [];
  const lobe = G.at(G.extrudeB([[0, -1.7], [0.9, -2.3], [0.9, -2.5], [0.2, -3.3], [-0.2, -3.3], [-0.9, -2.5], [-0.9, -2.3]].map(([a, c]) => [a, c]), 1.6, { bevel: 0.2 }), { r: [0, Math.PI / 2, 0] });
  for (const [name, z, intake] of [['intake', 5.0, true], ['exhaust', -5.0, false]]) {
    const cp = b.group(`pivot_${name}_cam`, cams, { p: [0, 44, z] });
    b.add(cp, G.at(G.cyl(1.2, 1.2, 46, 14), { r: [0, 0, Math.PI / 2] }), 'steel');
    b.add(cp, G.at(G.rcyl(4, 2.2, 0.4, 24), { r: [0, 0, Math.PI / 2], p: [-24.5, 0, 0] }), 'black');
    XS.forEach((x, i) => {
      const open = intake ? 452 : 272;
      const alpha = rad(((FIRE[i] + open) / 2) % 360);
      for (const dx of [-1.9, 1.9]) b.add(cp, G.at(lobe.clone(), { p: [x + dx, 0, 0], r: [-alpha, 0, 0] }), 'chrome');
    });
    camPivots.push({ pivot: cp, intake });
    XS.forEach((x, i) => {
      const vp = b.group(`pivot_${name}_valves_${i + 1}`, valves, { p: [x, 0, z * 0.52] });
      for (const dx of [-1.9, 1.9]) {
        b.add(vp, G.cyl(0.35, 0.35, 7.5, 8), 'steel', { p: [dx, 40.6, 0] });
        b.add(vp, G.profile([[0, 37.2], [1.0, 37.0, 1], [1.7, 36.9], [1.7, 37.15], [0.4, 37.9], [0, 38.0]], { seg: 16 }), intake ? 'chrome' : b.std('#6d5a4a', { metal: 1, rough: 0.4, name: 'exhaust_valve' }), { p: [dx, 0, 0] });
        b.add(vp, G.cyl(0.9, 0.9, 0.5, 10), 'brass', { p: [dx, 43.7, 0] });
        b.add(springs, G.sweep(Array.from({ length: 30 }, (_, k) => { const t = k / 29; return [x + dx + Math.cos(t * 6 * Math.PI * 2) * 1.15, 38.6 + t * 4.6, z * 0.52 + Math.sin(t * 6 * Math.PI * 2) * 1.15]; }), 0.14, { seg: 60, radial: 4, caps: false }), b.std('#c8872a', { metal: 0.8, rough: 0.4, name: 'spring' }));
      }
      valvePivots.push({ pivot: vp, i, intake });
    });
  }

  // Spark plugs, combustion flashes, manifolds
  const plugs = b.part('spark_plugs', root, { label: 'Spark plugs', info: 'A gap between two electrodes. A spark jumps it at the right moment and lights the compressed fuel and air.' });
  const flashes = b.part('combustion', root, { label: 'Combustion', info: 'The burning of fuel and air in the cylinder. The hot gas expands and pushes the piston down: this is the power stroke.' });
  const flashPivots = [];
  XS.forEach((x, i) => {
    b.add(plugs, G.cyl(0.55, 0.55, 3.2, 10), b.std('#f4f1ea', { rough: 0.25, coat: 0.7, name: 'porcelain' }), { p: [x, 42.6, 0] });
    b.add(plugs, G.cyl(0.95, 0.95, 1.1, 6), 'steel', { p: [x, 40.7, 0] });
    b.add(plugs, G.cyl(0.18, 0.18, 1.2, 6), 'brass', { p: [x, 36.9, 0] });
    b.add(plugs, G.cyl(0.18, 0.18, 0.7, 6), 'steel', { p: [x + 0.3, 36.4, 0.2], r: [0, 0, 0.5] });
    const fp = b.group(`pivot_flash_${i + 1}`, flashes, { p: [x, 35.6, 0], s: [0.001, 0.001, 0.001] });
    b.add(fp, G.sphere(3.0, 16, 12), b.std('#ffb347', { emissive: '#ff7a1a', alpha: 0.85, rough: 1, double: true, name: 'flash' }));
    flashPivots.push(fp);
  });
  const intake = b.part('intake_manifold', root, { label: 'Intake manifold', info: 'A box and four pipes that share the incoming air between the cylinders.' });
  b.add(intake, G.rbox(44, 4.5, 6.5, 1.5), alu, { p: [0, 49.0, 15.8] });
  for (const x of XS) b.add(intake, G.sweep([[x, 48.5, 14], [x, 44.5, 13.6], [x, 41.5, 11.6]], 1.1, { seg: 10, radial: 12 }), alu);
  b.add(intake, G.sweep([[-22, 49, 16], [-30, 49, 17], [-35, 52, 19]], 2.1, { seg: 8, radial: 14 }), 'rubber');
  const exhaust = b.part('exhaust_manifold', root, { label: 'Exhaust manifold', info: 'Four pipes that gather the hot burnt gas and lead it to the exhaust pipe.' });
  const hot = b.std('#6a4a3a', { metal: 0.9, rough: 0.55, name: 'exhaust' });
  for (const x of XS) b.add(exhaust, G.sweep([[x * 1.0, 41.5, -11.6], [x * 0.9, 41, -15], [x * 0.5, 38, -17], [x * 0.2, 36, -17.5]], 1.2, { seg: 14, radial: 12 }), hot);
  b.add(exhaust, G.sweep([[0, 36, -17.5], [-14, 34, -18], [-32, 28, -18]], 2.1, { seg: 14, radial: 14 }), hot);

  // ---- animation: two turns of the crankshaft ----
  const ks = Array.from({ length: STEPS + 1 }, (_, k) => k);
  const th = (k) => (k / STEPS) * 720;
  const time = (k) => (k / STEPS) * T;
  const tracks = [{ node: crankPivot, rotate: ks.map((k) => [time(k), [rad(th(k)), 0, 0]]) }];
  for (const { pivot } of camPivots) tracks.push({ node: pivot, rotate: ks.map((k) => [time(k), [rad(th(k) / 2), 0, 0]]) });
  XS.forEach((_, i) => {
    tracks.push({ node: pistonPivots[i], move: ks.map((k) => [time(k), [0, pinY(rad(th(k)) + PIN[i]) - pinY(PIN[i]), 0]]) });
    tracks.push({ node: rodPivots[i], move: ks.map((k) => [time(k), [0, pinY(rad(th(k)) + PIN[i]) - pinY(PIN[i]), 0]]), rotate: ks.map((k) => [time(k), [-Math.asin((CR * Math.sin(rad(th(k)) + PIN[i])) / ROD), 0, 0]]) });
    const psi = (k) => (((th(k) - FIRE[i]) % 720) + 720) % 720;
    tracks.push({ node: flashPivots[i], scale: ks.map((k) => { const v = psi(k) < 62 ? Math.max(0.001, 1 - psi(k) / 62) : 0.001; return [time(k), [v, v, v]]; }) });
  });
  for (const { pivot, i, intake: inl } of valvePivots) {
    tracks.push({ node: pivot, move: ks.map((k) => { const psi = (((th(k) - FIRE[i]) % 720) + 720) % 720; return [time(k), [0, -LIFT * (inl ? bump(psi, 345, 560) : bump(psi, 170, 375)), 0]]; }) });
  }
  b.clip('run', tracks);
}

const shell = ['part_engine_block', 'part_cylinder_liners', 'part_oil_pan', 'part_cylinder_head', 'part_valve_cover', 'part_intake_manifold', 'part_exhaust_manifold'];

export const actions = [
  { id: 'run', label: 'Run engine', description: 'The engine turns over: pistons rise and fall, the crankshaft spins, the camshafts open the valves and each cylinder fires in turn.', parts: ['part_pistons', 'part_connecting_rods', 'part_crankshaft', 'part_camshafts', 'part_valves', 'part_combustion'], durationSec: 3, loop: true, reversible: true },
  { id: 'fire_sparks', label: 'Spark plugs', description: 'Sparks jump the gap of each spark plug.', parts: ['part_spark_plugs'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'spark_arc', part: 'part_spark_plugs' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the block, head, valve cover, oil pan and manifolds so the moving parts can be seen from the front.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
