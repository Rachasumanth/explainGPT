import { noise3, rng } from '../../kit.mjs';

// Table orrery in metres, about 1.2 m across. Sizes and distances are not to scale: the planets are far too big and too
// close, otherwise the Earth would be a speck 30 cm from a sun the size of a coin. The orbit action keeps the speed order right.
export const meta = {
  grade: '3-5',
  description: 'A desk-sized model of the solar system: the Sun, eight planets on their orbits, Earth with its Moon, the asteroid belt and Saturn with its rings. Sizes and distances are not to scale.',
};

const HUB = 0.1;
const PLANETS = [
  { id: 'mercury', label: 'Mercury', r: 0.1, size: 0.009, revs: 24, info: 'The smallest planet and the closest to the Sun. A year here lasts 88 Earth days.' },
  { id: 'venus', label: 'Venus', r: 0.14, size: 0.016, revs: 10, info: 'About the size of Earth, wrapped in thick cloud that traps heat. It is the hottest planet.' },
  { id: 'earth', label: 'Earth', r: 0.19, size: 0.017, revs: 6, info: 'Our home, the only planet known to have liquid water on its surface and life.' },
  { id: 'mars', label: 'Mars', r: 0.245, size: 0.012, revs: 3, info: 'A cold desert planet. Rust in the soil makes it red.' },
  { id: 'jupiter', label: 'Jupiter', r: 0.345, size: 0.04, revs: 1, info: 'The biggest planet, a ball of gas with stripes of cloud and a storm bigger than Earth.' },
  { id: 'saturn', label: 'Saturn', r: 0.425, size: 0.034, revs: 1, info: 'A gas giant with a wide system of rings made of ice and rock.' },
  { id: 'uranus', label: 'Uranus', r: 0.49, size: 0.022, revs: 1, info: 'An ice giant that spins on its side.' },
  { id: 'neptune', label: 'Neptune', r: 0.545, size: 0.021, revs: 1, info: 'The farthest planet. Dark, cold and windy, with the fastest winds in the solar system.' },
];
for (const p of PLANETS) p.size *= 1.5;
const T = 96;

const mix = (a, c, t) => { const k = Math.min(1, Math.max(0, t)); return a.map((v, i) => v + (c[i] - v) * k); };

