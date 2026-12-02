import * as THREE from 'three';
import { noise3, rng } from '../../kit.mjs';

// The rock cycle as a landscape block, one unit is a kilometre: 30 km wide, 10 km deep and up to 12 km high. A granite
// mountain is weathered and its sediment washed down a river into a sea. The grains settle into layered sedimentary rock,
// which is buried and folded into metamorphic rock beside a magma chamber. The magma feeds a volcano on an island that
// makes new igneous rock. Heights are stretched about two times so the mountain and volcano show.
export const meta = {
  grade: '6-8',
  unit: 1000,
  description: 'A landscape block that shows the whole rock cycle: a granite mountain with weathered scree, a river carrying sediment to the sea, layered sedimentary rock, folded metamorphic rock above a magma chamber, and a volcano on an island that makes new igneous rock.',
};

const D = 10;
const HD = D / 2;
const nz = noise3(7);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
const C = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// ---- the ground -------------------------------------------------------------------------------------------------
const SEA = 6.0;
const zr = (x) => 1.3 * Math.sin(0.45 * (x + 10)) + 0.4;
const channel = (x, z) => 0.32 * Math.exp(-(((z - zr(x)) / 0.6) ** 2)) * smooth(-10.8, -9, x) * (1 - smooth(-0.5, 0.8, x));
// Land from the mountain at the left to the coast at x = 0
function land(x, z) {
  let h = 6.4 + 5.0 * smooth(-3, -10.5, x);
  h *= 1 - 0.3 * smooth(-11, -15, x);
  h *= 1 - 0.22 * (z / HD) ** 2 * smooth(-3, -8, x);
  h += 0.55 * nz(x * 0.55, 0, z * 0.55) * smooth(-3, -8, x) + 0.08 * nz(x * 2, 1, z * 2);
  return h - channel(x, z);
}
// The sea floor, with a fan of sediment where the river meets the sea
const seabed = (x, z) => 5.25 + 0.55 * Math.exp(-(((x - 1.8) / 1.7) ** 2)) * (0.55 + 0.45 * Math.exp(-(((z - zr(0)) / 2.2) ** 2))) + 0.06 * nz(x * 1.5, 3, z * 1.5);
const sedTop = (x, z) => (x < 0 ? land(x, z) : (() => { const t = smooth(0, 1.5, x); return land(0, z) * (1 - t) + seabed(x, z) * t; })());

const grassC = C('#6f9a4e');
const dryC = C('#a39a62');
const sandC = C('#d8c38a');
const wetC = C('#8f8a6a');
const rockC = C('#8c8580');
const screeC = C('#a2917f');

function landPaint(x, y, z, nx, ny) {
  const steep = smooth(0.92, 0.6, ny);
  const n = 0.5 + 0.5 * nz(x * 1.8, 5, z * 1.8);
  let c = mix(grassC, dryC, smooth(7.2, 9.0, y) * 0.8 + 0.2 * n);
  c = mix(c, rockC, Math.max(steep, smooth(9.4, 11, y)));
  c = mix(c, screeC, 0.5 * steep * n);
  if (y < 6.6 && x > -4) c = mix(c, mix(dryC, grassC, 0.7), 0.4);
  const d = Math.abs(z - zr(x));
  if (x > -10.5 && d < 0.8) c = mix(c, wetC, 0.8 * (1 - d / 0.8));
  return c;
}
function seaPaint(x, y) {
  return mix(C('#a79570'), sandC, smooth(5.2, 5.8, y));
}
const topPaint = (x, y, z, nx, ny) => (x < 0.6 ? landPaint(x, y, z, nx, ny) : mix(landPaint(x, y, z, nx, ny), seaPaint(x, y), smooth(0.6, 1.4, x)));

