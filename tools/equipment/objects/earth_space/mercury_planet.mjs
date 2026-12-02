import { buildPlanet, planetActions, craters, hexRGB, mixc, orient, dirOf } from '../../planets.mjs';
import * as THREE from 'three';

// Mercury at true size, one unit is a thousand kilometres (radius 2.44 units). Surface features are true size.
export const meta = {
  grade: '6-8',
  unit: 1e6,
  description: 'Mercury at true size, on a stand: a grey cratered crust, the Caloris Basin, long cliffs, and inside a thin rocky mantle round an iron core that fills most of the planet. Spin it or cut it open.',
};

const R = 2.4397;

export async function build(b) {
  const { G } = b;
  buildPlanet(b, {
    R, tilt: 0.0005, seed: 21, spinSec: 12,
    axisInfo: 'Mercury\'s axis is almost upright, tilted only 0.03 degrees, so it has no seasons.',
    surface: {
      id: 'crust', label: 'Cratered crust', amp: 0.001, rough: 0.95, name: 'mercury',
      info: 'A thin crust of dark grey rock, about 35 km thick, covered with craters. With almost no air to wear it down, impacts from billions of years ago are still there. Days reach 430 degrees Celsius and nights fall to minus 180.',
      paint: (x, y, z, nz) => { const n = nz(x * 1.6, y * 1.6, z * 1.6) + 0.5 * nz(x * 4, y * 4, z * 4); return mixc(hexRGB('#4a4642'), hexRGB('#756d62'), 0.5 + n * 0.45); },
    },
    layers: [
      { id: 'mantle', label: 'Mantle', r: 0.985, color: '#9a5a3a', rough: 0.7, info: 'A shell of rock only about 400 km thick, thin compared with the Earth\'s mantle. Mercury lost much of its outer rock early on, which is one reason its core is so big.' },
      { id: 'outer_core', label: 'Liquid iron core', r: 0.83, color: '#e07a2a', emissive: '#a04010', rough: 0.5, info: 'A core of iron, about 2,000 km in radius, that is 85 percent of the planet\'s width. Its outer part is liquid, and it makes a weak magnetic field, about one percent of the Earth\'s.' },
      { id: 'inner_core', label: 'Solid inner core', r: 0.45, color: '#ffd070', emissive: '#c08020', rough: 0.4, info: 'A solid ball of iron at the centre, held solid by the pressure on it. Measurements of Mercury\'s wobble tell us how big its core is.' },
    ],
    features: ({ b, G, spin, R }) => {
      const cr = b.part('craters', spin, { label: 'Craters', info: 'Bowls dug by rocks that hit the planet, from a few km wide to hundreds. Bright streaks called rays are thrown-out rock from young craters. Some craters at the poles are always in shadow and hold water ice, even though Mercury is the closest planet to the Sun.' });
      const c = craters(G, R, { n: 46, min: 0.03, spread: 0.09, seed: 2 });
      b.add(cr, c.floors, b.std('#26221f', { rough: 1, name: 'crater_floor' }));
      b.add(cr, c.rims, b.std('#6e655a', { rough: 0.9, name: 'crater_rim' }));
      const cal = b.part('caloris_basin', spin, { label: 'Caloris Basin', info: 'A huge impact basin 1,550 km wide, one of the largest in the Solar System. The hit was so hard that it threw up mountains 2 km high and cracked the ground on the far side of the planet.' });
      const n = dirOf(0.25, 0.35);
      b.add(cal, new THREE.SphereGeometry(R * 1.004, 40, 14, 0, Math.PI * 2, 0, 0.32), b.std('#5e4f3a', { rough: 0.9, name: 'caloris' }), { r: orient(n) });
      b.add(cal, G.at(G.torus(R * Math.sin(0.32), R * 0.012, 6, 36), { r: [Math.PI / 2, 0, 0] }), b.std('#7a6a50', { rough: 0.9, name: 'caloris_rim' }), { p: n.map((v) => v * R * Math.cos(0.32)), r: orient(n) });
      const sc = b.part('scarps', spin, { label: 'Cliffs (scarps)', info: 'Cliffs up to 3 km high and hundreds of km long. They formed as Mercury\'s big iron core cooled and shrank, wrinkling the crust like a drying apple. Mercury has shrunk by about 7 km.' });
      const cliffs = [[-0.9, 0.2, -0.6, 0.45], [-0.5, -0.5, -1.1, -0.3], [2.3, 0.1, 2.1, -0.4]].map(([a, la, c, lc]) => {
        const pts = Array.from({ length: 6 }, (_, i) => { const t = i / 5; return dirOf(a + (c - a) * t, la + (lc - la) * t + Math.sin(t * 6) * 0.04).map((v) => v * R * 1.003); });
        return G.tube(pts, R * 0.01, 24, 5);
      });
      b.add(sc, G.merge(cliffs), b.std('#4d4843', { rough: 0.9, name: 'scarp' }));
    },
  });
}

export const actions = planetActions({
  shell: ['part_crust', 'part_craters', 'part_caloris_basin', 'part_scarps', 'part_mantle', 'part_outer_core'],
  spinParts: ['part_crust', 'part_craters', 'part_caloris_basin', 'part_scarps', 'part_mantle', 'part_outer_core', 'part_inner_core'],
  T: 12,
  spinText: 'Mercury turns once in 59 Earth days, shown here in 12 seconds. It goes round the Sun in 88 days, so it spins exactly three times for every two orbits.',
  cutText: 'Slices the crust, mantle and liquid core in half to show the solid iron ball at the centre.',
  axisText: 'A rod through the poles shows the axis, which is almost exactly upright, so Mercury has no seasons.',
});
