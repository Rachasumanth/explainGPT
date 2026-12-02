// Bead frame with ten rows of ten beads, metres.
export const meta = { grade: '3-5', description: 'A wooden counting frame with ten rows of ten beads in alternating colours. Slide the beads across to count, add and group in tens.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const frame = b.part('frame', root, { label: 'Frame', info: 'A wooden frame with ten steel rods across it.', fixed: true });
  b.add(frame, G.rbox(0.34, 0.012, 0.05, 0.003), 'woodDark', { p: [0, 0.006, 0] });
  for (const s of [-1, 1]) b.add(frame, G.rbox(0.014, 0.3, 0.03, 0.003), 'woodDark', { p: [s * 0.166, 0.15, 0] });
  b.add(frame, G.rbox(0.34, 0.012, 0.03, 0.003), 'woodDark', { p: [0, 0.306, 0] });
  const movers = [];
  for (let row = 0; row < 10; row++) {
    const part = b.part(`row_${row + 1}`, root, { label: `Row ${row + 1}`, info: row === 0 ? 'The top row. Slide beads from left to right to count.' : 'One row of ten beads.' });
    const y = 0.035 + row * 0.027;
    b.add(part, G.cyl(0.0018, 0.0018, 0.32, 8), 'steel', { p: [0, y, 0], r: [0, 0, Math.PI / 2] });
    const mat = b.std(row % 2 ? '#e8b030' : '#d6453d', { rough: 0.35, coat: 0.6, name: row % 2 ? 'bead_a' : 'bead_b' });
    for (let i = 0; i < 10; i++) {
      const pv = b.group(`pivot_bead_${row}_${i}`, part, { p: [-0.145 + i * 0.0215, y, 0] });
      b.add(pv, G.sphere(0.0105, 14, 10), mat);
      if (row < 3) movers.push({ pv, order: row * 10 + i });
    }
  }
  b.clip('slide_beads', movers.map(({ pv, order }) => ({ node: pv, move: [[0, [0, 0, 0]], [order * 0.08, [0, 0, 0]], [order * 0.08 + 0.4, [0.1, 0, 0]], [3.2, [0.1, 0, 0]]] })));
}

export const actions = [{ id: 'slide_beads', label: 'Slide beads', description: 'The beads of the first three rows slide across one by one, counting to thirty.', parts: ['part_row_1', 'part_row_2', 'part_row_3'], durationSec: 3.2, loop: false, reversible: true }];
