import { rod } from '../../mech.mjs';

// Two-storey brick house with a gable roof, metres. 9 m by 7 m on plan, walls 5.6 m high, ridge at 8 m, facing +Z.
// The roof lifts off and the walls cut open to show the floor, stairs, wiring, pipes and loft insulation.
export const meta = {
  grade: '3-5',
  unit: 1,
  description: 'A two-storey brick house: foundation slab, brick walls with windows and a front door, floors, stairs, electric wiring with sockets and a fuse box, water pipes and a hot water tank, a timber roof frame with tiles, loft insulation and a chimney. Lift the roof, open the door and cut the house open.',
};

const HX = 4.5;
const HZ = 3.5;
const T = 0.3;
const Y0 = 0.4;
const WH = 5.6;
const RISE = 2.4;
const BRICK = 'brick';

// Box pieces of a straight wall of length len and height h from y0 up, with rectangular openings (x0, x1, y0, y1) along it.
function wall(G, len, h, thick, openings) {
  const pieces = [];
  const cols = new Map();
  for (const [xa, xb, ya, yb] of openings) { const k = `${xa}|${xb}`; if (!cols.has(k)) cols.set(k, { xa, xb, gaps: [] }); cols.get(k).gaps.push([ya, yb]); }
  const sorted = [...cols.values()].sort((a, c) => a.xa - c.xa);
  let x = -len / 2;
  const box = (xa, xb, ya, yb) => { if (xb - xa > 1e-4 && yb - ya > 1e-4) pieces.push(G.box(xb - xa, yb - ya, thick).translate((xa + xb) / 2, (ya + yb) / 2, 0)); };
  for (const { xa, xb, gaps } of sorted) {
    box(x, xa, Y0, Y0 + h);
    let y = Y0;
    for (const [ya, yb] of gaps.sort((a, c) => a[0] - c[0])) { box(xa, xb, y, ya); y = yb; }
    box(xa, xb, y, Y0 + h);
    x = xb;
  }
  box(x, len / 2, Y0, Y0 + h);
  return G.merge(pieces);
}

