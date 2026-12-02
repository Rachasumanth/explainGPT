import * as THREE from 'three';
import { surfaceColour } from '../../geo-data.mjs';

// Table model of solar and lunar eclipses, metres, 0.9 m long. A lamp is the Sun, a ball is the Earth and a smaller ball
// is the Moon. Sizes and distances are not to scale. The shadow cones are drawn at the right proportions for the model,
// so you can see where the dark umbra and the paler penumbra fall. The real Moon's orbit is tilted 5 degrees to the
// Earth's path round the Sun, which is why eclipses happen only a few times a year and not every month.
export const meta = {
  grade: '6-8',
  description: 'A tabletop model with a lamp for the Sun, the Earth and the Moon, drawn with their shadow cones. Put the Moon between Sun and Earth for a solar eclipse, or the Earth between them for a lunar one. Sizes and distances are not to scale.',
};

const Y = 0.115;
const SUN_X = -0.4;
const EX = 0.06;
const RE = 0.04;
const RM = 0.012;
const RO = 0.17;
const T = 3;
const REST = Math.PI / 2;

// Cone along +x from radius r0 at x=0 to r1 at x=len.
const cone = (G, r0, r1, len) => G.at(G.cyl(r1, r0, len, 28), { p: [len / 2, 0, 0], r: [0, 0, -Math.PI / 2] });

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const base = b.part('table', root, { label: 'Table', info: 'A long board that holds the model. The Sun, Earth and Moon are in one straight row for an eclipse.', fixed: true });
  b.add(base, G.rbox(1.0, 0.02, 0.5, 0.008), b.std('#1b2a52', { rough: 0.6, coat: 0.3, name: 'board' }), { p: [0.02, 0.01, 0] });
  b.add(base, G.torus(RO, 0.0012, 6, 96), 'brass', { p: [EX, 0.0205, 0], r: [Math.PI / 2, 0, 0] });

  const sun = b.part('sun_lamp', root, { label: 'Sun (lamp)', info: 'The Sun, a lamp. It is the source of all the light. An eclipse is just one body passing into the shadow of another.' });
  b.add(sun, G.cyl(0.006, 0.008, Y - 0.02, 12), 'steel', { p: [SUN_X, 0.02 + (Y - 0.02) / 2, 0] });
  b.add(sun, G.sphere(0.05, 28, 20), b.std('#ffe27a', { emissive: '#ffb81c', rough: 0.8, name: 'sun' }), { p: [SUN_X, Y, 0] });

  const post = b.part('earth_post', root, { label: 'Earth post', info: 'A thin post that holds the Earth up.', fixed: true });
  b.add(post, G.cyl(0.004, 0.006, Y - 0.02, 10), 'steel', { p: [EX, 0.02 + (Y - 0.02) / 2, 0] });
  const earth = b.part('earth', root, { label: 'Earth', info: 'The Earth. During a lunar eclipse it is in line between the Sun and the Moon and casts its shadow on the Moon. During a solar eclipse a small spot on it falls inside the Moon\'s shadow.' });
  const eg = G.sphere(RE, 64, 40);
  G.paint(eg, (x, y, z) => surfaceColour((Math.atan2(x, z) * 180) / Math.PI - 90, (Math.asin(y / RE) * 180) / Math.PI));
  b.add(earth, eg, b.std('#ffffff', { rough: 0.45, coat: 0.4, name: 'earth' }), { p: [EX, Y, 0] });

  // The Earth's shadow always points away from the Sun. Umbra: no direct sunlight. Penumbra: part of the Sun is hidden.
  const es = b.part('earth_shadow', root, { label: 'Earth\'s shadow', info: 'The Earth\'s shadow reaches far past the Moon. In the dark inner cone, the umbra, the Sun is fully hidden. In the paler outer cone, the penumbra, it is partly hidden. The Moon turns dim red inside the umbra, lit by sunlight bent round the Earth by its air.' });
  b.add(es, cone(G, RE, RE * 0.18, 0.42), b.std('#05060c', { alpha: 0.5, rough: 1, double: true, name: 'umbra' }), { p: [EX, Y, 0] });
  b.add(es, cone(G, RE * 1.02, RE * 2.4, 0.42), b.std('#2a3050', { alpha: 0.18, rough: 1, double: true, name: 'penumbra' }), { p: [EX, Y, 0] });

  const orbit = b.group('pivot_orbit', root, { p: [EX, Y, 0], r: [0, REST, 0] });
  const moon = b.part('moon', orbit, { label: 'Moon', info: 'The Moon. At new moon it passes between the Sun and Earth and can hide the Sun for a few minutes (a solar eclipse). At full moon it is opposite the Sun and can fall into the Earth\'s shadow (a lunar eclipse).' });
  const mg = G.blob(RM, { seed: 6, amp: 0.025, freq: 3, ws: 28, hs: 20 });
  G.paint(mg, (x, y, z) => [0.74, 0.73, 0.71]);
  b.add(moon, mg, b.std('#ffffff', { rough: 0.95, name: 'moon' }), { p: [-RO, 0, 0] });
  b.add(orbit, G.cyl(0.0022, 0.0022, RO, 8), 'steel', { p: [-RO / 2, 0, 0], r: [0, 0, Math.PI / 2] });

  // Counter-rotated so the cone keeps pointing away from the Sun while the Moon goes round.
  const ms = b.moving('moon_shadow', orbit, { at: [-RO, 0, 0], label: 'Moon\'s shadow', info: 'The Moon\'s shadow is a thin cone. Where its dark tip touches the Earth, the Sun is fully covered: a total solar eclipse, seen only in a strip about 100 kilometres wide. Around it the penumbra gives a partial eclipse over a much wider area.' });
  b.place(ms.pivot, { p: [-RO, 0, 0], r: [0, -REST, 0] });
  b.add(ms.part, cone(G, RM, 0.0005, RO - RE + 0.004), b.std('#05060c', { alpha: 0.55, rough: 1, double: true, name: 'moon_umbra' }), { p: [-RO, 0, 0] });
  b.add(ms.part, cone(G, RM * 1.02, RM * 5.5, RO + 0.05), b.std('#2a3050', { alpha: 0.16, rough: 1, double: true, name: 'moon_penumbra' }), { p: [-RO, 0, 0] });

  const rays = b.part('sunlight', root, { label: 'Sunlight', info: 'Beams from the Sun. They are parallel for practical purposes, because the Sun is so far away.' });
  b.add(rays, G.merge([-0.06, -0.02, 0.02, 0.06].map((z) => G.at(G.cyl(0.0014, 0.0014, 0.2, 6), { p: [SUN_X + 0.13, 0, z], r: [0, 0, Math.PI / 2] }))), b.std('#ffe27a', { alpha: 0.4, emissive: '#ffcf40', rough: 1, name: 'ray' }), { p: [0, Y, 0] });

  const swing = (to) => [[0, [0, 0, 0]], [T, [0, to, 0]], [T + 1.5, [0, to, 0]]];
  b.clip('solar_eclipse', [{ node: orbit, rotate: swing(-REST) }, { node: ms.pivot, rotate: swing(REST) }]);
  b.clip('lunar_eclipse', [{ node: orbit, rotate: swing(REST) }, { node: ms.pivot, rotate: swing(-REST) }]);
  const lap = (s) => Array.from({ length: 5 }, (_, i) => [(12 * i) / 4, [0, s * (Math.PI / 2) * i, 0]]);
  b.clip('orbit', [{ node: orbit, rotate: lap(1) }, { node: ms.pivot, rotate: lap(-1) }]);
}

export const actions = [
  { id: 'solar_eclipse', label: 'Solar eclipse', description: 'The Moon moves between the Sun and the Earth. Its shadow touches the Earth and, in a narrow strip, the Sun is hidden in the middle of the day.', parts: ['part_moon', 'part_moon_shadow', 'part_earth'], durationSec: 4.5, loop: false, reversible: true },
  { id: 'lunar_eclipse', label: 'Lunar eclipse', description: 'The Moon moves to the far side of the Earth and into its shadow, where it dims and turns a coppery red.', parts: ['part_moon', 'part_earth_shadow'], durationSec: 4.5, loop: false, reversible: true },
  { id: 'orbit', label: 'Moon goes round', description: 'The Moon makes a full circuit of the Earth, passing through both eclipse positions. Both are brief on this model, but on the real sky the orbit is tilted, so the alignment is rare.', parts: ['part_moon', 'part_moon_shadow'], durationSec: 12, loop: true, reversible: true },
];