// ---- rock colours on the cut faces ----------------------------------------------------------------------------
function graniteCol(x, y, z) {
  const n = nz(x * 3, y * 3, z * 3);
  const m = nz(x * 9, y * 9, z * 9);
  let c = mix(C('#a08c86'), n > 0 ? C('#c7b7ae') : C('#6f6260'), Math.abs(n) * 0.8);
  if (m > 0.4) c = mix(c, C('#3a3334'), 0.5);
  return c;
}
function metaCol(x, y, z) {
  const f = y + 0.55 * Math.sin(0.9 * x + 0.5 * Math.sin(0.6 * z)) + 0.22 * Math.sin(2.3 * x + z * 0.4);
  const s = Math.sin(f * 8);
  const t = smooth(-0.25, 0.25, s);
  const r = smooth(0.4, 0.9, Math.sin(f * 2.1 + 1));
  return mix(mix(C('#5a6577'), C('#b9c3d1'), t), C('#8f7aa6'), r * 0.5);
}
const sedPal = ['#d9c28a', '#b49a72', '#c98a5a', '#8d7f77', '#e0d0a0', '#a58a6a', '#7f8b7a', '#cfae76'];
const hash = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
function sedCol(x, y, z) {
  const yy = y - 0.06 * x + 0.12 * Math.sin(x * 0.6);
  const k = Math.floor(yy / 0.42);
  const within = yy / 0.42 - k;
  let c = C(sedPal[Math.floor(hash(k) * sedPal.length)]);
  if (within < 0.1) c = mix(c, [0.25, 0.22, 0.2], 0.5);
  if (y > 5.2 + 0.4 * 0 && x > 0.6 && y > 5.0) c = mix(c, sandC, 0.4);
  return c;
}