export async function build(b) {
  const { G } = b;
  const nz = noise3(17);
  const root = b.root;

  const base = b.part('base', root, { label: 'Base', info: 'A wooden disc with a ring marked for every orbit.', fixed: true });
  b.add(base, G.profile([[0, 0], [0.59, 0], [0.6, 0.006], [0.6, 0.024], [0.585, 0.03], [0, 0.03]], { seg: 64 }), b.std('#17224a', { rough: 0.6, coat: 0.4, name: 'felt' }));
  b.add(base, G.profile([[0.585, 0.028], [0.6, 0.024], [0.605, 0.012], [0.6, 0.0], [0.59, 0.0]], { seg: 64, smooth: 2 }), 'wood');
  const orbits = b.part('orbits', root, { label: 'Orbit rings', info: 'Brass rings mark the path of each planet round the Sun.', fixed: true });
  b.add(orbits, G.merge(PLANETS.map((p) => G.at(G.torus(p.r, 0.0013, 6, 90), { p: [0, 0.0305, 0], r: [Math.PI / 2, 0, 0] }))), 'brass');
  for (const [i, p] of PLANETS.entries()) {
    b.add(orbits, G.text(p.label.toUpperCase(), { size: 0.015, depth: 0.0006, weight: 0.0018 }), 'white', { p: [(i % 2 ? 1 : -1) * 0.06, 0.0312, p.r + 0.017], r: [-Math.PI / 2, 0, 0] });
  }
  const post = b.part('support', root, { label: 'Support post', info: 'The post and arms that hold the planets above the base. A real planet is held up by nothing but the Sun\'s gravity.', fixed: true });
  b.add(post, G.cyl(0.007, 0.009, HUB, 16), 'steel', { p: [0, 0.03 + HUB / 2, 0] });

  const sun = b.part('sun', root, { label: 'Sun', info: 'A star, a huge ball of hot gas. Its light and heat power nearly everything on the planets.' });
  const sunGeo = G.blob(0.065, { seed: 2, amp: 0.014, freq: 3, ws: 40, hs: 28 });
  G.paint(sunGeo, (x, y, z) => mix([1, 0.78, 0.2], [1, 0.45, 0.08], nz(x * 60, y * 60, z * 60) * 0.5 + 0.35));
  const sunPivot = b.group('pivot_sun', root, { p: [0, 0.03 + HUB, 0] });
  b.add(sun, sunGeo, b.std('#ffffff', { emissive: '#ff9a20', rough: 0.9, name: 'sun' }), { p: [0, 0, 0] });
  sunPivot.addChild(sun);

  // Belt of rocks between Mars and Jupiter
  const belt = b.part('asteroid_belt', root, { label: 'Asteroid belt', info: 'Millions of rocks left over from the building of the planets. Jupiter\'s pull stopped them from forming a planet.' });
  const rand = rng('belt');
  const rocks = [];
  for (let i = 0; i < 160; i++) {
    const a = rand() * Math.PI * 2;
    const rr = 0.285 + rand() * 0.035;
    rocks.push(G.at(G.icosa(0.0017 + rand() * 0.0022), { p: [Math.cos(a) * rr, 0.03 + HUB + (rand() - 0.5) * 0.01, Math.sin(a) * rr], r: [rand() * 3, rand() * 3, 0] }));
  }
  b.add(belt, G.merge(rocks), b.std('#8d857b', { rough: 0.95, name: 'rock' }));

  // Planets: each on an arm, in a pivot at the hub so one clip can swing them round
  const planetGroup = b.part('planet', root, { label: 'Planets', info: 'The eight planets, nearest the Sun first.' });
  const pivots = [];
  for (const [i, p] of PLANETS.entries()) {
    const y = 0.03 + HUB + (i - 3.5) * 0.006;
    const pivot = b.group(`pivot_orbit_${p.id}`, planetGroup, { p: [0, y, 0], r: [0, (i * 0.9) % 6.28, 0] });
    const arm = b.group('', pivot);
    b.add(arm, G.cyl(0.0012, 0.0012, p.r, 6), 'steel', { p: [p.r / 2, 0, 0], r: [0, 0, Math.PI / 2] });
    const part = b.part(p.id, pivot, { label: p.label, info: p.info });
    const geo = G.blob(p.size, { seed: i + 3, amp: p.id === 'mercury' || p.id === 'mars' ? 0.025 : 0.004, freq: 3, ws: 36, hs: 24 });
    G.paint(geo, (x, yy, z) => {
      const lat = yy / p.size;
      const n = nz(x * 300 / p.size / 100 * 8 + i, yy * 300 / p.size / 100 * 8, z * 300 / p.size / 100 * 8);
      switch (p.id) {
        case 'mercury': return mix([0.45, 0.43, 0.42], [0.65, 0.62, 0.6], n * 0.5 + 0.5);
        case 'venus': return mix([0.88, 0.76, 0.5], [0.95, 0.88, 0.7], Math.sin(lat * 7 + n * 3) * 0.5 + 0.5);
        case 'earth': {
          const land = nz(x / p.size * 1.8, yy / p.size * 1.8 + 5, z / p.size * 1.8) > 0.05;
          const ice = Math.abs(lat) > 0.86;
          return ice ? [0.95, 0.97, 1] : land ? mix([0.25, 0.5, 0.2], [0.55, 0.45, 0.25], n * 0.5 + 0.5) : [0.1, 0.3, 0.65];
        }
        case 'mars': return Math.abs(lat) > 0.9 ? [0.95, 0.93, 0.9] : mix([0.72, 0.32, 0.18], [0.5, 0.2, 0.12], n * 0.5 + 0.5);
        case 'jupiter': { const band = Math.sin(lat * 14 + n * 1.2); return mix([0.82, 0.62, 0.42], [0.95, 0.9, 0.8], band * 0.5 + 0.5); }
        case 'saturn': return mix([0.85, 0.75, 0.52], [0.93, 0.87, 0.68], Math.sin(lat * 9 + n) * 0.5 + 0.5);
        case 'uranus': return mix([0.62, 0.86, 0.9], [0.7, 0.92, 0.94], n * 0.4 + 0.5);
        default: return mix([0.15, 0.25, 0.7], [0.25, 0.4, 0.85], Math.sin(lat * 6 + n * 2) * 0.5 + 0.5);
      }
    });
    b.add(part, geo, b.std('#ffffff', { rough: p.id === 'earth' ? 0.5 : 0.8, name: 'planet' }), { p: [p.r, 0, 0] });
    if (p.id === 'jupiter') b.add(part, G.sphere(0.0065, 12, 8), b.std('#b5472c', { rough: 0.8, name: 'spot' }), { p: [p.r + p.size * 0.93, -p.size * 0.28, 0], s: [0.4, 1, 1.4] });
    if (p.id === 'saturn') {
      const ring = G.profile([[0.066, 0], [0.11, 0.0003], [0.11, -0.0003], [0.066, 0]], { seg: 64 });
      G.paint(ring, (x, y, z) => { const r = Math.hypot(x, z); return mix([0.82, 0.72, 0.52], [0.55, 0.45, 0.3], Math.sin(r * 700) * 0.5 + 0.5); });
      b.add(part, G.at(ring, { r: [0.0, 0, 0.45] }), b.std('#ffffff', { rough: 0.8, alpha: 0.92, double: true, name: 'rings' }), { p: [p.r, 0, 0] });
    }
    if (p.id === 'uranus') b.add(part, G.torus(0.048, 0.0009, 4, 40), b.std('#cfe3e8', { rough: 0.7 }), { p: [p.r, 0, 0], r: [0.1, 0, 0.0] });
    pivots.push(pivot);
  }

  // Moon: a small pivot at Earth's position, inside Earth's orbit pivot
  const earthPivot = pivots[2];
  const earth = PLANETS[2];
  const moonPivot = b.group('pivot_moon', earthPivot, { p: [earth.r, 0, 0] });
  const moon = b.part('moon', moonPivot, { label: 'Moon', info: 'Earth\'s only natural moon. It keeps one face towards us, and its pull raises the tides.' });
  const moonGeo = G.blob(0.0075, { seed: 77, amp: 0.05, freq: 3, ws: 20, hs: 14 });
  G.paint(moonGeo, (x, y, z) => mix([0.55, 0.55, 0.55], [0.8, 0.8, 0.78], nz(x * 700, y * 700, z * 700) * 0.5 + 0.5));
  b.add(moon, moonGeo, b.std('#ffffff', { rough: 0.95, name: 'moon' }), { p: [0.042, 0, 0] });

  // ---- animations ----
  const spin = (revs) => Array.from({ length: revs * 4 + 1 }, (_, k) => [(k / (revs * 4)) * T, [0, (k / (revs * 4)) * revs * Math.PI * 2, 0]]);
  b.clip('orbit', [...pivots.map((pv, i) => ({ node: pv, rotate: spin(PLANETS[i].revs) })), { node: moonPivot, rotate: spin(36) }]);
  b.clip('compare_sizes', [{ node: sunPivot, scale: [[0, [1, 1, 1]], [2.5, [4.2, 4.2, 4.2]]] }]);
}

export const actions = [
  { id: 'orbit', label: 'Orbit', description: 'The planets circle the Sun, the inner ones fast and the outer ones slowly, and the Moon circles the Earth.', parts: ['part_planet', 'part_moon', 'part_sun'], durationSec: 2, loop: true, reversible: true },
  { id: 'sun_glow', label: 'Sunlight', description: 'The Sun glows, to show where the light and heat come from.', parts: ['part_sun'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_sun' }] },
  { id: 'compare_sizes', label: 'Sun size', description: 'The Sun swells to show how much bigger it is than the planets. It still is far smaller than the real Sun would be on this scale.', parts: ['part_sun'], durationSec: 2.5, loop: false, reversible: true },
];
