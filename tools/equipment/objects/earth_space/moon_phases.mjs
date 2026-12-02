import * as THREE from 'three';
import { surfaceColour } from '../../geo-data.mjs';
import { noise3 } from '../../kit.mjs';

// Table model of the Moon's phases, metres, 0.72 m across. The Sun is a lamp on the rim, the Earth sits in the middle and
// the Moon circles it. Sizes and distances are not to scale (the real Sun is 400 times wider than the Moon and 400 times
// farther away), but the geometry of the light is right: half the Moon is always lit, and what changes is how much of
// that half we see from the Earth.
export const meta = {
  grade: '3-5',
  description: 'A tabletop model with a lamp for the Sun, the Earth in the middle and the Moon on its orbit, plus eight small moons showing each phase. Send the Moon round, jump to full moon, turn the Earth. Sizes and distances are not to scale.',
};

const H = 0.07;
const RO = 0.17;
const RM = 0.022;
const RE = 0.04;
const RING = 0.27;
const SUN_X = -0.33;
const T = 16;
const nz = noise3(31);
const turns = (k, sign = 1) => Array.from({ length: 5 }, (_, i) => [(T * i) / 4, [0, sign * k * (Math.PI / 2) * i, 0]]);

const moonBall = (G, r, seed) => {
  const g = G.blob(r, { seed, amp: 0.02, freq: 3, ws: 32, hs: 22 });
  G.paint(g, (x, y, z) => { const n = nz(x / r * 2.5, y / r * 2.5, z / r * 2.5); const v = 0.7 + n * 0.14; return [v, v, v * 0.97]; });
  return g;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const base = b.part('table', root, { label: 'Table', info: 'A round board that holds the model. The Sun, Earth and Moon all lie in this one flat plane to keep the picture simple.', fixed: true });
  b.add(base, G.profile([[0, 0], [0.36, 0], [0.365, 0.004], [0.365, 0.018], [0.358, 0.022], [0, 0.022]], { seg: 64 }), b.std('#1b2a52', { rough: 0.6, coat: 0.3, name: 'board' }));
  b.add(base, G.merge([RO, RING].map((r) => G.at(G.torus(r, 0.0013, 6, 96), { p: [0, 0.0225, 0], r: [Math.PI / 2, 0, 0] }))), 'brass');

  const sun = b.part('sun_lamp', root, { label: 'Sun (lamp)', info: 'The Sun, a lamp on the rim. It lights one half of the Earth and one half of the Moon at the same time, whatever the Moon is doing.' });
  b.add(sun, G.cyl(0.006, 0.008, H + 0.01, 12), 'steel', { p: [SUN_X, 0.022 + (H + 0.01) / 2, 0] });
  b.add(sun, G.sphere(0.035, 28, 20), b.std('#ffe27a', { emissive: '#ffb81c', rough: 0.8, name: 'sun' }), { p: [SUN_X, 0.022 + H + 0.01, 0] });
  const rays = b.part('sunlight', root, { label: 'Sunlight', info: 'Parallel beams of light coming from the Sun. The Sun is so far away that its light reaches the Earth and the Moon along nearly parallel lines.' });
  const ray = b.std('#ffe27a', { alpha: 0.45, emissive: '#ffcf40', rough: 1, name: 'ray' });
  b.add(rays, G.merge([-0.08, -0.03, 0.03, 0.08].map((z) => G.at(G.cyl(0.0016, 0.0016, 0.2, 6), { p: [SUN_X + 0.08 + 0.1, 0, z], r: [0, 0, Math.PI / 2] }))), ray, { p: [0, 0.022 + H + 0.01, 0] });

  const post = b.part('earth_post', root, { label: 'Earth post', info: 'A thin post that holds the Earth up in the middle of the orbit.', fixed: true });
  b.add(post, G.cyl(0.004, 0.006, H, 10), 'steel', { p: [0, 0.022 + H / 2, 0] });

  // Earth, painted from the same coastlines as the world globe
  const earth = b.moving('earth', root, { at: [0, 0.022 + H, 0], label: 'Earth', info: 'Our planet. It spins once a day, so a person on it sees the Moon rise and set. Half of it is always in daylight, facing the Sun.' });
  const eg = G.sphere(RE, 64, 40);
  G.paint(eg, (x, y, z) => surfaceColour((Math.atan2(x, z) * 180) / Math.PI, (Math.asin(y / RE) * 180) / Math.PI));
  b.add(earth.part, eg, b.std('#ffffff', { rough: 0.45, coat: 0.4, name: 'earth' }), { p: [0, 0.022 + H, 0] });

  const orbit = b.group('pivot_orbit', root, { p: [0, 0.022 + H, 0] });
  const arm = b.part('orbit_arm', orbit, { label: 'Orbit arm', info: 'A thin rod that carries the Moon round the Earth once. The real Moon takes 27 days to go round, but 29.5 days to go from one new moon to the next, because the Earth has moved on round the Sun in the meantime.' });
  b.add(arm, G.cyl(0.0022, 0.0022, RO, 8), 'steel', { p: [-RO / 2, 0, 0], r: [0, 0, Math.PI / 2] });
  const moon = b.part('moon', orbit, { label: 'Moon', info: 'The Moon seen with its grey rock and craters. One face always points at the Earth, so the same side is turned toward us all month.' });
  b.add(moon, moonBall(G, RM, 5), b.std('#ffffff', { rough: 0.95, name: 'moon' }), { p: [-RO, 0, 0] });
  // The shadow half stays on the side away from the Sun while the Moon goes round, so it is turned the other way.
  const shade = b.moving('moon_shadow', orbit, { at: [-RO, 0, 0], label: 'Shadow on the Moon', info: 'The half of the Moon turned away from the Sun, which is in shadow. It is always there. Whether we see it depends on where the Moon is: at new moon the dark half faces us, at full moon the lit half does.' });
  b.add(shade.part, new THREE.SphereGeometry(RM * 1.03, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), b.std('#0a0c14', { alpha: 0.9, rough: 1, double: true, name: 'shadow' }), { p: [-RO, 0, 0], r: [0, 0, -Math.PI / 2] });

  // Eight small moons at fixed points, each lit on the side facing the Sun
  const markers = b.part('phase_markers', root, { label: 'Phases at eight points', info: 'Eight small moons round the orbit. From the new moon on the Sun side they go through waxing crescent, first quarter, waxing gibbous, full moon, waning gibbous, last quarter and waning crescent. In each one the half toward the lamp is lit.' });
  const litM = [];
  const darkM = [];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const p = [-RING * Math.cos(a), 0.022 + H, RING * Math.sin(a)];
    litM.push(G.at(G.sphere(0.014, 20, 14), { p }));
    darkM.push(G.at(new THREE.SphereGeometry(0.0145, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), { p, r: [0, 0, -Math.PI / 2] }));
  }
  b.add(markers, G.merge(litM), b.std('#eceae2', { rough: 0.9, name: 'lit_moon' }));
  b.add(markers, G.merge(darkM), b.std('#10131c', { rough: 1, double: true, name: 'dark_half' }));

  b.clip('orbit', [{ node: orbit, rotate: turns(1) }, { node: shade.pivot, rotate: turns(1, -1) }]);
  b.clip('to_full', [
    { node: orbit, rotate: [[0, [0, 0, 0]], [3, [0, Math.PI, 0]], [5, [0, Math.PI, 0]]] },
    { node: shade.pivot, rotate: [[0, [0, 0, 0]], [3, [0, -Math.PI, 0]], [5, [0, -Math.PI, 0]]] },
  ]);
  b.clip('spin_earth', [{ node: earth.pivot, rotate: turns(4) }]);
}

export const actions = [
  { id: 'orbit', label: 'Moon goes round', description: 'The Moon travels once round the Earth. Half of it stays lit, and the part we can see grows from new moon to full and shrinks again.', parts: ['part_moon', 'part_moon_shadow', 'part_orbit_arm'], durationSec: 16, loop: true, reversible: true },
  { id: 'to_full', label: 'Go to full moon', description: 'The Moon swings from the Sun side to the far side of the Earth, where we see its whole lit face.', parts: ['part_moon', 'part_moon_shadow'], durationSec: 5, loop: false, reversible: true },
  { id: 'spin_earth', label: 'Earth turns', description: 'The Earth turns on its axis, so day and night pass over each place while the Moon stays in its phase.', parts: ['part_earth'], durationSec: 16, loop: true, reversible: true },
  { id: 'sunshine', label: 'Show the sunlight', description: 'The beams from the Sun glow to show which side of the Earth and Moon is lit.', parts: ['part_sunlight', 'part_sun_lamp'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'light_ray', part: 'part_sunlight' }, { id: 'glow_pulse', part: 'part_sun_lamp' }] },
];
