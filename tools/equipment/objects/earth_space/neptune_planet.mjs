import { buildPlanet, planetActions, hexRGB, mixc, bandColor, ringDisc, spotPatch, smooth } from '../../planets.mjs';

// Neptune at true size, one unit is a thousand kilometres (equatorial radius 24.8 units). The rings are at their true radii
// but drawn about ten times wider than they are. The Great Dark Spot is drawn where Voyager 2 saw it in 1989, it has since gone.
export const meta = {
  grade: '6-8',
  unit: 1e6,
  description: 'Neptune at true size, on a stand: a deep blue planet with a Great Dark Spot and bright white cloud streaks, faint rings with arcs, and inside a hot icy mantle round a small rocky core. It has the fastest winds in the Solar System.',
};

const R = 24.764;
const FLAT = 0.983;
const DEG = Math.PI / 180;

export async function build(b) {
  const { G } = b;
  const stops = [[-1, hexRGB('#2c4aa0')], [-0.6, hexRGB('#3358b8')], [-0.2, hexRGB('#2a4cb0')], [0.2, hexRGB('#3a62c4')], [0.6, hexRGB('#3358b8')], [1, hexRGB('#3a5cb8')]];
  buildPlanet(b, {
    R, flat: FLAT, tilt: 0.42, tiltX: 0.12, seed: 81, spinSec: 8,
    axisInfo: 'Neptune is tilted 28 degrees, nearly the same as the Earth, so it has seasons, each more than 40 years long.',
    surface: {
      id: 'cloud_tops', label: 'Cloud tops', amp: 0, rough: 0.65, coat: 0.08, name: 'neptune',
      info: 'The top of the clouds, a rich blue. Methane takes in red light, as on Uranus, and some other unknown substance makes the blue deeper. It has the fastest winds of any planet, up to 2,100 km/h, and the storms are driven by heat from inside.',
      paint: (x, y, z, nz) => mixc(bandColor(stops, y / (R * FLAT)), hexRGB('#4f7ad8'), 0.5 + nz(x * 0.08, y * 0.3, z * 0.08) * 0.5 - 0.2),
    },
    layers: [
      { id: 'icy_mantle', label: 'Icy mantle', r: 0.8, color: '#2f5fa8', rough: 0.2, coat: 0.6, info: 'A hot, dense fluid of water, ammonia and methane, thousands of km deep. It is called ice because of what it is made of. Pressure inside may break methane into carbon, which falls as diamond rain.' },
      { id: 'core', label: 'Rocky core', r: 0.2, color: '#b0623a', emissive: '#803010', rough: 0.5, info: 'A small core of rock and iron about the mass of the Earth, hotter than 5,000 degrees Celsius. Neptune gives out 2.6 times as much heat as it gets from the faint Sun, so there must be a source inside.' },
    ],
    atmosphere: { id: 'haze', label: 'Hydrogen, helium and methane haze', scale: 1.01, color: '#7aa6ff', alpha: 0.12, info: 'The air is hydrogen and helium with a little methane. High clouds of methane ice float above the main deck and are lit by the Sun, so they look white against the blue.' },
    features: ({ b, G, spin, tilt, R, flat }) => {
      const gds = b.part('great_dark_spot', spin, { label: 'Great Dark Spot', info: 'A storm as wide as the Earth, 13,000 km by 6,600 km, seen by Voyager 2 in 1989. It was a high-pressure system, the opposite of Jupiter\'s spot. The Hubble telescope found in 1994 that it had gone, and others have since appeared and disappeared, which shows storms here do not last.' });
      b.add(gds, spotPatch(G, R, flat, 0.0, -22 * DEG, 6.5, 3.3, (rho) => (rho > 0.9 ? hexRGB('#2a3f90') : mixc(hexRGB('#10246a'), hexRGB('#1c3382'), rho))), b.std('#ffffff', { rough: 0.45, coat: 0.3, double: true, name: 'dark_spot' }));
      const ci = b.part('cirrus_clouds', spin, { label: 'White cirrus clouds', info: 'Bright streaks of methane ice crystals, high in the air above the main cloud deck, like cirrus clouds on Earth. The one called Scooter races round the planet faster than the others. They look brighter next to the dark spot.' });
      for (const [lo, la, a, c] of [[0.35, -20, 5, 0.9], [0.5, -16, 3.5, 0.6], [-0.7, -42, 5.5, 0.8], [-0.2, 30, 4.5, 0.7], [1.0, -30, 3, 0.6], [2.2, -40, 4.5, 0.7], [-2.0, 20, 4, 0.7]]) b.add(ci, spotPatch(G, R, flat, lo, la * DEG, a, c, (rho) => mixc(hexRGB('#dbe6f4'), hexRGB('#9ab4e0'), smooth(0.4, 1, rho)), { lift: 1.006, nu: 20, nv: 3 }), b.std('#ffffff', { rough: 0.7, double: true, name: 'cirrus' }));

      const rings = b.moving('rings', tilt, { at: [0, 0, 0], label: 'Rings', info: 'Five faint rings of dark dust, named for the astronomers who found Neptune: Galle at 41,000 km, Le Verrier at 53,200 km and Adams at 62,900 km. The outer Adams ring has bright clumps called arcs that stay put, held in place by the moon Galatea. Here they are drawn wider than they are.' });
      b.add(rings.part, ringDisc(G, 40.9, 42.0, () => hexRGB('#5c6270'), { nu: 72, nv: 1 }), b.std('#ffffff', { rough: 0.8, alpha: 0.3, double: true, name: 'ring_faint' }));
      b.add(rings.part, ringDisc(G, 53.2, 54.1, () => hexRGB('#666c78'), { nu: 72, nv: 1 }), b.std('#ffffff', { rough: 0.8, alpha: 0.45, double: true, name: 'ring_faint' }));
      b.add(rings.part, ringDisc(G, 62.9, 63.9, (r, a) => hexRGB(Math.cos(a - 1.2) > 0.82 ? '#b0b4c0' : '#60666f'), { nu: 96, nv: 1 }), b.std('#ffffff', { rough: 0.8, alpha: 0.8, double: true, name: 'ring_adams' }));
      b.clip('rings_turn', [{ node: rings.pivot, rotate: [0, 1, 2, 3, 4].map((i) => [i * 2, [0, i * Math.PI / 2, 0]]) }]);
    },
  });
}

export const actions = planetActions({
  shell: ['part_cloud_tops', 'part_great_dark_spot', 'part_cirrus_clouds', 'part_haze', 'part_icy_mantle'],
  spinParts: ['part_cloud_tops', 'part_great_dark_spot', 'part_cirrus_clouds', 'part_icy_mantle', 'part_core'],
  T: 8,
  spinText: 'Neptune turns once in 16 hours 6 minutes, shown here in 8 seconds. The storm streaks go round with it, while the winds make them drift against the spin.',
  cutText: 'Slices the haze, clouds and icy mantle in half to show the small rocky core.',
  axisText: 'A rod through the poles shows the axis, tilted 28 degrees, like the Earth\'s.',
  extra: [
    { id: 'rings_turn', label: 'Rings turn', description: 'The rings circle the planet, with the bright arcs of the outer ring held in place by the moon Galatea.', parts: ['part_rings'], durationSec: 8, loop: true, reversible: true },
  ],
});
