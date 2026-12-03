// A ten frame with counters, one unit is a centimetre: a tray of two rows of five boxes, 21 x 9 cm. Seven red counters sit in the boxes and the last three boxes are empty. Yellow
// counters, one per empty box, drop in during the 'fill' clip and show 7 + 3 = 10. Each counter is a scaled pivot.
export const meta = {
  grade: 'K-2',
  unit: 0.01,
  description: 'A ten frame, a tray with two rows of five boxes, with seven red counters in it and three empty boxes. Add three yellow counters to fill it to ten, or count the red ones one by one.',
};

export async function build(b) {
  const { G } = b;
  const tray = b.part('frame', b.root, { label: 'Ten frame', info: 'A tray with ten boxes in two rows of five. Because the rows are five each, you can see numbers at a glance: the top row is five, and a full frame is ten. It is much quicker than counting one by one.', fixed: true });
  b.add(tray, G.rbox(22.4, 0.8, 10.4, 0.25), b.std('#2f6fd1', { rough: 0.45, coat: 0.3, name: 'frame_blue' }), { p: [0, 0.4, 0] });
  const cell = (r, c) => [(c - 2) * 4.2, (r - 0.5) * 4.4];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) { const [x, z] = cell(r, c); b.add(tray, G.rbox(3.8, 0.1, 3.8, 0.2), b.std('#e8e4d4', { rough: 0.7, name: 'frame_cell' }), { p: [x, 0.82, z] }); }
  const reds = b.part('red_counters', b.root, { label: 'Red counters', info: 'Seven red counters. Five fill the top row, and two are in the bottom row. Seven is five and two more.' });
  const red = b.std('#d6453d', { rough: 0.35, coat: 0.4, name: 'counter_red' });
  const redGeo = [];
  for (let i = 0; i < 7; i++) { const r = Math.floor(i / 5); const c = i % 5; const [x, z] = cell(r, c); redGeo.push(G.at(G.rcyl(1.5, 0.5, 0.2, 24), { p: [x, 1.18, z] })); }
  b.add(reds, G.merge(redGeo), red);
  const yellow = b.std('#f2cf2e', { rough: 0.35, coat: 0.4, name: 'counter_yellow' });
  const drops = [];
  for (let i = 7; i < 10; i++) {
    const r = Math.floor(i / 5);
    const c = i % 5;
    const [x, z] = cell(r, c);
    const m = b.moving(`counter_${i + 1}`, b.root, { at: [x, 1.18, z], label: `Yellow counter ${i - 6}`, info: `Counter number ${i + 1}. It fills box ${i + 1} of the ten frame, so the frame shows ${i + 1}.` });
    b.add(m.part, G.rcyl(1.5, 0.5, 0.2, 24), yellow, { p: [x, 1.18, z] });
    m.pivot.setScale([0.001, 0.001, 0.001]);
    drops.push(m);
  }
  b.clip('fill', drops.map((m, i) => ({ node: m.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8 + i * 1.0, [0.001, 0.001, 0.001]], [1.1 + i * 1.0, [1.25, 1.25, 1.25]], [1.4 + i * 1.0, [1, 1, 1]], [4.2, [1, 1, 1]]], move: [[0, [0, 6, 0]], [0.8 + i * 1.0, [0, 6, 0]], [1.4 + i * 1.0, [0, 0, 0]], [4.2, [0, 0, 0]]] })));
  const hop = b.moving('count_marker', b.root, { at: [0, 1.7, 0], label: 'Counting marker', info: 'A small marker that jumps from counter to counter, so you count one, two, three, up to seven.' });
  b.add(hop.part, G.cone(0.5, 1.0, 12).rotateX(Math.PI), b.std('#ffffff', { rough: 0.5, name: 'marker' }), { p: [0, 3.2, 0] });
  hop.pivot.setScale([0.001, 0.001, 0.001]);
  const pos = Array.from({ length: 7 }, (_, i) => cell(Math.floor(i / 5), i % 5));
  b.clip('count', [{ node: hop.pivot, move: pos.flatMap(([x, z], i) => [[0.2 + i * 0.6, [x, 0, z]], [0.5 + i * 0.6, [x, 0.4, z]]]).concat([[4.8, [pos[6][0], 0, pos[6][1]]]]), scale: [[0, [0.001, 0.001, 0.001]], [0.15, [1, 1, 1]], [4.6, [1, 1, 1]], [4.8, [0.001, 0.001, 0.001]]] }]);
}

export const actions = [
  { id: 'fill', label: 'Make ten', description: 'Three yellow counters drop into the three empty boxes one after another, and the frame is full: 7 and 3 make 10.', parts: ['part_counter_8', 'part_counter_9', 'part_counter_10', 'part_frame'], durationSec: 4.2, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'count', label: 'Count the red counters', description: 'A marker hops from counter to counter along the rows: 1, 2, 3, 4, 5, then 6 and 7 in the second row.', parts: ['part_count_marker', 'part_red_counters'], durationSec: 4.8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'highlight_red', label: 'Show seven', description: 'The red counters glow: five in the top row and two more in the bottom row make seven.', parts: ['part_red_counters'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_red_counters' }] },
];