const WIN = (cx, lower) => [cx - 0.65, cx + 0.65, lower ? 1.2 : 3.9, lower ? 2.5 : 5.2];
const FRONT = [[-0.5, 0.5, Y0, 2.6], WIN(-2.9, true), WIN(2.9, true), WIN(-2.9, false), [-0.5, 0.5, 3.9, 5.2], WIN(2.9, false)];
const BACK = [WIN(-2.9, true), WIN(0, true), WIN(2.9, true), WIN(-2.9, false), WIN(2.9, false)];
const SIDE = [WIN(0, true), WIN(0, false)];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const brick = b.std('#a4513a', { rough: 0.95, double: true, name: 'brick' });
  const timber = b.std('#b98550', { rough: 0.8, name: 'timber' });

  const fnd = b.part('foundation', root, { label: 'Foundation', info: 'A thick concrete slab poured on firm ground. It spreads the weight of the whole house over a wide area, so the house does not sink or crack, and it keeps damp from rising into the walls.', fixed: true });
  b.add(fnd, G.rbox(9.8, Y0, 7.8, 0.05), 'concrete', { p: [0, Y0 / 2, 0] });
  b.add(fnd, G.rbox(1.6, 0.2, 1.0, 0.03), 'concrete', { p: [0, 0.1, HZ + 0.7] });

  const walls = b.part('walls', root, { label: 'Brick walls', info: 'Two layers of brick with a gap between them, held together by metal ties. The gap stops heat and damp from passing through, and the bricks hold up the floor above and the roof. Bricks are baked clay, laid in overlapping rows so no joint lines up with the one below.' });
  b.add(walls, wall(G, 2 * HX, WH - Y0, T, FRONT), brick, { p: [0, 0, HZ - T / 2] });
  b.add(walls, wall(G, 2 * HX, WH - Y0, T, BACK), brick, { p: [0, 0, -HZ + T / 2] });
  for (const s of [-1, 1]) b.add(walls, wall(G, 2 * HZ - 2 * T, WH - Y0, T, SIDE), brick, { p: [s * (HX - T / 2), 0, 0], r: [0, Math.PI / 2, 0] });
  for (const s of [-1, 1]) b.add(walls, G.at(G.extrudeB([[-HZ, 0], [HZ, 0], [0, RISE]], T, { bevel: 0.01 }), { p: [s * (HX - T / 2), WH, 0], r: [0, Math.PI / 2, 0] }), brick);

  const win = b.part('windows', root, { label: 'Windows', info: 'Double glazed windows: two sheets of glass with air or gas between them. They let light in and keep most of the heat from escaping, because a still gap is a poor way for heat to travel.' });
  const gl = []; const fr = [];
  const addWin = (o, z, rot) => { for (const [xa, xb, ya, yb] of o) { const cx = (xa + xb) / 2; const cy = (ya + yb) / 2; const w = xb - xa; const h = yb - ya; const m = (g) => G.at(g, { p: rot ? [z, cy, -cx] : [cx, cy, z], r: rot ? [0, Math.PI / 2, 0] : [0, 0, 0] }); gl.push(m(G.box(w - 0.1, h - 0.1, 0.03))); fr.push(m(G.box(w, 0.08, 0.1).translate(0, h / 2 - 0.04, 0)), m(G.box(w, 0.08, 0.1).translate(0, -h / 2 + 0.04, 0)), m(G.box(0.08, h, 0.1).translate(w / 2 - 0.04, 0, 0)), m(G.box(0.08, h, 0.1).translate(-w / 2 + 0.04, 0, 0)), m(G.box(0.05, h, 0.08)), m(G.box(w, 0.05, 0.08))); } };
  addWin(FRONT.slice(1), HZ - T / 2); addWin(BACK, -HZ + T / 2);
  addWin(SIDE, HX - T / 2, true); addWin(SIDE, -HX + T / 2, true);
  b.add(win, G.merge(gl), b.mat('glass'));
  b.add(win, G.merge(fr), 'white');

  const door = b.moving('door', root, { at: [-0.5, Y0, HZ - T / 2], label: 'Front door', info: 'A solid timber door on three hinges. It opens outwards here, away from the stairs inside, with a lock and a handle.' });
  b.add(door.part, G.rbox(1.0, 2.2, 0.07, 0.02), b.std('#2f5f8f', { rough: 0.5, coat: 0.5, name: 'door' }), { p: [0, Y0 + 1.1, HZ - T / 2] });
  b.add(door.part, G.sphere(0.05, 8, 6), 'brass', { p: [0.38, Y0 + 1.05, HZ - T / 2 + 0.07] });

  const fl = b.part('intermediate_floor', root, { label: 'Upper floor', info: 'Timber joists, thick boards laid across the walls, with a plasterboard ceiling under them. The gap in it is for the stairs.' });
  const xa = -HX + T; const xb = HX - T; const za = -HZ + T; const zb = HZ - T;
  b.add(fl, G.merge([G.box(xb + 0.55, 0.2, zb - za).translate((xb - 0.55) / 2, 0, 0), G.box(-0.55 - xa, 0.2, zb - za - 1.5).translate((xa - 0.55) / 2, 0, (za + 1.5 + zb) / 2)]), timber, { p: [0, 3.0, 0] });
  const ceil = b.part('ceiling', root, { label: 'Top ceiling', info: 'The plasterboard ceiling of the top floor. Above it is the loft insulation, then the roof.' });
  b.add(ceil, G.rbox(2 * HX - 2 * T - 0.02, 0.12, 2 * HZ - 2 * T - 0.02, 0.02), b.std('#f2efe6', { rough: 0.9, name: 'plaster' }), { p: [0, WH - 0.1, 0] });

  const st = b.part('stairs', root, { label: 'Stairs', info: 'Eleven steps from floor to floor. Each step rises about 18 centimetres and is about 25 centimetres deep, a size that suits most legs.' });
  b.add(st, G.merge(Array.from({ length: 12 }, (_, i) => G.box(0.28, 0.1, 1.1).translate(-HX + T + 0.2 + i * 0.28, Y0 + (i + 1) * 0.215 - 0.05, 0))), timber, { p: [0, 0, -HZ + T + 0.7] });
  b.add(st, G.merge(Array.from({ length: 12 }, (_, i) => G.box(0.02, 0.2, 1.1).translate(-HX + T + 0.06 + i * 0.28, Y0 + (i + 1) * 0.215 - 0.15, 0))), b.std('#e8e1cf', { rough: 0.7, name: 'riser' }), { p: [0, 0, -HZ + T + 0.7] });

  const wire = b.part('electrical_wiring', root, { label: 'Electrical wiring', info: 'Copper cables in plastic sleeves run inside the walls from the fuse box to every socket and light. The live and neutral wires carry current to the appliance and back, and the earth wire is a safety path if anything goes wrong.' });
  const o = '#f0902b';
  const run = [[[3.4, 1.4, -HZ + T + 0.04], [3.4, 0.8, -HZ + T + 0.04]], [[3.4, 1.4, -HZ + T + 0.04], [3.4, 3.4, -HZ + T + 0.04]], [[3.4, 3.4, -HZ + T + 0.04], [-1.0, 3.45, -HZ + T + 0.04]], [[3.4, 0.8, -HZ + T + 0.04], [-3.4, 0.8, -HZ + T + 0.04]], [[-3.4, 0.8, -HZ + T + 0.04], [-3.4, 3.8, -HZ + T + 0.04]]];
  b.add(wire, G.merge(run.map(([a, c]) => rod(a, c, 0.025, 6))), b.std(o, { rough: 0.5, name: 'cable' }));
  b.add(wire, G.merge([[3.4, 1.55], [-1.0, 3.55], [-3.4, 0.7], [-3.4, 3.7]].map(([x, y]) => G.rbox(0.14, 0.14, 0.04, 0.01).translate(x, y, -HZ + T + 0.02))), b.std('#f2f2f0', { rough: 0.5, name: 'socket' }));
  b.add(wire, G.rbox(0.4, 0.5, 0.12, 0.02), b.std('#c8ccd2', { rough: 0.5, name: 'fusebox' }), { p: [3.4, 1.65, -HZ + T + 0.07] });

  const pipes = b.part('water_pipes', root, { label: 'Water pipes', info: 'Copper pipes carry cold water in from the street and hot water from the tank to the taps. They are lagged with foam so hot water stays hot and pipes in cold places do not freeze and burst.' });
  b.add(pipes, G.merge([[[-3.6, 0.5, -3.0], [-3.6, 4.0, -3.0]], [[-3.6, 4.0, -3.0], [-1.2, 4.0, -3.0]], [[-3.6, 0.5, -3.0], [-3.6, 0.5, -1.5]]].map(([a, c]) => rod(a, c, 0.035, 8))), b.std('#3b73d1', { metal: 0.5, rough: 0.4, name: 'cold' }));
  b.add(pipes, G.merge([[[-3.45, 1.9, -3.0], [-3.45, 4.0, -2.8]], [[-3.45, 4.0, -2.8], [-1.2, 4.0, -2.8]]].map(([a, c]) => rod(a, c, 0.035, 8))), b.std('#d6453d', { metal: 0.5, rough: 0.4, name: 'hot' }));
  b.add(pipes, G.merge([-1.2].map((x) => G.sphere(0.07, 8, 6).translate(x, 4.0, -2.9))), 'chrome');
  const tank = b.part('hot_water_tank', root, { label: 'Hot water tank', info: 'A copper cylinder, wrapped in thick foam, with an electric heater or a boiler coil that warms the water inside. Hot water is lighter, so it floats to the top where the pipe takes it.' });
  b.add(tank, G.profile([[0, Y0], [0.42, Y0 + 0.05], [0.45, Y0 + 0.2], [0.45, Y0 + 1.35], [0.4, Y0 + 1.5], [0, Y0 + 1.55]], { seg: 24, smooth: 2 }), b.std('#d8c8a0', { rough: 0.6, name: 'tank' }), { p: [-3.45, 0, -2.95] });

  const roofPv = b.group('pivot_roof', root, {});
  const rf = b.part('roof_frame', roofPv, { label: 'Roof frame', info: 'Triangles of timber called trusses, one every metre or so, joined by a long ridge beam at the top. The triangle shape cannot be squashed, which is why roofs are built from it.' });
  const bar = [];
  for (const x of [-4.2, -2.1, 0, 2.1, 4.2]) bar.push(rod([x, WH, HZ - 0.2], [x, WH + RISE, 0], 0.07, 6), rod([x, WH, -HZ + 0.2], [x, WH + RISE, 0], 0.07, 6), rod([x, WH + 0.1, -HZ + 0.2], [x, WH + 0.1, HZ - 0.2], 0.06, 6), rod([x, WH + 0.1, 0], [x, WH + RISE, 0], 0.05, 6));
  bar.push(rod([-HX, WH + RISE, 0], [HX, WH + RISE, 0], 0.1, 8));
  b.add(rf, G.merge(bar), timber);
  const a = Math.atan2(RISE, HZ + 0.5);
  const sl = Math.hypot(HZ + 0.5, RISE);
  const tiles = b.part('roof_tiles', roofPv, { label: 'Roof tiles', info: 'Clay or concrete tiles hung in overlapping rows, like the scales of a fish. Rain runs down the slope from tile to tile, and the steep angle sheds it quickly.' });
  for (const s of [-1, 1]) {
    const tr = { p: [0, WH + RISE / 2 + 0.14, s * (HZ + 0.5) / 2 ], r: [s * a, 0, 0] };
    b.add(tiles, G.box(2 * HX + 0.6, 0.1, sl), b.std('#7a3a2a', { rough: 0.85, name: 'tile' }), tr);
    b.add(tiles, G.merge(Array.from({ length: 14 }, (_, i) => G.box(2 * HX + 0.6, 0.06, 0.07).translate(0, 0.07, -sl / 2 + 0.2 + i * (sl - 0.3) / 13))), b.std('#8a4a36', { rough: 0.85, name: 'tile_row' }), tr);
  }
  b.add(tiles, G.rbox(2 * HX + 0.8, 0.14, 0.3, 0.04), b.std('#6a3224', { rough: 0.85, name: 'ridge_tile' }), { p: [0, WH + RISE + 0.13, 0] });

  const ins = b.part('loft_insulation', root, { label: 'Loft insulation', info: 'A thick blanket of mineral wool laid on the top ceiling. Warm air rises, and a quarter of a home\'s heat can escape through the roof, so this layer saves a lot of energy.' });
  b.add(ins, G.rbox(2 * HX - 2 * T - 0.1, 0.22, 2 * HZ - 2 * T - 0.1, 0.06), b.std('#f2cf2e', { rough: 1, name: 'wool' }), { p: [0, WH + 0.07, 0] });

  const ch = b.part('chimney', root, { label: 'Chimney', info: 'A brick stack that carries smoke from a fire or a boiler out above the roof. It is tall so that the smoke leaves high and the hot gas rises quickly up it.' });
  b.add(ch, G.box(0.9, WH + RISE - 0.3 - Y0, 0.9), brick, { p: [HX + 0.45, (Y0 + WH + RISE - 0.3) / 2, 0] });
  b.add(ch, G.rbox(1.1, 0.15, 1.1, 0.03), 'concrete', { p: [HX + 0.45, WH + RISE - 0.22, 0] });
  b.add(ch, G.merge([[0.28, 0.28], [-0.28, 0.28], [0.28, -0.28], [-0.28, -0.28]].map(([x, z]) => G.box(0.2, 0.2, 0.2).translate(x, 0, z))), b.std('#5a5a56', { rough: 0.9, name: 'pot' }), { p: [HX + 0.45, WH + RISE - 0.05, 0] });

  const o0 = [0, 0, 0];
  b.clip('lift_roof', [{ node: roofPv, move: [[0, o0], [1.8, [0, 4, 0]], [3.5, [0, 4, 0]]] }]);
  b.clip('open_door', [{ node: door.pivot, rotate: [[0, o0], [1.2, [0, -1.5, 0]]] }]);
}

const shell = ['part_walls', 'part_windows', 'part_door', 'part_intermediate_floor'];
export const actions = [
  { id: 'lift_roof', label: 'Lift the roof', description: 'The roof frame and tiles rise off the walls so the loft insulation and the ceiling underneath can be seen.', parts: ['part_roof_frame', 'part_roof_tiles'], durationSec: 3.5, loop: false, reversible: true },
  { id: 'open_door', label: 'Open the front door', description: 'The door swings out on its hinges.', parts: ['part_door'], durationSec: 1.2, loop: false, reversible: true },
  { id: 'power', label: 'Switch on the power', description: 'Electric current runs from the fuse box along the cables to the sockets and the lights.', parts: ['part_electrical_wiring'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_electrical_wiring', params: { path: [[3.4, 0.8, -3.1], [3.4, 1.4, -3.1], [3.4, 3.4, -3.1], [-1.0, 3.45, -3.1]], speed: 0.4 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices through the walls, windows, door and upper floor to show the stairs, the pipes and the wiring inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
