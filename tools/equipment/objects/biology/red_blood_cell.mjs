import { noise3, rng } from '../../kit.mjs';

// A human red blood cell at true size, one unit is a micrometre: 7.8 micrometres wide and 2.5 thick at the rim, in the shape
// of a disc that is pressed in on both faces. It stands on a post. The haemoglobin molecules inside are drawn as 150 dots, a real cell has
// 270 million. The enlarged haemoglobin molecule beside it is drawn about 1,500 times bigger than its real size (5.5 nm).
export const meta = {
  grade: '6-8',
  unit: 1e-6,
  description: 'A red blood cell at true size: a flexible biconcave disc with no nucleus, packed with haemoglobin, held in shape by a mesh of protein under the membrane. Beside it is an enlarged haemoglobin molecule with its four iron-containing hearts. Squeeze it through a capillary, cut it open, load it with oxygen.',
};

const R = 3.91;
const CY = 10;
// Shape of the cell: the half thickness at radius r, from the equation of Evans and Fung for a human red cell.
const h = (r) => { const q = Math.min(1, r / R); return 0.5 * R * Math.sqrt(Math.max(0, 1 - q * q)) * (0.2072 + 2.0026 * q * q - 1.1228 * q ** 4); };

export async function build(b) {
  const { G } = b;
  const rand = rng('rbc');
  const st = b.part('stand', b.root, { label: 'Stand', info: 'A base and a thin post that hold the cell at an angle so both its dimple and its edge can be seen. In the blood it tumbles freely.', fixed: true });
  b.add(st, G.rcyl(13, 0.6, 0.2, 40), b.std('#2f3540', { rough: 0.4, coat: 0.5, name: 'stand' }), { p: [0, 0.3, 0] });
  b.add(st, G.cyl(0.18, 0.22, CY - 3.2, 10), 'steel', { p: [0, 0.6 + (CY - 3.2 - 0.6) / 2, 0] });

  const cell = b.group('pivot_cell', b.root, { p: [0, CY, 0], r: [0.0, 0, 0] });
  const tilt = b.group('pivot_tilt', cell, { r: [0.9, 0, 0.3] });

  const pts = [];
  const N = 28;
  for (let i = 0; i <= N; i++) { const r = (i / N) * R; pts.push([Math.max(r, 0.001), -h(r)]); }
  for (let i = N - 1; i >= 0; i--) { const r = (i / N) * R; pts.push([Math.max(r, 0.001), h(r)]); }
  const disc = G.smooth(G.lathe(pts, 48));
  const mem = b.part('cell_membrane', tilt, { label: 'Cell membrane', info: 'A thin double layer of fat with proteins in it, only 8 nm thick. It carries the sugars and proteins that decide the blood group (A, B, AB or O). The shape, a disc pressed in at the middle, gives a large surface for its volume and lets gases pass in and out quickly.' });
  b.add(mem, disc, b.std('#c4262e', { alpha: 0.62, rough: 0.3, coat: 0.6, double: true, name: 'rbc_membrane' }));
  const dim = b.part('dimple', tilt, { label: 'Central dimple', info: 'The pressed-in middle on both sides, where the cell is only 1 micrometre thick. No part of the cell is more than 1 micrometre from the surface, so oxygen can get in or out in a fraction of a second. The pale centre can be seen under a microscope.' });
  b.add(dim, G.at(G.torus(1.3, 0.05, 5, 36), { r: [Math.PI / 2, 0, 0] }), b.std('#7a1a20', { rough: 0.5, name: 'rim_line' }), { p: [0, h(1.3) + 0.03, 0] });
  b.add(dim, G.at(G.torus(1.3, 0.05, 5, 36), { r: [Math.PI / 2, 0, 0] }), b.std('#7a1a20', { rough: 0.5, name: 'rim_line' }), { p: [0, -h(1.3) - 0.03, 0] });

  const hb = b.part('haemoglobin', tilt, { label: 'Haemoglobin', info: 'The red protein that fills the cell, a third of its weight and 270 million molecules in each cell. Each molecule holds four iron atoms, and each iron atom picks up one molecule of oxygen in the lungs, which turns the blood bright red. Each cell can carry over a billion oxygen molecules, which it drops off where the oxygen is low.' });
  const dots = [];
  for (let i = 0; i < 150; i++) {
    const a = rand() * Math.PI * 2; const r = Math.sqrt(rand()) * (R - 0.4); const hh = h(r) * 0.82;
    dots.push(G.at(G.sphere(0.2, 8, 6), { p: [Math.cos(a) * r, (rand() * 2 - 1) * hh, Math.sin(a) * r] }));
  }
  b.add(hb, G.merge(dots), b.std('#a8141c', { rough: 0.4, coat: 0.4, emissive: '#400808', name: 'haemoglobin' }));

  const cs = b.part('cytoskeleton', tilt, { label: 'Protein mesh under the membrane', info: 'A net of the protein spectrin, joined in a pattern of hexagons under the membrane. It is like the framework of a tent: it holds the shape, and it lets the cell fold up to squeeze through a capillary narrower than itself, and spring back. Defects in it cause diseases such as hereditary spherocytosis.' });
  const tubes = [];
  for (const s of [1, -1]) {
    for (const r of [1.0, 1.9, 2.8, 3.5]) tubes.push(G.tube(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return [Math.cos(a) * r, s * h(r) * 0.93, Math.sin(a) * r]; }), 0.04, 48, 4, true));
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; tubes.push(G.tube(Array.from({ length: 7 }, (_, i) => { const r = 0.5 + (i / 6) * 3.2; return [Math.cos(a) * r, s * h(r) * 0.93, Math.sin(a) * r]; }), 0.035, 8, 4)); }
  }
  b.add(cs, G.merge(tubes), b.std('#b8786c', { rough: 0.5, name: 'spectrin' }));

  // Haemoglobin, enlarged: four globin chains round four hearts (haem) with an iron atom each.
  const mol = b.group('pivot_molecule', b.root, { p: [10.5, CY + 1, 0] });
  const hm = b.part('haemoglobin_molecule', mol, { label: 'Haemoglobin molecule (enlarged)', info: 'One haemoglobin molecule, drawn about 1,500 times bigger than real. It has four chains of protein (two alpha, in purple, and two beta, in blue-grey) folded round four flat haem groups. At the middle of each haem group is an iron atom, which binds one molecule of oxygen. When the first oxygen binds, the others find it easier, so the molecule fills quickly.' });
  const chains = [[-1.5, -1.0, 1.0, '#7a5ab0'], [1.5, 1.0, 1.0, '#7a5ab0'], [1.5, -1.0, -1.0, '#5a78a8'], [-1.5, 1.0, -1.0, '#5a78a8']];
  for (const [x, y, z, col] of chains) {
    b.add(hm, G.blob(1.7, { seed: Math.abs(x * 7 + y * 3 + z), amp: 0.22, freq: 2, ws: 18, hs: 12 }), b.std(col, { rough: 0.45, coat: 0.4, name: 'globin' }), { p: [x, y, z] });
    const dir = [x * 0.35, y * 0.35, z * 0.35];
    b.add(hm, G.at(G.cyl(0.8, 0.8, 0.18, 14), {}), b.std('#8a1018', { rough: 0.4, coat: 0.4, name: 'haem' }), { p: [x * 1.33, y * 1.33, z * 1.33], r: [Math.atan2(z, y) * 0.5, 0, -Math.atan2(x, y) * 0.5] });
    b.add(hm, G.sphere(0.28, 12, 8), b.std('#c8c8c8', { rough: 0.25, metal: 1, name: 'iron' }), { p: [x * 1.33, y * 1.33, z * 1.33] });
    void dir;
  }
  const oxm = b.moving('oxygen', mol, { at: [0, 0, 0], label: 'Oxygen molecules', info: 'Each oxygen molecule is two oxygen atoms. They bind to the iron of the haem in the lungs, where there is a lot of oxygen, and let go in the tissues, where the oxygen is low and carbon dioxide is high.' });
  const ox = oxm.part;
  const O2 = [];
  for (const [x, y, z] of [[-1.5, -1.0, 1.0], [1.5, 1.0, 1.0], [1.5, -1.0, -1.0], [-1.5, 1.0, -1.0]]) for (const d of [-0.18, 0.18]) O2.push(G.at(G.sphere(0.26, 10, 8), { p: [x * 1.75 + d * 2, y * 1.75, z * 1.75] }));
  b.add(ox, G.merge(O2), b.std('#5ab8f0', { emissive: '#1a6aa0', rough: 0.3, coat: 0.5, name: 'oxygen' }));
  b.place(oxm.pivot, { p: [0, 0, 0], s: 0.001 });
  b.clip('load', [{ node: oxm.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.2, [1, 1, 1]]] }]);
  b.clip('squeeze', [{ node: cell, scale: [[0, [1, 1, 1]], [1.2, [0.45, 1.5, 1.5]], [2.4, [0.45, 1.5, 1.5]], [3.6, [1, 1, 1]]] }]);
  b.clip('tumble', [{ node: tilt, rotate: Array.from({ length: 7 }, (_, i) => [i * 1.3, [(i / 6) * Math.PI * 2, 0, 0]]) }]);
}

const shell = ['part_cell_membrane', 'part_dimple'];
export const actions = [
  { id: 'squeeze', label: 'Squeeze through a capillary', description: 'The cell folds and stretches into a bullet shape, as it does when it is forced through a capillary narrower than itself, then springs back to its disc shape. It does this about 100,000 times in its life of 120 days.', parts: ['part_cell_membrane', 'part_cytoskeleton', 'part_haemoglobin'], durationSec: 3.6, loop: true, reversible: true },
  { id: 'tumble', label: 'Tumble', description: 'The cell turns over and over, as it does when it floats in the blood, so that the dimple and the edge can both be seen.', parts: ['part_cell_membrane', 'part_dimple', 'part_haemoglobin'], durationSec: 7.8, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the cell open', description: 'Cuts the membrane in half to show the haemoglobin and the protein mesh inside. A red cell has no nucleus and no mitochondria, which leaves all the room for haemoglobin.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'load', label: 'Load with oxygen', description: 'Oxygen molecules appear on the four iron hearts of the enlarged haemoglobin, as they bind in the lungs.', parts: ['part_haemoglobin_molecule', 'part_oxygen'], durationSec: 1.2, loop: false, reversible: true, params: { clipLoop: false } },
];
