import { cycle, rodTilt, sliderOffset, spin, rod, ringOf } from '../../mech.mjs';

// Horizontal steam engine on its own boiler, one unit is a centimetre. The crank turns about the Z axis. The piston,
// crosshead, connecting rod, eccentric and slide valve all move from the real slider-crank geometry.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A horizontal steam engine with its coal-fired boiler: fire tubes, steam dome, double-acting cylinder with a slide valve, piston, connecting rod, crank and flywheel. Cut it open and run it to see steam push the piston both ways.',
};

const CR = 7; // crank radius
const L = 26; // connecting rod
const XC = 79; // shaft x
const YC = 30; // shaft and cylinder axis height
const XB = -34; // boiler centre x
const YB = 27; // boiler axis height
const RB = 14; // boiler radius
const ECC = 2.5;
const ECC_PHASE = Math.PI / 2;
const LE = 40; // eccentric rod
const YV = 40; // valve rod height
const T = 2; // seconds per turn
const STEPS = 24;

const green = 'paint:#1f5b46';

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const alongX = { r: [0, 0, Math.PI / 2] };
  const alongZ = { r: [Math.PI / 2, 0, 0] };

  const bed = b.part('bed_plate', root, { label: 'Bed plate', info: 'A heavy cast iron base that holds the boiler and the engine in line.', fixed: true });
  b.add(bed, G.rbox(172, 6, 44, 1.2), 'iron', { p: [14, 3, 0] });
  b.add(bed, G.merge([-60, 100].flatMap((x) => [-17, 17].map((z) => G.at(G.cyl(1.4, 1.4, 1.2, 6), { p: [x, 6.4, z] })))), 'steel');

  // ---- boiler ----
  const brick = b.part('brick_setting', root, { label: 'Brick setting', info: 'Firebrick walls around the lower half of the boiler. The fire burns in the hollow at the front and the hot gas passes under and through the boiler.' });
  const bm = b.std('#a4513a', { rough: 0.95, name: 'brick' });
  const block = (x0, x1, y0, y1, z0, z1) => G.at(G.rbox(x1 - x0, y1 - y0, z1 - z0, 0.6), { p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });
  b.add(brick, G.merge([block(-62, -42, 6, 25, -17, 17), block(-26, -6, 6, 25, -17, 17), block(-42, -26, 16, 25, -17, 17), block(-42, -26, 6, 16, -17, 2), block(-42, -26, 6, 7.6, 2, 17)]), bm);
  const mortar = [];
  for (let y = 9; y < 25; y += 3) mortar.push(G.at(G.box(56, 0.25, 34.2), { p: [XB, y, 0] }));
  b.add(brick, G.merge(mortar), b.std('#cfc5b0', { rough: 1, name: 'mortar' }));

  const grate = b.part('grate', root, { label: 'Fire grate', info: 'Iron bars that hold the coal. Air comes up between them to feed the fire, and ash falls through.' });
  b.add(grate, G.merge(Array.from({ length: 8 }, (_, i) => G.at(G.box(14, 1.2, 0.9), { p: [XB, 9.3, 4 + i * 1.8] }))), 'iron');
  const fire = b.group('pivot_fire', root, { p: [XB, 9.5, 8], s: [1, 0.001, 1] });
  const fp = b.part('fire', fire, { label: 'Fire', info: 'Burning coal. About a tenth of its heat ends up as useful work, and the rest goes up the chimney.' });
  b.add(fp, G.at(G.blob(4.2, { seed: 4, amp: 0.25, squash: [1.4, 0.7, 1.1] }), {}), b.std('#2a1a14', { rough: 1, name: 'coal' }), { p: [0, 1.6, 0] });
  b.add(fp, G.at(G.profile([[0, 0], [3.8, 0.6], [4.4, 3], [2.6, 7], [0.8, 10.5], [0, 12]], { seg: 14, smooth: 3 })), b.std('#ffb347', { emissive: '#ff6a1a', alpha: 0.85, rough: 1, double: true, name: 'flame' }), { p: [-1.5, 1.5, 0] });
  b.add(fp, G.at(G.profile([[0, 0], [2.3, 0.6], [2.6, 2.5], [1.3, 5.5], [0, 7]], { seg: 12, smooth: 3 })), b.std('#fff3b0', { emissive: '#ffe28a', alpha: 0.9, rough: 1, double: true, name: 'flame_core' }), { p: [1.8, 1.5, 0] });

  const shell = b.part('boiler_shell', root, { label: 'Boiler shell', info: 'A riveted copper cylinder that holds the water and steam under pressure. It is thick enough to take several times the working pressure.' });
  b.add(shell, G.at(G.profile([[0, -28.6], [8.5, -27.8], [13, -26.2], [14, -23], [14, 23], [13, 26.2], [8.5, 27.8], [0, 28.6]], { seg: 40, smooth: 3 }), alongX), b.mat('copper!'), { p: [XB, YB, 0] });
  b.add(shell, G.merge([-17, 0, 17].map((x) => G.at(G.torus(14.15, 0.5, 5, 40), { p: [x, 0, 0], r: [0, Math.PI / 2, 0] }))), 'brass', { p: [XB, YB, 0] });
  const dome = b.part('steam_dome', root, { label: 'Steam dome', info: 'A high spot on the boiler where dry steam collects, away from the boiling water, before it goes to the engine.' });
  b.add(dome, G.profile([[8.2, 0], [8.2, 3.5], [7.6, 8], [4.6, 10.6], [0, 11.4]], { seg: 28, smooth: 4 }), b.mat('copper!'), { p: [-28, YB + RB - 0.8, 0] });
  b.add(dome, G.rcyl(8.6, 1.2, 0.4, 28), 'brass', { p: [-28, YB + RB + 0.2, 0] });
  b.add(dome, G.rcyl(8.4, 1, 0.3, 28), 'brass', { p: [-28, YB + RB + 7, 0] });

  const tubes = b.part('fire_tubes', root, { label: 'Fire tubes', info: 'Hot gas from the fire runs through these tubes inside the boiler. Surrounding them with water gives a big surface to pass the heat across.' });
  const tubeGeo = [];
  for (const [y, z] of [[0, 0], [5.5, 0], [-5.5, 0], [2.8, 5.2], [2.8, -5.2], [-2.8, 5.2], [-2.8, -5.2], [0, 8.6], [0, -8.6]]) if (Math.hypot(y, z) < 9.6) tubeGeo.push(G.at(G.cyl(1.5, 1.5, 54.6, 12), { p: [0, y, z], ...alongX }));
  b.add(tubes, G.merge(tubeGeo), b.std('#b6724a', { metal: 1, rough: 0.4, name: 'tube' }), { p: [XB, YB - 1, 0] });
  const water = b.part('water', root, { label: 'Water', info: 'The boiler is about two thirds full. The heat turns water into steam, which takes up some 1,600 times more room.' });
  const level = -3;
  const rr = 13.3;
  const half = Math.acos(-level / rr);
  const seg = Array.from({ length: 28 }, (_, i) => { const a = -half + (i / 27) * 2 * half; return [Math.sin(a) * rr, -Math.cos(a) * rr]; });
  b.add(water, G.at(G.extrude(seg, 52), { r: [0, Math.PI / 2, 0] }), b.mat('liquid:#3a86d6'), { p: [XB, YB, 0] });

  const chim = b.part('chimney', root, { label: 'Chimney', info: 'A tall pipe that makes the fire draw. Hot gas is lighter than the air around it, so it rises and pulls fresh air in under the grate.' });
  b.add(chim, G.profile([[4.6, 0], [4.2, 3], [3.4, 24], [3.0, 40], [3.8, 42], [3.8, 45]], { seg: 24, smooth: 3 }), b.std('#2c2e32', { metal: 0.6, rough: 0.6, name: 'flue' }), { p: [-56, YB + RB - 1, 0] });
  b.add(chim, G.merge([12, 28].map((y) => G.at(G.torus(3.9 - y * 0.012, 0.5, 5, 24), { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }))), 'iron', { p: [-56, YB + RB - 1, 0] });

  const sv = b.part('safety_valve', root, { label: 'Safety valve', info: 'A spring holds a plug shut. If the pressure climbs too high the plug lifts and steam blows off, so the boiler cannot burst.' });
  b.add(sv, G.profile([[2.6, 0], [2.6, 1.2], [1.6, 2.4], [1.6, 4], [0, 4.2]], { seg: 16 }), 'brass', { p: [-28, YB + RB + 7.6, 0] });
  b.add(sv, G.at(G.cyl(0.5, 0.5, 6, 8)), 'steel', { p: [-28, YB + RB + 14.2, 0] });
  b.add(sv, G.at(G.sweep(Array.from({ length: 40 }, (_, k) => { const t = k / 39; return [Math.cos(t * 7 * Math.PI * 2) * 1.2, t * 5, Math.sin(t * 7 * Math.PI * 2) * 1.2]; }), 0.18, { seg: 70, radial: 4 })), 'steel', { p: [-28, YB + RB + 11.2, 0] });
  b.add(sv, G.sphere(1.2, 12, 8), 'brass', { p: [-28, YB + RB + 17.2, 0] });

  const gauge = b.part('pressure_gauge', root, { label: 'Pressure gauge', info: 'A dial that shows the steam pressure in the boiler, so the driver knows when there is enough to run the engine.' });
  b.add(gauge, G.rcyl(5.3, 2.2, 0.5, 28), 'brass', { p: [-28, 46, 8.3], ...alongZ });
  await b.decal(gauge, { preset: 'dial', angle: -140 }, G.decalPlane(8.4, 8.4), { p: [-28, 46, 9.5] }, { res: 128 });
  const needle = b.moving('gauge_needle', root, { at: [-28, 46, 9.7], label: 'Gauge needle', info: 'Swings round the dial as the pressure builds.' });
  b.add(needle.part, G.box(0.35, 3.5, 0.2), b.std('#d6453d', { rough: 0.4, name: 'needle' }), { p: [-28, 46 + 1.5, 9.8] });
  b.add(needle.part, G.cyl(0.6, 0.6, 0.4, 10), 'steel', { p: [-28, 46, 9.8], ...alongZ });

  // ---- engine ----
  const saddle = b.part('frame', root, { label: 'Engine frame', info: 'Cast iron supports for the cylinder and the guide bars, bolted to the bed plate.', fixed: true });
  b.add(saddle, G.rbox(22, 18, 14, 1.5), 'iron', { p: [24, 15, 0] });
  b.add(saddle, G.merge([42, 70].map((x) => G.at(G.rbox(4, 19, 8, 0.8), { p: [x, 15.5, 0] }))), 'iron');
  b.add(saddle, G.merge([34.2, 25.8].map((y) => G.at(G.rbox(32, 1.6, 8, 0.5), { p: [55, y, 0] }))), b.std('#8c9097', { metal: 1, rough: 0.35, name: 'guide' }));
  b.add(saddle, G.rbox(8, 2, 8, 0.6), 'iron', { p: [40, 32, 0] });

  const cyl = b.part('cylinder_shell', root, { label: 'Steam cylinder', info: 'A smooth iron barrel the piston slides in. Steam is let in on one side of the piston and then the other, so it is pushed both ways.' });
  b.add(cyl, G.at(G.profile([[6, -13], [6, 13]], { seg: 32 }), alongX), b.std('#1f5b46', { rough: 0.4, coat: 0.6, double: true, name: 'cylinder_paint' }), { p: [23, YC, 0] });
  b.add(cyl, G.at(G.rcyl(7, 2.6, 0.6, 32), alongX), 'brass', { p: [9.8, YC, 0] });
  b.add(cyl, G.at(G.rcyl(7, 2.6, 0.6, 32), alongX), 'brass', { p: [36.2, YC, 0] });
  b.add(cyl, G.merge([[9.8], [36.2]].map(([x]) => ringOf(8, (a) => G.at(G.cyl(0.6, 0.6, 0.5, 6), { p: [x, YC + Math.cos(a) * 6, Math.sin(a) * 6] })))), 'steel');
  b.add(cyl, G.at(G.rcyl(3, 5, 0.6, 20), alongX), 'brass', { p: [40, YC, 0] });
  const chest = b.part('steam_chest', root, { label: 'Steam chest', info: 'A box on top of the cylinder where steam waits. The slide valve inside sends it to one end of the cylinder, then to the other.' });
  b.add(chest, G.rbox(22, 9.5, 10, 1.2), b.std('#1f5b46', { rough: 0.4, coat: 0.6, double: true, name: 'chest_paint' }), { p: [23, 41, 0] });
  b.add(chest, G.rbox(12, 1.2, 12, 0.4), 'brass', { p: [23, 46.4, 0] });
  b.add(chest, G.rbox(3, 0.6, 3, 0.2), 'brass', { p: [10.5, 36.3, 0] });

  const pipe = b.part('steam_pipe', root, { label: 'Steam pipe', info: 'Carries steam from the dome to the steam chest.' });
  b.add(pipe, G.sweep([[-28, YB + RB + 10, 0], [-28, 60, 0], [-22, 64, 0], [16, 64, 0], [23, 60, 0], [23, 47, 0]], 1.5, { seg: 40, radial: 12 }), 'copper');
  b.add(pipe, G.merge([[-28, YB + RB + 10], [23, 47.5]].map(([x, y]) => G.at(G.rcyl(2.6, 1.0, 0.3, 14), { p: [x, y, 0] }))), 'brass');

  // sliding group: piston, rod, crosshead
  const slide = b.group('pivot_slide', root);
  const piston = b.part('piston', slide, { label: 'Piston', info: 'A disc with sealing rings. Steam pressure on one face pushes it along the cylinder, and that push is what drives the engine.' });
  b.add(piston, G.at(G.rcyl(5.7, 3, 0.4, 28), alongX), 'steel', { p: [33, YC, 0] });
  b.add(piston, G.merge([-0.8, 0.8].map((dx) => G.at(G.torus(5.7, 0.28, 5, 28), { p: [33 + dx, YC, 0], r: [0, Math.PI / 2, 0] }))), 'iron');
  const prod = b.part('piston_rod', slide, { label: 'Piston rod', info: 'A polished steel rod from the piston out through a gland in the cylinder cover to the crosshead.' });
  b.add(prod, G.at(G.cyl(0.9, 0.9, 27.6, 12), alongX), 'chrome', { p: [46.6, YC, 0] });
  const xh = b.part('crosshead', slide, { label: 'Crosshead', info: 'A block that slides between the guide bars. It keeps the rod running straight while the connecting rod swings up and down.' });
  b.add(xh, G.rbox(7, 6.2, 6, 0.8), 'brass', { p: [60, YC, 0] });
  b.add(xh, G.at(G.cyl(0.9, 0.9, 5.4, 10), alongZ), 'steel', { p: [60, YC, 3.6] });

  const crod = b.moving('connecting_rod', root, { at: [60, YC, 5.4], label: 'Connecting rod', info: 'Joins the crosshead to the crank pin. It turns the straight push and pull into turning.' });
  b.add(crod.part, G.extrudeB([[0, -1.6], [L, -1.1], [L, 1.1], [0, 1.6]].map(([x, y]) => [60 + x, YC + y]), 2, { bevel: 0.4, holes: [] }), 'steel', { p: [0, 0, 5.4] });
  b.add(crod.part, G.rcyl(2.2, 2, 0.4, 20), 'brass', { p: [60, YC, 5.4], ...alongZ });
  b.add(crod.part, G.rcyl(2.6, 2, 0.4, 20), 'brass', { p: [60 + L, YC, 5.4], ...alongZ });

  // crank shaft, crank disc, eccentric, flywheel
  const ped = b.part('bearing_pedestal', root, { label: 'Bearing pedestal', info: 'Holds the main shaft in a bearing. Oil keeps the shaft from wearing the brass.', fixed: true });
  b.add(ped, G.rbox(18, 24, 5.4, 1.2), 'iron', { p: [XC, 18, -4.3] });
  b.add(ped, G.at(G.rcyl(5.6, 5.8, 1, 24), alongZ), 'brass', { p: [XC, YC, -4.3] });
  b.add(ped, G.rcyl(1.6, 2.4, 0.4, 14), 'brass', { p: [XC, YC + 6.4, -4.3] });

  const shaftKit = (name, label, info, fn) => { const m = b.moving(name, root, { at: [XC, YC, 0], label, info }); fn(m.part); return m; };
  const crank = shaftKit('crankshaft', 'Crankshaft', 'The shaft carries the crank disc, whose off-centre pin turns the connecting rod\'s push into one steady rotation.', (p) => {
    b.add(p, G.at(G.cyl(1.9, 1.9, 22, 16), alongZ), 'chrome', { p: [XC, YC, -2.5] });
    b.add(p, G.at(G.rcyl(8.5, 2.4, 0.5, 32), alongZ), 'iron', { p: [XC, YC, 2.7] });
    b.add(p, G.at(G.cyl(1.7, 1.7, 6, 12), alongZ), 'chrome', { p: [XC + CR, YC, 5] });
    b.add(p, G.at(G.cyl(0.9, 0.9, 7, 8), alongZ), 'steel', { p: [XC + CR, YC, 5.5] });
    b.add(p, G.at(G.cyl(2.2, 2.2, 0.8, 14), alongZ), 'steel', { p: [XC + CR, YC, 8.3] });
    b.add(p, G.at(G.cyl(2.3, 2.3, 0.8, 14), alongZ), 'steel', { p: [XC, YC, 8.3] });
  });
  const ecc = shaftKit('eccentric', 'Eccentric', 'A disc mounted off-centre on the shaft. As it turns it pushes the eccentric rod to and fro, which moves the slide valve in time with the piston.', (p) => {
    b.add(p, G.at(G.rcyl(4.4, 2, 0.4, 24), alongZ), 'brass', { p: [XC + ECC * Math.cos(ECC_PHASE), YC + ECC * Math.sin(ECC_PHASE), 0] });
  });
  const fly = shaftKit('flywheel', 'Flywheel', 'A heavy wheel that stores energy while the piston pushes and gives it back between pushes, so the engine runs smoothly.', (p) => {
    const rim = G.profile([[16.5, -2.8], [20.2, -2.8], [20.6, -2], [20.6, 2], [20.2, 2.8], [16.5, 2.8]], { seg: 48 });
    b.add(p, G.at(rim, alongZ), green, { p: [XC, YC, -10.5] });
    b.add(p, G.at(G.rcyl(5, 6.4, 0.8, 28), alongZ), green, { p: [XC, YC, -10.5] });
    b.add(p, G.merge(Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return G.at(G.rbox(12.4, 2.4, 2.2, 0.5), { p: [Math.cos(a) * 10.6, Math.sin(a) * 10.6, 0], r: [0, 0, a] }); })), green, { p: [XC, YC, -10.5] });
    b.add(p, G.at(G.cyl(1.2, 1.2, 1.8, 8), alongZ), 'chrome', { p: [XC, YC, -14] });
  });

  const erod = b.moving('eccentric_rod', root, { at: [0, 0, 0], label: 'Eccentric rod', info: 'Links the eccentric to the valve rod.' });
  const valve = b.group('pivot_valve', root);
  const spool = b.part('slide_valve', valve, { label: 'Slide valve', info: 'A D-shaped block that slides over the ports. It opens the port at one end of the cylinder to steam and the other to the exhaust, then swaps them.' });
  b.add(spool, G.rbox(9, 2.6, 6, 0.5), 'brass', { p: [23, 38.4, 0] });
  b.add(spool, G.rbox(6, 1.4, 4, 0.4), 'iron', { p: [23, 40.1, 0] });
  const vrod = b.part('valve_rod', valve, { label: 'Valve rod', info: 'Pushes the slide valve to and fro.' });
  b.add(vrod, G.at(G.cyl(0.7, 0.7, 20, 10), alongX), 'chrome', { p: [31, 40, 0] });
  // Eccentric rod: pivot at the valve rod end, rod drawn towards the eccentric at its rest angle
  const ex0 = XC + ECC * Math.cos(ECC_PHASE);
  const ey0 = YC + ECC * Math.sin(ECC_PHASE);
  const vx0 = ex0 - Math.sqrt(LE * LE - (ey0 - YV) ** 2);
  const psi0 = Math.atan2(ey0 - YV, ex0 - vx0);
  b.place(erod.pivot, { p: [vx0, YV, 0] });
  b.add(erod.part, rod([vx0, YV, 0], [ex0, ey0, 0], 0.8, 10), 'steel', { p: [0, 0, 0] });
  b.add(erod.part, G.at(G.rcyl(2.6, 1.4, 0.3, 16), alongZ), 'brass', { p: [ex0, ey0, 0] });
  b.add(erod.part, G.at(G.rcyl(1.5, 1.6, 0.3, 14), alongZ), 'brass', { p: [vx0, YV, 0] });
  b.add(vrod, G.at(G.rcyl(1.4, 1.6, 0.3, 14), alongZ), 'brass', { p: [vx0, YV, 0] });
  erod.part.setTranslation([-vx0, -YV, 0]);

  // ---- motion ----
  const dx = (th) => sliderOffset(CR, L, th);
  const track = (f) => cycle(T, STEPS, f);
  const eccPos = (th) => [XC + ECC * Math.cos(th + ECC_PHASE), YC + ECC * Math.sin(th + ECC_PHASE)];
  const vx = (th) => { const [ex, ey] = eccPos(th); return ex - Math.sqrt(LE * LE - (ey - YV) ** 2); };
  b.clip('run', [
    { node: crank.pivot, rotate: track((a) => [0, 0, a]) },
    { node: ecc.pivot, rotate: track((a) => [0, 0, a]) },
    { node: fly.pivot, rotate: track((a) => [0, 0, a]) },
    { node: slide, move: track((a) => [dx(a), 0, 0]) },
    { node: crod.pivot, move: track((a) => [dx(a), 0, 0]), rotate: track((a) => [0, 0, rodTilt(CR, L, a)]) },
    { node: valve, move: track((a) => [vx(a) - vx0, 0, 0]) },
    { node: erod.pivot, move: track((a) => [vx(a) - vx0, 0, 0]), rotate: track((a) => { const [ex, ey] = eccPos(a); return [0, 0, Math.atan2(ey - YV, ex - vx(a)) - psi0]; }) },
  ]);
  b.clip('stoke_fire', [{ node: fire, scale: [[0, [1, 0.001, 1]], [1.2, [1, 1, 1]]] }]);
  b.clip('build_pressure', [{ node: needle.pivot, rotate: [[0, [0, 0, 0]], [3, [0, 0, -3.4]]] }]);
}

