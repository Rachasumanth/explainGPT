// Base-ten blocks showing 1,234, one unit is a centimetre. The thousand cube holds ten flats, a flat holds ten rods,
// a rod holds ten unit cubes.
export const meta = {
  grade: 'K-2',
  unit: 0.01,
  description: 'Base-ten blocks laid out for the number 1,234: one thousand cube, two hundred flats, three ten rods and four unit cubes on a mat with place-value headings. Cut the big cube open to find ten flats inside, and trade ten ones for one ten.',
};

const COL = { th: -22, h: -6, t: 9, o: 23 };
const Z0 = -5;
const COLORS = { th: '#3b73d1', h: '#46a85a', t: '#f2cf2e', o: '#d6453d' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const mat = b.part('mat', root, { label: 'Place-value mat', info: 'A mat with a column for each place: thousands, hundreds, tens and ones. The place of a digit tells you how much it is worth.', fixed: true });
  b.add(mat, G.rbox(62, 1, 24, 0.4), b.std('#2f5f3f', { rough: 1, name: 'felt' }), { p: [0, 0.5, 2.5] });
  [['THOUSANDS', COL.th], ['HUNDREDS', COL.h], ['TENS', COL.t], ['ONES', COL.o]].forEach(([t, x]) => b.add(mat, G.text(t, { size: 1.5, depth: 0.1, weight: 0.22 }), 'white', { p: [x, 1.02, 6.7], r: [-Math.PI / 2, 0, 0] }));

  const card = b.part('number_card', root, { label: 'Number card', info: 'The number written in digits: 1,234. The 1 is in the thousands place and means one thousand, the 2 means two hundreds, the 3 three tens and the 4 four ones.', fixed: true });
  b.add(card, G.rbox(26, 10, 0.8, 0.3), 'white', { p: [0, 6, -9.5] });
  b.add(card, G.text('1,234', { size: 4.2, depth: 0.2, weight: 0.6 }), b.std('#1b1c1f', { rough: 0.6, name: 'ink' }), { p: [0, 3.4, -9.0] });

  const dark = b.std('#1b2230', { rough: 0.7, name: 'groove' });
  const mkMat = (c, n) => b.std(c, { rough: 0.35, coat: 0.5, name: n });
  // thin raised lines every centimetre on the six faces of a block
  const lines = (w, h, d, nx, ny, nz) => {
    const out = [];
    const e = 0.02;
    for (let i = 1; i < nx; i++) { const x = -w / 2 + (i * w) / nx; out.push(G.at(G.box(0.06, h + 2 * e, 0.06), { p: [x, 0, d / 2 + e / 2] }), G.at(G.box(0.06, h + 2 * e, 0.06), { p: [x, 0, -d / 2 - e / 2] }), G.at(G.box(0.06, 0.06, d + 2 * e), { p: [x, h / 2 + e / 2, 0] }), G.at(G.box(0.06, 0.06, d + 2 * e), { p: [x, -h / 2 - e / 2, 0] })); }
    for (let j = 1; j < ny; j++) { const y = -h / 2 + (j * h) / ny; out.push(G.at(G.box(w + 2 * e, 0.06, 0.06), { p: [0, y, d / 2 + e / 2] }), G.at(G.box(w + 2 * e, 0.06, 0.06), { p: [0, y, -d / 2 - e / 2] }), G.at(G.box(0.06, 0.06, d + 2 * e), { p: [w / 2 + e / 2, y, 0] }), G.at(G.box(0.06, 0.06, d + 2 * e), { p: [-w / 2 - e / 2, y, 0] })); }
    for (let k = 1; k < nz; k++) { const z = -d / 2 + (k * d) / nz; out.push(G.at(G.box(w + 2 * e, 0.06, 0.06), { p: [0, h / 2 + e / 2, z] }), G.at(G.box(w + 2 * e, 0.06, 0.06), { p: [0, -h / 2 - e / 2, z] }), G.at(G.box(0.06, h + 2 * e, 0.06), { p: [w / 2 + e / 2, 0, z] }), G.at(G.box(0.06, h + 2 * e, 0.06), { p: [-w / 2 - e / 2, 0, z] })); }
    return G.merge(out);
  };
  const pivotAt = (name, x, z) => b.group(`pivot_${name}`, root, { p: [x, 1, z] });

  // Thousands: a shell with the ten flats it is made of inside
  const thPv = pivotAt('thousands', COL.th, Z0);
  const shell = b.part('thousand_cube', thPv, { label: 'Thousand cube', info: 'A cube ten centimetres on each side, worth one thousand. It is a thousand unit cubes: ten flats of a hundred.' });
  b.add(shell, G.rbox(10, 10, 10, 0.25), mkMat(COLORS.th, 'thousand'), { p: [0, 5, 0] });
  b.add(shell, lines(10, 10, 10, 10, 10, 10), dark, { p: [0, 5, 0] });
  const layers = b.part('cube_layers', thPv, { label: 'Ten flats inside', info: 'Inside the thousand cube are ten flats stacked up, each worth a hundred. Ten hundreds make a thousand.' });
  for (let i = 0; i < 10; i++) b.add(layers, G.rbox(9.9, 0.94, 9.9, 0.1), mkMat(i % 2 ? '#f2cf2e' : '#46a85a', i % 2 ? 'layer_a' : 'layer_b'), { p: [0, 0.5 + i, 0] });

  // Hundreds: two flats
  const hPv = pivotAt('hundreds', COL.h, Z0);
  const flats = b.part('hundred_flats', hPv, { label: 'Hundred flats', info: 'A flat is ten centimetres by ten and one centimetre thick, worth one hundred. It is ten rods side by side. Two flats make two hundred.' });
  [0, 1].forEach((i) => { b.add(flats, G.rbox(10, 1, 10, 0.15), mkMat(COLORS.h, 'hundred'), { p: [0, 0.5 + i, 0] }); b.add(flats, lines(10, 1, 10, 10, 1, 10), dark, { p: [0, 0.5 + i, 0] }); });

  // Tens: three rods
  const tPv = pivotAt('tens', COL.t, Z0);
  const rods = b.part('ten_rods', tPv, { label: 'Ten rods', info: 'A rod is ten centimetres long and one wide, worth ten. It is ten unit cubes in a row. Three rods make thirty.' });
  const rodAt = (parent, x, y, z) => {
    b.add(parent, G.rbox(1, 1, 10, 0.12), mkMat(COLORS.t, 'ten'), { p: [x, y, z] });
    b.add(parent, lines(1, 1, 10, 1, 1, 10), dark, { p: [x, y, z] });
  };
  [-1, 0, 1].forEach((i) => rodAt(rods, i * 1.5, 0.5, 0));

  // Ones: four cubes
  const oPv = pivotAt('ones', COL.o, Z0);
  const ones = b.part('unit_cubes', oPv, { label: 'Unit cubes', info: 'A unit cube is one centimetre on each side and is worth one. The smallest block, it is what every other block is counted in.' });
  [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].forEach(([x, z]) => b.add(ones, G.rbox(1, 1, 1, 0.1), mkMat(COLORS.o, 'one'), { p: [x, 0.5, z] }));

  // Trade: ten ones are the same as one ten
  const demoPv = b.group('pivot_trade', root, { p: [0, 1, 11.5], s: 0.001 });
  const demo = b.part('ten_ones_trade', demoPv, { label: 'Ten ones equal one ten', info: 'Ten unit cubes in a row are exactly as long as one rod. When you have ten ones you can trade them for one ten, which is how carrying works in addition.' });
  for (let i = 0; i < 10; i++) b.add(demo, G.rbox(1, 1, 1, 0.1), mkMat(COLORS.o, 'one'), { p: [-17.5 + i * 1.1, 0.5, 0] });
  b.add(demo, G.text('=', { size: 3, depth: 0.2, weight: 0.45 }), 'white', { p: [-3.5, 0.2, 0.2], r: [-Math.PI / 2, 0, 0] });
  b.add(demo, G.rbox(10, 1, 1, 0.12), mkMat(COLORS.t, 'ten'), { p: [8, 0.5, 0] });
  b.add(demo, lines(10, 1, 1, 10, 1, 1), dark, { p: [8, 0.5, 0] });

  const off = [0.001, 0.001, 0.001];
  b.clip('build_number', [
    { node: thPv, scale: [[0, off], [0.1, off], [0.8, [1, 1, 1]]] },
    { node: hPv, scale: [[0, off], [0.9, off], [1.6, [1, 1, 1]]] },
    { node: tPv, scale: [[0, off], [1.7, off], [2.4, [1, 1, 1]]] },
    { node: oPv, scale: [[0, off], [2.5, off], [3.2, [1, 1, 1]]] },
  ]);
  b.clip('show_trade', [{ node: demoPv, scale: [[0, off], [0.8, [1, 1, 1]]] }]);
}

const shell = ['part_thousand_cube'];
export const actions = [
  { id: 'build_number', label: 'Build the number', description: 'The blocks appear in order from the biggest: one thousand, then two hundreds, three tens and four ones, which together make 1,234.', parts: ['part_thousand_cube', 'part_hundred_flats', 'part_ten_rods', 'part_unit_cubes'], durationSec: 3.2, loop: false, reversible: true },
  { id: 'show_trade', label: 'Trade ten ones for a ten', description: 'Ten unit cubes in a row appear beside one rod of the same length: ten ones are worth one ten.', parts: ['part_ten_ones_trade'], durationSec: 0.8, loop: false, reversible: true },
  { id: 'count_places', label: 'Count each place', description: 'Points at each group in turn: 1 thousand, 2 hundreds, 3 tens and 4 ones.', parts: ['part_thousand_cube', 'part_hundred_flats', 'part_ten_rods', 'part_unit_cubes'], durationSec: 3, loop: false, reversible: true, effects: ['part_thousand_cube', 'part_hundred_flats', 'part_ten_rods', 'part_unit_cubes'].map((part) => ({ id: 'label_pop', part })) },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the thousand cube in half to show the ten flats stacked inside it.', parts: ['part_thousand_cube', 'part_cube_layers'], params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