// ---- geometry helpers ------------------------------------------------------------------------------------------
function grid(nu, nv, fn) {
  const pos = [];
  const idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// Four cut faces of a slab of rock between two surfaces, painted with the rock texture
function walls(G, x0, x1, ylo, yhi, col, rowH = 0.12) {
  const mk = (pt) => grid(Math.max(2, Math.round(pt.len / 0.25)), Math.max(2, Math.round((pt.hmax) / rowH)), (u, v) => {
    const [x, z] = pt.at(u);
    return [x, ylo(x, z) + (yhi(x, z) - ylo(x, z)) * v, z];
  });
  const hmax = (x, z) => yhi(x, z) - ylo(x, z);
  const faces = [
    { len: x1 - x0, hmax: 11, at: (u) => [x0 + (x1 - x0) * u, HD] },
    { len: x1 - x0, hmax: 11, at: (u) => [x0 + (x1 - x0) * u, -HD] },
    { len: D, hmax: 11, at: (u) => [x0, -HD + D * u] },
    { len: D, hmax: 11, at: (u) => [x1, -HD + D * u] },
  ];
  void hmax;
  return G.merge(faces.map((f) => {
    const top = Math.max(...Array.from({ length: 9 }, (_, i) => yhi(f.at(i / 8)[0], f.at(i / 8)[1]) - ylo(f.at(i / 8)[0], f.at(i / 8)[1])));
    const g = mk({ ...f, hmax: top });
    G.paint(g, (x, y, z) => col(x, y, z));
    return g;
  }));
}
function topFace(G, x0, x1, fn, paint, step = 0.25) {
  const g = G.terrain(x1 - x0, D, (lx, lz) => fn(lx + (x0 + x1) / 2, lz), { nx: Math.round((x1 - x0) / step), nz: 40 });
  G.paint(g, (lx, y, lz, nx, ny) => paint(lx + (x0 + x1) / 2, y, lz, nx, ny));
  return G.at(g, { p: [(x0 + x1) / 2, 0, 0] });
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rnd = rng('rock_cycle');
  const rockMat = b.std('#ffffff', { rough: 0.95, double: true, name: 'strata' });
  const poly = (pts, depth = D) => G.extrude(pts, depth);

  // Igneous rock: the granite mountain and, on the right, the volcano cone
  const ig = b.part('igneous_rock', root, { label: 'Igneous rock', info: 'Rock that formed from melted rock that cooled and set. Granite, here in the mountain, cools slowly underground into big visible crystals. Basalt, in the volcano, cools fast on the surface into tiny crystals. All the first rocks on Earth were igneous.' });
  b.add(ig, G.merge([walls(G, -15, -4, () => 2.6, (x, z) => land(x, z), graniteCol), topFace(G, -15, -4, land, topPaint)]), rockMat);

  // Sedimentary rock: layered strata under the plain and the sea floor
  const sed = b.part('sedimentary_layers', root, { label: 'Sedimentary rock', info: 'Layers of rock made from loose grains such as sand, mud and shell. Grains settle on a sea floor, pile up and get squeezed and glued together over millions of years into sandstone, shale and limestone. These rocks often hold fossils, because dead animals are buried in the sediment.' });
  b.add(sed, G.merge([walls(G, -4, 15, () => 2.6, sedTop, sedCol), topFace(G, -4, 15, sedTop, topPaint)]), rockMat);

  // Metamorphic rock: folded bands under everything
  const meta_ = b.part('metamorphic_rock', root, { label: 'Metamorphic rock', info: 'Rock changed by heat and pressure without melting. Deep buried or next to hot magma, limestone turns into marble and shale into slate and schist, and the crystals grow and line up in bands, often folded like a crumpled rug. It is the one rock type that starts as another rock.' });
  b.add(meta_, G.merge([walls(G, -15, 15, () => 0, () => 2.6, metaCol, 0.07), G.at(G.box(30, 0.02, D), { p: [0, 0.01, 0] })]), rockMat);

  const mag = b.part('magma_chamber', root, { label: 'Magma chamber', info: 'A pocket of molten rock deep in the crust at over 700 degrees Celsius. The magma is lighter than the rock round it, so it rises. Some cools in the crust as granite, and some feeds a volcano. Melting turns any kind of rock back into magma, which closes the loop.' });
  const magMat = b.std('#ff7a2a', { emissive: '#ff4a10', rough: 0.8, double: true, name: 'magma' });
  b.add(mag, poly([[3, 0.05], [11.6, 0.05], [12.1, 0.8], [10.8, 1.9], [7.4, 2.25], [4.2, 1.95], [2.8, 1.0]], D + 0.06), magMat);
  b.add(mag, G.cyl(0.3, 0.42, 7.6, 14), magMat, { p: [11, 5.6, 0] });

  // Volcano cone on an island at the right
  const vol = b.part('volcano', root, { label: 'Volcano', info: 'An island volcano. Magma rises up a pipe, reaches the surface as lava and cools into basalt, a new igneous rock, and ash settles into layers. It is how the cycle goes from melted rock back to solid rock.' });
  const cone = G.profile([[4.0, 5.0], [3.2, 5.75], [2.4, 6.7], [1.65, 7.8], [1.05, 8.8], [0.62, 9.45, 1], [0.45, 9.25], [0.0, 9.1]], { seg: 72, smooth: 4 });
  G.paint(cone, (x, y, z) => {
    const a = Math.atan2(z, x - 11);
    const r = Math.hypot(x - 11, z);
    const streak = nz(a * 2.5, 2, 0);
    let c = mix(C('#35302f'), C('#6a5f58'), smooth(6.4, 5.2, y) * 0.8 + 0.2 * (0.5 + 0.5 * nz(r * 2, y * 3, a)));
    c = mix(c, C('#8a7e74'), 0.5 * smooth(0.55, 0.7, Math.sin(y * 5 + nz(a, 0, 0) * 2)));
    if (streak > 0.35 && y > 7.4) c = mix(c, C('#ff6a1a'), smooth(0.35, 0.6, streak) * 0.9);
    return c;
  });
  b.add(vol, cone, rockMat, { p: [11, 0, 0] });

  const sea = b.part('ocean_water', root, { label: 'Sea', info: 'Sea water over the sediments. Rivers carry sand and mud here and drop it where the water slows, so the sea floor slowly fills with layers.' });
  b.add(sea, G.box(14.3, SEA - 5.0, D), b.std('#3a86d6', { alpha: 0.55, rough: 0.08, double: true, name: 'water' }), { p: [7.85, (SEA + 5.0) / 2, 0] });

  // River from the mountain to the coast
  const rp = [];
  for (let x = -10; x <= 0.4; x += 0.7) rp.push([x, (x < 0 ? land(x, zr(x)) : sedTop(x, zr(x))) - 0.08, zr(x)]);
  const river = b.part('river', root, { label: 'River', info: 'Water running off the mountain in a channel it has cut itself. It carries sand and mud downhill, picking up more where it runs fast and dropping it where it slows on the flat plain and at the sea.' });
  b.add(river, G.sweep(rp, 0.3, { seg: 40, radial: 8, caps: true }), b.std('#4f9be0', { alpha: 0.85, rough: 0.1, double: true, name: 'river' }));

  // Weathered boulders and scree on the hillside
  const wea = b.part('weathering', root, { label: 'Weathering', info: 'Rock exposed on a mountain is broken up in place. Water freezes in cracks and splits it, roots wedge it apart, and acid rain slowly dissolves it. The loose pieces pile up as scree and boulders at the foot of the slope, ready to be carried off.' });
  const rocks = [];
  for (let i = 0; i < 26; i++) {
    const x = -12.5 + rnd() * 8;
    const z = (rnd() - 0.5) * 8;
    const s = 0.12 + rnd() * 0.3;
    const g = G.blob(s, { seed: i + 3, amp: 0.3, ws: 8, hs: 6, squash: [1, 0.7, 1] });
    rocks.push(G.at(g, { p: [x, land(x, z) + s * 0.25, z], r: [rnd() * 3, rnd() * 3, rnd() * 3] }));
  }
  b.add(wea, G.merge(rocks), b.std('#8b7f76', { rough: 0.95, name: 'boulder' }));

  const lab = b.part('process_labels', root, { label: 'Process labels', info: 'The processes that join the rocks: weathering and erosion break the mountain down and carry it away, deposition drops it in the sea, burial and compaction make sedimentary rock, heat and pressure make metamorphic rock, melting makes magma, and cooling makes new igneous rock.', fixed: true });
  const t = (str, x, y, s = 0.55) => {
    const g = G.text(str, { size: s, depth: 0.04, weight: s * 0.14 });
    b.add(lab, g, 'white', { p: [x, y, HD + 0.12] });
    b.add(lab, G.box(g.userData.width + s * 0.5, s * 1.5, 0.03), b.std('#1d2430', { alpha: 0.7, rough: 1, name: 'label_plate' }), { p: [x, y + s * 0.5, HD + 0.08] });
  };
  t('WEATHERING', -9.5, 4.9, 0.6);
  t('AND EROSION', -9.5, 4.0, 0.6);
  t('DEPOSITION', 4.5, 7.4, 0.6);
  t('COMPACTION', 5.5, 3.6, 0.5);
  t('HEAT + PRESSURE', -3.5, 1.2, 0.5);
  t('MELTING', 6.2, 0.7, 0.55);
  t('COOLING', 11.8, 10.2, 0.55);

  // Grains travelling down the river to the sea
  const S = [-9.2, land(-9.2, zr(-9.2)) + 0.12, zr(-9.2)];
  const sh = b.moving('sediment_transport', root, { at: S, label: 'Sediment on the move', info: 'Grains broken off the mountain by frost, rain and roots, carried by water. A river picks up rock, sand and mud, and drops them in the sea. Rock that took millions of years to rise is worn down by a few centimetres a year.' });
  const grains = [];
  for (let i = 0; i < 7; i++) grains.push(G.dodeca(0.13 + rnd() * 0.1).translate(S[0] + (rnd() - 0.5) * 0.7, S[1] + rnd() * 0.15, S[2] + (rnd() - 0.5) * 0.5));
  b.add(sh.part, G.merge(grains), b.std('#7a5a3a', { rough: 0.95, name: 'grain' }));

  const lava = b.moving('lava', root, { at: [11, 9.2, 0], label: 'Lava', info: 'Molten rock that reaches the surface. It flows out of the crater and cools within hours into black basalt.' });
  b.add(lava.part, G.sphere(0.8, 16, 12), b.std('#ff7a2a', { emissive: '#ff4a10', rough: 0.8, name: 'lava' }), { p: [11, 9.35, 0], s: [1, 0.6, 1] });
  b.place(lava.pivot, { p: [11, 9.2, 0], s: 0.01 });

  const xs = [-9.2, -7.5, -5.5, -3.5, -1.5, 0.3, 2, 3.5];
  const path = xs.map((x, i) => [i * 0.6, [x - S[0], (x < 0 ? land(x, zr(x)) : sedTop(x, zr(x))) + 0.12 - S[1], zr(x) - S[2]]]);
  b.clip('transport', [{ node: sh.pivot, move: path }]);
  b.clip('erupt', [{ node: lava.pivot, scale: [[0, [0.01, 0.01, 0.01]], [1, [1, 1, 1]], [2.5, [1.7, 2.2, 1.7]], [4, [0.01, 0.01, 0.01]]] }]);
}

const shell = ['part_igneous_rock', 'part_volcano', 'part_sedimentary_layers', 'part_metamorphic_rock', 'part_ocean_water'];
export const actions = [
  { id: 'transport', label: 'Erosion carries sediment', description: 'Grains weathered off the granite mountain run down the slope with the river and are carried to the sea.', parts: ['part_sediment_transport', 'part_river', 'part_weathering', 'part_ocean_water'], durationSec: 4.2, loop: true, reversible: true },
  { id: 'erupt', label: 'Volcano erupts', description: 'Magma comes up the pipe and pours out of the crater as lava, which cools into new igneous rock.', parts: ['part_lava', 'part_volcano', 'part_magma_chamber'], durationSec: 4, loop: false, reversible: true },
  { id: 'melt', label: 'Show the heat', description: 'The magma chamber and the pipe glow to show where rock melts, and where the nearby rock is baked into metamorphic rock.', parts: ['part_magma_chamber', 'part_metamorphic_rock'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_magma_chamber' }] },
  { id: 'cutaway', label: 'Cut the landscape open', description: 'A slice through the middle shows the pipe from the magma chamber up the volcano and the strata under the land and the sea.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
