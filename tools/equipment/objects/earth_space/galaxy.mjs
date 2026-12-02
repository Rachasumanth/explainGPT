import { rng } from '../../kit.mjs';
import { grid } from '../../shapes.mjs';

// A spiral galaxy like the Milky Way, written in units of 10^17 m so the disc is 9.5 units wide. The real disc is 100,000 light years
// (9.5 x 10^20 m) across, so this model is a thousandth of true size: at full size the numbers overflow the shaders (the
// normal matrix underflows and positions square past float32), and the object renders black. The Sun sits 2.5 units from the
// centre, which is 26,000 light years at true scale. About 2,000 stars stand for the hundreds of billions that are really there.
export const meta = {
  grade: '9-12',
  unit: 1e17,
  description: 'A spiral galaxy on a stand, a thousand times smaller than life: a bulge of old yellow stars, four arms of young blue stars with dark dust lanes, a thin disc, a halo with globular clusters and a central black hole. A pin marks the Sun. Spin it to turn the arms.',
};

const CY = 5.2;
const R = 4.75;
const K = 0.3;
const ARMS = 4;

const gauss = (r) => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return (s - 2) * 1.2; };
const armAt = (a, th) => { const rr = 0.7 * Math.exp(K * th); return [Math.cos(th + (a * Math.PI * 2) / ARMS) * rr, Math.sin(th + (a * Math.PI * 2) / ARMS) * rr, rr]; };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rnd = rng('galaxy');
  const stand = b.part('stand', root, { label: 'Display stand', info: 'A plinth and rod that hold the model up so you can see the galaxy from any side. Galaxies are not held up by anything, they are held together by their own gravity and spin.', fixed: true });
  b.add(stand, G.cyl(1.4, 1.5, 0.15, 32), 'iron', { p: [0, 0.075, 0] });
  b.add(stand, G.cyl(0.12, 0.12, CY - 0.2, 12), 'steel', { p: [0, 0.15 + (CY - 0.35) / 2, 0] });

  const gal = b.group('pivot_galaxy', root, { p: [0, CY, 0] });
  const tet = (x, y, z, s) => G.at(G.tetra(s), { p: [x, y, z], r: [rnd() * 3, rnd() * 3, rnd() * 3] });
  const thmax = Math.log(R / 0.7) / K;

  const arms = b.part('spiral_arms', gal, { label: 'Spiral arms', info: 'Curved lanes where gas is squeezed into new stars. The bright blue stars here are hot and burn out in a few million years, so they never move far from where they were born, which is why the arms look so blue. The arms are a pattern, not a fixed set of stars: stars move in and out of them like cars in a traffic jam.' });
  const blue = [];
  const white = [];
  for (let a = 0; a < ARMS; a++) for (let i = 0; i < 380; i++) {
    const th = 0.2 + rnd() * (thmax - 0.2);
    const [x, z, rr] = armAt(a, th);
    const w = 0.12 + rr * 0.05;
    const px = x + gauss(rnd) * w;
    const pz = z + gauss(rnd) * w;
    (rnd() < 0.7 ? blue : white).push(tet(px, gauss(rnd) * 0.04, pz, 0.025 + rnd() * 0.04));
  }
  b.add(arms, G.merge(blue), b.std('#9cc4ff', { emissive: '#7aa8ff', rough: 0.6, name: 'young_stars' }));
  b.add(arms, G.merge(white), b.std('#ffffff', { emissive: '#e8f0ff', rough: 0.6, name: 'bright_stars' }));

  const disc = b.part('disc', gal, { label: 'Disc', info: 'A flat disc of older stars, gas and dust, about 100,000 light years across and 1,000 light years thick. Everything in it circles the centre in the same direction, once every 200 million years at the Sun\'s distance.' });
  const dg = [];
  for (let i = 0; i < 520; i++) { const r = -Math.log(1 - rnd() * 0.98) * 1.6; if (r > R) continue; const a = rnd() * Math.PI * 2; dg.push(tet(Math.cos(a) * r, gauss(rnd) * 0.05, Math.sin(a) * r, 0.02 + rnd() * 0.03)); }
  b.add(disc, G.merge(dg), b.std('#ffe6b0', { emissive: '#e8c070', rough: 0.6, name: 'old_stars' }));
  b.add(disc, G.profile([[0, -0.03], [R * 0.9, -0.03], [R, 0], [R * 0.9, 0.03], [0, 0.03]], { seg: 48 }), b.std('#6a7aa8', { alpha: 0.18, rough: 1, double: true, name: 'disc_glow' }));

  const bulge = b.part('bulge', gal, { label: 'Central bulge', info: 'A thick, fuzzy ball of old yellow and red stars in the centre, about 10,000 light years across. The Milky Way\'s bulge is a bar, not a ball, and has few young stars.' });
  const bg = [];
  for (let i = 0; i < 380; i++) { const r = Math.abs(gauss(rnd)) * 0.75; const u = rnd() * 2 - 1; const a = rnd() * Math.PI * 2; const s = Math.sqrt(1 - u * u); bg.push(tet(Math.cos(a) * s * r * 1.1, u * r * 0.6, Math.sin(a) * s * r * 0.7, 0.02 + rnd() * 0.03)); }
  b.add(bulge, G.merge(bg), b.std('#ffcc70', { emissive: '#e89a30', rough: 0.6, name: 'bulge_stars' }));
  b.add(bulge, G.sphere(0.6, 20, 14), b.std('#ffb050', { emissive: '#ff8a20', alpha: 0.25, rough: 1, name: 'bulge_glow' }), { s: [1.1, 0.65, 0.8] });

  const bh = b.part('central_black_hole', gal, { label: 'Central black hole', info: 'Sagittarius A*, a black hole 4 million times the mass of the Sun, but only about as wide as the orbit of Mercury, far too small to see at this scale. Stars near it orbit at thousands of kilometres a second.' });
  b.add(bh, G.sphere(0.05, 12, 10), 'black');
  b.add(bh, G.torus(0.09, 0.012, 8, 24), b.std('#ffb060', { emissive: '#ff8a20', rough: 0.6, name: 'hot_gas' }), { r: [Math.PI / 2, 0, 0] });

  const dust = b.part('dust_lanes', gal, { label: 'Dust lanes', info: 'Dark clouds of dust grains along the inner edge of each arm. They block the light of the stars behind them, and are why we cannot see the centre of our own galaxy in visible light.' });
  for (let a = 0; a < ARMS; a++) {
    const g = grid(70, 1, (u, v) => { const th = 0.6 + u * (thmax - 0.9); const [x, z, rr] = armAt(a, th); const off = (v - 0.5) * (0.35 + rr * 0.1) - 0.15 - rr * 0.03; const ang = th + (a * Math.PI * 2) / ARMS; return [x - Math.sin(ang) * off + Math.cos(ang) * off * 0.2, 0.045, z + Math.cos(ang) * off + Math.sin(ang) * off * 0.2]; });
    b.add(dust, g, b.std('#2a1a14', { alpha: 0.5, rough: 1, double: true, name: 'dust' }));
  }

  const halo = b.part('halo', gal, { label: 'Halo and dark matter', info: 'A huge, nearly round cloud round the galaxy with a few old stars and the globular clusters. Out of sight is dark matter, which makes up about 85 percent of the galaxy\'s mass. We know it is there because the outer stars orbit too fast for the visible matter alone.' });
  b.add(halo, G.sphere(R * 1.05, 28, 18), b.std('#4a5ea8', { alpha: 0.07, rough: 1, double: true, name: 'halo' }));
  const gc = b.part('globular_clusters', gal, { label: 'Globular clusters', info: 'Tight balls of hundreds of thousands of very old stars, 10 to 13 billion years old, circling the galaxy in its halo. They are the oldest things in the galaxy.' });
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2; const u = rnd() * 1.6 - 0.8; const r = 1.5 + rnd() * 2.8; const s = Math.sqrt(1 - u * u);
    const c = [Math.cos(a) * s * r, u * r * 0.9, Math.sin(a) * s * r];
    const g = [];
    for (let k = 0; k < 14; k++) g.push(tet(c[0] + gauss(rnd) * 0.1, c[1] + gauss(rnd) * 0.1, c[2] + gauss(rnd) * 0.1, 0.02));
    b.add(gc, G.merge(g), b.std('#ffd890', { emissive: '#e8b060', rough: 0.6, name: 'cluster' }));
  }

  const sun = b.part('solar_position', gal, { label: 'You are here', info: 'The Sun is in a small arm called the Orion Spur, about 26,000 light years from the centre, about halfway to the edge. The pin shows its place at this scale. The whole Solar System would be far smaller than the pin\'s head.' });
  const sa = armAt(0, 6.2);
  const sp = [sa[0] * (2.5 / sa[2]), 0.0, sa[1] * (2.5 / sa[2])];
  b.add(sun, G.cyl(0.015, 0.015, 0.7, 6), 'white', { p: [sp[0], 0.35, sp[2]] });
  b.add(sun, G.sphere(0.07, 10, 8), b.std('#ffe040', { emissive: '#ffd020', rough: 0.5, name: 'sun_pin' }), { p: [sp[0], 0.72, sp[2]] });

  b.clip('spin', [{ node: gal, rotate: [[0, [0, 0, 0]], [5, [0, Math.PI / 2, 0]], [10, [0, Math.PI, 0]], [15, [0, Math.PI * 1.5, 0]], [20, [0, Math.PI * 2, 0]]] }]);
}

const shell = ['part_halo'];
export const actions = [
  { id: 'spin', label: 'Turn the galaxy', description: 'The whole galaxy turns once, a time of about 200 million years at the Sun\'s distance, in twenty seconds. The inner stars go round faster than the outer ones in real life.', parts: ['part_spiral_arms', 'part_disc', 'part_bulge', 'part_central_black_hole', 'part_solar_position', 'part_dust_lanes', 'part_halo', 'part_globular_clusters'], durationSec: 20, loop: true, reversible: true },
  { id: 'glow', label: 'Black hole glows', description: 'The gas swirling into the central black hole flickers. The black hole is quiet most of the time and flares up when it swallows a cloud of gas.', parts: ['part_central_black_hole', 'part_bulge'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_central_black_hole' }] },
  { id: 'cutaway', label: 'Cut the halo open', description: 'Slices the faint halo through the middle so that the disc, the bulge and the black hole can be seen from the front without it', parts: shell, params: { shell, axis: 'z' }, durationSec: 1, loop: false, reversible: true },
];
