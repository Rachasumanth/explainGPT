import { displayStand } from '../../anatomy.mjs';
import { rng, noise3 } from '../../kit.mjs';
import { axisRod, SHOW_AXIS } from '../../planets.mjs';

// An emission nebula like the Orion Nebula, one unit is about a light year (1e16 m, true size: the glowing part is about 24
// light years across). Colours are the real ones of hydrogen (red-pink) and oxygen (blue-green), made brighter than they look
// through a telescope. The gas is really so thin that the air in a lab is a million times denser.
export const meta = {
  grade: '9-12',
  unit: 1e16,
  description: 'A glowing nebula 24 light years wide on a stand: a pink cloud of hydrogen, a blue-green glow of oxygen, dark dust lanes and pillars, and a cluster of hot young stars at the heart lighting it all. Cut the cloud open to see the stars and the protostars being born.',
};

const rand = rng('nebula');

export async function build(b) {
  const { G } = b;
  const nz = noise3(29);
  displayStand(b, { radius: 9, top: 3, color: '#2f3540', label: 'Stand', info: 'A base and a post that hold the model. A nebula floats in space, held together by nothing but the gravity of its own gas.' });
  const tilt = b.group('pivot_tilt', b.root, { p: [0, 3 + 8.5, 0] });
  const spin = b.group('pivot_spin', tilt, {});
  const blob = (r, seed) => G.blob(r, { seed, amp: 0.55, freq: 1.6, ws: 14, hs: 10 });
  const cloud = (n, spreadX, spreadY, spreadZ, rmin, rmax, seedBase) => Array.from({ length: n }, (_, i) => {
    const a = rand() * 6.283; const u = rand() * 2 - 1; const s = Math.sqrt(1 - u * u); const r = Math.cbrt(rand());
    const p = [Math.cos(a) * s * r * spreadX, u * r * spreadY, Math.sin(a) * s * r * spreadZ];
    return G.at(blob(rmin + rand() * (rmax - rmin), seedBase + i), { p, r: [rand() * 6, rand() * 6, rand() * 6], s: [1 + rand() * 0.6, 0.7 + rand() * 0.5, 1 + rand() * 0.6] });
  });

  const h = b.part('hydrogen_gas', spin, { label: 'Hydrogen gas (red-pink)', info: 'Most of the nebula is hydrogen. Ultraviolet light from the hot young stars knocks electrons off its atoms, and when the electrons fall back the gas glows red, in the colour called hydrogen-alpha. This is why it is called an emission nebula.' });
  b.add(h, G.merge(cloud(46, 11, 6, 10, 1.4, 3.0, 100)), b.std('#c8486e', { emissive: '#701838', alpha: 0.2, rough: 1, double: true, name: 'hydrogen' }));
  const o = b.part('oxygen_gas', spin, { label: 'Oxygen glow (blue-green)', info: 'Closer to the stars the light is stronger and the oxygen atoms glow blue-green. It is the colour of doubly ionised oxygen, which shows only in very hot gas, and which you can see in a telescope as a pale green cloud.' });
  b.add(o, G.merge(cloud(22, 6.5, 4, 6.5, 1.2, 2.4, 200)), b.std('#3ac8c0', { emissive: '#188880', alpha: 0.28, rough: 1, double: true, name: 'oxygen' }));
  const rf = b.part('reflection_cloud', spin, { label: 'Blue reflection haze', info: 'Dust at the edge that does not glow itself but scatters the blue light of the stars, as the sky does on Earth. Blue light is scattered more, so the haze looks blue.' });
  b.add(rf, G.merge(cloud(12, 12, 5, 10, 1.4, 2.6, 300).map((g) => g.translate(0, -1.5, 0))), b.std('#6a8ae8', { emissive: '#3048a8', alpha: 0.13, rough: 1, double: true, name: 'reflection' }));

  const d = b.part('dust_lanes', spin, { label: 'Dust lanes and pillars', info: 'Dark lanes and pillars of dust and cold gas that block the light behind them. The tips of the pillars are where gas is dense enough to collapse into new stars, while starlight slowly wears the pillars away.' });
  const lanes = [];
  for (const [x0, z0, ang] of [[-4.5, 2.2, 0.4], [3.5, 3.6, -0.5], [-1.8, -3.4, 2.1], [4.8, -1.6, 1.4]]) lanes.push(G.sweep([[x0, -0.8, z0], [x0 * 0.6, 0.3, z0 * 0.7 + Math.sin(ang)], [x0 * 0.3, 1.0, z0 * 0.35]], (t) => 0.5 + (1 - t) * 0.9 + 0.3 * Math.sin(t * 9), { seg: 18, radial: 8 }));
  b.add(d, G.merge(lanes), b.std('#2c1a1c', { rough: 0.95, name: 'dust' }));

  const y = b.part('young_stars', spin, { label: 'Young star cluster', info: 'The Trapezium: four very hot, blue-white stars only about 1 to 3 million years old, so young that dinosaurs died out 65 million years ago, before they were born. Their light is what makes the whole cloud glow, and their wind is clearing out a cavity in the gas.' });
  const sp = [[0.5, 0.1, 0.3], [-0.5, -0.1, 0.5], [0.2, 0.4, -0.5], [-0.3, 0.2, -0.2]];
  for (const p of sp) {
    b.add(y, G.sphere(0.28, 16, 12), b.std('#cfe0ff', { emissive: '#9ab8ff', rough: 0.5, name: 'trapezium' }), { p });
    b.add(y, G.sphere(0.8, 14, 10), b.std('#a8c8ff', { emissive: '#7a9ff0', alpha: 0.2, rough: 1, double: true, name: 'star_glow' }), { p });
  }
  const field = [];
  for (let i = 0; i < 70; i++) { const p = [(rand() - 0.5) * 18, (rand() - 0.5) * 10, (rand() - 0.5) * 16]; field.push(G.at(G.tetra(0.1 + rand() * 0.14), { p, r: [rand() * 3, rand() * 3, rand() * 3] })); }
  b.add(y, G.merge(field), b.std('#fff0d8', { emissive: '#e8d0a0', rough: 0.6, name: 'field_stars' }));

  const pr = b.part('protostars', spin, { label: 'Protostars (stars being born)', info: 'Small orange dots at the tips of the dust pillars: stars that have not yet started to burn hydrogen. Each is a young star with a disc of gas round it, which may become a system of planets. Over 150 of these "proplyds" have been found in the Orion Nebula.' });
  const pPos = [[-4.5, -0.8, 2.2], [3.5, -0.8, 3.6], [-1.8, -0.8, -3.4], [4.8, -0.8, -1.6], [-4.0, -0.5, 1.8], [3.0, -0.6, 3.1]];
  for (const p of pPos) {
    b.add(pr, G.sphere(0.2, 10, 8), b.std('#ff9a3a', { emissive: '#ff6a10', rough: 0.5, name: 'protostar' }), { p });
    b.add(pr, G.torus(0.42, 0.04, 5, 14), b.std('#e8a860', { emissive: '#a05a18', rough: 0.7, name: 'disc' }), { p, r: [Math.PI / 2 + 0.4, 0, 0] });
  }
  axisRod(b, tilt, 11, 'A rod through the middle of the model, which it turns on. A nebula has no real axis of this kind, as the gas swirls in many directions, but the rod helps to see the shape as it turns.');
  b.clip('turn', [{ node: spin, rotate: Array.from({ length: 7 }, (_, i) => [(18 * i) / 6, [0, Math.PI * 2 * (i / 6), 0]]) }]);
  void nz;
}

const shell = ['part_hydrogen_gas', 'part_oxygen_gas', 'part_reflection_cloud'];
export const actions = [
  { id: 'turn', label: 'Turn the nebula', description: 'The cloud turns slowly so the pillars, lanes and glowing gas can be seen from every side and the cluster of stars in the middle.', parts: ['part_hydrogen_gas', 'part_oxygen_gas', 'part_reflection_cloud', 'part_dust_lanes', 'part_young_stars', 'part_protostars'], durationSec: 18, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the cloud open', description: 'Slices the glowing gas clouds in half to show the hot young stars at the heart that light them and the protostars on the dark pillars.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'star_glow', label: 'Stars glow', description: 'The young stars brighten and fade. Their ultraviolet light is the power source of the whole nebula.', parts: ['part_young_stars', 'part_protostars'], durationSec: 2.4, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_young_stars' }] },
  SHOW_AXIS('A rod through the middle shows what the model turns on.'),
];
