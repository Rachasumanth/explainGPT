import * as THREE from 'three';
import { surfaceColour } from '../../geo-data.mjs';

// Table model of the seasons, metres, 0.76 m across. The Sun is a lamp in the middle and the Earth goes round it on an arm
// with its axis tilted 23.5 degrees, always towards the same point in space. Sizes and distances are not to scale. The Earth
// is closest to the Sun in early January, so the seasons come from the tilt, not from the distance.
export const meta = {
  grade: '3-5',
  description: 'A tabletop model with the Sun in the middle and the tilted Earth on an orbit arm. Send the Earth round for a year, jump to December or September, and see which half leans toward the Sun. Sizes and distances are not to scale.',
};

const H = 0.1;
const R = 0.28;
const RE = 0.034;
const TILT = (23.5 * Math.PI) / 180;
const T = 16;
const rad = (d) => (d * Math.PI) / 180;

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const table = b.part('table', root, { label: 'Table', info: 'A round board that holds the model. The orbit is drawn on it as a brass ring.', fixed: true });
  b.add(table, G.profile([[0, 0], [0.37, 0], [0.375, 0.004], [0.375, 0.018], [0.368, 0.022], [0, 0.022]], { seg: 64 }), b.std('#1b2a52', { rough: 0.6, coat: 0.3, name: 'board' }));
  b.add(table, G.torus(R, 0.0014, 6, 120), 'brass', { p: [0, 0.0225, 0], r: [Math.PI / 2, 0, 0] });

  const sun = b.part('sun', root, { label: 'Sun', info: 'The Sun, a lamp in the middle. It lights the half of the Earth that faces it. The tilted Earth gets more direct light on one hemisphere than the other as it goes round.' });
  b.add(sun, G.cyl(0.008, 0.012, H - 0.02, 12), 'steel', { p: [0, 0.022 + (H - 0.02) / 2, 0] });
  b.add(sun, G.sphere(0.05, 32, 24), b.std('#ffe27a', { emissive: '#ffb81c', rough: 0.8, name: 'sun' }), { p: [0, 0.022 + H, 0] });
  b.add(sun, G.merge(Array.from({ length: 12 }, (_, i) => G.cone(0.006, 0.03, 6).rotateZ(-Math.PI / 2).translate(0.062, 0, 0).rotateY(-(i * Math.PI) / 6))), b.std('#ffcf40', { emissive: '#ffb81c', rough: 0.8, name: 'rays' }), { p: [0, 0.022 + H, 0] });

  const Y0 = 0.022 + H;
  const orbit = b.group('pivot_orbit', root, { p: [0, Y0, 0] });
  const arm = b.part('orbit_arm', orbit, { label: 'Orbit arm', info: 'A rod that carries the Earth round the Sun once. A real year is 365 and a quarter days.' });
  b.add(arm, G.cyl(0.0022, 0.0022, R - 0.05, 8), 'steel', { p: [-(R + 0.05) / 2, 0, 0], r: [0, 0, Math.PI / 2] });

  // The tilted Earth: tilt toward +x in world space at the start position, so the north pole leans at the Sun in June.
  // It turns the other way to the arm, so the axis keeps pointing at one place in space.
  const earth = b.moving('earth', orbit, { at: [-R, 0, 0], label: 'Earth', info: 'The Earth with its axis tilted 23.5 degrees. The north pole leans toward the Sun in June, giving the north summer, and away from it in December. Near the equator the Sun is high all year, so there is little seasonal change.' });
  const eg = G.sphere(RE, 64, 40);
  G.paint(eg, (x, y, z) => surfaceColour((Math.atan2(x, z) * 180) / Math.PI, (Math.asin(y / RE) * 180) / Math.PI));
  b.add(earth.part, G.at(eg, { r: [0, 0, -TILT] }), b.std('#ffffff', { rough: 0.45, coat: 0.4, name: 'earth' }), { p: [-R, 0, 0] });
  b.add(earth.part, G.at(G.cyl(0.0016, 0.0016, RE * 2.7, 8), { r: [0, 0, -TILT] }), 'brass', { p: [-R, 0, 0] });
  b.add(earth.part, G.at(G.sphere(0.0045, 12, 8), { p: [0, RE * 1.35, 0] }).rotateZ(-TILT), 'brass', { p: [-R, 0, 0] });
  b.add(earth.part, G.at(G.torus(RE * 1.03, 0.0007, 5, 64), { r: [Math.PI / 2, 0, 0] }).rotateZ(-TILT), b.std('#d83030', { rough: 0.5, name: 'equator' }), { p: [-R, 0, 0] });

  // Night half of the Earth, which always faces away from the Sun, so it travels with the arm.
  const night = b.part('night_side', orbit, { label: 'Night side', info: 'The half of the Earth turned away from the Sun, in darkness. Day and night come from the Earth\'s spin. The length of the day changes with the season because of the tilt: in summer a place spends longer in the lit half.' });
  b.add(night, new THREE.SphereGeometry(RE * 1.03, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), b.std('#0a0c14', { alpha: 0.82, rough: 1, double: true, name: 'night' }), { p: [-R, 0, 0], r: [0, 0, Math.PI / 2] });

  // Season names on the board
  const marks = b.part('season_labels', root, { label: 'Month labels', info: 'The four key dates. In the northern hemisphere: 21 June is the summer solstice, the longest day. 22 September is the autumn equinox, day and night equal. 21 December is the winter solstice, the shortest day. 20 March is the spring equinox. South of the equator the seasons are the other way round.' });
  const names = [['JUN 21', 0], ['SEP 22', 1], ['DEC 21', 2], ['MAR 20', 3]];
  for (const [t, k] of names) {
    const a = (k * Math.PI) / 2;
    const rr = R + 0.062;
    b.add(marks, G.text(t, { size: 0.016, depth: 0.0008, weight: 0.0024 }), 'white', { p: [-rr * Math.cos(a), 0.0228, rr * Math.sin(a)], r: [-Math.PI / 2, 0, 0] });
  }

  const lap = (s, k = 1) => Array.from({ length: 5 }, (_, i) => [(T * i) / 4, [0, s * k * (Math.PI / 2) * i, 0]]);
  b.clip('orbit', [{ node: orbit, rotate: lap(1) }, { node: earth.pivot, rotate: lap(-1) }]);
  const jump = (to) => [[0, [0, 0, 0]], [3, [0, to, 0]], [4.5, [0, to, 0]]];
  b.clip('to_december', [{ node: orbit, rotate: jump(Math.PI) }, { node: earth.pivot, rotate: jump(-Math.PI) }]);
  b.clip('to_equinox', [{ node: orbit, rotate: jump(Math.PI / 2) }, { node: earth.pivot, rotate: jump(-Math.PI / 2) }]);
}

export const actions = [
  { id: 'orbit', label: 'A year goes by', description: 'The Earth goes once round the Sun with its axis fixed in space. The north pole leans toward the Sun, then sideways, then away, then sideways again.', parts: ['part_earth', 'part_night_side', 'part_orbit_arm'], durationSec: 16, loop: true, reversible: true },
  { id: 'to_december', label: 'Go to December', description: 'The Earth moves to the far side of the Sun, where the north pole leans away. It is winter in the north and summer in the south.', parts: ['part_earth', 'part_night_side'], durationSec: 4.5, loop: false, reversible: true },
  { id: 'to_equinox', label: 'Go to September', description: 'The Earth moves a quarter of the way round, to where the axis leans sideways to the Sun. Both hemispheres get equal light and day equals night.', parts: ['part_earth', 'part_night_side'], durationSec: 4.5, loop: false, reversible: true },
  { id: 'sunshine', label: 'Shine', description: 'The Sun glows to show where the light comes from.', parts: ['part_sun'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_sun' }] },
];
