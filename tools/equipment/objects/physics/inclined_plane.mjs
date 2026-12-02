import { plate } from '../../recipes.mjs';

// Ramp with a ball, metres.
export const meta = { grade: '3-5', description: 'A wooden ramp with a ball at the top and a stop at the bottom. The ball rolls down, and a gentler slope makes the push needed to hold it smaller.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'base', 0.6, 0.2, 0.014, 'woodDark', { label: 'Base', info: 'A wooden base.' });
  const ramp = b.part('ramp', root, { label: 'Ramp', info: 'A slope 40 centimetres long that rises 15 centimetres. A longer slope lifts the same height with less force.', fixed: true });
  b.add(ramp, G.at(G.extrudeB([[-0.2, 0], [0.2, 0], [0.2, 0.15]], 0.12, { bevel: 0.003 }), { p: [0, 0.014, 0] }).rotateY(0), 'wood');
  const rails = [];
  for (const z of [-0.055, 0.055]) rails.push(G.at(G.box(0.4344, 0.01, 0.008), { p: [0, 0.014 + 0.0715, z], r: [0, 0, 0.3588] }));
  b.add(ramp, G.merge(rails), 'steel');
  const stop = b.part('stop', root, { label: 'Stop', info: 'A block that catches the ball at the bottom.', fixed: true });
  b.add(stop, G.rbox(0.02, 0.03, 0.12, 0.003), 'iron', { p: [0.255, 0.029, 0] });
  const ball = b.moving('ball', root, { at: [-0.17, 0.2, 0], label: 'Ball', info: 'A steel ball. Its weight splits into a part that pulls it down the slope and a part that presses on the ramp.' });
  b.add(ball.part, G.sphere(0.02, 24, 16), 'chrome', { p: [-0.17, 0.208, 0] });
  b.place(ball.pivot, { p: [-0.17, 0.208, 0] });
  const a = Math.atan2(0.15, 0.4);
  const n = 8;
  b.clip('roll', [{ node: ball.pivot, move: Array.from({ length: n + 1 }, (_, k) => { const t = k / n; const d = 0.3 * t * t; return [t * 1.6, [d * Math.cos(a), -d * Math.sin(a), 0]]; }), rotate: Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return [t * 1.6, [0, 0, -(0.3 * t * t) / 0.02]]; }) }]);
}

export const actions = [{ id: 'roll', label: 'Roll', description: 'The ball rolls down the slope, speeding up as it goes.', parts: ['part_ball', 'part_ramp'], durationSec: 1.6, loop: false, reversible: true }];
