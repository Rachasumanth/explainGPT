import { arrowGeo } from '../../chem.mjs';

// Coordinate plane on an upright board, one unit is a centimetre. One step on the grid is 4.5 cm.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'An upright board with a grid from -6 to 6, the x and y axes, numbered ticks and the four quadrants. Plot four points with their coordinates, draw the line y = 2x - 1, and trace a point along it while its x and y readings are marked on the axes.',
};

const U = 4.5;
const CY = 36;
const N = 6;
const gx = (x) => x * U;
const gy = (y) => CY + y * U;
const POINTS = [['A', 3, 2, '#d6453d'], ['B', -2, 3, '#3b73d1'], ['C', -4, -3, '#46a85a'], ['D', 2, -4, '#f0902b']];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const ink = b.std('#1b1c1f', { rough: 0.6, name: 'ink' });

  const base = b.part('base', root, { label: 'Base', info: 'A weighted base that keeps the board upright.', fixed: true });
  b.add(base, G.rbox(40, 3, 16, 0.8), 'iron', { p: [0, 1.5, 0] });
  b.add(base, G.rbox(6, 5, 3, 0.5), 'iron', { p: [0, 5.5, -1] });
  const board = b.part('board', root, { label: 'Board', info: 'A white board, 62 centimetres square.', fixed: true });
  b.add(board, G.rbox(62, 62, 1.6, 0.5), b.std('#f6f6f2', { rough: 0.5, coat: 0.3, name: 'board' }), { p: [0, CY, 0] });

  const quad = b.part('quadrants', root, { label: 'Quadrants', info: 'The two axes cut the plane into four quadrants, numbered anticlockwise from the top right. In quadrant I both x and y are positive. In II x is negative and y positive. In III both are negative. In IV x is positive and y negative.' });
  [[1, 1, '#ffd9d4', 'I'], [-1, 1, '#d8e6ff', 'II'], [-1, -1, '#d9f2d6', 'III'], [1, -1, '#ffecc8', 'IV']].forEach(([sx, sy, c, t]) => {
    b.add(quad, G.box(N * U, N * U, 0.1), b.std(c, { rough: 0.7, name: `quad_${t}` }), { p: [sx * N * U / 2, CY + sy * N * U / 2, 0.85] });
    b.add(quad, G.text(t, { size: 4.2, depth: 0.15, weight: 0.55 }), b.std('#9aa1ad', { rough: 0.7, name: 'quad_text' }), { p: [sx * N * U * 0.82, CY + sy * N * U * 0.84 - 2, 0.95] });
  });

  const grid = b.part('grid', root, { label: 'Grid', info: 'Lines one unit apart. Every point sits where a vertical line and a horizontal line cross.' });
  const gl = [];
  for (let i = -N; i <= N; i++) { if (i) { gl.push(G.at(G.box(0.1, 2 * N * U, 0.05), { p: [gx(i), CY, 0.95] }), G.at(G.box(2 * N * U, 0.1, 0.05), { p: [0, gy(i), 0.95] })); } }
  b.add(grid, G.merge(gl), b.std('#8fb0d8', { rough: 0.7, name: 'grid' }));

  const axes = b.part('axes', root, { label: 'Axes', info: 'The x-axis runs left to right and the y-axis up. They cross at the origin, (0, 0). A point\'s coordinates say how far to go along x and then up or down y.' });
  b.add(axes, G.box(2 * N * U + 3, 0.34, 0.2), ink, { p: [0, CY, 1.05] });
  b.add(axes, G.box(0.34, 2 * N * U + 3, 0.2), ink, { p: [0, CY, 1.05] });
  b.add(axes, G.at(arrowGeo(2.2, 0.5), { r: [0, 0, -Math.PI / 2], p: [N * U + 1.5, CY, 1.05] }), ink);
  b.add(axes, G.at(arrowGeo(2.2, 0.5), { p: [0, CY + N * U + 1.5, 1.05] }), ink);
  b.add(axes, G.text('X', { size: 2.4, depth: 0.2, weight: 0.35 }), ink, { p: [N * U + 4.8, CY - 1.2, 1.05] });
  b.add(axes, G.text('Y', { size: 2.4, depth: 0.2, weight: 0.35 }), ink, { p: [1.8, CY + N * U + 5.2, 1.05] });
  b.add(axes, G.sphere(0.6, 10, 8), b.std('#d6232b', { rough: 0.4, name: 'origin' }), { p: [0, CY, 1.1] });

  const nums = b.part('tick_numbers', root, { label: 'Number marks', info: 'Numbers along each axis. They are negative to the left and below the origin, and positive to the right and above.' });
  for (let i = -N; i <= N; i++) {
    if (!i) continue;
    b.add(nums, G.text(String(i), { size: 1.7, depth: 0.1, weight: 0.25 }), ink, { p: [gx(i), CY - 3.0, 1.05] });
    b.add(nums, G.text(String(i), { size: 1.7, depth: 0.1, weight: 0.25, align: 'right' }), ink, { p: [-1.1, gy(i) - 0.85, 1.05] });
  }

  const pts = b.part('points', root, { label: 'Plotted points', info: 'Four points: A (3, 2), B (-2, 3), C (-4, -3) and D (2, -4). The first number is x, how far across, and the second is y, how far up or down. Dotted lines show each reading on the axes.' });
  const pivots = POINTS.map(([nm, x, y, c]) => {
    const pv = b.group(`pivot_point_${nm.toLowerCase()}`, pts, { p: [gx(x), gy(y), 1.1], s: 0.001 });
    b.add(pv, G.sphere(1.05, 16, 12), b.std(c, { rough: 0.3, coat: 0.6, name: `pt_${nm}` }), { p: [0, 0, 0.3] });
    const dl = [];
    const dash = (x0, y0, x1, y1) => { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.2)); for (let i = 0; i < n; i += 2) { const a = i / n; const c2 = (i + 1) / n; dl.push(G.at(G.box(Math.abs(x1 - x0) < 0.01 ? 0.2 : Math.abs(x1 - x0) * (c2 - a), Math.abs(y1 - y0) < 0.01 ? 0.2 : Math.abs(y1 - y0) * (c2 - a), 0.1), { p: [x0 + (x1 - x0) * (a + c2) / 2, y0 + (y1 - y0) * (a + c2) / 2, 0] })); } };
    dash(0, 0, 0, CY - gy(y));
    dash(0, 0, -gx(x), 0);
    b.add(pv, G.merge(dl), b.std(c, { rough: 0.6, name: `drop_${nm}` }), { p: [0, 0, -0.05] });
    b.add(pv, G.text(`${nm}(${x},${y})`, { size: 1.9, depth: 0.15, weight: 0.28 }), b.std(c, { rough: 0.5, name: `lbl_${nm}` }), { p: [x > 0 ? 3.4 : -3.4, y > 0 ? 1.5 : -3.3, 0.45], r: [0, 0, 0] });
    return pv;
  });

  // The line y = 2x - 1 from x = -2.5 to 3.5
  const x0 = -2.5;
  const x1 = 3.5;
  const ang = Math.atan2(2, 1);
  const len = Math.hypot(x1 - x0, 2 * (x1 - x0)) * U;
  const linePv = b.group('pivot_line', root, { p: [gx(x0), gy(2 * x0 - 1), 1.2], r: [0, 0, ang], s: [0.001, 1, 1] });
  const line = b.part('line_graph', linePv, { label: 'Line y = 2x - 1', info: 'Every point on this line has a y that is one less than twice its x. At x = 0 it crosses the y-axis at -1, and every step right takes it up two. That rise over run, 2, is the gradient.' });
  b.add(line, G.rbox(len, 0.5, 0.4, 0.15), b.std('#7a4fb5', { rough: 0.4, coat: 0.5, name: 'line' }), { p: [len / 2, 0, 0] });
  b.add(line, G.text('Y=2X-1', { size: 2.2, depth: 0.15, weight: 0.3 }), b.std('#7a4fb5', { rough: 0.5, name: 'line_text' }), { p: [len * 0.82, 1.9, 0] });

  // A point that slides along the line, with guides to both axes
  const mp = b.moving('moving_point', root, { at: [gx(x0), gy(2 * x0 - 1), 1.3], label: 'Moving point', info: 'A point sliding along the line. As it moves, its x and y readings change together and stay on the rule y = 2x - 1.' });
  b.add(mp.part, G.sphere(1.2, 16, 12), b.std('#ffd24a', { emissive: '#e0a010', rough: 0.3, name: 'mover' }), { p: [gx(x0), gy(2 * x0 - 1), 1.3] });
  const gv = b.group('pivot_guide_v', root, { p: [gx(x0), gy(0), 1.2], s: [1, 0.001, 1] });
  b.add(gv, G.box(0.28, 1, 0.1), b.std('#e8a010', { rough: 0.5, name: 'guide' }), { p: [0, 0.5, 0] });
  const gh = b.group('pivot_guide_h', root, { p: [gx(0), gy(2 * x0 - 1), 1.2], s: [0.001, 1, 1] });
  b.add(gh, G.box(1, 0.28, 0.1), b.std('#e8a010', { rough: 0.5, name: 'guide' }), { p: [0.5, 0, 0] });
  const keys = Array.from({ length: 25 }, (_, k) => { const tt = k / 24; const x = x0 + (x1 - x0) * tt; return [tt * 6, x, 2 * x - 1]; });
  b.clip('trace_point', [
    { node: mp.pivot, move: keys.map(([t, x, y]) => [t, [gx(x) - gx(x0), gy(y) - gy(2 * x0 - 1), 0]]) },
    { node: gv, move: keys.map(([t, x]) => [t, [gx(x) - gx(x0), 0, 0]]), scale: keys.map(([t, , y]) => [t, [1, y * U || 0.001, 1]]) },
    { node: gh, scale: keys.map(([t, x]) => [t, [x * U || 0.001, 1, 1]]), move: keys.map(([t, , y]) => [t, [0, gy(y) - gy(2 * x0 - 1), 0]]) },
  ]);
  const off = [0.001, 0.001, 0.001];
  b.clip('plot_points', pivots.map((pv, i) => ({ node: pv, scale: [[0, off], [i * 0.7, off], [i * 0.7 + 0.5, [1.25, 1.25, 1.25]], [i * 0.7 + 0.7, [1, 1, 1]], [3.2, [1, 1, 1]]] })));
  b.clip('draw_line', [{ node: linePv, scale: [[0, [0.001, 1, 1]], [2, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'plot_points', label: 'Plot the points', description: 'Points A, B, C and D appear one at a time with dotted lines to the axes. Read each as across first, then up or down.', parts: ['part_points'], durationSec: 3.2, loop: false, reversible: true },
  { id: 'draw_line', label: 'Draw the line', description: 'The line y = 2x - 1 is drawn from left to right. It passes through (0, -1) and goes up two for every step across.', parts: ['part_line_graph'], durationSec: 2, loop: false, reversible: true },
  { id: 'trace_point', label: 'Trace a point', description: 'A point slides along the line while two guides show its x value on the horizontal axis and its y value on the vertical axis.', parts: ['part_moving_point', 'part_line_graph', 'part_axes'], durationSec: 6, loop: true, reversible: true },
  { id: 'show_quadrants', label: 'Name the quadrants', description: 'Highlights the four quadrants, I to IV, anticlockwise from the top right, and the signs of x and y in each.', parts: ['part_quadrants'], durationSec: 2, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_quadrants' }, { id: 'highlight_outline', part: 'part_axes' }] },
];
