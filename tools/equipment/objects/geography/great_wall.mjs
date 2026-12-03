import { noise3 } from '../../kit.mjs';
import { terrainBlock } from '../../diorama.mjs';

// A stretch of the Great Wall of China on a mountain ridge, one unit is ten metres: a block of mountain 30 units (300 m) across, with the wall winding along the crest,
// four watchtowers and a taller beacon tower. The wall is built from short boxes that follow the ground slope. A guard walks the wall in the 'patrol' clip.
export const meta = {
  grade: '6-8',
  unit: 10,
  description: 'A section of the Great Wall of China winding along a mountain ridge, with a battlemented wall, four watchtowers and a beacon tower at the high point. Light the beacon, send a guard on patrol, or cut the mountain to see the layers under the wall.',
};

const W = 30;
const nz = noise3(31);
const zc = (x) => 2.6 * Math.sin(x * 0.2) + 1.0 * Math.sin(x * 0.5 + 1);
const ridge = (x, z) => 5.0 * Math.exp(-((z - zc(x)) ** 2) / 6) * (0.75 + 0.35 * Math.sin(x * 0.22 + 0.6)) + 0.55 * nz(x * 0.14, 3, z * 0.14) + 0.4 * Math.cos(x * 0.08);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };

export async function build(b) {
  const { G } = b;
  const t = terrainBlock(b, b.root, {
    W, ground: (x, z) => ridge(x, z) - 0.6 * smooth(7, 14, Math.abs(z)), minH: -0.8, nx: 56,
    slabs: [['#8f8c82', 0.25], ['#74706a', 0.25]],
    label: 'Mountain ridge', info: 'A steep ridge of rock and scrubby grass. The wall follows the crest because from there the guards could see in all directions, and because attackers had to climb to reach it.',
    soilLabel: 'Rock layers', soilInfo: 'Grey rock under the ridge. Much of the Wall is built of stone cut from the very mountain it stands on.',
    paint: (x, y, z) => { const n = 0.85 + 0.3 * nz(x * 0.5, 1, z * 0.5); const h = y; return h > 3.2 ? [0.42 * n, 0.4 * n, 0.36 * n] : [0.28 * n, 0.42 * n, 0.2 * n]; },
  });
  const Y = (x, z) => t.surface(x, z);
  const brick = b.std('#8c8272', { rough: 0.95, name: 'wall_brick' });
  const wall = b.part('wall', b.root, { label: 'Wall', info: 'The wall itself: about 7 metres high and 6 metres wide on top, wide enough for five horses side by side, or ten soldiers. The core is rammed earth or rubble, faced with brick or stone. The Wall is a chain of walls built over two thousand years, and all together they run for more than 20 000 kilometres.' });
  const parapet = b.part('battlements', b.root, { label: 'Battlements', info: 'The low wall with gaps along the top. Soldiers stood behind the solid parts to be safe and fired through the gaps. The wall on the north side, facing the enemy, is higher than the south one.' });
  const stepX = 0.5;
  const segs = [];
  const mer = [];
  const pts = [];
  for (let x = -13.5; x <= 13.5; x += stepX) pts.push([x, zc(x)]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const y0 = Y(x0, z0) + 0.55;
    const y1 = Y(x1, z1) + 0.55;
    const len = Math.hypot(x1 - x0, z1 - z0, y1 - y0);
    const yaw = -Math.atan2(z1 - z0, x1 - x0);
    const pitch = Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0));
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const cy = (y0 + y1) / 2;
    const place = (g, ox, oy, oz) => { g.translate(ox, oy, oz); g.rotateZ(pitch); g.rotateY(yaw); g.translate(cx, cy, cz); return g; };
    segs.push(place(G.box(len * 1.04, 1.1, 0.62), 0, 0, 0));
    for (const s of [-1, 1]) if (i % 2 === 0) mer.push(place(G.box(len * 0.55, 0.2, 0.1), -len * 0.1, 0.65, s * 0.27));
  }
  b.add(wall, G.merge(segs), brick);
  b.add(parapet, G.merge(mer), b.std('#9b907c', { rough: 0.95, name: 'wall_merlon' }));

  const towers = b.part('watchtowers', b.root, { label: 'Watchtowers', info: 'Square towers every few hundred metres along the wall. Guards lived in them, stores of food, arrows and weapons were kept there, and they stuck out from the wall so that men could fire along it. Each has windows on all sides and a roof to keep out rain.' });
  const tw = [];
  const rf = [];
  for (const x of [-10, -4, 5, 11]) {
    const z = zc(x);
    const y = Y(x, z) + 0.55;
    tw.push(G.box(1.3, 1.5, 1.3).translate(x, y + 0.75, z));
    tw.push(G.box(1.5, 0.15, 1.5).translate(x, y + 1.55, z));
    rf.push(G.profile([[1.0, 0], [0.9, 0.12, 1], [0.0, 0.5]], { seg: 4 }).rotateY(Math.PI / 4).translate(x, y + 1.62, z));
  }
  b.add(towers, G.merge(tw), brick);
  b.add(towers, G.merge(rf), b.std('#6b4a36', { rough: 0.9, name: 'tower_roof' }));
  b.add(towers, G.merge([-10, -4, 5, 11].flatMap((x) => { const z = zc(x); const y = Y(x, z) + 0.55; return [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dz]) => G.box(dx ? 0.05 : 0.4, 0.5, dz ? 0.05 : 0.4).translate(x + dx * 0.66, y + 0.9, z + dz * 0.66)); })), b.std('#1f1a16', { rough: 0.9, name: 'tower_window' }));

  const bx = -0.5;
  const bz = zc(bx);
  const by = Y(bx, bz) + 0.55;
  const beacon = b.part('beacon_tower', b.root, { label: 'Beacon tower', info: 'A tall tower on a high point. When enemies were seen, the guards lit a fire of wolf dung, which makes a thick straight column of smoke, by day, or a brushwood fire at night. The next tower lit its own, and so on, and a warning could cross hundreds of kilometres in a few hours.' });
  b.add(beacon, G.profile([[0.95, 0], [0.75, 2.4], [0.8, 2.5, 1], [1.0, 2.5], [1.0, 2.8], [0, 2.8]], { seg: 4, smooth: 0 }).rotateY(Math.PI / 4), brick, { p: [bx, by, bz] });
  b.add(beacon, G.merge([[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dz]) => G.box(0.22, 0.28, 0.22).translate(dx * 0.58, 2.9, dz * 0.58))), b.std('#9b907c', { rough: 0.95, name: 'wall_merlon' }), { p: [bx, by, bz] });
  const fire = b.moving('beacon_fire', b.root, { at: [bx, by + 2.8, bz], label: 'Beacon fire', info: 'The signal fire at the top of the beacon tower. In the day the smoke is the signal, and at night the flames.' });
  b.add(fire.part, G.profile([[0, by + 2.8], [0.33, by + 2.95], [0.35, by + 3.3], [0.15, by + 3.8], [0, by + 4.1]], { seg: 14, smooth: 3 }), b.std('#ff9a2a', { emissive: '#ff6a10', alpha: 0.9, rough: 1, double: true, name: 'beacon_flame' }), { p: [bx, 0, bz] });
  const smoke = b.moving('smoke', b.root, { at: [bx, by + 3.6, bz], label: 'Smoke column', info: 'A straight column of dark smoke, which can be seen from 20 or 30 kilometres on a clear day.' });
  b.add(smoke.part, G.sweep([[bx, by + 3.6, bz], [bx + 0.15, by + 5.5, bz], [bx - 0.1, by + 7.5, bz + 0.1], [bx + 0.1, by + 9.5, bz]], (u) => 0.28 + u * 0.45, { seg: 22, radial: 10 }), b.std('#505358', { alpha: 0.6, rough: 1, double: true, name: 'beacon_smoke' }));
  fire.pivot.setScale([0.001, 0.001, 0.001]);
  smoke.pivot.setScale([0.001, 0.001, 0.001]);

  const guard = b.moving('guard', b.root, { at: [pts[0][0], Y(pts[0][0], pts[0][1]) + 1.1, pts[0][1]], label: 'Guard', info: 'A soldier on patrol along the wall. Soldiers served in the towers for months, away from home.' });
  const gx = pts[0][0];
  const gz = pts[0][1];
  const gy = Y(gx, gz) + 1.1;
  b.add(guard.part, G.rbox(0.22, 0.5, 0.2, 0.05), b.std('#b2402f', { rough: 0.8, name: 'guard_coat' }), { p: [gx, gy + 0.3, gz] });
  b.add(guard.part, G.sphere(0.13, 10, 8), b.std('#e6b794', { rough: 0.7, name: 'guard_skin' }), { p: [gx, gy + 0.68, gz] });
  b.add(guard.part, G.cone(0.2, 0.18, 10), b.std('#3a2f28', { rough: 0.8, name: 'guard_hat' }), { p: [gx, gy + 0.85, gz] });
  b.add(guard.part, G.cyl(0.015, 0.015, 0.9, 5), 'steel', { p: [gx + 0.15, gy + 0.55, gz] });
  const keys = pts.filter((_, i) => i % 4 === 0);
  const tt = 12;
  b.clip('patrol', [{ node: guard.pivot, move: keys.map(([x, z], i) => [(i / (keys.length - 1)) * tt, [x - gx, Y(x, z) + 1.1 - gy, z - gz]]) }]);
  b.clip('signal', [
    { node: fire.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.6, [1, 1, 1]], [2, [1.12, 1.2, 1.12]], [3, [1, 1, 1]]] },
    { node: smoke.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [0.4, 0.2, 0.4]], [3, [1, 1, 1]]] },
  ]);
}

const shell = ['part_terrain', 'part_soil_layers'];
export const actions = [
  { id: 'signal', label: 'Light the beacon', description: 'A fire starts on the top of the beacon tower and a column of smoke climbs into the sky, which is the warning the next tower looks out for.', parts: ['part_beacon_fire', 'part_smoke', 'part_beacon_tower'], durationSec: 3, loop: false, reversible: true, params: { clipLoop: false }, effects: [{ id: 'flame_flicker', part: 'part_beacon_fire', params: { scale: 1.4 } }] },
  { id: 'patrol', label: 'Guard on patrol', description: 'A soldier walks along the top of the wall from one end to the other, up and down the slope, past the watchtowers.', parts: ['part_guard', 'part_wall', 'part_watchtowers'], durationSec: 12, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the mountain', description: 'Cuts the mountain in half to show the rock layers under the ridge that the wall is built on.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
