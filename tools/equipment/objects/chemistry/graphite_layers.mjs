import { atomMat, networkStand, rodGeo, stickMat } from '../../chem.mjs';

// Graphite: flat sheets of carbon hexagons stacked 3.35 angstroms apart, held together only weakly.
export const meta = {
  grade: '9-12',
  unit: 1e-10,
  description: 'Three sheets of graphite, each a honeycomb of carbon atoms. The atoms in a sheet are strongly bonded, but the sheets are only loosely held, so they slide over each other. Slide them to see why a pencil leaves a mark.',
};

const BOND = 1.42;
const A1 = [2.46, 0];
const A2 = [1.23, 2.13];
const sheet = (r, shift) => {
  const out = [];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) for (const [bx, by] of [[0, 0], [1.23, 0.71]]) {
    const x = i * A1[0] + j * A2[0] + bx + shift;
    const z = i * A1[1] + j * A2[1] + by;
    if (Math.hypot(x, z) < r) out.push([x, z]);
  }
  return out;
};
const LAYERS = [{ name: 'top', y: 6.7, shift: 0 }, { name: 'middle', y: 3.35, shift: BOND }, { name: 'bottom', y: 0, shift: 0 }];

export async function build(b) {
  const { G } = b;
  const all = LAYERS.flatMap((l) => sheet(4.6, l.shift).map(([x, z]) => [x, l.y, z]));
  const { at } = networkStand(b, all);
  const pivots = [];
  LAYERS.forEach((l) => {
    const flat = sheet(4.6, l.shift).map(([x, z]) => [x, l.y, z]);
    const pts = flat.map((p) => [p[0], p[1] + (at[0][1] - all[0][1]), p[2]]);
    const m = b.moving(`${l.name}_sheet`, b.root, { at: [0, pts[0][1], 0], label: `${l.name[0].toUpperCase()}${l.name.slice(1)} sheet`, info: 'One layer of graphene: a flat honeycomb of carbon atoms. Each atom is bonded to three others in the plane, and its fourth electron is free to move along the sheet, which is why graphite conducts electricity.' });
    b.add(m.part, G.merge(pts.map((p) => G.at(G.sphere(0.33, 12, 8), { p }))), atomMat(b));
    const sticks = [];
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (Math.hypot(pts[i][0] - pts[j][0], pts[i][2] - pts[j][2]) < BOND + 0.1) sticks.push(rodGeo(pts[i], pts[j], 0.09, 6));
    b.add(m.part, G.merge(sticks), stickMat(b));
    pivots.push({ pivot: m.pivot, y: pts[0][1] });
  });
  // Weak forces between layers, drawn as dotted lines
  const weak = b.part('weak_forces', b.root, { label: 'Weak forces between sheets', info: 'Only weak attractions hold one sheet to the next. They are about a hundred times weaker than the bonds inside a sheet, so the sheets slip past each other easily.' });
  const dots = [];
  const base0 = at[0][1] - all[0][1];
  for (const [x, z] of [[-2.46, 0], [0, 0], [2.46, 0], [1.23, 2.13], [-1.23, -2.13], [-1.23, 2.13], [1.23, -2.13]]) for (const [ya, yb] of [[0, 3.35], [3.35, 6.7]]) for (let k = 0; k < 4; k++) dots.push(G.at(G.sphere(0.07, 6, 4), { p: [x, base0 + ya + 0.6 + k * ((yb - ya - 1.2) / 3), z] }));
  b.add(weak, G.merge(dots), b.std('#f2cf2e', { emissive: '#c09a10', rough: 0.5, name: 'weak' }));
  b.clip('slide', [
    { node: pivots[0].pivot, move: [[0, [0, 0, 0]], [1, [4.5, 0, 0]], [3, [4.5, 0, 0]], [4, [0, 0, 0]]] },
    { node: pivots[1].pivot, move: [[0, [0, 0, 0]], [1, [-3, 0, 0]], [3, [-3, 0, 0]], [4, [0, 0, 0]]] },
  ]);
}

export const actions = [
  { id: 'slide', label: 'Slide the sheets', description: 'The top two sheets slide sideways over the others. Graphite flakes off in sheets like this, which is why it marks paper and why it is slippery enough to use as a lubricant.', parts: ['part_top_sheet', 'part_middle_sheet', 'part_weak_forces'], durationSec: 4, loop: false, reversible: true },
  { id: 'show_weak_forces', label: 'Weak forces', description: 'The dotted lines between the sheets flash, showing the weak attractions that hold the layers together.', parts: ['part_weak_forces'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_weak_forces' }] },
];
