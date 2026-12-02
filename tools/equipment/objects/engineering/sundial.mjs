// A garden sundial for latitude 45 degrees north, one unit is a centimetre: a stone plinth, a round bronze dial 44 cm across and a triangular gnomon.
// Hour lines fan out from the foot of the gnomon's sloping edge (the style). North is -Z and east is +X. A sun and a shadow move together in the
// 'day' clip, from 7 in the morning to 5 in the evening, using the real hour-angle formula.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A sundial with a stone plinth, a round dial marked with the hours and a triangular gnomon. Watch the sun cross the sky and the shadow turn round the hour lines, one hour at a time.',
};

const R = [0, 0, 9];
const BASE = 58;
const LAT = (45 * Math.PI) / 180;
const theta = (h) => Math.atan(Math.sin(LAT) * Math.tan((h * 15 * Math.PI) / 180));

export async function build(b) {
  const { G } = b;
  const stone = b.std('#9c978c', { rough: 0.95, name: 'sundial_stone' });
  const plinth = b.part('plinth', b.root, { label: 'Plinth', info: 'A column of stone that holds the dial at about waist height and keeps it level. A sundial only tells the time if it stays still and faces the right way.', fixed: true });
  b.add(plinth, G.profile([[0, 0], [19, 0], [19, 6, 1], [12, 8], [11, 8], [11, BASE - 6], [16, BASE - 4], [26, BASE - 2], [26, BASE - 0.2], [0, BASE - 0.2]], { seg: 28, smooth: 2 }), stone);
  const top = BASE;
  const dial = b.part('dial', b.root, { label: 'Dial plate', info: 'A flat bronze disc with the hour lines engraved on it. The lines are not evenly spaced: they are close together near noon and further apart in the morning and evening, because the shadow turns at a different speed as the sun moves across the sky.', fixed: true });
  b.add(dial, G.rcyl(28, 1.4, 0.5, 56), b.std('#9c7a3c', { metal: 0.6, rough: 0.55, name: 'sundial_bronze' }), { p: [0, top + 0.7, 0] });
  const hours = b.part('hour_lines', b.root, { label: 'Hour lines', info: 'Lines engraved for each hour, from 7 in the morning to 5 in the evening, with their numbers. They fan out from the foot of the gnomon. The spacing of the lines is worked out with a formula: the tangent of the angle on the dial is the sine of your latitude times the tangent of fifteen degrees per hour.', fixed: true });
  const ink = b.std('#2a1f12', { rough: 0.7, name: 'sundial_ink' });
  const lines = [];
  const nums = [];
  for (let h = -5; h <= 5; h++) {
    const th = theta(h);
    const dir = [Math.sin(th), -Math.cos(th)];
    const len = Math.abs(h) === 5 ? 21 : 22;
    lines.push(G.at(G.box(0.35, 0.2, len), { p: [R[0] + dir[0] * len / 2 - 0, top + 1.45, R[2] + dir[1] * len / 2 + 0], r: [0, -th, 0] }));
    const label = String(h + 12 > 12 ? h : h + 12 === 12 ? 12 : h + 12).replace('-', '');
    const txt = h < 0 ? String(12 + h) : h === 0 ? '12' : String(h);
    const g = G.text(txt, { size: 2.8, depth: 0.15, weight: 0.45 }).rotateX(-Math.PI / 2).rotateY(Math.PI);
    g.translate(R[0] + dir[0] * 24.5, top + 1.5, R[2] + dir[1] * 24.5);
    nums.push(g);
    void label;
  }
  b.add(hours, G.merge(lines), ink);
  b.add(hours, G.merge(nums), ink);

  const gn = b.part('gnomon', b.root, { label: 'Gnomon', info: 'The triangle that casts the shadow. Its sloping edge, the style, is tilted up at the angle of the place it stands: 45 degrees here. That makes it point at the pole star, parallel to the Earth\'s axis, and so the shadow turns at a steady 15 degrees an hour.', fixed: true });
  const tri = G.extrudeB([[0, 0], [18, 0], [0, 18]], 1.1, { bevel: 0.2 });
  b.add(gn, tri.rotateY(Math.PI / 2).translate(0, 0, 0), b.std('#b08a3e', { metal: 0.7, rough: 0.4, name: 'sundial_gnomon' }), { p: [0, top + 1.4, R[2]], r: [0, 0, 0] });

  const sh = b.moving('shadow', b.root, { at: [R[0], top + 1.5, R[2]], label: 'Shadow', info: 'The dark line the gnomon throws on the dial. It points away from the sun, so it is on the west side in the morning, straight north at noon (in the northern hemisphere) and on the east side in the evening.' });
  b.add(sh.part, G.box(2, 0.12, 28), b.std('#14161a', { alpha: 0.9, rough: 1, name: 'shadow' }), { p: [R[0], top + 1.56, R[2] - 14] });
  const sun = b.moving('sun', b.root, { at: [0, top + 30, 0], label: 'Sun', info: 'The sun, shown close to the dial. It is really 150 million kilometres away, and it seems to move across the sky because the Earth turns. The sun is highest at noon and the shadow is shortest then.' });
  b.add(sun.part, G.sphere(5, 24, 16), b.std('#ffd24a', { emissive: '#ffb020', rough: 0.6, name: 'sun' }), { p: [0, top + 30, 0] });
  sun.pivot.setScale([0.001, 0.001, 0.001]);

  const T = 8;
  const ks = Array.from({ length: 21 }, (_, i) => i / 20);
  const hour = (u) => -5 + 10 * u;
  const sunPos = (u) => { const th = theta(hour(u)); const el = Math.cos((hour(u) * 15 * Math.PI) / 180); return [R[0] - Math.sin(th) * 48, 14 + 26 * el, R[2] + Math.cos(th) * 48]; };
  const p0 = [0, top + 30, 0];
  b.clip('day', [
    { node: sh.pivot, rotate: ks.map((u) => [u * T, [0, -(theta(hour(u))), 0]]) },
    { node: sun.pivot, move: ks.map((u) => { const p = sunPos(u); return [u * T, [p[0] - p0[0], top + p[1] - p0[1], p[2] - p0[2]]]; }), scale: ks.map((u) => { const s = u < 0.04 || u > 0.96 ? 0.001 : 1; return [u * T, [s, s, s]]; }) },
  ]);
}

export const actions = [
  { id: 'day', label: 'Follow the sun', description: 'From 7 in the morning to 5 in the evening, the sun climbs and falls across the sky and the shadow swings from the west side of the dial, through north at noon, to the east side, pointing at each hour line in turn.', parts: ['part_sun', 'part_shadow', 'part_gnomon', 'part_hour_lines'], durationSec: 8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_hours', label: 'Show the hour lines', description: 'The hour lines glow in turn. They are packed closer together near noon and spread wider in the morning and evening.', parts: ['part_hour_lines', 'part_dial'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_hour_lines' }] },
];
