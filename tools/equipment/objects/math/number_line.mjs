// A number line from 0 to 10, one unit is a centimetre: a 52 cm long board with a line, ticks and numbers, standing on feet, and a green frog on the 0. The 'hop' clip makes the frog hop 3
// then 4 more, to 7, in arcs one number apart per leg, so the sum 3 + 4 = 7 is a total of seven spaces. The frog is one pivot moved along the keys.
export const meta = {
  grade: 'K-2',
  unit: 0.01,
  description: 'A number line from 0 to 10 on a wooden board, with a green frog sitting on the 0. Hop the frog three spaces and four more, and it lands on 7, which shows what 3 + 4 equals. Jump back to subtract.',
};

const STEP = 5;
const X0 = -25;
const xs = (n) => X0 + n * STEP;

export async function build(b) {
  const { G } = b;
  const board = b.part('board', b.root, { label: 'Board', info: 'A wooden board that carries the number line. The numbers are evenly spaced, so the distance from 0 to 5 is the same as from 5 to 10. The gaps are what you count, not the marks.', fixed: true });
  b.add(board, G.rbox(58, 6.5, 1.4, 0.4), 'wood', { p: [0, 6.5, 0] });
  b.add(board, G.merge([-22, 22].map((x) => G.rbox(2.5, 3.2, 6, 0.3).translate(x, 1.6, 0))), 'woodDark');
  const line = b.part('line', b.root, { label: 'Number line', info: 'The straight line with a tick at each whole number. A number line puts numbers in order and shows that each is one bigger than the one before it, so adding means moving right and taking away means moving left.', fixed: true });
  b.add(line, G.box(53, 0.35, 0.1), b.std('#14161a', { rough: 0.6, name: 'nl_line' }), { p: [0, 6.5, 0.75] });
  b.add(line, G.merge(Array.from({ length: 11 }, (_, i) => G.box(0.4, 2.2, 0.1).translate(xs(i), 6.5, 0.75))), b.std('#14161a', { rough: 0.6, name: 'nl_line' }));
  b.add(line, G.cone(0.8, 1.6, 3).rotateZ(-Math.PI / 2), b.std('#14161a', { rough: 0.6, name: 'nl_line' }), { p: [27.1, 6.5, 0.75] });
  const nums = b.part('numbers', b.root, { label: 'Numbers', info: 'The numbers 0 to 10 in order. Zero is where we start. Each number is one more than the one on its left.', fixed: true });
  const cols = ['#d6453d', '#f0902b', '#f2cf2e', '#46a85a', '#2f6fd1', '#7a4fb5'];
  for (let i = 0; i <= 10; i++) b.add(nums, G.text(String(i), { size: 2.4, depth: 0.15, weight: 0.5 }), b.std(cols[i % 6], { rough: 0.5, name: `nl_num_${i % 6}` }), { p: [xs(i), 10, 0.75] });

  const frog = b.moving('frog', b.root, { at: [xs(0), 7.6, 1.8], label: 'Frog', info: 'A green frog that hops along the line. Each hop is one space, and it counts as it goes. Frogs really do jump many times their own body length, with strong back legs.' });
  const gm = b.std('#46a85a', { rough: 0.55, coat: 0.2, name: 'frog_green' });
  b.add(frog.part, G.blob(1, { seed: 3, amp: 0.05, ws: 14, hs: 10, squash: [1.9, 1.3, 1.6] }), gm, { p: [xs(0), 9.0, 1.8] });
  b.add(frog.part, G.merge([-1, 1].map((s) => G.sphere(0.6, 10, 8).translate(xs(0) + 1.1, 10.7, 1.8 + s * 0.9))), gm);
  b.add(frog.part, G.merge([-1, 1].map((s) => G.sphere(0.28, 8, 6).translate(xs(0) + 1.4, 10.9, 1.8 + s * 1.05))), b.std('#101010', { rough: 0.2, coat: 0.6, name: 'frog_eye' }));
  b.add(frog.part, G.merge([-1, 1].map((s) => G.rbox(2.3, 0.5, 0.8, 0.15).translate(xs(0) - 1.1, 7.9, 1.8 + s * 1.6))), b.std('#3a9a50', { rough: 0.6, name: 'frog_leg' }));
  b.add(frog.part, G.box(0.5, 0.05, 0.9), b.std('#d6453d', { rough: 0.5, name: 'frog_mouth' }), { p: [xs(0) + 2.2, 8.7, 1.8] });

  const hopKeys = (stops) => {
    const out = [[0, [0, 0, 0]]];
    let t = 0;
    for (let k = 1; k < stops.length; k++) {
      const a = stops[k - 1];
      const bb = stops[k];
      const n = Math.abs(bb - a);
      for (let i = 0; i < n; i++) {
        const s0 = a + Math.sign(bb - a) * i;
        const s1 = s0 + Math.sign(bb - a);
        out.push([t + 0.3, [xs((s0 + s1) / 2) - xs(0), 3.0, 0]], [t + 0.6, [xs(s1) - xs(0), 0, 0]]);
        t += 0.6;
      }
      t += 0.5;
      out.push([t, [xs(bb) - xs(0), 0, 0]]);
    }
    return out;
  };
  const spacing = (arr) => { let last = -1; return arr.filter(([t]) => { const ok = t > last + 1e-6; if (ok) last = t; return ok; }); };
  b.clip('hop_add', [{ node: frog.pivot, move: spacing(hopKeys([0, 3, 7])), rotate: [[0, [0, 0, 0]], [1.0, [0, 0, 0.0]]] }].map((t) => ({ node: t.node, move: t.move })));
  b.clip('hop_back', [{ node: frog.pivot, move: spacing([[0, [xs(7) - xs(0), 0, 0]], ...hopKeys([7, 2]).slice(1).map(([t, v]) => [t, [v[0] + xs(7) - xs(0), v[1], v[2]]])]) }]);
}

export const actions = [
  { id: 'hop_add', label: 'Add 3 + 4', description: 'The frog hops three spaces to the 3, waits, and hops four more to land on 7. Three plus four is seven.', parts: ['part_frog', 'part_line', 'part_numbers'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'hop_back', label: 'Subtract 7 − 5', description: 'Starting at 7, the frog hops back five spaces to land on 2. Taking away means moving to the left.', parts: ['part_frog', 'part_line'], durationSec: 4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_numbers', label: 'Show the numbers', description: 'The numbers glow one after another from 0 to 10 along the line.', parts: ['part_numbers'], durationSec: 2.5, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_numbers' }] },
];
