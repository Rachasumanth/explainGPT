import { arrowGeo } from '../../chem.mjs';

// Unit circle beside a graph of sine, one unit is a centimetre. A point goes round the circle and its height is
// carried across to draw the wave.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A circle on the left and a graph on the right. A point travels once round the circle, and its height above the middle is carried across to draw the sine wave, which repeats every full turn. Show cosine as the same wave shifted a quarter turn.',
};

const R = 10;
const CX = -32;
const CY = 26;
const X0 = -14;
const LEN = 52;
const sx = (t) => X0 + (t / (2 * Math.PI)) * LEN;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const ink = b.std('#1b1c1f', { rough: 0.6, name: 'ink' });
  const blue = b.std('#3b73d1', { rough: 0.35, coat: 0.5, name: 'sine' });
  const red = b.std('#d6453d', { rough: 0.35, coat: 0.5, name: 'cosine' });

  const base = b.part('base', root, { label: 'Base', info: 'A base that holds the board upright.', fixed: true });
  b.add(base, G.rbox(104, 3, 14, 0.8), 'iron', { p: [0, 1.5, 0] });
  b.add(base, G.rbox(8, 6, 2.4, 0.5), 'iron', { p: [-42, 5, -1] });
  b.add(base, G.rbox(8, 6, 2.4, 0.5), 'iron', { p: [42, 5, -1] });
  const board = b.part('board', root, { label: 'Board', info: 'A white board carrying the circle and the graph.', fixed: true });
  b.add(board, G.rbox(100, 54, 1.6, 0.5), b.std('#f6f6f2', { rough: 0.5, coat: 0.3, name: 'board' }), { p: [0, CY + 6, 0] });

  const circle = b.part('unit_circle', root, { label: 'Unit circle', info: 'A circle with radius one. Any point on it has coordinates (cos, sin) of the angle measured from the right-hand side. So the height of the point is the sine of the angle and the distance across is the cosine.' });
  b.add(circle, G.torus(R, 0.28, 8, 96), ink, { p: [CX, CY, 1.0] });
  b.add(circle, G.box(2 * R + 5, 0.22, 0.2), ink, { p: [CX, CY, 0.95] });
  b.add(circle, G.box(0.22, 2 * R + 5, 0.2), ink, { p: [CX, CY, 0.95] });
  b.add(circle, G.text('1', { size: 2, depth: 0.15, weight: 0.28 }), ink, { p: [CX + R + 0.8, CY - 3, 1.0] });
  b.add(circle, G.text('-1', { size: 2, depth: 0.15, weight: 0.28 }), ink, { p: [CX - R - 4.5, CY - 3, 1.0] });
  b.add(circle, G.sphere(0.6, 10, 8), ink, { p: [CX, CY, 1.0] });

  const rr = b.moving('rotating_radius', root, { at: [CX, CY, 1.1], label: 'Rotating radius', info: 'A radius that turns anticlockwise from the right, with a point at its tip. The angle it has turned through is what the graph is plotted against.' });
  b.add(rr.part, G.at(G.box(R, 0.4, 0.3), { p: [CX + R / 2, CY, 1.1] }), b.std('#e8452d', { rough: 0.4, name: 'radius' }));
  b.add(rr.part, G.sphere(1.0, 14, 10), b.std('#ffd24a', { emissive: '#e0a010', rough: 0.3, name: 'tip' }), { p: [CX + R, CY, 1.3] });

  const guidePv = b.group('pivot_projection', root, { p: [CX + R, CY, 1.0], s: [0.001, 1, 1] });
  const guide = b.part('projection_line', guidePv, { label: 'Height carried across', info: 'A dotted line from the point on the circle across to the graph. It keeps the height, so the sine value at that angle is where it lands.' });
  const dots = [];
  for (let i = 0; i < 90; i++) dots.push(G.at(G.box(0.5, 0.2, 0.15), { p: [0.5 + i * 1.0, 0, 0] }));
  b.add(guide, G.merge(dots), b.std('#e8a010', { rough: 0.5, name: 'guide' }));

  const axes = b.part('graph_axes', root, { label: 'Graph axes', info: 'Angle runs along the bottom, from 0 to 2 pi, one full turn. Height runs up the side, from -1 to 1.' });
  b.add(axes, G.box(LEN + 6, 0.24, 0.2), ink, { p: [X0 + LEN / 2 + 1, CY, 0.95] });
  b.add(axes, G.box(0.24, 2 * R + 6, 0.2), ink, { p: [X0, CY, 0.95] });
  b.add(axes, G.at(arrowGeo(2.2, 0.5), { r: [0, 0, -Math.PI / 2], p: [X0 + LEN + 4.2, CY, 0.95] }), ink);
  [[0, '0'], [Math.PI / 2, 'π/2'], [Math.PI, 'π'], [(3 * Math.PI) / 2, '3π/2'], [2 * Math.PI, '2π']].forEach(([t, s]) => {
    b.add(axes, G.box(0.2, 1.4, 0.15), ink, { p: [sx(t), CY, 0.95] });
    b.add(axes, G.text(s, { size: 2, depth: 0.15, weight: 0.28 }), ink, { p: [sx(t), CY - 4.2, 0.95] });
  });
  b.add(axes, G.text('1', { size: 2, depth: 0.15, weight: 0.28, align: 'right' }), ink, { p: [X0 - 1.5, CY + R - 1, 0.95] });
  b.add(axes, G.text('-1', { size: 2, depth: 0.15, weight: 0.28, align: 'right' }), ink, { p: [X0 - 1.5, CY - R - 1, 0.95] });
  b.add(axes, G.box(LEN, 0.1, 0.1), b.std('#c9d3e0', { rough: 0.7, name: 'guide_line' }), { p: [X0 + LEN / 2, CY + R, 0.9] });
  b.add(axes, G.box(LEN, 0.1, 0.1), b.std('#c9d3e0', { rough: 0.7, name: 'guide_line' }), { p: [X0 + LEN / 2, CY - R, 0.9] });

  const curve = (fn, nm, label, info, mat, z, shown) => {
    const pv = b.group(`pivot_${nm}`, root, { p: [X0, CY, z], s: [shown ? 1 : 0.001, 1, 1] });
    const p = b.part(nm, pv, { label, info });
    const pts = Array.from({ length: 49 }, (_, i) => { const t = (i / 48) * 2 * Math.PI; return [sx(t) - X0, R * fn(t), 0]; });
    b.add(p, G.sweep(pts, 0.5, { seg: 96, radial: 8 }), mat);
    return pv;
  };
  const sinePv = curve(Math.sin, 'sine_curve', 'Sine wave', 'The graph of sine: it starts at zero, rises to 1 at a quarter turn, falls through zero at half a turn, reaches -1 at three quarters and is back to zero after one full turn. Then it repeats for ever.', blue, 1.2, true);
  const cosPv = curve(Math.cos, 'cosine_curve', 'Cosine wave', 'Cosine is the same wave shifted a quarter turn to the left: it starts at 1 where sine starts at 0.', red, 1.05, false);
  const text = b.part('wave_title', root, { label: 'Title', info: 'The name of the curve.' });
  b.add(text, G.text('Y = SIN(X)', { size: 3.4, depth: 0.2, weight: 0.5 }), blue, { p: [X0 + LEN * 0.58, CY + R + 7.5, 1.0] });

  const tr = b.moving('tracer', root, { at: [X0, CY, 1.5], label: 'Tracing point', info: 'The point that draws the wave. It moves across at a steady pace while its height follows the point on the circle.' });
  b.add(tr.part, G.sphere(1.0, 14, 10), b.std('#ffd24a', { emissive: '#e0a010', rough: 0.3, name: 'tip' }), { p: [X0, CY, 1.5] });

  const per = b.part('period_marker', root, { label: 'Period', info: 'The length of one full cycle. For sine it is 2 pi, one full turn, and the wave then repeats exactly.' });
  b.add(per, G.box(LEN, 0.3, 0.15), b.std('#46a85a', { rough: 0.5, name: 'period' }), { p: [X0 + LEN / 2, CY - R - 7.5, 0.95] });
  b.add(per, G.box(0.3, 2, 0.15), b.std('#46a85a', { rough: 0.5, name: 'period' }), { p: [X0, CY - R - 7.5, 0.95] });
  b.add(per, G.box(0.3, 2, 0.15), b.std('#46a85a', { rough: 0.5, name: 'period' }), { p: [X0 + LEN, CY - R - 7.5, 0.95] });
  b.add(per, G.text('PERIOD 2π', { size: 2.2, depth: 0.15, weight: 0.3 }), b.std('#2f8a4a', { rough: 0.5, name: 'period_text' }), { p: [X0 + LEN / 2, CY - R - 11, 0.95] });
  const amp = b.part('amplitude_marker', root, { label: 'Amplitude', info: 'How far the wave rises above its middle line. For this wave it is 1. A bigger amplitude makes a taller wave.' });
  b.add(amp, G.box(0.3, R, 0.15), b.std('#f0902b', { rough: 0.5, name: 'amp' }), { p: [sx(Math.PI / 2) + 4, CY + R / 2, 0.95] });
  b.add(amp, G.text('AMPLITUDE', { size: 1.9, depth: 0.15, weight: 0.27 }), b.std('#c06a10', { rough: 0.5, name: 'amp_text' }), { p: [sx(Math.PI / 2) + 14, CY + R / 2 - 0.9, 0.95] });

  const N = 40;
  const T = 8;
  const ks = Array.from({ length: N + 1 }, (_, k) => { const t = (k / N) * 2 * Math.PI; return { time: (k / N) * T, t }; });
  b.clip('trace', [
    { node: rr.pivot, rotate: ks.map(({ time, t }) => [time, [0, 0, t]]) },
    { node: tr.pivot, move: ks.map(({ time, t }) => [time, [sx(t) - X0, R * Math.sin(t), 0]]) },
    { node: guidePv, move: ks.map(({ time, t }) => [time, [R * (Math.cos(t) - 1), R * Math.sin(t), 0]]), scale: ks.map(({ time, t }) => [time, [Math.max(0.001, (sx(t) - (CX + R * Math.cos(t))) / 90), 1, 1]]) },
    { node: sinePv, scale: ks.map(({ time, t }) => [time, [Math.max(0.001, t / (2 * Math.PI)), 1, 1]]) },
  ]);
  b.clip('draw_curve', [{ node: sinePv, scale: [[0, [0.001, 1, 1]], [3, [1, 1, 1]]] }]);
  b.clip('show_cosine', [{ node: cosPv, scale: [[0, [0.001, 1, 1]], [2.5, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'trace', label: 'Trace the wave', description: 'The point goes once round the circle, anticlockwise. A dotted line carries its height across to the graph, and the sine wave is drawn as it goes.', parts: ['part_rotating_radius', 'part_projection_line', 'part_tracer', 'part_sine_curve'], durationSec: 8, loop: true, reversible: true },
  { id: 'draw_curve', label: 'Draw the sine curve', description: 'The sine wave is drawn across the graph in one sweep, from 0 to 2 pi.', parts: ['part_sine_curve'], durationSec: 3, loop: false, reversible: true },
  { id: 'show_cosine', label: 'Add cosine', description: 'The cosine wave grows across the graph. It is the same shape as sine, shifted a quarter turn to the left.', parts: ['part_cosine_curve', 'part_sine_curve'], durationSec: 2.5, loop: false, reversible: true },
  { id: 'name_features', label: 'Period and amplitude', description: 'Points out the period, the length of one full wave, and the amplitude, the height of the peak above the middle.', parts: ['part_period_marker', 'part_amplitude_marker'], durationSec: 2.5, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_period_marker' }, { id: 'label_pop', part: 'part_amplitude_marker' }] },
];
