// Periodic table wall chart on a stand, metres: 118 tiles grouped into ten families, each family is a part.
export const meta = {
  grade: '9-12',
  description: 'A standing chart of all 118 elements laid out by atomic number, with the ten families coloured and lifted apart on request. Compare the metals with the non-metals and pick out the noble gases.',
};

const SYMBOLS = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');

const FAMILIES = {
  alkali_metals: { label: 'Alkali metals', color: '#e8603a', info: 'Soft, shiny metals that react fiercely with water. Each has one electron in its outer shell.', z: [3, 11, 19, 37, 55, 87] },
  alkaline_earth_metals: { label: 'Alkaline earth metals', color: '#f0a23a', info: 'Harder and less reactive than the alkali metals, with two outer electrons. Calcium in bones and magnesium in leaves are in this family.', z: [4, 12, 20, 38, 56, 88] },
  transition_metals: { label: 'Transition metals', color: '#e0c24a', info: 'The everyday metals: iron, copper, gold, silver. Strong, shiny, and good at carrying heat and electricity.', z: [...range(21, 30), ...range(39, 48), ...range(72, 80), ...range(104, 112)] },
  post_transition_metals: { label: 'Post-transition metals', color: '#8fb86a', info: 'Softer metals such as aluminium, tin and lead, with lower melting points than the transition metals.', z: [13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116] },
  metalloids: { label: 'Metalloids', color: '#5fb0a0', info: 'Between metals and non-metals. Silicon, the heart of computer chips, is one of them.', z: [5, 14, 32, 33, 51, 52] },
  nonmetals: { label: 'Other non-metals', color: '#5a9ee0', info: 'Hydrogen, carbon, nitrogen, oxygen, phosphorus, sulfur and selenium. Life is built mostly from these.', z: [1, 6, 7, 8, 15, 16, 34] },
  halogens: { label: 'Halogens', color: '#9a7ad8', info: 'Very reactive non-metals such as fluorine and chlorine. They make salts when they join with metals.', z: [9, 17, 35, 53, 85, 117] },
  noble_gases: { label: 'Noble gases', color: '#d86ab0', info: 'Gases that almost never react, because their outer shells are full. Helium in balloons and neon in signs are noble gases.', z: [2, 10, 18, 36, 54, 86, 118] },
  lanthanides: { label: 'Lanthanides', color: '#c8a0d0', info: 'Fifteen similar metals shown in a row below the table. They are used in magnets and in the colours of screens.', z: range(57, 71) },
  actinides: { label: 'Actinides', color: '#b88a8a', info: 'Heavy radioactive metals such as uranium and plutonium, shown in the bottom row.', z: range(89, 103) },
};
function range(a, c) { return Array.from({ length: c - a + 1 }, (_, i) => a + i); }

// Row and column of every element in the standard layout (rows 0..6 for the table, 8 and 9 for the two long rows).
function place(z) {
  if (z === 1) return [0, 0];
  if (z === 2) return [0, 17];
  if (z <= 4) return [1, z - 3];
  if (z <= 10) return [1, 12 + (z - 4)];
  if (z <= 12) return [2, z - 11];
  if (z <= 18) return [2, 12 + (z - 12)];
  if (z <= 36) return [3, z - 19];
  if (z <= 54) return [4, z - 37];
  if (z <= 56) return [5, z - 55];
  if (z <= 71) return [8, z - 57 + 2];
  if (z <= 86) return [5, z - 72 + 3];
  if (z <= 88) return [6, z - 87];
  if (z <= 103) return [9, z - 89 + 2];
  return [6, z - 104 + 3];
}

const W = 0.0235;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const board = b.part('board', root, { label: 'Chart board', info: 'A dark panel on a stand. The tiles are laid out so that elements in the same column behave alike.', fixed: true });
  const H = 10 * W + 0.03;
  const WID = 18 * W + 0.04;
  b.add(board, G.rbox(WID, H, 0.008, 0.003), b.std('#1d2330', { rough: 0.6, name: 'panel' }), { p: [0, 0.05 + H / 2, -0.004] });
  b.add(board, G.rbox(WID + 0.01, 0.008, 0.06, 0.003), 'woodDark', { p: [0, 0.004, 0.0] });
  for (const x of [-0.18, 0.18]) b.add(board, G.rbox(0.01, 0.06, 0.012, 0.002), 'woodDark', { p: [x, 0.034, -0.01] });
  b.add(board, G.text('PERIODIC TABLE OF THE ELEMENTS', { size: 0.011, depth: 0.0006, weight: 0.0016 }), 'white', { p: [0, 0.05 + H - 0.012, 0.0004] });

  const fams = Object.fromEntries(Object.entries(FAMILIES).map(([id, f]) => {
    const mv = b.moving(id, root, { at: [0, 0.05 + H / 2, 0.0], label: f.label, info: f.info });
    return [id, { ...f, mv, geos: [], tex: [] }];
  }));
  const famOf = new Map();
  for (const [id, f] of Object.entries(FAMILIES)) for (const z of f.z) famOf.set(z, id);
  const x0 = -(17 * W) / 2;
  const y0 = 0.05 + H - 0.03 - W / 2;
  SYMBOLS.forEach((sym, i) => {
    const z = i + 1;
    const id = famOf.get(z);
    const [row, col] = place(z);
    const x = x0 + col * W;
    const y = y0 - row * W - (row >= 8 ? 0.012 : 0);
    fams[id].geos.push(G.at(G.box(W - 0.0025, W - 0.0025, 0.004), { p: [x, y, 0.002] }));
    fams[id].tex.push(G.at(G.text(sym, { size: sym.length > 1 ? 0.0074 : 0.0088, depth: 0.0004, weight: 0.0012 }), { p: [x, y - 0.0035, 0.0043] }));
  });
  for (const [id, f] of Object.entries(fams)) {
    b.add(f.mv.part, G.merge(f.geos), b.std(f.color, { rough: 0.4, coat: 0.5, name: id }));
    b.add(f.mv.part, G.merge(f.tex), 'black');
  }

  const metals = ['alkali_metals', 'alkaline_earth_metals', 'transition_metals', 'post_transition_metals', 'lanthanides', 'actinides'];
  const order = Object.keys(FAMILIES);
  b.clip('pop_groups', order.map((id, i) => ({ node: fams[id].mv.pivot, move: [[0, [0, 0, 0]], [i * 0.25, [0, 0, 0]], [i * 0.25 + 0.5, [0, 0, 0.03]], [3.5, [0, 0, 0.03]]] })));
  b.clip('metals_forward', order.map((id) => ({ node: fams[id].mv.pivot, move: [[0, [0, 0, 0]], [1.2, [0, 0, metals.includes(id) ? 0.035 : 0]]] })));
}

export const actions = [
  { id: 'pop_groups', label: 'Lift the families', description: 'The ten families lift off the board one after another, so each colour group stands out.', parts: Object.keys(FAMILIES).map((k) => `part_${k}`), durationSec: 3.5, loop: false, reversible: true },
  { id: 'metals_forward', label: 'Metals forward', description: 'All the metals step forward and the non-metals stay back, so the dividing line shows.', parts: ['part_transition_metals', 'part_alkali_metals', 'part_nonmetals'], durationSec: 1.2, loop: false, reversible: true },
  { id: 'noble_glow', label: 'Noble gases', description: 'The noble gases glow: the column of elements that do not react.', parts: ['part_noble_gases'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_noble_gases' }] },
];
