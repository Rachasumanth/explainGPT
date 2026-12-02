import { plate } from '../../recipes.mjs';

// Five steel balls on V-shaped threads, metres. Each ball swings about the rail it hangs from.
export const meta = {
  grade: '6-8',
  description: 'Five steel balls hanging in a row from a frame. Lift one and let go and the ball at the other end jumps out: momentum and energy passing through the row.',
};

const R = 0.0185;
const LEN = 0.17;
const TOP = 0.26;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'base', 0.3, 0.16, 0.02, 'woodDark', { label: 'Base', info: 'A polished wooden base.' });
  const frame = b.part('frame', root, { label: 'Frame', info: 'Two chrome rails on four posts. Each ball hangs from both rails on two threads, so it can only swing in a line.', fixed: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(frame, G.cyl(0.005, 0.005, TOP, 10), 'chrome', { p: [sx * 0.12, 0.02 + TOP / 2, sz * 0.05] });
  for (const sz of [-1, 1]) b.add(frame, G.at(G.cyl(0.0045, 0.0045, 0.25, 10), { r: [0, 0, Math.PI / 2] }), 'chrome', { p: [0, 0.02 + TOP, sz * 0.05] });
  for (const sx of [-1, 1]) b.add(frame, G.cyl(0.0045, 0.0045, 0.1, 10), 'chrome', { p: [sx * 0.12, 0.02 + TOP, 0], r: [Math.PI / 2, 0, 0] });
  const pivots = [];
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * (2 * R + 0.0002);
    const pv = b.group(`pivot_ball_${i + 1}`, root, { p: [x, 0.02 + TOP, 0] });
    const part = b.part(`ball_${i + 1}`, pv, { label: `Ball ${i + 1}`, info: i === 0 ? 'The first ball. Lifted and released, it hits the row with all its momentum.' : i === 4 ? 'The last ball. It takes the momentum from the row and swings out.' : 'A middle ball. It stays almost still and passes the push along through the contact.' });
    b.add(part, G.sphere(R, 32, 22), 'chrome', { p: [0, -LEN, 0] });
    for (const sz of [-1, 1]) b.add(part, G.sweep([[0, 0, sz * 0.05], [0, -LEN + R * 0.9, 0.001 * sz]], 0.0006, { seg: 2, radial: 4 }), b.std('#d9d9d4', { rough: 0.7 }));
    pivots.push(pv);
  }
  const T = 1.6;
  const A = 0.55;
  const keys = Array.from({ length: 17 }, (_, k) => k / 16);
  const ph1 = (f) => (f <= 0.25 ? -A * Math.cos(2 * Math.PI * f) : f < 0.75 ? 0 : -A * Math.sin(2 * Math.PI * (f - 0.75)));
  const ph5 = (f) => (f >= 0.25 && f <= 0.5 ? A * Math.sin(2 * Math.PI * (f - 0.25)) : f > 0.5 && f <= 0.75 ? A * Math.cos(2 * Math.PI * (f - 0.5)) : 0);
  b.clip('click_clack', [{ node: pivots[0], rotate: keys.map((f) => [f * T, [0, 0, ph1(f)]]) }, { node: pivots[4], rotate: keys.map((f) => [f * T, [0, 0, ph5(f)]]) }]);
  b.clip('lift_one', [{ node: pivots[0], rotate: [[0, [0, 0, 0]], [1, [0, 0, -A]]] }]);
  b.clip('lift_two', [{ node: pivots[0], rotate: [[0, [0, 0, 0]], [1, [0, 0, -A]]] }, { node: pivots[1], rotate: [[0, [0, 0, 0]], [1, [0, 0, -A]]] }]);
}

export const actions = [
  { id: 'click_clack', label: 'Click clack', description: 'The balls at the two ends swing out in turn while the middle three stay still.', parts: ['part_ball_1', 'part_ball_5'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'lift_one', label: 'Lift one ball', description: 'The first ball is lifted and held, ready to be released against the row.', parts: ['part_ball_1'], durationSec: 1, loop: false, reversible: true },
  { id: 'lift_two', label: 'Lift two balls', description: 'The first two balls are lifted and held. Released, two balls come out the other side.', parts: ['part_ball_1', 'part_ball_2'], durationSec: 1, loop: false, reversible: true },
];
