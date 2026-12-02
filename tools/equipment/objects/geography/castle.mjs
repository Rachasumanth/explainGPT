import { noise3 } from '../../kit.mjs';
import { terrainBlock } from '../../diorama.mjs';

// Medieval stone castle, one unit is ten metres. Curtain walls with four round towers, a gatehouse with a drawbridge
// and a portcullis, a moat, a keep with floors and a dungeon, and a trebuchet outside. Cut it to see inside the keep.
export const meta = {
  grade: '6-8',
  unit: 10,
  description: 'A stone castle with a moat, four corner towers, a gatehouse with a working drawbridge and portcullis, and a square keep. Cut it open to see the great hall, the stairs, the bedchamber and the dungeon, and fire the trebuchet that stands outside the walls.',
};

const W = 14;
const S = 4;
const HW = 1.5;
const nz = noise3(41);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const PLATEAU = 0.35;
const OUTER = 0.12;
const ground = (x, z) => {
  const d = Math.max(Math.abs(x), Math.abs(z));
  const n = nz(x * 0.4, 1, z * 0.4) * 0.05;
  const moat = smooth(4.25, 4.5, d) * (1 - smooth(5.1, 5.35, d));
  const rise = smooth(4.2, 4.5, d);
  const hill = PLATEAU * (1 - rise) + (OUTER + n * smooth(5.5, 8, d)) * rise;
  return hill - moat * 0.65;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const t = terrainBlock(b, root, {
    W, ground, minH: -0.35, nx: 110,
    slabs: [['#5b3f2a', 0.25], ['#7d5a3a', 0.35], ['#8a8780', 0.4]],
    label: 'Castle hill', info: 'The castle stands on a flattened hill, so attackers had to fight uphill. The ground round the walls was cleared so archers could see anyone approaching.',
    soilLabel: 'Earth and rock', soilInfo: 'Soil on top of solid rock. Digging under the walls was an old way to bring them down, so castles were built on rock where they could.',
    paint: (x, y, z) => {
      const d = Math.max(Math.abs(x), Math.abs(z));
      const n = nz(x * 1.5, 4, z * 1.5) * 0.5 + 0.5;
      if (d < 4.3) return [0.45 + n * 0.06, 0.4 + n * 0.05, 0.3];
      if (Math.abs(x) < 0.55 && z > 5) return [0.6, 0.5, 0.35];
      return [0.3 + n * 0.1, 0.5 + n * 0.1, 0.2 + n * 0.04];
    },
  });
  const Y0 = t.surface(0, 0);
  const wl = t.total + t.lift - 0.12;

  const moat = b.part('moat', root, { label: 'Moat', info: 'A ditch filled with water round the walls. It kept siege towers and battering rams away from the stone, and stopped tunnellers.' });
  b.add(moat, G.rbox(W - 0.02, 0.01, W - 0.02, 0.003), b.std('#3f6f80', { alpha: 0.82, rough: 0.05, double: true, name: 'moat_water' }), { p: [0, wl, 0] });

  const stone = b.std('#9c9890', { rough: 0.95, name: 'castle_stone' });
  const stoneDark = b.std('#7d7a74', { rough: 0.95, name: 'castle_stone_dark' });
  const roof = b.std('#9a3b2e', { rough: 0.7, name: 'castle_roof' });
  const bottom = Y0 - 0.9;

  // Curtain wall with a battlement on top
  const wall = b.part('curtain_wall', root, { label: 'Curtain wall', info: 'The thick outer wall, about 15 metres high and 3.5 metres thick, with a walkway along the top. The notches in the parapet are called crenels and the raised parts merlons. Archers shot through the gaps and ducked behind the stone.' });
  const slabs = [];
  const merl = [];
  const wallH = Y0 + HW - bottom;
  const seg = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(z1 - z0, x1 - x0);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    slabs.push(G.at(G.box(len, wallH, 0.35), { p: [cx, bottom + wallH / 2, cz], r: [0, -ang, 0] }));
    const n = Math.floor(len / 0.32);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * len;
      for (const side of [-1, 1]) merl.push(G.at(G.box(0.14, 0.2, 0.06), { p: [cx + Math.cos(ang) * u - Math.sin(ang) * 0.15 * side, Y0 + HW + 0.1, cz + Math.sin(ang) * u + Math.cos(ang) * 0.15 * side], r: [0, -ang, 0] }));
    }
  };
  seg(-S, -S, S, -S);
  seg(-S, -S, -S, S);
  seg(S, -S, S, S);
  seg(-S, S, -0.5, S);
  seg(0.5, S, S, S);
  b.add(wall, G.merge(slabs), stone);
  b.add(wall, G.merge(merl), stoneDark);

  // Corner towers
  const towers = b.part('corner_towers', root, { label: 'Corner towers', info: 'Round towers stick out from the corners so defenders can shoot along the face of the wall. Round towers are harder to undermine than square ones, because there is no corner to dig out.' });
  const tg = [];
  const rg = [];
  const sl = [];
  for (const [x, z] of [[-S, -S], [S, -S], [-S, S], [S, S]]) {
    const H = Y0 + 2.5 - bottom;
    tg.push(G.at(G.cyl(0.8, 0.85, H, 28), { p: [x, bottom + H / 2, z] }));
    tg.push(G.at(G.cyl(0.88, 0.88, 0.1, 28), { p: [x, Y0 + 2.5, z] }));
    rg.push(G.at(G.cone(0.98, 1.0, 28), { p: [x, Y0 + 3.05, z] }));
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.78; sl.push(G.at(G.box(0.05, 0.32, 0.05), { p: [x + Math.cos(a) * 0.8, Y0 + 1.7, z + Math.sin(a) * 0.8], r: [0, -a, 0] })); }
  }
  b.add(towers, G.merge(tg), stone);
  b.add(towers, G.merge(rg), roof);
  b.add(towers, G.merge(sl), b.std('#17181a', { rough: 1, name: 'slit' }));

  // Gatehouse
  const gate = b.part('gatehouse', root, { label: 'Gatehouse', info: 'The strongest part of the wall and the only way in. Two towers flank a passage, and over the passage are murder holes where defenders could drop stones or boiling water on anyone who got through the first door.' });
  const gg = [];
  const gr = [];
  for (const x of [-0.98, 0.98]) {
    const H = Y0 + 2.2 - bottom;
    gg.push(G.at(G.cyl(0.52, 0.55, H, 24), { p: [x, bottom + H / 2, S + 0.05] }));
    gg.push(G.at(G.cyl(0.58, 0.58, 0.09, 24), { p: [x, Y0 + 2.2, S + 0.05] }));
    gr.push(G.at(G.cone(0.66, 0.8, 24), { p: [x, Y0 + 2.65, S + 0.05] }));
  }
  gg.push(G.at(G.box(1.0, 0.7, 0.45), { p: [0, Y0 + 1.3, S] }));
  gg.push(G.at(G.box(1.0, 0.18, 0.5), { p: [0, Y0 + 1.7, S] }));
  b.add(gate, G.merge(gg), stone);
  b.add(gate, G.merge(gr), roof);
  b.add(gate, G.at(G.box(0.8, 0.9, 0.3), { p: [0, Y0 + 0.45, S - 0.05] }), b.std('#1b1713', { rough: 1, name: 'gate_dark' }));

  // Portcullis and drawbridge
  const port = b.moving('portcullis', root, { at: [0, Y0 + 0.9, S + 0.2], label: 'Portcullis', info: 'A heavy iron-shod wooden grille that drops down the gate passage to shut it. Winched up and down from a chamber over the gate.' });
  const bars = [];
  for (let i = -3; i <= 3; i++) bars.push(G.at(G.box(0.04, 1.0, 0.04), { p: [i * 0.12, Y0 + 0.5, S + 0.2] }));
  for (let j = 0; j < 4; j++) bars.push(G.at(G.box(0.85, 0.04, 0.04), { p: [0, Y0 + 0.15 + j * 0.27, S + 0.2] }));
  for (let i = -3; i <= 3; i++) bars.push(G.at(G.cone(0.025, 0.08, 6), { p: [i * 0.12, Y0 - 0.04, S + 0.2], r: [Math.PI, 0, 0] }));
  b.add(port.part, G.merge(bars), 'iron');
  const hingeY = Y0 + 0.02;
  const bridge = b.moving('drawbridge', root, { at: [0, hingeY, S + 0.2], label: 'Drawbridge', info: 'A wooden bridge over the moat that hinges up against the gate. Chains from the gatehouse wind it up, which both closes the door and leaves a gap of water in front of it.' });
  b.add(bridge.part, G.rbox(0.82, 0.05, 1.2, 0.01), b.std('#6d4526', { rough: 0.8, name: 'planks' }), { p: [0, hingeY, S + 0.2 + 0.6] });
  for (let i = 0; i < 6; i++) b.add(bridge.part, G.box(0.82, 0.006, 0.01), 'black', { p: [0, hingeY + 0.026, S + 0.2 + 0.2 * (i + 0.5)] });
  b.place(bridge.pivot, { p: [0, hingeY, S + 0.2], r: [0.17, 0, 0] });

  // Keep
  const KZ = -1.5;
  const KH = 3.0;
  const keep = b.part('keep', root, { label: 'Keep', info: 'The great tower at the heart of the castle, the last place to hold out in an attack. It held the lord\'s hall and rooms and often the stores and the dungeon. The walls are three metres thick at the base.' });
  const kw = [];
  const T = 0.16;
  kw.push(G.at(G.box(2.0, KH, T), { p: [0, Y0 + KH / 2, KZ - 1 + T / 2] }));
  kw.push(G.at(G.box(T, KH, 2.0), { p: [-1 + T / 2, Y0 + KH / 2, KZ] }));
  kw.push(G.at(G.box(T, KH, 2.0), { p: [1 - T / 2, Y0 + KH / 2, KZ] }));
  kw.push(G.at(G.box(0.8, KH, T), { p: [-0.6, Y0 + KH / 2, KZ + 1 - T / 2] }));
  kw.push(G.at(G.box(0.8, KH, T), { p: [0.6, Y0 + KH / 2, KZ + 1 - T / 2] }));
  kw.push(G.at(G.box(0.4, KH - 0.9, T), { p: [0, Y0 + 0.9 + (KH - 0.9) / 2, KZ + 1 - T / 2] }));
  kw.push(G.at(G.box(2.04, 0.1, 2.04), { p: [0, Y0 + KH + 0.05, KZ] }));
  const km = [];
  for (let i = 0; i < 7; i++) for (const [x, z] of [[-1 + (i + 0.5) * (2 / 7), KZ - 1.02], [-1 + (i + 0.5) * (2 / 7), KZ + 1.02]]) km.push(G.at(G.box(0.17, 0.2, 0.08), { p: [x, Y0 + KH + 0.2, z] }));
  for (let i = 0; i < 7; i++) for (const x of [-1.02, 1.02]) km.push(G.at(G.box(0.08, 0.2, 0.17), { p: [x, Y0 + KH + 0.2, KZ - 1 + (i + 0.5) * (2 / 7)] }));
  const kt = [];
  for (const [x, z] of [[-1, KZ - 1], [1, KZ - 1], [-1, KZ + 1], [1, KZ + 1]]) { kt.push(G.at(G.cyl(0.26, 0.28, 0.8, 16), { p: [x, Y0 + KH + 0.4, z] })); kt.push(G.at(G.cone(0.34, 0.5, 16), { p: [x, Y0 + KH + 1.05, z] })); }
  b.add(keep, G.merge(kw), stone);
  b.add(keep, G.merge(km), stoneDark);
  b.add(keep, G.merge(kt.filter((_, i) => i % 2 === 0)), stone);
  b.add(keep, G.merge(kt.filter((_, i) => i % 2 === 1)), roof);
  b.add(keep, G.box(0.38, 0.8, 0.05), b.std('#6d4526', { rough: 0.8, name: 'door' }), { p: [0, Y0 + 0.4, KZ + 1 - T / 2] });
  const slits = [];
  for (const y of [1.4, 2.5]) for (const x of [-0.5, 0.5]) slits.push(G.at(G.box(0.07, 0.4, 0.05), { p: [x, Y0 + y, KZ + 1.0] }));
  for (const y of [1.4, 2.5]) slits.push(G.at(G.box(0.05, 0.4, 0.07), { p: [1.0, Y0 + y, KZ] }));
  b.add(keep, G.merge(slits), b.std('#17181a', { rough: 1, name: 'slit' }));

  // Floors, stairs, furniture
  const floors = b.part('keep_floors', root, { label: 'Floors', info: 'Timber floors on stout beams. The ground floor is the great hall, the middle floor holds the lord\'s private rooms and the top is for the garrison.' });
  for (const y of [1.0, 2.0]) b.add(floors, G.box(1.68, 0.07, 1.68), b.std('#8c6a45', { rough: 0.8, name: 'floor' }), { p: [0, Y0 + y, KZ] });
  b.add(floors, G.box(1.68, 0.03, 1.68), b.std('#7d7a74', { rough: 0.95, name: 'flagstones' }), { p: [0, Y0 + 0.02, KZ] });
  const stairs = b.part('stairs', root, { label: 'Spiral stair, shown straight', info: 'Stairs inside the thick wall. Real castle stairs usually spiral clockwise as they go up, which leaves a defender coming down his right sword arm free, while an attacker climbing has his arm against the wall.' });
  const st = [];
  for (let i = 0; i < 18; i++) st.push(G.at(G.box(0.28, 0.06, 0.2), { p: [-0.72, Y0 + 0.06 + i * 0.1, KZ + 0.7 - i * 0.075] }));
  b.add(stairs, G.merge(st), b.std('#8a8780', { rough: 0.95, name: 'stair' }));
  const hall = b.part('great_hall', root, { label: 'Great hall', info: 'Where the lord held court, feasted and judged. A long table, a carved chair for the lord at the end and a big fireplace.' });
  b.add(hall, G.rbox(0.9, 0.05, 0.28, 0.008), b.std('#6d4526', { rough: 0.8, name: 'table' }), { p: [0.15, Y0 + 0.36, KZ - 0.2] });
  for (const [x, z] of [[-0.25, -0.3], [0.55, -0.3], [-0.25, -0.1], [0.55, -0.1]]) b.add(hall, G.box(0.03, 0.34, 0.03), b.std('#6d4526', { rough: 0.8, name: 'table' }), { p: [0.15 + x * 0.9 * 0, Y0 + 0.18, KZ + z] });
  b.add(hall, G.rbox(0.16, 0.5, 0.14, 0.01), b.std('#7a2a22', { rough: 0.6, name: 'throne' }), { p: [-0.5, Y0 + 0.27, KZ - 0.5] });
  b.add(hall, G.rbox(0.2, 0.65, 0.04, 0.01), b.std('#7a2a22', { rough: 0.6, name: 'throne' }), { p: [-0.5, Y0 + 0.55, KZ - 0.58] });
  b.add(hall, G.rbox(0.5, 0.5, 0.2, 0.01), b.std('#6a665f', { rough: 0.95, name: 'hearth' }), { p: [0.6, Y0 + 0.27, KZ - 0.84] });
  const chamber = b.part('lords_chamber', root, { label: 'Lord\'s chamber', info: 'The private room of the lord and his family on the middle floor, with a bed, a chest and a window.' });
  b.add(chamber, G.rbox(0.5, 0.14, 0.8, 0.01), b.std('#6d4526', { rough: 0.8, name: 'bed' }), { p: [0.4, Y0 + 1.15, KZ - 0.2] });
  b.add(chamber, G.rbox(0.46, 0.08, 0.7, 0.02), b.std('#b5382e', { rough: 0.9, name: 'blanket' }), { p: [0.4, Y0 + 1.25, KZ - 0.15] });
  b.add(chamber, G.rbox(0.3, 0.2, 0.18, 0.01), b.std('#5b3f2a', { rough: 0.8, name: 'chest' }), { p: [-0.5, Y0 + 1.14, KZ + 0.55] });
  const dungeon = b.part('dungeon', root, { label: 'Dungeon', info: 'A cell under the keep, cold, dark and reached only by a trapdoor. Prisoners were held here until a ransom was paid or a trial was held.' });
  b.add(dungeon, G.box(1.68, 0.05, 1.68), b.std('#4a4742', { rough: 1, name: 'dungeon_floor' }), { p: [0, Y0 - 0.65, KZ] });
  for (let i = -3; i <= 3; i++) b.add(dungeon, G.cyl(0.012, 0.012, 0.62, 6), 'iron', { p: [i * 0.11, Y0 - 0.33, KZ + 0.2] });
  b.add(dungeon, G.box(0.8, 0.02, 0.02), 'iron', { p: [0, Y0 - 0.05, KZ + 0.2] });
  b.add(dungeon, G.torus(0.03, 0.006, 6, 14), 'iron', { p: [-0.6, Y0 - 0.35, KZ - 0.7] });

  const torches = b.part('torches', root, { label: 'Wall torches', info: 'Torches in iron brackets were the only light inside thick stone walls. The smoke blackened the ceilings.' });
  for (const [x, y, z] of [[-0.3, 0.7, -2.4], [0.9, 0.7, -1.9]]) b.add(torches, G.cyl(0.015, 0.015, 0.2, 6), b.std('#3a2a1c', { rough: 0.9, name: 'torch' }), { p: [x, Y0 + y, z] });

  // Courtyard
  const yard = b.part('courtyard', root, { label: 'Courtyard', info: 'The open space inside the walls, with a well, a stable and the workshops. A castle needed its own water so it could survive a siege.' });
  const house = (x, z, w, d, h, rot, col) => {
    b.add(yard, G.box(w, h, d), b.std(col, { rough: 0.9, name: 'plaster' }), { p: [x, Y0 + h / 2, z], r: [0, rot, 0] });
    b.add(yard, G.at(G.extrude([[-d / 2 - 0.08, 0], [d / 2 + 0.08, 0], [0, 0.4]], w + 0.12), { r: [0, Math.PI / 2, 0] }), b.std('#6d4526', { rough: 0.9, name: 'thatch' }), { p: [x, Y0 + h, z] });
  };
  house(-2.4, 1.0, 1.3, 0.8, 0.45, 0, '#d9cfb0');
  house(2.6, -0.2, 0.9, 0.9, 0.5, 0, '#cfc29c');
  b.add(yard, G.profile([[0.26, 0], [0.26, 0.3], [0.2, 0.3], [0.2, 0.04], [0, 0.04]], { seg: 20 }), stone, { p: [1.4, Y0, 1.7] });
  b.add(yard, G.profile([[0.2, 0.02], [0.2, 0.06], [0, 0.06]], { seg: 20 }), b.std('#2a5f78', { rough: 0.1, name: 'well_water' }), { p: [1.4, Y0 + 0.12, 1.7] });
  for (const x of [-0.22, 0.22]) b.add(yard, G.box(0.03, 0.5, 0.03), b.std('#6d4526', { rough: 0.8, name: 'post' }), { p: [1.4 + x, Y0 + 0.5, 1.7] });
  b.add(yard, G.at(G.extrude([[-0.3, 0], [0.3, 0], [0, 0.2]], 0.5), { r: [0, Math.PI / 2, 0] }), b.std('#6d4526', { rough: 0.9, name: 'thatch' }), { p: [1.4, Y0 + 0.75, 1.7] });

  // Banners on the towers
  const banners = b.part('banners', root, { label: 'Banners', info: 'The lord\'s colours flew from the towers when he was at home. A flag told friends the castle was held and told enemies whose it was.' });
  const flagPivots = [];
  for (const [i, [x, z]] of [[-S, -S], [S, -S], [-S, S], [S, S]].entries()) {
    const pv = b.group(`pivot_banner_${i}`, banners, { p: [x, Y0 + 3.5, z] });
    b.add(pv, G.cyl(0.012, 0.012, 0.6, 6), 'iron', { p: [0, 0.3 - 0.0, 0] });
    b.add(pv, G.rbox(0.42, 0.24, 0.01, 0.003), b.std(i % 2 ? '#2f55b0' : '#b5382e', { rough: 0.9, double: true, name: 'banner' }), { p: [0.22, 0.45, 0] });
    b.add(pv, G.box(0.42, 0.04, 0.012), b.std('#f2cf2e', { rough: 0.7, name: 'banner_gold' }), { p: [0.22, 0.45, 0] });
    flagPivots.push(pv);
  }
  const kp = b.group('pivot_keep_flag', banners, { p: [0, Y0 + KH + 1.3, KZ] });
  b.add(kp, G.cyl(0.012, 0.012, 0.7, 6), 'iron', { p: [0, 0.35, 0] });
  b.add(kp, G.rbox(0.5, 0.3, 0.01, 0.003), b.std('#b5382e', { rough: 0.9, double: true, name: 'banner' }), { p: [0.27, 0.55, 0] });
  flagPivots.push(kp);

  // Trebuchet outside the moat
  const TX = 6.0;
  const TZ = 6.0;
  const TY = t.surface(TX, TZ);
  const AX = 1.0;
  const tre = b.group('pivot_trebuchet', root, { p: [TX, TY, TZ], r: [0, 0.785, 0] });
  const frame = b.part('trebuchet_frame', tre, { label: 'Trebuchet frame', info: 'A siege engine that throws stones with a falling weight. Its tall A-frame holds the axle of the throwing arm.' });
  const wood = b.std('#7d5a3a', { rough: 0.85, name: 'trebuchet_wood' });
  for (const x of [-0.35, 0.35]) {
    b.add(frame, G.at(G.box(0.07, 1.25, 0.07), { r: [0.28, 0, 0] }), wood, { p: [x, 0.58, 0.18] });
    b.add(frame, G.at(G.box(0.07, 1.25, 0.07), { r: [-0.28, 0, 0] }), wood, { p: [x, 0.58, -0.18] });
    b.add(frame, G.box(0.08, 0.08, 1.7), wood, { p: [x, 0.04, 0] });
  }
  b.add(frame, G.box(0.8, 0.06, 0.08), wood, { p: [0, 0.04, 0.8] });
  b.add(frame, G.box(0.8, 0.06, 0.08), wood, { p: [0, 0.04, -0.8] });
  b.add(frame, G.at(G.cyl(0.035, 0.035, 0.9, 10), { r: [0, 0, Math.PI / 2] }), 'iron', { p: [0, AX, 0] });
  const arm = b.moving('trebuchet_arm', tre, { at: [0, AX, 0], label: 'Throwing arm', info: 'A long beam on an axle. The short end carries a box of stones or earth. When it is released the box falls, the long end swings up and over, and the sling flings the stone.' });
  b.add(arm.part, G.box(0.1, 0.1, 1.9), wood, { p: [0, AX, 0.35] });
  b.add(arm.part, G.rbox(0.45, 0.4, 0.4, 0.03), b.std('#5a5750', { rough: 0.9, name: 'weight' }), { p: [0, AX - 0.1, -0.78] });
  b.place(arm.pivot, { p: [0, AX, 0], r: [0.6, 0, 0] });
  const stoneP = b.moving('trebuchet_stone', tre, { at: [0, AX, 0], label: 'Stone', info: 'A rounded stone of about fifty kilograms. A big trebuchet could throw one a few hundred metres, enough to crack a wall.' });
  b.add(stoneP.part, G.sphere(0.1, 14, 10), b.std('#6a665f', { rough: 0.95, name: 'ammo' }), { p: [0, AX, 0] });
  const rest = [0, AX - Math.sin(0.6) * 1.3, Math.cos(0.6) * 1.3];
  b.place(stoneP.pivot, { p: rest });

  // ---- clips
  b.clip('lower_drawbridge', [{ node: bridge.pivot, rotate: [[0, [-1.6, 0, 0]], [1.4, [0, 0, 0]]] }]);
  b.clip('raise_drawbridge', [{ node: bridge.pivot, rotate: [[0, [0, 0, 0]], [1.4, [-1.6, 0, 0]]] }]);
  b.clip('raise_portcullis', [{ node: port.pivot, move: [[0, [0, 0, 0]], [1.6, [0, 1.0, 0]]] }]);
  const wave = Array.from({ length: 9 }, (_, k) => [(k / 8) * 3, [0, Math.sin((k / 8) * Math.PI * 2) * 0.35, 0]]);
  b.clip('banners_wave', flagPivots.map((node, i) => ({ node, rotate: wave.map(([tm, [x, y, z]], k) => [tm, [x, Math.sin(((k / 8) + i * 0.2) * Math.PI * 2) * 0.35, z]]) })));
  // trebuchet: the arm swings over, the stone is flung at the castle
  const fireT = 1.0;
  b.clip('fire', [
    { node: arm.pivot, rotate: [[0, [0, 0, 0]], [fireT, [0, 0, 0]], [fireT + 0.2, [-0.3, 0, 0]], [fireT + 0.7, [-3.05, 0, 0]], [4.5, [-3.05, 0, 0]], [4.8, [0, 0, 0]]] },
    {
      node: stoneP.pivot,
      move: (() => {
        const pts = [[0, [0, 0, 0]], [fireT, [0, 0, 0]], [fireT + 0.35, [0, 1.6, -1.2]], [fireT + 0.7, [0, 1.57, -2.07]]];
        for (let k = 1; k <= 8; k++) { const u = k / 8; pts.push([fireT + 0.7 + u, [0, 1.57 - 0.63 * u + 0.7 * Math.sin(Math.PI * u), -2.07 - 1.0 * u]]); }
        pts.push([4.5, [0, 0.94, -3.07]], [4.8, [0, 0, 0]]);
        return pts;
      })(),
      scale: [[0, [1, 1, 1]], [fireT + 1.75, [1, 1, 1]], [fireT + 1.85, [0.001, 0.001, 0.001]], [4.6, [0.001, 0.001, 0.001]], [4.8, [1, 1, 1]]],
    },
  ]);
}

