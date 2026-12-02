import { buildPlanet, planetActions, hexRGB, mixc, bandColor, ringDisc } from '../../planets.mjs';

// Uranus at true size, one unit is a thousand kilometres (equatorial radius 25.6 units). The rings are at their true radii,
// but are drawn about ten times wider than they are, a real ring is only a few km to 100 km across.
export const meta = {
  grade: '6-8',
  unit: 1e6,
  description: 'Uranus at true size, on a stand: a pale blue-green planet tipped on its side, with a faint haze, thin dark rings, and inside a hot slushy mantle of water, ammonia and methane round a small rocky core. Spin it, open it, show its tilted axis.',
};

const R = 25.559;
const FLAT = 0.977;

export async function build(b) {
  const { G } = b;
  const stops = [[-1, hexRGB('#6aaab4')], [-0.5, hexRGB('#74b4bc')], [0, hexRGB('#7cbcc2')], [0.5, hexRGB('#74b4bc')], [1, hexRGB('#92c8cc')]];
  buildPlanet(b, {
    R, flat: FLAT, rod: 27, tilt: 1.707, yaw: -0.75, tiltX: 0, seed: 71, spinSec: 9, spinDir: -1,
    axisInfo: 'Uranus is tipped over 98 degrees, so it rolls round the Sun on its side. Each pole gets 42 years of sunlight, then 42 years of dark. A big collision long ago may have knocked it over.',
    surface: {
      id: 'cloud_tops', label: 'Cloud tops', amp: 0, rough: 0.65, coat: 0.08, name: 'uranus',
      info: 'The top of the clouds, a calm, pale blue-green with only faint bands. Methane gas above the clouds takes in red light and lets blue and green through, which gives the colour. The temperature of about minus 224 degrees Celsius is the lowest of any planet.',
      paint: (x, y, z, nz) => mixc(bandColor(stops, y / (R * FLAT)), hexRGB('#9ccfd0'), 0.15 + nz(0.3, y * 0.5, 0.3) * 0.1),
    },
    layers: [
      { id: 'icy_mantle', label: 'Icy mantle', r: 0.8, color: '#3f86b8', rough: 0.2, coat: 0.6, info: 'A hot, dense fluid of water, ammonia and methane, called ice because of what it is made of, not because it is cold. It is more than 10,000 km deep and makes up most of Uranus. Pressure may squeeze carbon into diamonds and make a rain of them.' },
      { id: 'core', label: 'Rocky core', r: 0.2, color: '#b0623a', emissive: '#803010', rough: 0.5, info: 'A small core of rock and iron, about half the mass of the Earth, at around 5,000 degrees Celsius. Uranus gives out almost no heat from inside, unlike the other giants, and no one knows why.' },
    ],
    atmosphere: { id: 'haze', label: 'Hydrogen, helium and methane haze', scale: 1.01, color: '#bfeeee', alpha: 0.14, info: 'The upper air is 83 percent hydrogen and 15 percent helium, with 2 percent methane. A haze of methane ice hangs over the sunlit pole and makes it brighter than the equator.' },
    features: ({ b, G, tilt }) => {
      const rings = b.moving('rings', tilt, { at: [0, 0, 0], label: 'Rings', info: 'Thirteen narrow, dark rings made of rocks and dust, found in 1977 when they dimmed a star as Uranus went by. The brightest is the epsilon ring, 51,150 km from the centre. Unlike Saturn\'s, they are as dark as coal. Here they are drawn wider than they are.' });
      const radii = [[41.84, 0.3], [42.24, 0.3], [42.57, 0.3], [44.72, 0.3], [45.66, 0.3], [47.18, 0.3], [47.63, 0.3], [48.3, 0.3], [50.02, 0.3], [51.15, 0.7]];
      radii.forEach(([r, w], i) => b.add(rings.part, ringDisc(G, r, r + w, (rr, a) => mixc(hexRGB('#5c5a58'), hexRGB('#7a7770'), 0.5 + 0.5 * Math.sin(a * 6 + i)), { nu: 72, nv: 1 }), b.std('#ffffff', { rough: 0.8, alpha: 0.9, double: true, name: 'ring' })));
      b.clip('rings_turn', [{ node: rings.pivot, rotate: [0, 1, 2, 3, 4].map((i) => [i * 2, [0, -i * Math.PI / 2, 0]]) }]);
    },
  });
}

export const actions = planetActions({
  shell: ['part_cloud_tops', 'part_haze', 'part_icy_mantle'],
  spinParts: ['part_cloud_tops', 'part_icy_mantle', 'part_core'],
  T: 9,
  spinText: 'Uranus turns once in 17 hours 14 minutes, backwards, shown here in 9 seconds. Because the axis lies on its side, it spins like a rolling ball, not like a top.',
  cutText: 'Slices the haze, clouds and icy mantle in half to show the small rocky core.',
  axisText: 'A rod through the poles shows the axis, tipped 98 degrees, so it lies almost along the orbit.',
  extra: [
    { id: 'rings_turn', label: 'Rings turn', description: 'The rings circle the planet over the equator, which stands up like a wheel because of the tilt of the planet.', parts: ['part_rings'], durationSec: 8, loop: true, reversible: true },
  ],
});
