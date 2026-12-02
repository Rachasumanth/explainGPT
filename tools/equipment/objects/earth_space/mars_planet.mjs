import * as THREE from 'three';
import { buildPlanet, planetActions, hexRGB, mixc, orient, dirOf, smooth } from '../../planets.mjs';

// Mars at true size, one unit is a thousand kilometres (radius 3.40 units). Olympus Mons is drawn 5 times taller than it is,
// at true height (22 km) it would be a faint bump.
export const meta = {
  grade: '6-8',
  unit: 1e6,
  description: 'Mars at true size, on a stand: rusty red plains, dark regions, white polar caps, the giant volcano Olympus Mons, the canyon Valles Marineris, a thin atmosphere, and inside a crust, mantle and iron core.',
};

const R = 3.3962;

export async function build(b) {
  const { G } = b;
  buildPlanet(b, {
    R, tilt: 0.44, seed: 41, spinSec: 9,
    axisInfo: 'Mars is tilted 25 degrees, almost the same as the Earth\'s 23.5, so it has seasons too, each twice as long as ours.',
    surface: {
      id: 'surface', label: 'Surface', amp: 0.002, rough: 0.95, name: 'mars',
      info: 'Rock and dust coloured by iron oxide, which is rust, so the planet looks red. The darker areas are bare basalt rock. Dust storms can cover the whole planet. The average temperature is minus 63 degrees Celsius.',
      paint: (x, y, z, nz) => { const n = nz(x * 0.7, y * 0.7, z * 0.7) + 0.4 * nz(x * 2, y * 2, z * 2); const dark = smooth(0.1, 0.5, n); return mixc(mixc(hexRGB('#b0613a'), hexRGB('#c98a55'), 0.5 + n * 0.6), hexRGB('#5e3a2c'), dark * 0.7); },
    },
    layers: [
      { id: 'mantle', label: 'Mantle', r: 0.985, color: '#8a3a22', rough: 0.7, info: 'A layer of rock about 1,500 km deep. It is thicker and stiffer than the Earth\'s and does not move in plates. A hot plume under Tharsis pushed up the volcanoes.' },
      { id: 'core', label: 'Core', r: 0.54, color: '#e8a040', emissive: '#a05a10', rough: 0.5, info: 'A core of iron, nickel and sulfur about 1,800 km in radius, which is partly or wholly liquid. It has stopped making a magnetic field, so the solar wind has stripped away much of the air.' },
    ],
    atmosphere: { id: 'atmosphere', label: 'Thin atmosphere', scale: 1.012, color: '#d8a888', alpha: 0.14, info: 'A thin air, 95 percent carbon dioxide, with less than one percent of the Earth\'s pressure. It is too thin to breathe or to keep water liquid. It makes pink skies and sometimes whirling dust devils and big dust storms.' },
    features: ({ b, G, spin, R }) => {
      const caps = b.part('polar_caps', spin, { label: 'Polar caps', info: 'White caps of water ice with a thin coat of frozen carbon dioxide, dry ice. The south cap is the smaller. They grow in each winter and shrink in each summer, which can be seen from Earth with a small telescope.' });
      for (const s of [1, -1]) b.add(caps, new THREE.SphereGeometry(R * 1.004, 32, 6, 0, Math.PI * 2, 0, 0.3), b.std('#c6ccd0', { rough: 0.5, name: 'ice_cap' }), { r: [s > 0 ? 0 : Math.PI, 0, 0] });
      const om = b.part('olympus_mons', spin, { label: 'Olympus Mons', info: 'The biggest known volcano in the Solar System: 600 km wide and 22 km high, about three times the height of Mount Everest. It is a shield volcano like those of Hawaii. Mars\'s low gravity and a crust that did not move let it grow so big.' });
      const prof = G.profile([[0, 0.11], [0.06, 0.11], [0.15, 0.1], [0.24, 0.06], [0.3, 0.018], [0.33, 0]], { seg: 32, smooth: 3 });
      const n = dirOf(-0.35, 0.33);
      b.add(om, G.at(prof, { p: n.map((v) => v * R), r: orient(n) }), b.std('#9a5a3c', { rough: 0.9, name: 'olympus' }));
      const vm = b.part('valles_marineris', spin, { label: 'Valles Marineris', info: 'A canyon system 4,000 km long, as long as the United States is wide, up to 200 km wide and 7 km deep. The Grand Canyon would fit inside one side branch. It is a crack that opened as the Tharsis bulge rose beside it.' });
      const pts = Array.from({ length: 10 }, (_, i) => dirOf(0.25 + i * 0.1, -0.12 + Math.sin(i * 0.5) * 0.03).map((v) => v * R * 1.0005));
      b.add(vm, G.sweep(pts, (t) => R * 0.022 * (0.4 + Math.sin(t * Math.PI)), { seg: 30, radial: 6 }), b.std('#3e2420', { rough: 0.95, name: 'canyon' }));
      const tv = b.part('tharsis_volcanoes', spin, { label: 'Tharsis volcanoes', info: 'Three more big volcanoes in a row, Arsia Mons, Pavonis Mons and Ascraeus Mons, each over 15 km high, on the Tharsis bulge. Mars\'s volcanoes are extinct or asleep, but some lava flows are young.' });
      const small = G.profile([[0, 0.07], [0.05, 0.07], [0.12, 0.05], [0.2, 0.014], [0.22, 0]], { seg: 24, smooth: 3 });
      b.add(tv, G.merge([[-0.4, 0.15], [-0.45, 0.02], [-0.5, -0.1]].map(([lo, la]) => { const nn = dirOf(lo - 0.15, la); return G.at(small.clone(), { p: nn.map((v) => v * R), r: orient(nn) }); })), b.std('#9a5a3c', { rough: 0.9, name: 'tharsis' }));
    },
  });
}

export const actions = planetActions({
  shell: ['part_surface', 'part_polar_caps', 'part_olympus_mons', 'part_valles_marineris', 'part_tharsis_volcanoes', 'part_atmosphere', 'part_mantle'],
  spinParts: ['part_surface', 'part_polar_caps', 'part_olympus_mons', 'part_valles_marineris', 'part_tharsis_volcanoes', 'part_mantle', 'part_core'],
  spinText: 'Mars turns once in 24 hours 37 minutes, shown here in 9 seconds, so a day on Mars is almost the same length as ours.',
  cutText: 'Slices the crust, atmosphere and mantle in half to show the iron core.',
  axisText: 'A rod through the poles shows the axis, tilted 25 degrees, which gives Mars its seasons.',
});
