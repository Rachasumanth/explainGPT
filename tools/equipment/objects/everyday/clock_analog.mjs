// Wall clock with three hands, metres.
export const meta = { grade: '3-5', description: 'A round wall clock with numbers, an hour hand, a minute hand and a sweeping second hand. Run it to see the hands move at their three different speeds.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const R = 0.15;
  const stand = b.part('stand', root, { label: 'Stand', info: 'A small foot so the clock can stand on a shelf.', fixed: true });
  b.add(stand, G.rbox(0.18, 0.012, 0.07, 0.004), 'woodDark', { p: [0, 0.006, 0] });
  b.add(stand, G.rbox(0.05, 0.03, 0.03, 0.004), 'woodDark', { p: [0, 0.027, -0.03] });
  const face = b.part('face', root, { label: 'Clock face', info: 'A white dial with twelve hour marks and sixty minute marks.' });
  const cy = 0.2;
  b.add(face, G.at(G.profile([[0, 0], [R, 0], [R + 0.004, -0.004]], { seg: 64 }), { r: [Math.PI / 2, 0, 0], p: [0, cy, 0.0] }), b.std('#f6f4ee', { rough: 0.5, coat: 0.4, double: true, name: 'dial' }));
  b.add(face, G.at(G.torus(R + 0.008, 0.009, 10, 64), { p: [0, cy, 0.0] }), b.std('#2c2018', { rough: 0.4, coat: 0.6, name: 'bezel' }));
  const ticks = [];
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; const l = i % 5 === 0 ? 0.016 : 0.006; const rr = R - 0.006 - l / 2; ticks.push(G.at(G.box(i % 5 === 0 ? 0.003 : 0.0015, l, 0.001), { p: [Math.sin(a) * rr, cy + Math.cos(a) * rr, 0.0006], r: [0, 0, -a] })); }
  b.add(face, G.merge(ticks), 'black');
  const nums = b.part('numbers', root, { label: 'Numbers', info: 'The hours 1 to 12. The short hand points at them.' });
  for (let h = 1; h <= 12; h++) { const a = (h / 12) * Math.PI * 2; b.add(nums, G.text(String(h), { size: 0.017, depth: 0.001, weight: 0.0025 }), 'black', { p: [Math.sin(a) * (R - 0.03), cy + Math.cos(a) * (R - 0.03) - 0.0085, 0.001] }); }
  const hand = (name, label, info, len, wid, color, z, rest) => {
    const pv = b.group(`pivot_${name}`, root, { p: [0, cy, z], r: [0, 0, rest] });
    const part = b.part(name, pv, { label, info });
    b.add(part, G.extrudeB([[-wid, -0.02], [wid, -0.02], [wid * 0.6, len * 0.6], [0, len], [-wid * 0.6, len * 0.6]], 0.002, { bevel: 0.0004 }), color);
    return pv;
  };
  const hh = hand('hour_hand', 'Hour hand', 'The short hand. It makes one turn every twelve hours.', 0.085, 0.004, 'black', 0.003, -Math.PI * (10 + 10 / 60) / 6);
  const mh = hand('minute_hand', 'Minute hand', 'The long hand. It makes one turn every hour.', 0.125, 0.0032, 'black', 0.006, -Math.PI * (10 / 30));
  const sh = hand('second_hand', 'Second hand', 'The thin red hand. It makes one turn every minute.', 0.135, 0.0012, b.std('#d6232b', { rough: 0.4, name: 'second' }), 0.009, 0);
  b.add(face, G.cyl(0.006, 0.006, 0.012, 14), 'brass', { p: [0, cy, 0.006], r: [Math.PI / 2, 0, 0] });
  const spin = (turns, T, n) => Array.from({ length: n + 1 }, (_, k) => [(k / n) * T, [0, 0, -(k / n) * turns * Math.PI * 2]]);
  b.clip('run', [{ node: hh, rotate: spin(1 / 720, 60, 4) }, { node: mh, rotate: spin(1 / 60, 60, 4) }, { node: sh, rotate: spin(1, 60, 12) }]);
  b.clip('fast_forward', [{ node: hh, rotate: spin(1 / 3, 6, 6) }, { node: mh, rotate: spin(4, 6, 24) }, { node: sh, rotate: spin(0, 6, 2) }]);
}

export const actions = [
  { id: 'run', label: 'Run', description: 'One real minute: the second hand goes round once, the minute hand moves six degrees and the hour hand half a degree.', parts: ['part_second_hand', 'part_minute_hand', 'part_hour_hand'], durationSec: 2, loop: true, reversible: true },
  { id: 'fast_forward', label: 'Fast forward', description: 'Four hours pass in six seconds, to show how the hands relate: the minute hand goes round twelve times for each turn of the hour hand.', parts: ['part_minute_hand', 'part_hour_hand'], durationSec: 6, loop: false, reversible: true },
];
