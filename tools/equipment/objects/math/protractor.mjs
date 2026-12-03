// A clear plastic protractor lying on a sheet of paper, one unit is a centimetre: 12 cm across, a half disc with a scale of 0 to 180 degrees both ways, a baseline and a centre mark.
// A red pointer arm turns about the centre mark; the angle it makes with the baseline is read off the scale. The 'sweep' clip moves it through 180 degrees and the 'measure_60' clip stops at 60.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A clear half-circle protractor on a sheet of paper, with a scale in degrees from 0 to 180 and a red pointer arm that swings about the centre. Sweep the arm round, or stop it at 60 degrees to measure an angle.',
};

const R = 6;

export async function build(b) {
  const { G } = b;
  const paper = b.part('paper', b.root, { label: 'Paper', info: 'A sheet of squared paper to draw angles on.', fixed: true });
  b.add(paper, G.rbox(14.5, 0.1, 7.6, 0.03), b.std('#a9b8a0', { rough: 1, name: 'protractor_paper' }), { p: [0, 0.05, 0] });
  const body = b.part('protractor', b.root, { label: 'Protractor', info: 'A half-circle of clear plastic, so you can see the paper through it. A full turn is 360 degrees, so a half circle has 180. The straight edge along the bottom is the baseline, and the small mark in the middle is the centre, which you place on the corner of the angle.', fixed: true });
  const half = (r, h) => { const pts = [[-r, 0]]; for (let i = 0; i <= 36; i++) { const a = Math.PI - (i / 36) * Math.PI; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } return G.extrudeB(pts.slice(1), h, { bevel: 0.03, segs: 1 }); };
  b.add(body, G.at(half(R, 0.18), { r: [-Math.PI / 2, 0, 0], p: [0, 0.24, 0] }), b.std('#cfe8f5', { alpha: 0.4, rough: 0.1, coat: 0.5, double: true, name: 'protractor_plastic' }));
  const marks = b.part('scale', b.root, { label: 'Degree scale', info: 'Two scales run in opposite directions, so you can measure an angle from either side. Each long tick is 10 degrees, the middle ticks are 5 and the short ticks are 1 degree apart in the picture every 5. Read the scale that starts at 0 on the baseline you are using.', fixed: true });
  const ticks = [];
  for (let d = 0; d <= 180; d += 5) { const a = (d * Math.PI) / 180; const l = d % 10 === 0 ? 0.65 : 0.35; ticks.push(G.at(G.box(l, 0.02, 0.05), { p: [Math.cos(a) * (R - l / 2 - 0.1), 0.34, -Math.sin(a) * (R - l / 2 - 0.1)], r: [0, a, 0] })); }
  b.add(marks, G.merge(ticks), b.std('#14161a', { rough: 0.6, name: 'protractor_tick' }));
  const nums = [];
  for (let d = 0; d <= 180; d += 30) { const a = (d * Math.PI) / 180; const g = G.text(String(d), { size: 0.5, depth: 0.03, weight: 0.07 }).rotateX(-Math.PI / 2); g.translate(Math.cos(a) * (R - 1.4), 0.34, -Math.sin(a) * (R - 1.4)); nums.push(g); }
  b.add(marks, G.merge(nums), b.std('#14161a', { rough: 0.6, name: 'protractor_tick' }));
  b.add(marks, G.box(2 * R, 0.02, 0.06), b.std('#14161a', { rough: 0.6, name: 'protractor_tick' }), { p: [0, 0.34, 0.0] });
  b.add(marks, G.cyl(0.16, 0.16, 0.03, 12), b.std('#d6453d', { rough: 0.5, name: 'centre_mark' }), { p: [0, 0.35, 0] });

  const arm = b.moving('pointer', b.root, { at: [0, 0.4, 0], label: 'Pointer arm', info: 'A thin red arm that is hinged at the centre mark. Lay it along one side of an angle, and the number it points to on the scale is the size of the angle in degrees. Right angles are 90 degrees, straight lines 180.' });
  b.add(arm.part, G.rbox(R + 0.8, 0.08, 0.16, 0.02), b.std('#d6453d', { rough: 0.5, name: 'pointer_red' }), { p: [(R + 0.8) / 2, 0.44, 0] });
  b.add(arm.part, G.cone(0.16, 0.5, 4).rotateZ(-Math.PI / 2), b.std('#d6453d', { rough: 0.5, name: 'pointer_red' }), { p: [R + 1.05, 0.44, 0] });
  const keys = Array.from({ length: 19 }, (_, i) => i / 18);
  b.clip('sweep', [{ node: arm.pivot, rotate: keys.map((u) => [u * 6, [0, u * Math.PI, 0]]) }]);
  b.clip('measure_60', [{ node: arm.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, Math.PI / 3, 0]], [3, [0, Math.PI / 3, 0]]] }]);
}

export const actions = [
  { id: 'sweep', label: 'Sweep the arm', description: 'The red arm swings from the 0 degree mark round to 180 degrees, past 90, the right angle. The scale shows the angle at each point.', parts: ['part_pointer', 'part_scale'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'measure_60', label: 'Measure 60 degrees', description: 'The arm stops at 60 degrees: two thirds of the way to a right angle, which is the angle at each corner of an equilateral triangle.', parts: ['part_pointer', 'part_scale'], durationSec: 3, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_scale', label: 'Show the scale', description: 'The degree scale glows, to show the ticks every 5 degrees and the numbers every 30.', parts: ['part_scale'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_scale' }] },
];
