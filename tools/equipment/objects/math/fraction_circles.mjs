// Fraction circles, one unit is a centimetre: a whole and rings cut in halves, thirds, quarters, sixths and eighths.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A tray holding a whole circle and circles cut into halves, thirds, quarters, sixths and eighths, each in its own colour. Slide the pieces apart to compare the sizes.',
};

const ROWS = [
  { id: 'whole', n: 1, label: 'Whole', color: '#d6453d', info: 'One whole circle. Every fraction below is a part of this.' },
  { id: 'halves', n: 2, label: 'Halves', color: '#f0902b', info: 'Two equal parts. Each is one half, written 1/2.' },
  { id: 'thirds', n: 3, label: 'Thirds', color: '#f2cf2e', info: 'Three equal parts. Each is one third, 1/3.' },
  { id: 'quarters', n: 4, label: 'Quarters', color: '#46a85a', info: 'Four equal parts. Each is one quarter, 1/4, and two quarters make a half.' },
  { id: 'sixths', n: 6, label: 'Sixths', color: '#3b73d1', info: 'Six equal parts. Each is 1/6, and three sixths make a half.' },
  { id: 'eighths', n: 8, label: 'Eighths', color: '#7a4fb5', info: 'Eight equal parts. Each is 1/8, and four eighths make a half.' },
];
const R = 4.2;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const tray = b.part('tray', root, { label: 'Tray', info: 'A flat tray with a dip for each circle.', fixed: true });
  b.add(tray, G.rbox(27, 0.8, 18, 0.3), 'woodDark', { p: [0, 0.4, 0] });
  const pieces = [];
  ROWS.forEach((row, ri) => {
    const cx = -9 + (ri % 3) * 9;
    const cz = ri < 3 ? -4.6 : 4.6;
    const part = b.part(row.id, root, { label: row.label, info: row.info });
    const slices = [];
    for (let i = 0; i < row.n; i++) {
      const a0 = (i / row.n) * Math.PI * 2 + 0.01;
      const piv = b.group(`pivot_${row.id}_${i + 1}`, part, { p: [cx, 0.8, cz] });
      const top = G.at(G.extrudeB(Array.from({ length: 12 }, (_, k) => { const a = a0 + (k / 11) * ((Math.PI * 2) / row.n - 0.03); return [Math.sin(a) * R, Math.cos(a) * R]; }).concat([[0, 0]]), 0.5, { bevel: 0.1 }), { r: [Math.PI / 2, 0, 0], p: [0, 0.25, 0] });
      b.add(piv, top, b.std(row.color, { rough: 0.35, coat: 0.6, name: row.id }));
      slices.push({ piv, mid: a0 + Math.PI / row.n });
    }
    pieces.push({ row, slices, cx, cz });
  });
  const tracks = [];
  for (const { row, slices } of pieces) {
    for (const { piv, mid } of slices) {
      const d = row.n === 1 ? 0 : 1.6;
      tracks.push({ node: piv, move: [[0, [0, 0, 0]], [1.2, [Math.sin(mid) * d, 0.0, Math.cos(mid) * d]]] });
    }
  }
  b.clip('separate', tracks);
  const lifts = [];
  for (const { row, slices } of pieces) for (const { piv } of slices) lifts.push({ node: piv, move: [[0, [0, 0, 0]], [1, [0, 2.5 + (row.n > 1 ? 0 : 0), 0]]] });
  b.clip('lift_pieces', lifts);
}

export const actions = [
  { id: 'separate', label: 'Slide apart', description: 'Every circle breaks into its pieces, which slide out so their sizes can be compared.', parts: ['part_halves', 'part_thirds', 'part_quarters', 'part_sixths', 'part_eighths'], durationSec: 1.2, loop: false, reversible: true },
  { id: 'lift_pieces', label: 'Lift pieces', description: 'All pieces rise off the tray together, the way you would pick them up to stack.', parts: ['part_whole', 'part_halves'], durationSec: 1, loop: false, reversible: true },
];
