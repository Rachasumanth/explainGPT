import { buildPlanet, planetActions, hexRGB, mixc, smooth, bandColor, ringDisc, spotPatch } from '../../planets.mjs';

// Saturn at true size, one unit is a thousand kilometres (equatorial radius 60.3 units). The rings are at their true radii but
// have no thickness: the real ones are only about 10 m thick in places.
export const meta = {
  grade: '6-8',
  unit: 1e6,
  description: 'Saturn at true size, on a stand: pale gold cloud bands, the hexagon at the north pole, and the C, B and A rings with the Cassini Division between them, which can turn. Inside are layers of hydrogen and a heavy core. Spin it or open it.',
};

const R = 60.268;
const FLAT = 0.902;
const DEG = Math.PI / 180;

export async function build(b) {
  const { G } = b;
  const stops = [[-1, hexRGB('#b9a47a')], [-0.75, hexRGB('#b0a07c')], [-0.55, hexRGB('#d9c590')], [-0.35, hexRGB('#c9b078')], [-0.15, hexRGB('#e2cf9c')], [0.0, hexRGB('#d3bb80')], [0.2, hexRGB('#e6d4a2')], [0.4, hexRGB('#c8b07a')], [0.65, hexRGB('#d8c690')], [0.85, hexRGB('#a9a888')], [1, hexRGB('#8f9a96')]];
  buildPlanet(b, {
    R, flat: FLAT, tilt: 0.2, tiltX: 0.42, seed: 61, spinSec: 7,
    axisInfo: 'Saturn is tilted 26.7 degrees, like the Earth, so it has seasons that each last more than seven years.',
    surface: {
      id: 'cloud_tops', label: 'Cloud tops', amp: 0, rough: 0.55, coat: 0.2, name: 'saturn',
      info: 'The top of the clouds, which is all we can see. The bands are fainter than Jupiter\'s because a haze of ammonia crystals covers them. Winds at the equator blow at up to 1,800 km/h, faster than on any planet but Neptune. Saturn is the least dense planet and would float in water, if you found a pool big enough.',
      paint: (x, y, z, nz) => { const s = y / (R * FLAT) + nz(0.2, y * 0.5, 0.2) * 0.02; return mixc(bandColor(stops, s), hexRGB('#f0e2b8'), 0.2 + nz(x * 0.05, y * 0.4, z * 0.05) * 0.15); },
    },
    layers: [
      { id: 'molecular_hydrogen', label: 'Hydrogen and helium gas', r: 0.96, color: '#c8a870', rough: 0.7, info: 'The outer layer of Saturn is hydrogen and helium gas, and thickens into a liquid with depth. Helium falls like rain through the hydrogen deeper down, which makes Saturn give out more heat than it gets from the Sun.' },
      { id: 'metallic_hydrogen', label: 'Liquid metallic hydrogen', r: 0.5, color: '#8da0c0', rough: 0.25, coat: 0.5, info: 'About 30,000 km down the pressure turns hydrogen to a liquid metal that carries electric current. Currents in it make Saturn\'s magnetic field, which is strangely lined up with the axis of spin.' },
      { id: 'core', label: 'Core', r: 0.2, color: '#b0623a', emissive: '#803010', rough: 0.5, info: 'A heavy mix of rock, ice and metal 10 to 20 times the mass of the Earth, at about 10,000 degrees Celsius. It may be fuzzy and mixed into the layers around it.' },
    ],
    atmosphere: { id: 'haze', label: 'High haze', scale: 1.006, color: '#e8d8a8', alpha: 0.08, info: 'A thin haze above the clouds. The haze is thicker in the south and gets thinner as the seasons change.' },
    features: ({ b, G, spin, tilt, R, flat }) => {
      const hx = b.part('north_hexagon', spin, { label: 'North pole hexagon', info: 'A jet stream at the north pole that flows in a six-sided shape about 29,000 km across, wide enough to fit nearly four Earths. It has stayed for decades, and nothing like it is known elsewhere. At its centre is a whirling storm with an eye 2,000 km wide.' });
      const hr = R * Math.cos(78 * DEG) * 1.0;
      b.add(hx, G.at(G.at(G.torus(hr * 1.1, R * 0.012, 4, 6), { r: [Math.PI / 2, 0, 0] }), { p: [0, R * flat * Math.sin(78 * DEG) * 1.003, 0] }), b.std('#6a7c88', { rough: 0.6, name: 'hexagon' }));
      b.add(hx, spotPatch(G, R, flat, 0, 88 * DEG, 5, 5, (rho) => hexRGB(rho > 0.85 ? '#7a8c90' : '#5a6c76'), { nu: 24, nv: 3 }), b.std('#ffffff', { rough: 0.6, double: true, name: 'polar_eye' }));

      const band = (id, label, info, r0, r1, fn, alpha, opts) => {
        const mv = b.moving(id, tilt, { at: [0, 0, 0], label, info });
        b.add(mv.part, ringDisc(G, r0, r1, fn, opts), b.std('#ffffff', { rough: 0.7, alpha, double: true, name: `ring_${id}` }));
        return mv;
      };
      const spokes = (r, a, nz) => 1 - 0.18 * Math.max(0, nz(Math.cos(a) * 3, 0.5, Math.sin(a) * 3));
      const nzr = (x, y, z) => Math.sin(x * 7.1) * Math.cos(z * 5.3) * 0.5 + Math.sin(x * 13 + z * 3) * 0.5;
      const cring = band('ring_c', 'C ring (crepe ring)', 'The faint inner ring, between 74,700 and 92,000 km from the centre. It is thin and dark: you can see the planet\'s cloud through it. It was found in 1850.', 74.658, 92.0, (r, a) => mixc(hexRGB('#5a5048'), hexRGB('#7a6e5e'), 0.5 + 0.5 * Math.sin(r * 0.9)), 0.55, { nu: 96, nv: 10 });
      const bring = band('ring_b', 'B ring', 'The brightest and thickest ring, from 92,000 to 117,600 km. Its many ice chunks are packed so close that it blocks most sunlight. Dark spokes that come and go in it are thought to be dust lifted by electric charge.', 92.0, 117.58, (r, a) => { const t = 0.5 + 0.5 * Math.sin(r * 2.1) * Math.cos(r * 0.37); const k = 1 - 0.16 * Math.max(0, Math.sin(a * 5 + r * 0.2) * Math.sin(a * 11)); return mixc(hexRGB('#b0996e'), hexRGB('#d8c598'), t).map((v) => v * k); }, 0.95, { nu: 120, nv: 30 });
      const cas = band('cassini_division', 'Cassini Division', 'A dark gap 4,800 km wide between the B and A rings, found by Giovanni Cassini in 1675. It is not empty but holds a few faint ringlets. The moon Mimas pulls on ice in the gap, which clears it.', 117.58, 122.17, (r) => hexRGB(Math.abs(r - 119.9) < 0.5 ? '#6a5a48' : '#3e362e'), 0.4, { nu: 96, nv: 6 });
      const aring = band('ring_a', 'A ring', 'The outer main ring, from 122,200 to 136,800 km. It is made of ice from the size of dust to the size of a house. The thin dark Encke Gap, 325 km wide, is swept clear by a small moon, Pan.', 122.17, 136.78, (r) => { const gap = Math.abs(r - 133.58) < 0.5 ? 0.3 : 1; return mixc(hexRGB('#a89878'), hexRGB('#c8b890'), 0.5 + 0.5 * Math.sin(r * 1.7)).map((v) => v * gap); }, 0.88, { nu: 120, nv: 20 });
      b.clip('rings_turn', [
        { node: cring.pivot, rotate: [0, 1, 2, 3, 4].map((i) => [i * 3, [0, i * Math.PI * 1.5, 0]]) },
        { node: bring.pivot, rotate: [0, 1, 2, 3, 4].map((i) => [i * 3, [0, i * Math.PI, 0]]) },
        { node: cas.pivot, rotate: [0, 1, 2, 3, 4].map((i) => [i * 3, [0, i * Math.PI, 0]]) },
        { node: aring.pivot, rotate: [0, 1, 2, 3, 4].map((i) => [i * 3, [0, i * Math.PI * 0.5, 0]]) },
      ]);
    },
  });
}

const shell = ['part_cloud_tops', 'part_north_hexagon', 'part_haze', 'part_molecular_hydrogen', 'part_metallic_hydrogen'];
export const actions = planetActions({
  shell,
  spinParts: ['part_cloud_tops', 'part_north_hexagon', 'part_molecular_hydrogen', 'part_metallic_hydrogen', 'part_core'],
  T: 7,
  spinText: 'Saturn turns once in 10 hours 33 minutes, shown here in 7 seconds. The fast spin flattens it: it is 10 percent wider at the equator than from pole to pole.',
  cutText: 'Slices the clouds and the hydrogen layers in half to show the core. The rings stay whole.',
  axisText: 'A rod through the poles shows the axis, tilted 26.7 degrees. The rings lie flat in the equator, so they tilt with it.',
  extra: [
    { id: 'rings_turn', label: 'Rings turn', description: 'The rings circle the planet, the inner parts faster than the outer ones: ice at the C ring takes 6 hours to go round and at the A ring about 14 hours, drawn here at different speeds.', parts: ['part_ring_c', 'part_ring_b', 'part_cassini_division', 'part_ring_a'], durationSec: 12, loop: true, reversible: true },
  ],
});
