import { bee } from '../../critters.mjs';

// A Langstroth beehive, metres, real size: 0.51 m wide, 0.41 m deep and 0.8 m tall on a stand. Each box holds eight frames
// of wax comb. The brood box below has eggs, grubs and capped brood, the honey super above has honey, and the queen
// excluder between them keeps the queen below.
export const meta = {
  grade: '6-8',
  description: 'A Langstroth beehive: a stand and entrance, a brood box with frames of capped brood and a queen, a queen excluder, a honey super with frames of honey, an inner cover and a roof. Bees fly in at the entrance. Lift the roof or cut the boxes open to see the combs.',
};

const WX = 0.505;
const WZ = 0.405;
const T = 0.02;
const Y0 = 0.2;
const HB = 0.24;
const HS = 0.17;
const NF = 8;

const hexes = (cell, fill, cap, brood) => {
  let s = '';
  const cols = 9;
  const rows = 11;
  const w = 100 / cols;
  const h = w * 1.1547 * 0.75;
  for (let r = 0; r < rows + 1; r++) for (let c = 0; c < cols + 1; c++) {
    const cx = c * w + (r % 2 ? w / 2 : 0);
    const cy = r * h;
    const rr = w * 0.5 * 1.1547 * 0.9;
    const pts = Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i + Math.PI / 6; return `${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`; }).join(' ');
    const k = (r * 7 + c * 13) % 10;
    const inside = brood ? Math.hypot(cx - 50, cy - 50) < 42 : cy > 14;
    const color = inside ? (k < 7 ? cap : fill) : cell;
    s += `<polygon points="${pts}" fill="${color}" stroke="#a87a1a" stroke-width="0.7"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><rect width="100" height="100" fill="#e8c860"/>${s}</svg>`;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const wood = b.std('#d9b87a', { rough: 0.8, name: 'hive_wood' });
  const white = b.std('#c9c5b8', { rough: 0.7, name: 'hive_paint' });
  const blue = b.std('#6f9cc4', { rough: 0.7, name: 'hive_blue' });
  const yellow = b.std('#d8b84a', { rough: 0.7, name: 'hive_yellow' });

  const stand = b.part('stand', root, { label: 'Stand', info: 'Two concrete blocks and a wooden frame that hold the hive off the damp ground. A hive on a stand stays dry and is harder for ants, mice and frogs to reach.', fixed: true });
  for (const sx of [-1, 1]) b.add(stand, G.rbox(0.08, 0.16, WZ + 0.06, 0.008), 'concrete', { p: [sx * 0.2, 0.08, 0] });
  b.add(stand, G.rbox(WX + 0.04, 0.03, WZ + 0.04, 0.005), 'wood', { p: [0, 0.175, 0] });

  const board = b.part('bottom_board', root, { label: 'Bottom board and entrance', info: 'The floor of the hive. A gap at the front is the entrance, and the landing board lets tired foragers land and walk in. Guard bees stand here and check who comes in by smell.' });
  b.add(board, G.rbox(WX, 0.012, WZ + 0.12, 0.003), white, { p: [0, Y0 - 0.014 + 0.006 + 0.0, 0.05] });
  for (const [w, d, x, z] of [[T, WZ, -WX / 2 + T / 2, 0], [T, WZ, WX / 2 - T / 2, 0], [WX, T, 0, -WZ / 2 + T / 2]]) b.add(board, G.box(w, 0.02, d), white, { p: [x, Y0 + 0.002, z] });

  const wall = (y0, h, name, label, info, white) => {
    const p = b.part(name, root, { label, info });
    b.add(p, G.box(WX, h, T), white, { p: [0, y0 + h / 2, WZ / 2 - T / 2] });
    b.add(p, G.box(WX, h, T), white, { p: [0, y0 + h / 2, -WZ / 2 + T / 2] });
    for (const sx of [-1, 1]) b.add(p, G.box(T, h, WZ - 2 * T), white, { p: [sx * (WX / 2 - T / 2), y0 + h / 2, 0] });
    b.add(p, G.box(0.04, 0.012, 0.012), b.std('#8a6a3a', { rough: 0.8, name: 'handle' }), { p: [-WX / 2 - 0.005, y0 + h * 0.6, 0.0] });
    return p;
  };
  const yb = Y0 + 0.02;
  wall(yb, HB, 'brood_box', 'Brood box', 'The deep box at the bottom where the queen lays eggs and the young grow. It is kept at 35 degrees Celsius all the time, by bees shivering their wing muscles in winter and fanning in summer.', blue);
  const yx = yb + HB;
  const ex = b.part('queen_excluder', root, { label: 'Queen excluder', info: 'A grid of wire or plastic with gaps just wide enough for workers but too small for the larger queen. It keeps the queen and her eggs in the brood box so the honey above stays clean.' });
  b.add(ex, G.box(WX - 2 * T, 0.004, WZ - 2 * T), b.std('#c9ccd0', { metal: 1, rough: 0.4, name: 'grid' }), { p: [0, yx + 0.002, 0] });
  for (let i = 0; i < 20; i++) b.add(ex, G.box(0.002, 0.006, WZ - 2 * T), 'steel', { p: [-WX / 2 + T + (i + 0.5) * ((WX - 2 * T) / 20), yx + 0.007, 0] });
  const ys = yx + 0.006;
  wall(ys, HS, 'honey_super', 'Honey super', 'A shallower box above the queen excluder where workers store honey. The beekeeper takes honey from here and leaves the brood box and the winter stores alone.', yellow);

  // Frames hang side to side, eight to a box
  const mkFrames = async (name, label, info, y0, h, brood) => {
    const fp = b.part(name, root, { label, info });
    const fh = h - 0.03;
    const dz = (WZ - 2 * T - 0.04) / (NF - 1);
    for (let i = 0; i < NF; i++) {
      const z = -((NF - 1) / 2) * dz + i * dz;
      const yc = y0 + 0.012 + fh / 2;
      b.add(fp, G.box(WX - 2 * T - 0.002, 0.012, 0.012), wood, { p: [0, y0 + h - 0.012, z] });
      for (const sx of [-1, 1]) b.add(fp, G.box(0.012, fh, 0.012), wood, { p: [sx * ((WX - 2 * T) / 2 - 0.008), yc, z] });
      b.add(fp, G.box(WX - 2 * T - 0.002, 0.008, 0.012), wood, { p: [0, y0 + 0.012, z] });
      await b.decal(fp, hexes('#e8c860', brood ? '#f4e6b0' : '#e89a20', brood ? '#c8923a' : '#fff4d0', brood), G.decalPlane(WX - 2 * T - 0.03, fh - 0.01), { p: [0, yc, z] }, { double: true, res: 128 });
    }
    return fp;
  };
  await mkFrames('brood_frames', 'Brood frames', 'Frames of wax comb. In the middle of each, eggs, grubs and pupae lie in the cells, the pupae under pale wax caps. Round the brood is a ring of pollen and then honey for the nurse bees.', yb, HB, true);
  await mkFrames('honey_frames', 'Honey frames', 'Frames where the bees pour nectar into cells and fan it until it thickens into honey. They seal each full cell with a white wax cap, so a capped frame is ready to be taken.', ys, HS, false);

  const qn = b.part('queen', root, { label: 'Queen', info: 'The only bee that lays eggs, up to 1,500 a day in summer. She is longer than a worker and is marked with a dot of paint. She is surrounded by a court of workers who feed and groom her.' });
  bee(b, qn, { p: [0.05, yb + 0.1, 0.0], s: 0.012, r: [0, 0, 0], wings: false });
  b.add(qn, G.sphere(0.003, 6, 5), b.std('#d6453d', { rough: 0.6, name: 'mark' }), { p: [0.054, yb + 0.108, 0.0] });

  const ic = b.part('inner_cover', root, { label: 'Inner cover', info: 'A board with a hole in the middle that sits under the roof. It seals the hive and the hole lets moist air out in winter so water does not drip on the cluster.' });
  b.add(ic, G.box(WX, 0.014, WZ), wood, { p: [0, ys + HS + 0.007, 0] });
  const roofY = ys + HS + 0.014;
  const rp = b.moving('roof', root, { at: [0, roofY, 0], label: 'Roof', info: 'A telescoping lid covered in metal. It sheds rain and shades the hive. The beekeeper lifts it to look inside. A brick on top keeps it from blowing off.' });
  b.add(rp.part, G.rbox(WX + 0.05, 0.06, WZ + 0.05, 0.01), b.std('#b8bcc2', { metal: 0.8, rough: 0.4, name: 'roof_metal' }), { p: [0, roofY + 0.03, 0] });
  b.add(rp.part, G.rbox(0.2, 0.06, 0.1, 0.005), 'brick', { p: [0, roofY + 0.09, 0] });

  const bees = b.part('guard_bees', root, { label: 'Bees at the entrance', info: 'Worker bees on the landing board. Some guard the door, some fan their wings to blow air in and cool the hive, and foragers land with nectar and pollen on their legs.' });
  for (let i = 0; i < 7; i++) bee(b, bees, { p: [-0.12 + i * 0.04, Y0 + 0.001 + 0.01, WZ / 2 + 0.05 + ((i * 3) % 4) * 0.012], s: 0.014, r: [0, (i % 3) - 1, 0] });
  const rest = (k) => [0.46 + k * 0.06, Y0 + 0.28 + k * 0.05, 0.08 + k * 0.07];
  const land = (k) => [-0.1 + k * 0.1, Y0 + 0.03, WZ / 2 + 0.09];
  const flyers = [0, 1, 2].map((k) => b.moving(`forager_${k + 1}`, root, { at: rest(k), label: `Forager ${k + 1}`, info: 'A forager returning with nectar. A bee visits hundreds of flowers a day and finds its way by the sun, and tells hive-mates where the food is by dancing.' }));
  flyers.forEach((f, k) => bee(b, f.part, { p: rest(k), s: 0.02, r: [0, Math.PI, 0] }));
  b.clip('return', flyers.map((f, k) => {
    const d = [land(k)[0] - rest(k)[0], land(k)[1] - rest(k)[1], land(k)[2] - rest(k)[2]];
    return { node: f.pivot, move: [[0, [0, 0, 0]], [1.5 + k * 0.4, [d[0] * 0.5, d[1] * 0.3 + 0.03, d[2] * 0.5]], [3 + k * 0.4, d]] };
  }));
  b.clip('lift_roof', [{ node: rp.pivot, move: [[0, [0, 0, 0]], [1.2, [0, 0.35, 0]]] }]);
}

const shell = ['part_brood_box', 'part_honey_super'];
export const actions = [
  { id: 'return', label: 'Foragers return', description: 'Three foragers fly in from the garden and land at the entrance on the landing board.', parts: ['part_forager_1', 'part_forager_2', 'part_forager_3', 'part_guard_bees'], durationSec: 3.8, loop: false, reversible: true },
  { id: 'lift_roof', label: 'Lift the roof', description: 'The roof is lifted off to reach the inner cover, the first step of an inspection.', parts: ['part_roof'], durationSec: 1.2, loop: false, reversible: true },
  { id: 'warm', label: 'Warm brood nest', description: 'The brood frames glow gently: the nest in the middle is kept at about 35 degrees Celsius all the time.', parts: ['part_brood_frames', 'part_queen'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_brood_frames' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the brood box and the honey super through the middle so you see the frames of comb and the queen inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
