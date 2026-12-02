import { glassWall, liquidIn, scaleMarks } from '../../recipes.mjs';

// Conical flask with a rubber stopper, metres.
export const meta = { grade: '6-8', description: 'A conical glass flask with a narrow neck, a printed scale and a bung, half full of green liquid. The sloping sides let you swirl liquid without it spilling.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const H = 0.14;
  const profile = [[0, 0], [0.044, 0], [0.047, 0.004], [0.0455, 0.012], [0.02, 0.098], [0.0125, 0.108], [0.0125, 0.128], [0.0145, 0.133], [0.0145, 0.136]];
  const glass = b.part('glass', root, { label: 'Glass flask', info: 'Borosilicate glass that survives heating. The wide base is steady and the narrow neck slows the liquid from evaporating or splashing.' });
  glassWall(b, glass, { profile });
  const liquid = b.part('liquid', root, { label: 'Liquid', info: 'A green solution. Swirling the flask mixes it without losing a drop.' });
  liquidIn(b, liquid, { profile, h: 0.136, color: '#58c46a', level: 0.42, wall: 0.0014 });
  const scale = b.part('scale', root, { label: 'Scale', info: 'Marks at 50 and 100 millilitres. They are rough guides, not for measuring accurately.' });
  b.add(scale, G.rbox(0.02, 0.026, 0.0004, 0.0001), 'white', { p: [0.0, 0.049, 0.0468] });
  scaleMarks(b, scale, { r: 0.0465, y0: 0.03, y1: 0.07, n: 4, every: 2, long: 0.012, short: 0.007 });
  const stopper = b.moving('stopper', root, { at: [0, 0.136, 0], label: 'Stopper', info: 'A rubber bung that seals the neck.' });
  b.add(stopper.part, G.profile([[0.0, 0.126], [0.0105, 0.126], [0.0135, 0.148], [0.0, 0.148]], { seg: 20 }), 'rubber');
  b.clip('pop', [{ node: stopper.pivot, move: [[0, [0, 0, 0]], [0.6, [0.01, 0.06, 0]]], rotate: [[0, [0, 0, 0]], [0.6, [0, 0, -0.6]]] }]);
}

export const actions = [
  { id: 'swirl', label: 'Swirl', description: 'The flask is swirled and the liquid runs round the sides.', parts: ['part_liquid'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_liquid' }] },
  { id: 'pop', label: 'Pop the stopper', description: 'The stopper lifts out of the neck.', parts: ['part_stopper'], durationSec: 0.6, loop: false, reversible: true },
];
