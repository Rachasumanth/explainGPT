import { rng, noise3 } from '../../kit.mjs';
import { displayStand } from '../../anatomy.mjs';
import { axisRod, SHOW_AXIS, hexRGB, mixc, orient } from '../../planets.mjs';

// A rubble-pile asteroid about the size and shape of Bennu, in metres at true size: 490 m across, 40 percent wider at the
// equator than from pole to pole, rubble and dust, craters and boulders.
export const meta = {
  grade: '6-8',
  description: 'A rubble-pile asteroid like Bennu, 490 metres across, on a stand: a dark pitted surface with craters and boulders, and inside a loose heap of rocks with gaps between. Tumble it, cut it open, show the axis it spins on.',
};

const R = 245;
const CRATERS = [[0.3, 0.4, 0.55, 0.45], [-1.8, -0.2, 0.42, 0.4], [1.9, -0.6, 0.35, 0.3], [3.6, 0.1, 0.5, 0.4], [-0.6, -1.0, 0.3, 0.35], [2.7, 0.8, 0.28, 0.3], [-2.7, 0.9, 0.3, 0.3], [4.6, -0.7, 0.26, 0.28]].map(([lo, la, a, d]) => ({ n: [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)], a, d }));

const bowl = (x, y, z) => {
  const l = Math.hypot(x, y, z);
  let out = 0;
  for (const c of CRATERS) {
    const ang = Math.acos(Math.min(1, (x * c.n[0] + y * c.n[1] + z * c.n[2]) / l));
    const t = ang / c.a;
    if (t < 1) out -= R * 0.13 * c.d * (1 - t * t) * (t < 0.9 ? 1 : 0.2);
    else if (t < 1.25) out += R * 0.008 * c.d * (1 - (t - 1) / 0.25);
  }
  return out;
};

