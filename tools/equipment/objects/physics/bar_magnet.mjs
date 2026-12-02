// Bar magnet on a card with iron filings and four compasses, metres.
export const meta = { grade: '6-8', description: 'A red and silver bar magnet in the middle of a card, with iron filings and four small compasses. Show the filings and they line up along the field, and the needles follow it.' };

// Direction of a dipole field at (x, y), with the dipole along x.
const field = (x, y) => { const r2 = x * x + y * y; return Math.atan2((3 * x * y) / r2, (3 * x * x) / r2 - 1); };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const card = b.part('card', root, { label: 'Card', info: 'A sheet of white card. It does not affect the magnet, it only holds the filings and compasses.', fixed: true });
  b.add(card, G.rbox(0.34, 0.0066, 0.24, 0.002), b.std('#f4f1e8', { rough: 0.8, name: 'card' }), { p: [0, 0.0033, 0] });
  b.add(card, G.rbox(0.36, 0.006, 0.26, 0.002), 'woodDark', { p: [0, 0.003, 0] });
  const magnet = b.part('magnet', root, { label: 'Bar magnet', info: 'A magnet has two poles. Opposite poles attract and like poles push apart.' });
  const north = b.part('north_pole', magnet, { label: 'North pole', info: 'The end that points north when the magnet hangs freely.' });
  b.add(north, G.rbox(0.05, 0.016, 0.02, 0.003), b.std('#d6453d', { rough: 0.4, coat: 0.5, name: 'north' }), { p: [0.025, 0.014, 0] });
  b.add(north, G.text('N', { size: 0.012, depth: 0.0006, weight: 0.0018 }), 'white', { p: [0.025, 0.0095, 0.0102 + 0.0], r: [-Math.PI / 2, 0, 0] });
  const south = b.part('south_pole', magnet, { label: 'South pole', info: 'The other end. A south pole attracts a north pole.' });
  b.add(south, G.rbox(0.05, 0.016, 0.02, 0.003), 'aluminium', { p: [-0.025, 0.014, 0] });
  b.add(south, G.text('S', { size: 0.012, depth: 0.0006, weight: 0.0018 }), 'black', { p: [-0.025, 0.0222, 0.0], r: [-Math.PI / 2, 0, 0] });
  b.add(north, G.text('N', { size: 0.012, depth: 0.0006, weight: 0.0018 }), 'white', { p: [0.025, 0.0222, 0.0], r: [-Math.PI / 2, 0, 0] });

  const filingsPivot = b.group('pivot_filings', root, { p: [0, 0.0066, 0], s: [1, 0.001, 1] });
  const fil = b.part('filings', filingsPivot, { label: 'Iron filings', info: 'Tiny iron needles. Each turns into a little magnet and lines up with the field, so together they trace its lines.' });
  const bits = [];
  for (let gx = -0.15; gx <= 0.151; gx += 0.0105) for (let gy = -0.105; gy <= 0.1051; gy += 0.0105) {
    if (Math.abs(gx) < 0.058 && Math.abs(gy) < 0.016) continue;
    const jx = gx + Math.sin(gx * 910 + gy * 311) * 0.0018;
    const jy = gy + Math.cos(gy * 770 + gx * 190) * 0.0018;
    bits.push(G.at(G.box(0.0075, 0.0005, 0.0009), { p: [jx, 0.0003, -jy], r: [0, field(jx, jy), 0] }));
  }
  b.add(fil, G.merge(bits), b.std('#2a2d33', { rough: 0.7, metal: 0.8, name: 'filings' }));

  const needles = b.part('compass_needles', root, { label: 'Compass needles', info: 'Four small compasses. Each needle is a tiny magnet and points along the field where it sits.' });
  const pivots = [];
  [[0.075, 0.07], [-0.085, 0.07], [0.075, -0.07], [-0.085, -0.07]].forEach(([x, z], i) => {
    const pv = b.group(`pivot_needle_${i}`, needles, { p: [x, 0.0095, z], r: [0, field(x, -z), 0] });
    b.add(pv, G.at(G.cyl(0.0125, 0.0125, 0.005, 20), { p: [0, -0.0004, 0] }), b.std('#cfe6ef', { alpha: 0.55, rough: 0.1, name: 'compass_glass' }));
    b.add(pv, G.at(G.extrudeB([[0, 0.0016], [0.0105, 0], [0, -0.0016]], 0.0007, { bevel: 0.0001 }), { r: [Math.PI / 2, 0, 0], p: [0, 0.0022, 0] }), b.std('#d6453d', { rough: 0.4, name: 'needle_n' }));
    b.add(pv, G.at(G.extrudeB([[0, 0.0016], [-0.0105, 0], [0, -0.0016]], 0.0007, { bevel: 0.0001 }), { r: [Math.PI / 2, 0, 0], p: [0, 0.0022, 0] }), 'steel');
    pivots.push(pv);
  });
  b.clip('show_filings', [{ node: filingsPivot, scale: [[0, [1, 0.001, 1]], [1.2, [1, 1, 1]]] }]);
  b.clip('needles_swing', pivots.map((pv, i) => ({ node: pv, rotate: Array.from({ length: 9 }, (_, k) => [(k / 8) * 2.4, [0, 0.4 * Math.sin((k / 8) * Math.PI * 2 + i), 0]]) })));
}

export const actions = [
  { id: 'field_lines', label: 'Field lines', description: 'Curved lines run out of the north pole and round into the south pole, with dots drifting along them.', parts: ['part_magnet', 'part_north_pole', 'part_south_pole'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'magnet_field_lines', part: 'part_magnet' }] },
  { id: 'show_filings', label: 'Sprinkle filings', description: 'Iron filings appear over the card and line up along the field.', parts: ['part_filings'], durationSec: 1.2, loop: true, reversible: true, params: { clipLoop: false } },
  { id: 'needles_swing', label: 'Tap the compasses', description: 'The four compass needles swing about the field direction and settle.', parts: ['part_compass_needles'], durationSec: 2.4, loop: true, reversible: true },
];
