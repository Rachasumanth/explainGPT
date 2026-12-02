// 30 cm ruler, metres.
export const meta = { grade: '3-5', description: 'A clear plastic 30 centimetre ruler with millimetre marks and numbers every centimetre. Lay it next to something and read the length where it ends.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const bar = b.part('bar', root, { label: 'Ruler', info: 'A strip of clear plastic with a bevelled edge. The edge makes the line on the paper straight.' });
  b.add(bar, G.rbox(0.31, 0.003, 0.032, 0.001), b.std('#bfe4f2', { alpha: 0.55, rough: 0.15, coat: 0.6, double: true, name: 'ruler' }), { p: [0, 0.0015, 0] });
  const marks = b.part('marks', root, { label: 'Marks', info: 'The longest marks are centimetres, the middle ones half centimetres and the shortest ones millimetres.' });
  const ticks = [];
  for (let i = 0; i <= 300; i++) { const l = i % 10 === 0 ? 0.012 : i % 5 === 0 ? 0.008 : 0.005; ticks.push(G.at(G.box(i % 10 === 0 ? 0.0006 : 0.0004, 0.0004, l), { p: [-0.15 + i * 0.001, 0.0033, -0.016 + l / 2] })); }
  b.add(marks, G.merge(ticks), 'black');
  const nums = b.part('numbers', root, { label: 'Numbers', info: 'Whole centimetres from 0 to 30. 10 millimetres make 1 centimetre and 100 centimetres make a metre.' });
  for (let n = 0; n <= 30; n += 1) b.add(nums, G.text(String(n), { size: 0.0065, depth: 0.0003, weight: 0.0008 }), 'black', { p: [-0.15 + n * 0.01, 0.0033, -0.0025], r: [-Math.PI / 2, 0, 0] });
}

export const actions = [{ id: 'read_scale', label: 'Label the scale', description: 'Names the marks and the numbers so each can be pointed out.', parts: ['part_marks', 'part_numbers'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'label_pop', part: 'part_marks' }, { id: 'highlight_outline', part: 'part_numbers' }] }];
