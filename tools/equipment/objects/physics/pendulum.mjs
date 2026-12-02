import { plate } from '../../recipes.mjs';

// Simple pendulum on a bench stand, metres. The protractor behind it gives the angle.
export const meta = {
  grade: '6-8',
  description: 'A brass bob on a thread hanging from a stand, with a protractor behind it. Pull it aside, release it and watch it swing back and forth at the same rate.',
};

const L = 0.34;
const TOP = 0.5;
const PX = 0.07;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'base', 0.34, 0.2, 0.016, 'wood', { label: 'Base', info: 'A wooden base so the stand cannot tip.' });
  const post = b.part('post', root, { label: 'Stand post', info: 'A steel rod that holds the arm at a fixed height.', fixed: true });
  b.add(post, G.cyl(0.008, 0.008, TOP, 14), 'steel', { p: [-0.1, TOP / 2 + 0.016, 0] });
  b.add(post, G.rbox(0.03, 0.03, 0.03, 0.006), 'iron', { p: [-0.1, TOP - 0.005 + 0.016, 0] });
  b.add(post, G.cyl(0.006, 0.006, 0.19, 12), 'steel', { p: [-0.1 + 0.095, TOP + 0.016, 0], r: [0, 0, Math.PI / 2] });

  const prot = b.part('protractor', root, { label: 'Protractor', info: 'A thin half circle with tick marks every 10 degrees, so the swing angle can be read. A small swing keeps the period almost the same.', fixed: true });
  const py = TOP + 0.016 - 0.006;
  b.add(prot, G.at(G.torus(L + 0.04, 0.0014, 6, 64, Math.PI), { p: [PX, py, -0.0125], r: [0, 0, Math.PI] }), b.std('#e6edf5', { rough: 0.5, name: 'arc' }));
  const ticks = [];
  for (let a = -90; a <= 90; a += 10) {
    const t = (a * Math.PI) / 180;
    const len = a % 30 === 0 ? 0.02 : 0.01;
    ticks.push(G.at(G.box(0.0012, len, 0.0006), { p: [PX + Math.sin(t) * (L + 0.035 - len / 2), py - Math.cos(t) * (L + 0.035 - len / 2), -0.0115], r: [0, 0, -t] }));
  }
  b.add(prot, G.merge(ticks), b.std('#e6edf5', { rough: 0.5, name: 'tick' }));
  for (const a of [-60, -30, 0, 30, 60]) {
    const t = (a * Math.PI) / 180;
    b.add(prot, G.text(String(Math.abs(a)), { size: 0.011, depth: 0.0006, weight: 0.0015 }), b.std('#e6edf5', { rough: 0.5, name: 'tick' }), { p: [PX + Math.sin(t) * (L + 0.0), py - Math.cos(t) * (L + 0.0) - 0.004, -0.0115] });
  }

  const clamp = b.part('clamp', root, { label: 'Pivot clamp', info: 'A small clamp the thread passes through. The thread swings about the point where it leaves the clamp.', fixed: true });
  b.add(clamp, G.rbox(0.016, 0.014, 0.016, 0.003), 'iron', { p: [PX, TOP + 0.016 + 0.004, 0] });
  b.add(clamp, G.cyl(0.003, 0.003, 0.006, 8), 'steel', { p: [PX, TOP + 0.016 - 0.005, 0] });
  const sw = b.group('pivot_swing', root, { p: [PX, py, 0] });
  const string = b.part('string', sw, { label: 'Thread', info: 'A light thread. Its length sets the period: a longer pendulum swings more slowly.' });
  b.add(string, G.cyl(0.0007, 0.0007, L, 6), 'white', { p: [0, -L / 2, 0] });
  b.add(string, G.sphere(0.004, 8, 6), 'steel', { p: [0, 0, 0] });
  const bob = b.part('bob', sw, { label: 'Bob', info: 'A heavy brass ball. Its mass does not change the period, only the length does.' });
  b.add(bob, G.sphere(0.03, 28, 20), 'brass', { p: [0, -L - 0.03, 0] });
  b.add(bob, G.torus(0.004, 0.0012, 6, 10), 'steel', { p: [0, -L - 0.001, 0], r: [Math.PI / 2, 0, 0] });

  const T = 2.0;
  b.clip('swing', [{ node: sw, rotate: Array.from({ length: 9 }, (_, k) => [(k / 8) * T, [0, 0, 0.45 * Math.cos((k / 8) * Math.PI * 2)]]) }]);
  b.clip('pull_aside', [{ node: sw, rotate: [[0, [0, 0, 0]], [1.2, [0, 0, 0.6]]] }]);
}

export const actions = [
  { id: 'swing', label: 'Swing', description: 'The pendulum swings from side to side about 26 degrees either way, slowly like a clock.', parts: ['part_bob', 'part_string'], durationSec: 2, loop: true, reversible: true },
  { id: 'pull_aside', label: 'Pull aside', description: 'The bob is lifted to 34 degrees and held there, ready to be let go.', parts: ['part_bob', 'part_string', 'part_protractor'], durationSec: 1.2, loop: false, reversible: true },
  { id: 'energy_glow', label: 'Energy', description: 'The bob glows while it swings: stored energy at the top of the swing, energy of motion at the bottom.', parts: ['part_bob'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_bob' }] },
];