export async function build(b) {
  const { G } = b;
  const rand = rng('asteroid');
  const nz = noise3(17);
  const CY = R * 0.82 + 0.0;
  displayStand(b, { radius: R * 0.9, top: R * 0.55, color: '#2f3540', label: 'Stand', info: 'A base and a post that hold the model. Real asteroids drift freely in space and are held together only by their own faint gravity.' });
  const tilt = b.group('pivot_tilt', b.root, { p: [0, R * 0.55 + R * 0.95, 0], r: [0, 0, 0.5] });
  const spin = b.group('pivot_spin', tilt, {});
  const surf = b.part('surface', spin, { label: 'Surface and craters', info: 'A dark, crumbly surface, as dark as charcoal, with craters up to 100 m wide made by small rocks hitting it. Asteroids this size have so little gravity that a person could jump off. Bennu is rich in carbon and holds water-bearing clay, and OSIRIS-REx brought a sample of it home in 2023.' });
  const g0 = G.displace(G.blob(R, { seed: 9, amp: 0.1, freq: 1.5, ws: 80, hs: 52, squash: [1, 0.9, 0.97] }), bowl);
  G.paint(g0, (x, y, z) => {
    const n = nz(x * 0.02, y * 0.02, z * 0.02) * 0.5 + nz(x * 0.08, y * 0.08, z * 0.08) * 0.5;
    const l = Math.hypot(x, y, z);
    let crater = 0;
    for (const c of CRATERS) crater = Math.max(crater, 1 - Math.min(1, Math.acos(Math.min(1, (x * c.n[0] + y * c.n[1] + z * c.n[2]) / l)) / c.a));
    return mixc(mixc(hexRGB('#3c3733'), hexRGB('#5c554c'), 0.5 + n * 0.8), hexRGB('#3a3632'), crater * 0.9);
  });
  b.add(surf, g0, b.std('#ffffff', { rough: 0.95, name: 'asteroid_rock' }));

  const bo = b.part('boulders', spin, { label: 'Boulders', info: 'Rocks up to tens of metres wide lying on the surface, some the size of a house. Bennu has hundreds, which tells us it is a heap of broken pieces from a bigger asteroid that was smashed up long ago.' });
  const pos = g0.attributes.position;
  const nor = g0.attributes.normal;
  const rocks = [];
  for (let i = 0; i < 70; i++) {
    const v = Math.floor(rand() * pos.count);
    const s = 3 + rand() * rand() * 22;
    const nn = [nor.getX(v), nor.getY(v), nor.getZ(v)];
    rocks.push(G.at(G.blob(s, { seed: i + 3, amp: 0.3, freq: 1.5, ws: 8, hs: 6, squash: [1, 0.7 + rand() * 0.3, 0.8 + rand() * 0.3] }), { p: [pos.getX(v) + nn[0] * s * 0.3, pos.getY(v) + nn[1] * s * 0.3, pos.getZ(v) + nn[2] * s * 0.3], r: [rand() * 6, rand() * 6, rand() * 6] }));
  }
  const rg = G.merge(rocks);
  G.paint(rg, (x, y, z) => mixc(hexRGB('#5c554d'), hexRGB('#8a8176'), 0.5 + nz(x * 0.1, y * 0.1, z * 0.1) * 0.5));
  b.add(bo, rg, b.std('#ffffff', { rough: 0.9, name: 'boulder' }));

  const rub = b.part('rubble_interior', spin, { label: 'Rubble inside', info: 'Inside, an asteroid like this is not solid rock. It is a loose heap of boulders, stones and dust held by gravity, with gaps that make up about 40 percent of its volume. The gaps are why it would soak up a hit like a sponge.' });
  const gaps = b.part('gaps', spin, { label: 'Gaps (voids)', info: 'The dark empty spaces between the rocks inside. About 40 percent of the asteroid is gaps, so it is much lighter than solid rock.' });
  b.add(gaps, G.sphere(R * 0.93, 32, 22), b.std('#241f1c', { rough: 1, double: true, name: 'void' }), { s: [1, 0.88, 0.95] });
  const inner = [];
  for (let i = 0; i < 90; i++) {
    const u = rand() * 2 - 1; const a = rand() * 6.283; const r = Math.cbrt(rand()) * R * 0.84; const sq = Math.sqrt(1 - u * u);
    inner.push(G.at(G.blob(R * (0.05 + rand() * 0.09), { seed: i + 50, amp: 0.25, ws: 9, hs: 7 }), { p: [Math.cos(a) * sq * r, u * r * 0.88, Math.sin(a) * sq * r * 0.95], r: [rand() * 6, rand() * 6, 0] }));
  }
  const ig = G.merge(inner);
  G.paint(ig, (x, y, z) => mixc(hexRGB('#4e473f'), hexRGB('#8a7f70'), 0.5 + nz(x * 0.05, y * 0.05, z * 0.05) * 0.5));
  b.add(rub, ig, b.std('#ffffff', { rough: 0.9, name: 'rubble' }));

  axisRod(b, tilt, R * 1.3, 'The line the asteroid turns round. Bennu spins once in 4.3 hours, so fast that dust and pebbles are thrown off its equator.');
  b.clip('tumble', [{ node: spin, rotate: Array.from({ length: 7 }, (_, i) => [(8 * i) / 6, [0, Math.PI * 2 * (i / 6), 0]]) }]);
}

const shell = ['part_surface', 'part_boulders', 'part_gaps'];
export const actions = [
  { id: 'tumble', label: 'Spin', description: 'The asteroid turns once in 4.3 hours, shown in 8 seconds. Its spin is getting faster by a few seconds each year as sunlight warms and pushes it.', parts: ['part_surface', 'part_boulders', 'part_gaps', 'part_rubble_interior'], durationSec: 8, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut it open', description: 'Slices the surface and the boulders in half to show the loose pile of rubble and the gaps inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  SHOW_AXIS('A rod through the poles shows the axis the asteroid spins on, tilted from the stand.'),
];