const shell = ['part_terrain', 'part_soil_layers', 'part_moat', 'part_curtain_wall', 'part_gatehouse', 'part_keep', 'part_courtyard', 'part_corner_towers', 'part_banners', 'part_trebuchet_frame', 'part_trebuchet_arm', 'part_trebuchet_stone'];
export const actions = [
  { id: 'lower_drawbridge', label: 'Lower the drawbridge', description: 'The chains pay out and the bridge swings down across the moat until it rests on the far bank.', parts: ['part_drawbridge'], durationSec: 1.4, loop: false, reversible: true },
  { id: 'raise_portcullis', label: 'Raise the portcullis', description: 'The iron-shod grille is winched up into the gatehouse and the passage is open.', parts: ['part_portcullis'], durationSec: 1.6, loop: false, reversible: true },
  { id: 'fire', label: 'Fire the trebuchet', description: 'The weight falls, the long arm sweeps up and over and the stone is flung towards the castle wall.', parts: ['part_trebuchet_arm', 'part_trebuchet_stone', 'part_trebuchet_frame'], durationSec: 4.8, loop: false, reversible: true },
  { id: 'banners_wave', label: 'Banners in the wind', description: 'The flags on the towers and the keep flap in the wind.', parts: ['part_banners'], durationSec: 3, loop: true, reversible: true },
  { id: 'light_torches', label: 'Light the torches', description: 'Torches flare up on the walls of the great hall.', parts: ['part_torches', 'part_great_hall'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_torches', params: { scale: 0.08 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the castle down the middle to show the great hall, the stairs, the lord\'s chamber and the dungeon inside the keep and the passage through the gatehouse.', parts: [...shell, 'part_keep_floors', 'part_great_hall', 'part_lords_chamber', 'part_dungeon', 'part_stairs'], params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
