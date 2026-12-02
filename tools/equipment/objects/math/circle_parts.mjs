import { rodGeo } from '../../chem.mjs';

// A circle on an easel with every part of it picked out, one unit is a centimetre. Below it a strip as long as the
// circumference is set against bars as long as the diameter, which shows that a circle is a little over three diameters round.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A 30 centimetre circle standing on a base, with its centre, radius, diameter, chord, arc, sector, segment and tangent each in its own colour and labelled. Sweep the radius round, lift out the sector and segment, and unroll the circumference against the diameter to see pi.',
};

const R = 15;
const CY = 19;
const ZF = 0.75;
const rad = (d) => (d * Math.PI) / 180;
const pt = (deg, r = R) => [Math.cos(rad(deg)) * r, Math.sin(rad(deg)) * r];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const col = (c, n, o = {}) => b.std(c, { rough: 0.4, coat: 0.5, name: n, ...o });

  const base = b.part('base', root, { label: 'Base', info: 'A long base. The circle stands on it and the strip that shows pi lies along the front.', fixed: true });
  b.add(base, G.rbox(104, 2, 18, 0.6), 'iron', { p: [0, 1, 0] });
  b.add(base, G.rbox(14, 4.5, 3.2, 0.5), 'iron', { p: [0, 3.6, 0] });

  const board = b.group('pivot_circle', root, { p: [0, CY, 0] });
  const disc = b.part('disc', board, { label: 'Disc', info: 'The flat region inside the circle. Its area is pi times the radius squared.' });
  b.add(disc, G.at(G.cyl(R, R, 1.2, 96), { r: [Math.PI / 2, 0, 0] }), b.std('#e9eef5', { rough: 0.5, coat: 0.3, name: 'disc' }));

  const ring = b.part('circumference', board, { label: 'Circumference', info: 'The distance all the way round the circle. It is pi times the diameter, about 3.14 diameters.' });
  b.add(ring, G.torus(R, 0.28, 8, 120), col('#1f3f8a', 'circumference'), { p: [0, 0, 0.1] });
  b.add(ring, G.text('CIRCUMFERENCE', { size: 1.6, depth: 0.15, weight: 0.24 }), col('#1f3f8a', 'circ_text'), { p: [0, R + 3.2, ZF] });

  const centre = b.part('centre', board, { label: 'Centre', info: 'The point in the middle. Every point on the circle is the same distance from it.' });
  b.add(centre, G.at(G.cyl(0.7, 0.7, 0.4, 20), { r: [Math.PI / 2, 0, 0] }), col('#d6232b', 'centre'), { p: [0, 0, ZF] });
  b.add(centre, G.text('CENTRE', { size: 1.2, depth: 0.15, weight: 0.18 }), col('#d6232b', 'centre_text'), { p: [-7.4, -2.9, ZF] });

  const diam = b.part('diameter', board, { label: 'Diameter', info: 'A straight line through the centre from one side of the circle to the other. It is the longest chord and is twice the radius.' });
  b.add(diam, rodGeo([-R, 0, ZF], [R, 0, ZF], 0.32), col('#1d9a6e', 'diameter'));
  b.add(diam, G.text('DIAMETER', { size: 1.6, depth: 0.15, weight: 0.24 }), col('#1d9a6e', 'diameter_text'), { p: [-14, 0.9, ZF] });

  const rad1 = b.moving('radius', board, { at: [0, 0, ZF], label: 'Radius', info: 'A straight line from the centre to the circle. The radius is the same wherever you draw it, and half the diameter.' });
  b.add(rad1.part, rodGeo([0, 0, ZF + 0.1], [...pt(40), ZF + 0.1], 0.36), col('#e8452d', 'radius'));
  b.add(rad1.part, G.text('RADIUS', { size: 1.6, depth: 0.15, weight: 0.24 }), col('#e8452d', 'radius_text'), { p: [pt(40, 9)[0] + 0.5, pt(40, 9)[1] + 1.0, ZF + 0.1], r: [0, 0, rad(40)] });
  b.place(rad1.pivot, { p: [0, 0, ZF] });

  // Chord and the segment it cuts off
  const a1 = 112;
  const a2 = 160;
  const chord = b.part('chord', board, { label: 'Chord', info: 'A straight line joining two points on the circle. The diameter is the longest chord, and a chord never leaves the circle.' });
  b.add(chord, rodGeo([...pt(a1), ZF + 0.1], [...pt(a2), ZF + 0.1], 0.34), col('#8a4fd0', 'chord'));
  const mid = pt((a1 + a2) / 2, R * 0.95);
  b.add(chord, G.text('CHORD', { size: 1.5, depth: 0.15, weight: 0.22 }), col('#8a4fd0', 'chord_text'), { p: [mid[0] - 8.8, mid[1] + 0.8, ZF + 0.1], r: [0, 0, 0] });
  const seg = b.moving('segment', board, { at: [0, 0, 0], label: 'Segment', info: 'The region between a chord and the arc it cuts off, like a slice of a lens or the cap of a bowl.' });
  const arcPts = Array.from({ length: 13 }, (_, i) => pt(a1 + ((a2 - a1) * i) / 12));
  b.add(seg.part, G.extrudeB(arcPts, 0.6, { bevel: 0.1 }), col('#b58af0', 'segment', { alpha: 0.92 }), { p: [0, 0, ZF + 0.05] });

  // Sector below the diameter
  const sec = b.moving('sector', board, { at: [0, 0, 0], label: 'Sector', info: 'The region between two radii and the arc between them, like a slice of pizza. Its area is a fraction of the whole disc, the same fraction as its angle is of 360 degrees.' });
  const s1 = -100;
  const s2 = -40;
  const secPts = [[0, 0], ...Array.from({ length: 13 }, (_, i) => pt(s1 + ((s2 - s1) * i) / 12))];
  b.add(sec.part, G.extrudeB(secPts, 0.6, { bevel: 0.1 }), col('#46a85a', 'sector', { alpha: 0.95 }), { p: [0, 0, ZF + 0.05] });
  b.add(sec.part, G.text('SECTOR', { size: 1.5, depth: 0.15, weight: 0.22 }), 'white', { p: [pt(-70, 9)[0], pt(-70, 9)[1] - 0.6, ZF + 0.8] });

  // Arc highlight
  const arc = b.part('arc', board, { label: 'Arc', info: 'Part of the circumference: the curved line between two points on the circle.' });
  b.add(arc, G.at(G.torus(R, 0.55, 8, 40, rad(55)), { r: [0, 0, rad(200)], p: [0, 0, 0.2] }), col('#f0902b', 'arc'));
  b.add(arc, G.text('ARC', { size: 1.6, depth: 0.15, weight: 0.24 }), col('#f0902b', 'arc_text'), { p: [pt(228, R + 3.4)[0] - 1.3, pt(228, R + 3.4)[1] - 0.8, ZF] });

  // Tangent at the top
  const tan = b.part('tangent', board, { label: 'Tangent', info: 'A line that touches the circle at one point and does not cross it. It is at right angles to the radius at the point where it touches.' });
  b.add(tan, rodGeo([-19, R, ZF], [19, R, ZF], 0.3), col('#d6a40a', 'tangent'));
  b.add(tan, G.text('TANGENT', { size: 1.5, depth: 0.15, weight: 0.22 }), col('#d6a40a', 'tangent_text'), { p: [9.5, R + 1.2, ZF] });
  b.add(tan, G.sphere(0.8, 12, 8), col('#d6a40a', 'touch'), { p: [0, R, ZF] });

  // Pi: the circumference unrolled against diameters
  const L = Math.PI * 2 * R;
  const x0 = -L / 2;
  const stripPv = b.group('pivot_strip', root, { p: [x0, 2, 6.5], s: [0.001, 1, 1] });
  const strip = b.part('circumference_strip', stripPv, { label: 'Circumference unrolled', info: 'The circumference cut open and laid flat, 94.2 centimetres long for this circle.' });
  b.add(strip, G.rbox(L, 0.6, 2.2, 0.15), col('#1f3f8a', 'strip'), { p: [L / 2, 0.3, 0] });
  b.add(strip, G.text('CIRCUMFERENCE = 94.2', { size: 1.7, depth: 0.12, weight: 0.24 }), 'white', { p: [L / 2, 0.15, 1.15], r: [-Math.PI / 2, 0, 0] });
  const barPv = b.group('pivot_diameters', root, { p: [x0, 2, 10.5], s: [0.001, 1, 1] });
  const bp = b.part('diameter_bars', barPv, { label: 'Three diameters and a bit', info: 'Bars the length of the diameter, 30 centimetres each. Three of them fall just short of the circumference, and the gap is a bit more than one tenth of a diameter. That number, three and a bit, is pi, about 3.14159.' });
  [0, 1, 2].forEach((i) => b.add(bp, G.rbox(2 * R - 0.4, 0.6, 2.2, 0.15), col(['#1d9a6e', '#2fb88a', '#1d9a6e'][i], 'bar'), { p: [i * 2 * R + R, 0.3, 0] }));
  b.add(bp, G.rbox(L - 6 * R - 0.4, 0.6, 2.2, 0.15), col('#f0902b', 'bar_rest'), { p: [6 * R + (L - 6 * R) / 2, 0.3, 0] });
  b.add(bp, G.text('3 DIAMETERS + 0.14', { size: 1.7, depth: 0.12, weight: 0.24 }), 'white', { p: [L / 2, 0.15, 1.15], r: [-Math.PI / 2, 0, 0] });

  b.clip('sweep_radius', [{ node: rad1.pivot, rotate: Array.from({ length: 13 }, (_, k) => [(k / 12) * 5, [0, 0, (k / 12) * Math.PI * 2]]) }]);
  b.clip('lift_pieces', [
    { node: sec.pivot, move: [[0, [0, 0, 0]], [1, [3, -3, 9]], [3, [3, -3, 9]], [4, [0, 0, 0]]] },
    { node: seg.pivot, move: [[0, [0, 0, 0]], [1, [-3, 3, 9]], [3, [-3, 3, 9]], [4, [0, 0, 0]]] },
  ]);
  b.clip('unroll_circumference', [
    { node: stripPv, scale: [[0, [0.001, 1, 1]], [2.2, [1, 1, 1]]] },
    { node: barPv, scale: [[0, [0.001, 1, 1]], [2.4, [0.001, 1, 1]], [4.6, [1, 1, 1]]] },
  ]);
}

