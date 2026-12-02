import { surfaceColour } from '../../geo-data.mjs';
import { orient, dirOf } from '../../planets.mjs';

// The Earth, Moon and Sun, in metres. Schematic: the Earth is 20 cm wide, the Moon 6 cm at 45 cm (really 3.7 times narrower than
// the Earth and 30 Earth widths away) and the Sun a 16 cm lamp. The ocean bulges are exaggerated, the real ones are about 1 m high.
export const meta = {
  grade: '6-8',
  description: 'The Earth with a bulge of ocean towards the Moon and another on the far side, the Moon on an orbit ring, and a lamp for the Sun. Turn the Earth under the bulges to see two high tides a day, and move the Moon to line it up with the Sun.',
};

const R = 0.1;
const CY = 0.2;
const MR = 0.45;

export async function build(b) {
  const { G } = b;
  const base = b.part('stand', b.root, { label: 'Stand', info: 'A rail with a post under the Earth, and a post for the lamp.', fixed: true });
  b.add(base, G.rbox(1.8, 0.03, 0.3, 0.01), b.std('#3a3f48', { rough: 0.5, coat: 0.4, name: 'rail' }), { p: [0, 0.015, 0] });
  b.add(base, G.cyl(0.012, 0.016, CY - R - 0.03, 12), 'steel', { p: [0, 0.03 + (CY - R - 0.03) / 2, 0] });
  b.add(base, G.cyl(0.02, 0.02, CY - 0.03 + 0.04, 12), 'steel', { p: [-0.78, 0.03 + (CY + 0.01) / 2, 0] });

  const sun = b.part('sun', b.root, { label: 'The Sun', info: 'A lamp for the Sun. The Sun pulls on the oceans too, but about half as hard as the Moon does, because it is so much farther away. Its tide adds to the Moon\'s or works against it.' });
  b.add(sun, G.sphere(0.08, 28, 20), b.std('#ffcf50', { emissive: '#ffb020', rough: 0.5, name: 'sun' }), { p: [-0.78, CY + 0.06, 0] });

  const earth = b.group('pivot_earth', b.root, { p: [0, CY, 0] });
  const land = b.part('earth', earth, { label: 'Earth', info: 'The solid Earth, which turns once a day. The Moon\'s pull is felt by the water and by the land, but the water can flow, so it piles up.' });
  const g = G.sphere(R, 96, 48);
  G.paint(g, (x, y, z) => surfaceColour((Math.atan2(x, z) * 180) / Math.PI, (Math.asin(y / R) * 180) / Math.PI));
  b.add(land, g, b.std('#ffffff', { rough: 0.55, coat: 0.3, name: 'globe' }));
  const pin = b.part('observer', earth, { label: 'Observer at the coast', info: 'A pin on a coast. As the Earth turns the pin goes through the two bulges every day, so the sea there rises and falls twice. The two high tides are about 12 hours 25 minutes apart.' });
  const n = dirOf(Math.PI / 2, 0.15);
  b.add(pin, G.cyl(0.002, 0.002, 0.03, 6), 'steel', { p: n.map((v) => v * (R + 0.015)), r: orient(n) });
  b.add(pin, G.sphere(0.009, 12, 8), b.std('#d6453d', { rough: 0.4, coat: 0.5, name: 'pin' }), { p: n.map((v) => v * (R + 0.032)) });

  const orbit = b.group('pivot_orbit', b.root, { p: [0, CY, 0] });
  const ocean = b.part('ocean_bulges', orbit, { label: 'Ocean bulges', info: 'The Moon pulls hardest on the water facing it, and least on the water on the far side. So the ocean stretches into a lemon shape: one bulge towards the Moon and one on the other side. Each bulge is a high tide, and the places in between have low tide. Shown much taller than in life.' });
  b.add(ocean, G.sphere(R * 1.02, 48, 32), b.std('#2f78d0', { alpha: 0.5, rough: 0.1, coat: 0.5, double: true, name: 'ocean' }), { s: [1.2, 0.95, 0.95] });

  const moon = b.part('moon', orbit, { label: 'Moon', info: 'The Moon goes round the Earth once in 27 days and its gravity pulls on the sea. As the Moon goes on round, the Earth must turn 50 minutes more each day to catch up with it, which is why the tides come about 50 minutes later every day.' });
  b.add(moon, G.sphere(0.03, 28, 20), b.std('#a8a49c', { rough: 0.95, name: 'moon' }), { p: [MR, 0, 0] });
  b.add(moon, G.at(G.torus(0.008, 0.002, 5, 14), { r: [Math.PI / 2, 0, 0] }), b.std('#6a665e', { rough: 1, name: 'crater' }), { p: [MR - 0.012, 0.012, 0.026], r: [0.4, 0, 0] });

  const pull = b.part('moon_pull', orbit, { label: 'Moon\'s pull', info: 'Arrows for the pull of the Moon\'s gravity. It is strongest on the near side, weaker at the centre and weakest on the far side, since gravity gets weaker with distance. The difference between them is what stretches the ocean.' });
  const arrows = [];
  const arrow = (x, y, z, len) => { arrows.push(G.at(G.cyl(0.003, 0.003, len, 6), { p: [x + len / 2, y, z], r: [0, 0, Math.PI / 2] })); arrows.push(G.at(G.cone(0.01, 0.02, 8), { p: [x + len + 0.01, y, z], r: [0, 0, -Math.PI / 2] })); };
  for (const [y, z] of [[0, 0], [0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]]) arrow(R * 1.35, y, z, 0.13);
  for (const [y, z] of [[0, 0], [0.04, 0], [-0.04, 0]]) arrow(-R * 1.35 - 0.1, y, z, 0.1);
  b.add(pull, G.merge(arrows), b.std('#f2cf2e', { emissive: '#c89a10', rough: 0.5, name: 'pull' }));

  const ring = b.part('orbit_path', b.root, { p: [0, CY, 0], label: 'Moon\'s orbit', info: 'The path of the Moon round the Earth, seen from above, shown in a circle. It really is slightly oval, and tipped 5 degrees from the Earth\'s own path round the Sun.' });
  b.add(ring, G.torus(MR, 0.0015, 6, 96), b.std('#7a869a', { rough: 0.6, name: 'orbit' }), { r: [Math.PI / 2, 0, 0] });

  b.clip('earth_turns', [{ node: earth, rotate: Array.from({ length: 7 }, (_, i) => [(12 * i) / 6, [0, Math.PI * 2 * (i / 6), 0]]) }]);
  b.clip('moon_orbits', [{ node: orbit, rotate: Array.from({ length: 9 }, (_, i) => [(16 * i) / 8, [0, -Math.PI * 2 * (i / 8), 0]]) }]);
}

const shell = ['part_ocean_bulges'];
export const actions = [
  { id: 'earth_turns', label: 'Earth turns', description: 'The Earth spins once in 12 seconds, a day, under the two ocean bulges. The pin passes through two high tides and two low tides.', parts: ['part_earth', 'part_observer'], durationSec: 12, loop: true, reversible: true },
  { id: 'moon_orbits', label: 'Moon goes round', description: 'The Moon goes once round the Earth and the ocean bulges follow it. When it lines up with the Sun, at new and full Moon, the tides are the biggest, called spring tides. At the quarters they work against each other, giving the smallest, neap tides.', parts: ['part_moon', 'part_ocean_bulges', 'part_moon_pull'], durationSec: 16, loop: true, reversible: true },
  { id: 'cutaway', label: 'Open the ocean', description: 'Cuts the layer of ocean in half, to show the shape of the solid Earth inside it.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