const shellParts = ['part_boiler_shell', 'part_steam_dome', 'part_brick_setting', 'part_cylinder_shell', 'part_steam_chest', 'part_chimney'];

export const actions = [
  { id: 'run', label: 'Run engine', description: 'Steam pushes the piston to and fro, the connecting rod turns the crank, and the eccentric moves the slide valve so the steam is sent to the other side at the right moment.', parts: ['part_piston', 'part_piston_rod', 'part_crosshead', 'part_connecting_rod', 'part_crankshaft', 'part_flywheel', 'part_eccentric', 'part_eccentric_rod', 'part_slide_valve', 'part_valve_rod'], durationSec: T, loop: true, reversible: true },
  { id: 'stoke_fire', label: 'Light the fire', description: 'Coal burns on the grate and smoke rises from the chimney.', parts: ['part_fire', 'part_grate', 'part_chimney'], durationSec: 1.2, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'flame_flicker', part: 'part_fire' }, { id: 'vapor_plume', part: 'part_chimney', params: { scale: 0.6 } }] },
  { id: 'build_pressure', label: 'Build pressure', description: 'The needle climbs as heat turns the water to steam and the pressure in the boiler rises.', parts: ['part_pressure_gauge', 'part_gauge_needle', 'part_water'], durationSec: 3, loop: false, reversible: true },
  { id: 'blow_off', label: 'Blow off steam', description: 'The safety valve lifts and steam escapes, which keeps the pressure from rising too high.', parts: ['part_safety_valve'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_safety_valve', params: { scale: 0.5 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the boiler, brickwork, cylinder and steam chest so the tubes, water, piston and slide valve can be seen.', parts: shellParts, params: { shell: shellParts, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
