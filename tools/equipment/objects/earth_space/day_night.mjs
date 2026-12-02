import { surfaceColour } from '../../geo-data.mjs';
import { axisRod, SHOW_AXIS, orient, dirOf } from '../../planets.mjs';

// A globe lit by a lamp that stands for the Sun, in metres. Schematic: the globe is 30 cm wide and the Sun 18 cm at 85 cm away.
// The real Sun is 109 times wider than the Earth and 150 million km away, so its light arrives as parallel rays.
export const meta = {
  grade: '3-5',
  description: 'A tilted globe on a rail with a lamp for the Sun. Half the globe is lit and half is in the shade, with the dawn and dusk line between. A pin marks you. Spin the globe and the pin goes through morning, noon, evening and night.',
};

const R = 0.15;
const CY = 0.27;
const DEG = Math.PI / 180;

export async function build(b) {
  const { G } = b;
  const base = b.part('rail', b.root, { label: 'Rail and stand', info: 'A bar that holds the globe and the lamp a fixed distance apart, and a post under the globe.', fixed: true });
  b.add(base, G.rbox(1.4, 0.03, 0.22, 0.01), b.std('#3a3f48', { rough: 0.5, coat: 0.4, name: 'rail' }), { p: [0.3, 0.015, 0] });
  b.add(base, G.cyl(0.012, 0.016, CY - R * 0.92 - 0.03, 12), 'steel', { p: [0, 0.03 + (CY - R * 0.92 - 0.03) / 2, 0] });
  b.add(base, G.cyl(0.02, 0.02, 0.32, 12), 'steel', { p: [0.9, 0.03 + 0.16, 0] });

  const sun = b.part('sun', b.root, { label: 'The Sun (lamp)', info: 'A lamp that stands for the Sun. The real Sun is a ball of hot gas 1.4 million km wide that gives out light in all directions. Only the half of the Earth that faces it is lit at any time.' });
  b.add(sun, G.sphere(0.09, 28, 20), b.std('#ffcf50', { emissive: '#ffb020', rough: 0.5, name: 'sun' }), { p: [0.9, CY + 0.06, 0] });

  const rays = b.part('rays', b.root, { label: 'Sunlight', info: 'Rays of sunlight. The Sun is so far away that its rays reach the Earth almost parallel, and light travels the 150 million km in about 8 minutes.' });
  const arrows = [];
  for (const [y, z] of [[0, 0], [0.09, 0.05], [-0.09, 0.05], [0.05, -0.1], [-0.05, -0.1], [0, 0.12], [0, -0.12]]) {
    arrows.push(G.at(G.cyl(0.004, 0.004, 0.42, 6), { p: [0.52, CY + y, z], r: [0, 0, Math.PI / 2] }));
    arrows.push(G.at(G.cone(0.014, 0.04, 8), { p: [0.3, CY + y, z], r: [0, 0, Math.PI / 2 * 3] }));
  }
  b.add(rays, G.merge(arrows), b.std('#ffe28a', { emissive: '#e8b030', alpha: 0.85, rough: 0.5, name: 'ray' }));

  const tilt = b.group('pivot_tilt', b.root, { p: [0, CY, 0], r: [0, 0, -23.5 * DEG] });
  const spin = b.group('pivot_spin', tilt, {});
  const globe = b.part('globe', spin, { label: 'Globe', info: 'The Earth, 30 cm wide in this model. It turns west to east once every 24 hours. The place facing the Sun has day, and as the globe turns the place carries into the dark side and has night.' });
  const g = G.sphere(R, 112, 56);
  G.paint(g, (x, y, z) => surfaceColour((Math.atan2(x, z) * 180) / Math.PI, (Math.asin(y / R) * 180) / Math.PI));
  b.add(globe, g, b.std('#ffffff', { rough: 0.55, coat: 0.3, name: 'globe' }));

  const pin = b.part('you_are_here', spin, { label: 'You are here', info: 'A pin on your own place. When the pin faces the lamp it is day for you, and at noon the Sun is highest. When it turns away it is evening, then night, and then it comes round to morning again.' });
  const n = dirOf(0, 42 * DEG);
  b.add(pin, G.cyl(0.002, 0.002, 0.04, 6), 'steel', { p: n.map((v) => v * (R + 0.02)), r: orient(n) });
  b.add(pin, G.sphere(0.011, 12, 8), b.std('#d6453d', { rough: 0.4, coat: 0.5, name: 'pin' }), { p: n.map((v) => v * (R + 0.042)) });

  const nightPv = b.moving('night_side', tilt, { at: [0, 0, 0], label: 'Night side', info: 'The half of the globe turned away from the Sun, in shadow. It stays in place while the Earth turns underneath it. It is dark there because the Earth blocks the light, not because the Sun has gone.' });
  b.place(nightPv.pivot, { r: [0, 0, 23.5 * DEG] });
  b.add(nightPv.part, G.hemi(R * 1.015, 48, 16), b.std('#0c1430', { alpha: 0.72, rough: 1, double: true, name: 'night_shade' }), { r: [0, 0, Math.PI / 2] });

  const term = b.part('terminator', b.root, { p: [0, CY, 0], label: 'Dawn and dusk line', info: 'The line between day and night, called the terminator. A place on the Earth that crosses it going into the light has sunrise, and one that crosses it going into the dark has sunset. It is a soft line, not a sharp one, because the air bends the light.' });
  b.add(term, G.torus(R * 1.017, 0.003, 6, 72), b.std('#ff9a40', { emissive: '#d86a10', rough: 0.5, name: 'terminator' }), { r: [0, Math.PI / 2, 0] });

  axisRod(b, tilt, R * 1.45, 'The line the Earth spins on, tilted 23.5 degrees. It always leans the same way in space, so as the Earth goes round the Sun the north pole sometimes leans towards it, with long days, and sometimes away.');
  b.clip('spin', [{ node: spin, rotate: Array.from({ length: 7 }, (_, i) => [(12 * i) / 6, [0, Math.PI * 2 * (i / 6), 0]]) }]);
  b.clip('show_night', [{ node: nightPv.pivot, scale: [[0, [1, 1, 1]], [0.8, [0.001, 0.001, 0.001]]] }]);
}

export const actions = [
  { id: 'spin', label: 'Turn the Earth', description: 'The globe turns once in 12 seconds, standing for one day. The pin goes from morning into noon, evening, night and back to morning.', parts: ['part_globe', 'part_you_are_here'], durationSec: 12, loop: true, reversible: true },
  { id: 'show_night', label: 'Take off the night shade', description: 'Removes the dark shade over the half of the globe that faces away from the Sun, so the whole globe can be seen. Play it backwards to put the shade back.', parts: ['part_night_side', 'part_terminator'], durationSec: 0.8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'sunlight', label: 'Sunlight', description: 'The rays from the lamp brighten and dim, to show light travelling from the Sun to the lit half of the Earth.', parts: ['part_rays', 'part_sun'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_sun' }] },
  SHOW_AXIS('A rod through the poles shows the tilted axis the Earth turns on.'),
];