const parts = ['part_circumference', 'part_centre', 'part_diameter', 'part_radius', 'part_chord', 'part_segment', 'part_sector', 'part_arc', 'part_tangent'];
export const actions = [
  { id: 'sweep_radius', label: 'Sweep the radius', description: 'The radius turns once all the way round the centre. Its tip draws the circle, and the radius never changes length.', parts: ['part_radius', 'part_centre'], durationSec: 5, loop: true, reversible: true },
  { id: 'lift_pieces', label: 'Lift out sector and segment', description: 'The sector and the segment lift off the disc so you can see their shapes: the sector is a slice with a point at the centre, the segment is a cap cut off by a chord.', parts: ['part_sector', 'part_segment'], durationSec: 4, loop: false, reversible: true },
  { id: 'unroll_circumference', label: 'Unroll the circumference', description: 'The circumference lies flat as a long strip, and below it three diameters and a small piece fill the same length. A circle is three diameters and a bit round.', parts: ['part_circumference_strip', 'part_diameter_bars', 'part_circumference'], durationSec: 4.6, loop: false, reversible: true },
  { id: 'name_parts', label: 'Name the parts', description: 'Points out each part of the circle in turn: circumference, centre, diameter, radius, chord, segment, sector, arc and tangent.', parts, durationSec: 4, loop: false, reversible: true, effects: parts.map((part) => ({ id: 'label_pop', part })) },
];
