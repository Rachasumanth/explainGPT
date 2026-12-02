import { terrainBlock } from '../../diorama.mjs';
import { noise3, rng } from '../../kit.mjs';

// A river from its source to the sea in a block of land, one unit is a kilometre: 30 km square. Heights are stretched about 3 times
// so the mountains show. The upper course is a steep V-shaped valley, the middle course swings in meanders, and the lower course crosses
// a flat floodplain and ends in a delta where it meets the sea.
export const meta = {
  grade: '6-8',
  unit: 1000,
  description: 'A river valley from mountain source to sea: a steep V-shaped upper valley with rapids, a tributary joining, meanders and an oxbow lake across the floodplain in the middle, and a delta fanning out into the sea. Follow the flow, flood the plain, or cut the land open to see the strata.',
};

const W = 30;
const nz = noise3(21);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
const sOf = (z) => (z + W / 2) / W;
const amp = (s) => 0.4 + 3.6 * smooth(0.25, 0.65, s) * (1 - smooth(0.8, 0.92, s));
const xr = (z) => amp(sOf(z)) * Math.sin(z * 0.55) - 1.5 * (1 - sOf(z)) + 0.5;
const SEA_Z = 10.5;
const ground = (x, z) => {
  const s = sOf(z);
  const d = Math.abs(x - xr(z));
  const wid = 1.4 + 9 * smooth(0.15, 0.85, s);
  const wall = Math.min(1, d / wid) ** 1.5 * (3.0 * (1 - 0.8 * smooth(0.2, 0.9, s)));
  const ridge = 1.6 * (1 - smooth(0, 0.75, s)) * Math.max(0, nz(x * 0.3, 1, z * 0.3) + 0.2) * smooth(2, 9, d);
  const down = 3.4 * (1 - smooth(0, 0.86, s)) ** 1.5;
  const coast = z > SEA_Z ? -0.9 * smooth(SEA_Z, SEA_Z + 3, z) - 0.15 * smooth(SEA_Z, SEA_Z + 1, z) : 0;
  const fan = Math.max(0, 0.7 - Math.hypot(((x - xr(SEA_Z)) * 0.55), (z - SEA_Z - 0.6) * 0.9) * 0.35) * smooth(SEA_Z - 0.5, SEA_Z + 0.5, z) * (1 - smooth(SEA_Z + 3, SEA_Z + 4.5, z));
  return down + wall + ridge + coast + fan - 0.18 * Math.exp(-((d / 0.45) ** 2)) * (1 - smooth(0.9, 0.97, s)) + 0.0;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rnd = rng('river');
  const slabs = [['#4a4540', 0.5], ['#7a6a52', 0.5], ['#a58f6a', 0.4]];
  const tb0 = { total: slabs.reduce((s, [, h]) => s + h, 0), lift: 0.02 + 1.1 };
  const tb = terrainBlock(b, root, {
    W, ground, minH: -1.1, slabs, nx: 90,
    label: 'Valley land', info: 'The land the river has shaped: steep mountain sides at the source, wide farmland on the floodplain and a flat coast. The river cuts down in its upper course and drops its load in the lower course.',
    soilLabel: 'Rock and river deposits', soilInfo: 'Layers under the land. Hard rock at the bottom, then gravel and sand that the river laid down over thousands of years. The flood plain is built of these deposits.',
    paint: (x, y, z, nx, ny) => {
      const g = y - tb0.total - tb0.lift;
      const s = sOf(z);
      const steep = smooth(0.95, 0.6, ny);
      let c = mix([0.38, 0.62, 0.3], [0.7, 0.72, 0.4], smooth(0.4, 0.85, s));
      c = mix(c, [0.2, 0.45, 0.22], (1 - smooth(0.1, 0.5, s)) * 0.7 * (0.5 + 0.5 * nz(x * 2, 0, z * 2)));
      c = mix(c, [0.55, 0.52, 0.5], steep * 0.8 + smooth(3.4, 4.6, g) * 0.6);
      c = mix(c, [0.96, 0.97, 1], smooth(5.4, 6.6, g));
      c = mix(c, [0.85, 0.78, 0.55], smooth(0.5, 0.0, g) * smooth(0.55, 0.85, s));
      if (z > SEA_Z + 0.5) c = mix(c, [0.78, 0.7, 0.5], smooth(SEA_Z + 0.5, SEA_Z + 2, z));
      return c;
    },
  });
  const sy = (x, z) => tb.surface(x, z);
  const waterY = (z) => sy(xr(z), z);
  const MAT = b.std('#3f8fe0', { alpha: 0.88, rough: 0.1, double: true, name: 'river' });

  const river = b.part('river', root, { label: 'Main river', info: 'The river flows from a spring high in the mountains to the sea. It is small and fast at first and wide and slow at the end. It carries rock, gravel, sand and mud and drops them where the flow slows.' });
  const pts = [];
  for (let z = -14; z <= SEA_Z + 0.3; z += 0.6) pts.push([xr(z), waterY(z) + 0.05, z]);
  b.add(river, G.sweep(pts, (t) => 0.13 + 0.55 * t, { seg: 70, radial: 8 }), MAT);

  const tr = b.part('tributary', root, { label: 'Tributary', info: 'A smaller stream that joins the main river. A tributary adds its water, and its sediment, to the main river, so the main river gets bigger as it goes.' });
  const jz = -3;
  const tp = [[12.5, -9.5], [9, -8], [6.2, -6.2], [3.5, -4.5], [xr(jz), jz]].map(([x, z]) => [x, sy(x, z) + 0.05, z]);
  b.add(tr, G.sweep(tp, (t) => 0.1 + 0.18 * t, { seg: 30, radial: 8 }), MAT);

  const rap = b.part('rapids', root, { label: 'Rapids', info: 'Where the river is steep it tumbles over rocks in white water. It cuts down into the rock here with its load of stones, which makes the steep V-shaped valley of the upper course.' });
  b.add(rap, G.merge(Array.from({ length: 18 }, (_, i) => { const z = -13.5 + i * 0.25; return G.sphere(0.2 + rnd() * 0.12, 6, 5).translate(xr(z) + (rnd() - 0.5) * 0.3, waterY(z) + 0.18, z); })), b.std('#f4f8ff', { rough: 0.5, name: 'foam' }));

  const ox = b.part('oxbow_lake', root, { label: 'Oxbow lake', info: 'A bend of the river that has been cut off. Over time a big meander gets tighter until the river breaks through the neck of it and takes the short way. The old loop is left as a curved lake.' });
  const oxc = [9.5, 3.2];
  const arc = Array.from({ length: 13 }, (_, i) => { const a = -1.9 + (i / 12) * 3.8; return [oxc[0] + Math.cos(a) * 1.6 + 0.6, sy(oxc[0] + 0.6, oxc[1]) + 0.02, oxc[1] + Math.sin(a) * 2.0]; });
  b.add(ox, G.sweep(arc.map(([x, y, z]) => [x, sy(x, z) + 0.03, z]), 0.22, { seg: 24, radial: 6 }), MAT);

  const dl = b.part('delta', root, { label: 'Delta', info: 'Where the river reaches the sea its speed drops and it leaves all the mud and sand it carries. The deposit builds a fan of new land, split by channels called distributaries. The Nile and the Ganges deltas are home to millions of people.' });
  const xm = xr(SEA_Z);
  for (const a of [-0.55, -0.2, 0.2, 0.5]) {
    const d = [Math.sin(a), Math.cos(a)];
    const dp = [[xm, SEA_Z - 0.2], [xm + d[0] * 1.0, SEA_Z + d[1] * 1.0], [xm + d[0] * 2.0, SEA_Z + d[1] * 2.1], [xm + d[0] * 3.0, SEA_Z + d[1] * 3.0]].map(([x, z]) => [x, sy(x, z) + 0.06, z]);
    b.add(dl, G.sweep(dp, (t) => 0.2 - 0.08 * t, { seg: 16, radial: 6 }), MAT);
  }
  for (let i = 0; i < 6; i++) { const x = xm + (i - 2.5) * 0.9; const z = SEA_Z + 1.6 + (i % 2) * 0.6; b.add(dl, G.blob(0.5, { seed: i + 4, amp: 0.2, ws: 8, hs: 6, squash: [1.4, 0.18, 1] }), b.std('#7aa84a', { rough: 1, name: 'marsh' }), { p: [x, sy(x, z) + 0.05, z] }); }

  const sea = b.part('sea', root, { label: 'Sea', info: 'The river\'s end. Fresh water meets salt water here, and the sediment drops out where the water slows. Sea level is where the river stops going downhill.' });
  const SL = tb.total + tb.lift;
  b.add(sea, G.box(W, 0.9, W / 2 - SEA_Z + 0.2), b.std('#2f78c8', { alpha: 0.6, rough: 0.08, double: true, name: 'sea' }), { p: [0, SL - 0.45 + 0.02, (W / 2 + SEA_Z - 0.2) / 2] });

  const flood = b.moving('flood_water', root, { at: [0, SL, 0], label: 'Flood water', info: 'When heavy rain or snow-melt fills the river it spills over its banks onto the floodplain. Each flood leaves a thin layer of fine silt that makes the land very fertile, which is why people farm there.' });
  b.add(flood.part, G.box(W * 0.5, 0.5, 9), b.std('#6a8ac0', { alpha: 0.45, rough: 0.1, double: true, name: 'flood' }), { p: [3, sy(5, 2) + 0.2, 3] });
  b.place(flood.pivot, { p: [0, sy(5, 2), 0], s: [1, 0.0001, 1] });

  const lab = b.part('stage_labels', root, { label: 'Course labels', info: 'The three courses of a river: the upper course in the mountains, the middle course with its meanders, and the lower course on the flat land near the sea.', fixed: true });
  [['UPPER COURSE', -9], ['MIDDLE COURSE', 0.2], ['LOWER COURSE', 9]].forEach(([str, z]) => b.add(lab, G.text(str, { size: 0.55, depth: 0.08, weight: 0.08 }), 'white', { p: [-W / 2 - 0.05, 0.45, z], r: [0, -Math.PI / 2, 0] }));

  b.clip('flood', [{ node: flood.pivot, scale: [[0, [1, 0.0001, 1]], [1.5, [1, 1, 1]], [3, [1, 1, 1]], [4, [1, 0.0001, 1]]] }]);
}

const shell = ['part_soil_layers', 'part_terrain'];
export const actions = [
  { id: 'flow', label: 'Follow the river', description: 'Water moves from the spring in the mountains, past the rapids and the tributary, along the meanders and out to the sea.', parts: ['part_river', 'part_tributary', 'part_delta'], durationSec: 6, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_river', params: { path: Array.from({ length: 12 }, (_, i) => { const z = -14 + (i / 11) * (SEA_Z + 14); return [xr(z), 3.2 * (1 - i / 11) + 0.5, z]; }), speed: 5 } }] },
  { id: 'flood', label: 'Flood', description: 'After heavy rain the river overtops its banks and covers the floodplain, then drains away, leaving a layer of silt.', parts: ['part_flood_water', 'part_river'], durationSec: 4, loop: false, reversible: true },
  { id: 'ripples', label: 'Rapids and waves', description: 'The water in the rapids and at the delta ripples.', parts: ['part_rapids', 'part_sea'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'wave_ripple', part: 'part_sea' }] },
  { id: 'cutaway', label: 'Cut the land open', description: 'Slices the block through the middle to show the hard rock under the valley and the gravel and sand the river has laid down.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
