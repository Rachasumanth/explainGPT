import { noise3 } from '../../kit.mjs';

// A probability spinner on a base, one unit is a centimetre: a flat disc 20 cm across split into four sectors of different sizes, red one half, blue one quarter, yellow and green an eighth each,
// with a pointer arm that turns on a pin. The 'spin' clip turns it 4.3 turns and slows down to stop on the red sector, the 'spin_blue' clip stops on blue. No sector is more special than its size.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A flat spinner with a disc split into red (a half), blue (a quarter), yellow and green (an eighth each) and a pointer arm. Spin it and it slows to a stop on one sector. The bigger the sector, the more likely it is.',
};

const SECT = [['red', '#d6453d', 0.5, 'Red sector', 'Red takes half the disc, so the pointer stops on red about one time in two: the probability is 1/2.'], ['blue', '#2f6fd1', 0.25, 'Blue sector', 'Blue takes a quarter of the disc, so the probability of landing on blue is 1/4.'], ['yellow', '#f2cf2e', 0.125, 'Yellow sector', 'Yellow takes an eighth, so the probability is 1/8. It happens less often than red, but it can still happen on any spin.'], ['green', '#46a85a', 0.125, 'Green sector', 'Green also takes an eighth, probability 1/8. The probabilities of all the sectors add up to 1.']];
const R = 10;

export async function build(b) {
  const { G } = b;
  const nz = noise3(3);
  const base = b.part('base', b.root, { label: 'Base', info: 'A heavy round foot that stops the spinner from sliding about.', fixed: true });
  b.add(base, G.rcyl(11, 1.2, 0.4, 48), b.std('#3a3f48', { rough: 0.6, name: 'spinner_base' }), { p: [0, 0.6, 0] });
  const disc = b.part('disc', b.root, { label: 'Disc', info: 'The flat face of the spinner, cut into sectors. A fair spinner has the pointer start from the same place and be turned hard, so the result is down to chance and not to who spins it.', fixed: true });
  let a0 = Math.PI / 2;
  SECT.forEach(([id, col, frac, label, info]) => {
    const sec = b.part(`sector_${id}`, disc, { label, info });
    const a1 = a0 - frac * Math.PI * 2;
    const pts = [[0, 0]];
    for (let i = 0; i <= 32; i++) { const a = a0 + (a1 - a0) * (i / 32); pts.push([Math.cos(a) * R, Math.sin(a) * R]); }
    b.add(sec, G.extrudeB(pts, 0.3, { bevel: 0.03, segs: 1 }).rotateX(-Math.PI / 2), b.std(col, { rough: 0.4, coat: 0.4, name: `sector_${id}` }), { p: [0, 1.4, 0] });
    const mid = (a0 + a1) / 2;
    b.add(sec, G.text(frac === 0.5 ? '1/2' : frac === 0.25 ? '1/4' : '1/8', { size: frac > 0.2 ? 1.6 : 1.1, depth: 0.05, weight: 0.2 }).rotateX(-Math.PI / 2), b.std('#f4f1e6', { rough: 0.6, name: 'sector_label' }), { p: [Math.cos(mid) * R * 0.62, 1.78, -Math.sin(mid) * R * 0.62] });
    a0 = a1;
  });
  void nz;
  const pointer = b.moving('pointer', b.root, { at: [0, 1.8, 0], label: 'Pointer arm', info: 'The arm that spins on a pin in the middle. Friction slows it down until it stops, and the sector it points at is the result. The arm turns freely, so the result cannot be predicted.' });
  b.add(pointer.part, G.rbox(R - 0.6, 0.35, 1.0, 0.1), b.std('#f2f0e8', { rough: 0.4, coat: 0.3, name: 'pointer_white' }), { p: [0, 2.0, -(R - 0.6) / 2 + 0.4], r: [0, 0, 0] });
  b.add(pointer.part, G.cone(0.85, 1.4, 4).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), b.std('#f2f0e8', { rough: 0.4, coat: 0.3, name: 'pointer_white' }), { p: [0, 2.0, -R + 0.9] });
  b.add(pointer.part, G.cyl(0.8, 0.8, 0.5, 20), 'steel', { p: [0, 2.15, 0] });

  const keys = Array.from({ length: 25 }, (_, i) => i / 24);
  const spinTo = (turns, finalDeg) => keys.map((u) => { const e = 1 - (1 - u) ** 3; return [u * 6, [0, -(e * (turns * 360 + finalDeg) * Math.PI) / 180, 0]]; });
  b.clip('spin', [{ node: pointer.pivot, rotate: spinTo(4, 0) }]);
  b.clip('spin_blue', [{ node: pointer.pivot, rotate: spinTo(3, 0).map(([t, [x, y, z]]) => [t, [x, y + (t / 6) * (-(180 + 45) * Math.PI) / 180 * 1, z]]) }]);
}

const parts = ['part_pointer', 'part_sector_red', 'part_sector_blue', 'part_sector_yellow', 'part_sector_green'];
export const actions = [
  { id: 'spin', label: 'Spin', description: 'The arm spins five or six times, slows down, and stops on the big red sector: the most likely result, with probability 1/2.', parts, durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'spin_blue', label: 'Spin again', description: 'Another spin, this time the arm stops on the blue sector. It had a one in four chance, so it is not rare.', parts, durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_chances', label: 'Show the chances', description: 'The four sectors glow in turn: red is 1/2, blue 1/4, yellow and green 1/8 each, and together they add up to 1.', parts: ['part_sector_red', 'part_sector_blue', 'part_sector_yellow', 'part_sector_green'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_sector_red' }, { id: 'glow_pulse', part: 'part_sector_blue' }] },
];
