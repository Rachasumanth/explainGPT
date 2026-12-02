import { buildPlanet, planetActions, hexRGB, mixc, smooth, spotPatch } from '../../planets.mjs';

// Jupiter at true size, one unit is a thousand kilometres (equatorial radius 71.5 units). It is flattened at the poles by
// 6.5 percent because it turns so fast. The bands and spots are in their true places and sizes.
export const meta = {
  grade: '6-8',
  unit: 1e6,
  description: 'Jupiter at true size, on a stand: dark belts and light zones that can slide past each other, the Great Red Spot and smaller ovals, a thin haze, and inside a layer of hydrogen gas, a layer of liquid metallic hydrogen and a heavy core.',
};

const R = 71.492;
const FLAT = 0.935;
// Belts in degrees of latitude, south to north.
const BELTS = [[-60, -49], [-41, -33], [-29, -17], [7, 18], [22, 29], [33, 39], [50, 60]];
const DEG = Math.PI / 180;
const beltW = (s) => { const l = Math.asin(Math.max(-1, Math.min(1, s))) / DEG; let w = 0; for (const [a, c] of BELTS) w = Math.max(w, smooth(a - 0.6, a + 0.6, l) * (1 - smooth(c - 0.6, c + 0.6, l))); return w; };

export async function build(b) {
  const { G } = b;
  buildPlanet(b, {
    R, flat: FLAT, tilt: 0.054, seed: 51, spinSec: 6,
    axisInfo: 'Jupiter is tilted only 3 degrees, so it has almost no seasons.',
    surface: {
      id: 'cloud_tops', label: 'Cloud tops', amp: 0, rough: 0.55, coat: 0.2, name: 'jupiter',
      info: 'The top of the clouds, which is all we can see: Jupiter has no solid surface. The clouds are ice crystals of ammonia, with a layer of ammonium hydrosulfide and water clouds far below. Colours come from small amounts of sulfur and phosphorus compounds.',
      paint: (x, y, z, nz) => {
        const w = beltW(y / (R * FLAT));
        const streak = nz(0.3, y * 0.7, 0.3) * 0.5 + nz(x * 0.07, y * 0.45, z * 0.07) * 0.5;
        const zone = mixc(hexRGB('#d9c4a0'), hexRGB('#ece0c6'), 0.5 + streak * 0.5);
        const belt = mixc(hexRGB('#7a4426'), hexRGB('#a86a3e'), 0.5 + streak * 0.6);
        return mixc(zone, belt, w);
      },
    },
    bands: {
      isBelt: (s) => beltW(s) > 0.5,
      amp: 0.2,
      belt: { id: 'belts', label: 'Dark belts', info: 'The brown bands. Gas sinks in them, which makes them thinner and lower, so we look deeper into the warmer, darker cloud. Winds blow east in some belts and west in others, at up to 500 km/h.' },
      zone: { id: 'zones', label: 'Light zones', info: 'The pale bands. Gas rises in them, and the high ammonia ice clouds are white. Belts and zones lie side by side and the wind runs in opposite directions on each side of the edge, which makes swirls and storms where they meet.' },
    },
    layers: [
      { id: 'molecular_hydrogen', label: 'Hydrogen and helium gas', r: 0.96, color: '#b88a5a', rough: 0.7, info: 'Most of Jupiter is hydrogen, with some helium. Near the top it is a gas, but the pressure rises so quickly with depth that it turns to a dense fluid after about 15,000 km. There is no sudden boundary.' },
      { id: 'metallic_hydrogen', label: 'Liquid metallic hydrogen', r: 0.8, color: '#8da0c0', rough: 0.25, coat: 0.5, info: 'Deeper than about 15,000 km the pressure is a million times that of the air at sea level, and hydrogen is squeezed until it conducts electricity like a metal. Currents in this layer make Jupiter\'s magnetic field, the strongest of any planet.' },
      { id: 'core', label: 'Core', r: 0.2, color: '#b0623a', emissive: '#803010', rough: 0.5, info: 'Probably a fuzzy mix of rock, ice and metal, maybe 10 to 20 times the mass of the Earth, hotter than the Sun\'s surface at 20,000 degrees Celsius. Its size is not certain: the Juno probe found it is not a sharp ball but is mixed into the layer above.' },
    ],
    atmosphere: { id: 'haze', label: 'High haze', scale: 1.008, color: '#e8d4b0', alpha: 0.1, info: 'A thin haze of tiny particles above the clouds. In the poles, near the aurora, the haze is dark with soot made by sunlight and charged particles.' },
    features: ({ b, G, spin, R, flat }) => {
      const grs = b.part('great_red_spot', spin, { label: 'Great Red Spot', info: 'A storm bigger than the Earth, 16,000 km by 12,000 km, that has raged for at least 190 years, and maybe 350. It is a high-pressure whirl turning anticlockwise, with winds of 430 km/h. It has been shrinking for decades. Its red colour probably comes from sulfur compounds lifted from below.' });
      b.add(grs, spotPatch(G, R, flat, 0.0, -22 * DEG, 8, 6, (rho) => (rho > 0.9 ? hexRGB('#e0c8a8') : mixc(hexRGB('#d88a64'), hexRGB('#a8402a'), rho * 1.2))), b.std('#ffffff', { rough: 0.5, coat: 0.3, double: true, name: 'spot' }));
      const ov = b.part('white_ovals', spin, { label: 'White ovals', info: 'Smaller storms in the same way as the Great Red Spot. Oval BA, called the Little Red Spot, formed in 2000 when three white ovals merged, and its colour turned red in 2006. Storms last for years on Jupiter because there is no ground to slow them.' });
      for (const [lo, la, a, c] of [[0.9, -33, 3, 2.2], [-0.8, -33, 2.4, 1.8], [1.5, 40, 1.8, 1.2], [-1.6, 41, 1.6, 1.1]]) b.add(ov, spotPatch(G, R, flat, lo, la * DEG, a, c, (rho) => hexRGB(rho < 0.85 ? '#e8dcc4' : '#c8b090')), b.std('#ffffff', { rough: 0.5, double: true, name: 'oval' }));
    },
  });
}

export const actions = planetActions({
  shell: ['part_belts', 'part_zones', 'part_great_red_spot', 'part_white_ovals', 'part_haze', 'part_molecular_hydrogen', 'part_metallic_hydrogen'],
  spinParts: ['part_belts', 'part_zones', 'part_great_red_spot', 'part_white_ovals', 'part_molecular_hydrogen', 'part_metallic_hydrogen', 'part_core'],
  T: 6,
  spinText: 'Jupiter turns once in 9 hours 56 minutes, the fastest of any planet, shown here in 6 seconds. The spin flattens the poles and stretches the clouds into bands.',
  cutText: 'Slices through the haze, clouds and hydrogen layers to show the heavy core.',
  axisText: 'A rod through the poles shows the axis, tilted only 3 degrees.',
  extra: [
    { id: 'bands_flow', label: 'Belts and zones slide', description: 'Belts and zones move against each other, as the winds do on Jupiter, where the clouds on each side of an edge blow in opposite directions.', parts: ['part_belts', 'part_zones'], durationSec: 6, loop: true, reversible: true },
  ],
});
