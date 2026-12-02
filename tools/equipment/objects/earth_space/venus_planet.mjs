import * as THREE from 'three';
import { buildPlanet, planetActions, hexRGB, mixc, orient, dirOf, smooth } from '../../planets.mjs';

// Venus at true size, one unit is a thousand kilometres (radius 6.05 units). The volcano heights are drawn 8 times too tall,
// at true height they would be thinner than the paint on a globe.
export const meta = {
  grade: '6-8',
  unit: 1e6,
  description: 'Venus at true size, on a stand: a thick yellow cloud layer, the volcanic plains and highlands under it, big volcanoes, and inside a mantle and a metal core. The clouds race round faster than the planet turns, and the planet spins backwards.',
};

const R = 6.0518;

export async function build(b) {
  const { G } = b;
  buildPlanet(b, {
    R, tilt: Math.PI - 0.046, seed: 31, spinSec: 24, spinDir: 1,
    axisInfo: 'Venus is tipped over 177 degrees, which means it spins backwards: the Sun rises in the west there.',
    surface: {
      id: 'surface', label: 'Rocky surface', amp: 0.003, rough: 0.85, name: 'venus',
      info: 'Bare volcanic rock under the clouds, mostly flat plains of old lava, orange-brown in the light that gets through. It is 465 degrees Celsius, hot enough to melt lead, and the air presses 90 times harder than on Earth. Radar from orbit mapped it.',
      paint: (x, y, z, nz) => { const n = nz(x * 0.45, y * 0.45, z * 0.45); const hi = smooth(0.25, 0.5, n); return mixc(mixc(hexRGB('#8a5530'), hexRGB('#a8703c'), 0.5 + n), hexRGB('#c49660'), hi); },
    },
    layers: [
      { id: 'mantle', label: 'Mantle', r: 0.99, color: '#b0502a', rough: 0.7, info: 'A thick layer of hot rock about 2,800 km deep, probably about the same make-up as the Earth\'s mantle. Venus has no moving plates like the Earth. Heat escapes through volcanoes and by resurfacing the whole planet from time to time.' },
      { id: 'core', label: 'Core', r: 0.5, color: '#ffb03a', emissive: '#b86010', rough: 0.45, info: 'An iron and nickel core about 3,000 km in radius, similar in size to the Earth\'s. It does not make a magnetic field, perhaps because Venus turns so slowly, or because the core is not cooling in the right way.' },
    ],
    atmosphere: {
      id: 'clouds', label: 'Cloud layer', scale: 1.025, alpha: 0.78, spin: true,
      info: 'A thick, unbroken layer of clouds of sulfuric acid, 45 to 70 km up. It hides the surface and traps heat, so Venus is hotter than Mercury, though twice as far from the Sun. The cloud tops circle the planet in 4 days, while the ground below takes 243.',
      paint: (x, y, z, nz) => { const n = nz(x * 0.35 + y * 0.1, y * 0.9, z * 0.35); return mixc(hexRGB('#c9ab62'), hexRGB('#e6d9a8'), 0.5 + n * 0.7); },
    },
    spinExtra: (atm) => [{ node: atm.pivot, rotate: Array.from({ length: 7 }, (_, i) => [(24 * i) / 6, [0, 4 * Math.PI * 2 * (i / 6), 0]]) }],
    features: ({ b, G, spin, R }) => {
      const hl = b.part('highland', spin, { label: 'Highlands', info: 'Two raised regions like continents: Ishtar Terra in the north, about the size of Australia, and Aphrodite Terra on the equator. Ishtar has Maxwell Montes, the tallest mountain on Venus, 11 km high.' });
      for (const [lon, lat, ang] of [[0.9, 1.1, 0.34], [-0.4, 0.05, 0.4]]) {
        b.add(hl, new THREE.SphereGeometry(R * 1.005, 28, 8, 0, Math.PI * 2, 0, ang), b.std('#9a7040', { rough: 0.9, name: 'highland' }), { r: orient(dirOf(lon, lat)) });
      }
      const vo = b.part('volcanoes', spin, { label: 'Volcanoes', info: 'Venus has more volcanoes than any other planet in the Solar System, over 1,600 big ones and perhaps a million small ones. Most are wide, flat shields like those of Hawaii. Some may still erupt, and lightning seems to flash in their plumes.' });
      const cone = G.profile([[0, 0.045], [0.15, 0.042], [0.32, 0.024], [0.45, 0.008], [0.5, 0]].map(([r, y]) => [r, y]), { seg: 24, smooth: 3 });
      const cones = [[0.35, 0.4], [0.2, -0.25], [-0.9, 0.2], [-0.6, -0.1], [1.5, 0.15], [-0.15, 0.55]].map(([lon, lat], i) => { const n = dirOf(lon, lat); return G.at(G.at(cone.clone(), { s: [1, 1, 1] }), { p: n.map((v) => v * R * 1.003), r: orient(n), s: 0.7 + (i % 3) * 0.25 }); });
      b.add(vo, G.merge(cones), b.std('#5a3622', { rough: 0.9, name: 'volcano' }));
    },
  });
  b.clip('clouds_race', [{ node: b.root.listChildren().find((n) => n.getName() === 'pivot_tilt').listChildren().find((n) => n.getName() === 'pivot_haze'), rotate: Array.from({ length: 7 }, (_, i) => [i, [0, 2 * Math.PI * (i / 6), 0]]) }]);
}

export const actions = planetActions({
  shell: ['part_surface', 'part_highland', 'part_volcanoes', 'part_clouds', 'part_mantle'],
  spinParts: ['part_surface', 'part_highland', 'part_volcanoes', 'part_mantle', 'part_core', 'part_clouds'],
  T: 24,
  spinText: 'The planet turns once in 243 Earth days, backwards compared with most planets, shown here in 24 seconds. The clouds go round 60 times faster, drawn here as 4 turns.',
  cutText: 'Slices the clouds, surface and mantle in half to show the core.',
  axisText: 'A rod through the poles shows the axis, tipped over by 177 degrees, so Venus turns backwards.',
  extra: [
    { id: 'clouds_race', label: 'Clouds race round', description: 'Only the cloud layer turns, four times while the planet barely moves. Strong winds of 360 km/h at the cloud tops carry the clouds round the planet in four Earth days.', parts: ['part_clouds'], durationSec: 6, loop: true, reversible: true },
  ],
});
