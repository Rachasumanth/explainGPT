import { grid } from '../../shapes.mjs';
import { noise3, rng } from '../../kit.mjs';
import { fish } from '../../critters.mjs';

// A slice of ocean from a coast to an island arc, one unit is a kilometre. The depth is true (the Challenger Deep is about 11 km
// down), the width is squeezed about 25 times, since the real shelf is 100 km wide and the real ocean 5,000 km. The block is 40 km wide
// and 10 km thick. The water is split into the four light zones, and the sea floor shows the shelf, slope, abyssal plain, a seamount,
// a mid-ocean ridge with a hydrothermal vent, and a trench.
export const meta = {
  grade: '6-8',
  unit: 1000,
  description: 'A slice of ocean from coast to deep trench with true depths: the continental shelf, slope and abyssal plain, a volcanic seamount, a mid-ocean ridge with a black smoker vent and a deep trench. The water is shown in four depth zones. A submersible dives to the bottom.',
};

const TOP = 12;
const D = 10;
const HD = D / 2;
const nz = noise3(31);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
const POINTS = [[-20, -0.5], [-18, 0], [-15, 0.15], [-14, 0.2], [-11.5, 2.3], [-9, 3.8], [-5, 4.2], [-2.5, 3.3], [0, 2.6], [2.5, 3.3], [5, 4.1], [8, 4.2], [9.2, 3.9], [10, 2.7], [10.8, 3.9], [13, 4.3], [14.8, 6.6], [16.3, 11], [17.4, 6.5], [19, 2.2], [20, 0.4]];
const depthAt = (x) => {
  for (let i = 1; i < POINTS.length; i++) if (x <= POINTS[i][0]) {
    const [x0, d0] = POINTS[i - 1]; const [x1, d1] = POINTS[i];
    const t = (x - x0) / (x1 - x0);
    return d0 + (d1 - d0) * (t * t * (3 - 2 * t) * 0.5 + t * 0.5);
  }
  return POINTS.at(-1)[1];
};
const bedY = (x, z) => TOP - depthAt(x) + 0.12 * nz(x * 1.5, 0, z * 1.5) * smooth(0, 1, depthAt(x));
const ZONES = [['sunlit_zone', 0, 0.2, '#6adaf0', 0.22, 'Sunlit zone', 'The top 200 metres, where there is enough light for plants and algae to make food. Nearly all sea life lives here, including most fish, turtles, dolphins and corals. It holds most of the ocean\'s oxygen-making plankton.'], ['twilight_zone', 0.2, 1.0, '#2f80d0', 0.3, 'Twilight zone', 'From 200 to 1,000 metres. Only a dim blue glow reaches here and no plants grow. Animals such as lanternfish, squid and swordfish live here, and many swim up to feed near the surface at night.'], ['midnight_zone', 1.0, 4.0, '#183a8a', 0.4, 'Midnight zone', 'From 1,000 to 4,000 metres. No sunlight at all, cold at 2 to 4 degrees Celsius and under up to 400 times the pressure at the surface. Animals make their own light, like the anglerfish\'s lure, or feed on food falling from above.'], ['hadal_zone', 4.0, 12, '#0a1a4a', 0.55, 'Abyssal and hadal zone', 'Below 4,000 metres, down to the deepest trench at about 11,000 metres. The pressure is over 1,000 times that at the surface. Few animals live here, but they include sea cucumbers, amphipods and snailfish, and tube worms round the vents.']];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rnd = rng('ocean');
  const NX = 160;

  const crust = b.part('sea_floor', root, { label: 'Sea floor and crust', info: 'The rock under the ocean. It is thin, dense basalt, only 6 to 10 kilometres thick, much thinner than the continents. Young crust forms at the ridge and sinks at the trench, and no ocean floor is older than about 200 million years. A layer of mud and the remains of plankton covers it.', fixed: true });
  const top = grid(NX, 12, (u, v) => { const x = -20 + 40 * u; const z = -HD + D * v; return [x, bedY(x, z), z]; });
  G.paint(top, (x, y, z) => {
    const d = TOP - y;
    let c = mix([0.78, 0.7, 0.5], [0.55, 0.5, 0.42], smooth(0, 3.5, d));
    c = mix(c, [0.25, 0.22, 0.22], smooth(0.4, 1.0, Math.exp(-(((x - 0) / 2.2) ** 2))));
    c = mix(c, [0.18, 0.16, 0.18], smooth(9.5, 11, d));
    if (Math.abs(x - 10) < 1.3 && d < 3.9) c = mix(c, [0.2, 0.2, 0.22], 0.8);
    if (d < 0) c = [0.3, 0.55, 0.28];
    return c;
  });
  const wallPaint = (x, y, z) => {
    const under = bedY(x, z) - y;
    if (under < 0.22) return [0.62, 0.55, 0.42];
    if (under < 1.2) return [0.28, 0.27, 0.3];
    if (under < 2.5) return [0.17, 0.17, 0.2];
    return [0.35, 0.18, 0.16];
  };
  const front = grid(NX, 40, (u, v) => { const x = -20 + 40 * u; return [x, v * bedY(x, HD), HD]; });
  G.paint(front, wallPaint);
  const back = grid(NX, 40, (u, v) => { const x = -20 + 40 * u; return [x, v * bedY(x, -HD), -HD]; });
  G.paint(back, wallPaint);
  b.add(crust, G.merge([top, front, back, ...[-20, 20].map((x0) => G.paint(grid(12, 40, (u, v) => { const z = -HD + D * u; return [x0, v * bedY(x0, z), z]; }), wallPaint))]), b.std('#ffffff', { rough: 0.95, double: true, name: 'crust' }));

  for (const [name, d0, d1, c, a, label, info] of ZONES) {
    const p = b.part(name, root, { label, info });
    const mk = (z) => grid(NX, 1, (u, v) => { const x = -20 + 40 * u; const lo = Math.max(bedY(x, z), TOP - d1); const hi = Math.max(TOP - d0, lo); return [x, lo + (hi - lo) * v, z]; });
    b.add(p, G.merge([mk(HD), mk(-HD)]), b.std(c, { alpha: a, rough: 0.05, double: true, name: `${name}_water` }));
  }

  const sm = b.part('seamount', root, { label: 'Seamount', info: 'An underwater volcano that rises from the sea floor but does not reach the surface. Seamounts are hot spots of life, because the currents that rise round them bring up food, and corals and fish gather on their tops.' });
  b.add(sm, G.at(G.profile([[2.6, 0], [2.0, 0.5], [1.2, 1.2], [0.6, 1.5], [0.3, 1.45], [0, 1.4]], { seg: 28, smooth: 3 }), {}), b.std('#2e2a2c', { rough: 0.95, name: 'seamount' }), { p: [10, bedY(10, 0) - 1.4, 0] });

  const vent = b.part('hydrothermal_vent', root, { label: 'Black smoker vent', info: 'On the mid-ocean ridge, sea water seeps into the crust, is heated by magma to 350 degrees Celsius and shoots out of a chimney carrying dissolved metals. When it meets the near-freezing water the metals turn into black particles, like smoke. Whole communities live here on bacteria that use the chemicals as food, not sunlight.' });
  const vb = bedY(0, 0);
  b.add(vent, G.profile([[0.5, 0], [0.32, 0.3], [0.24, 0.8], [0.2, 1.0], [0.28, 1.05]], { seg: 14, smooth: 3 }), b.std('#2a2420', { rough: 0.9, name: 'chimney' }), { p: [0, vb, 0] });
  const smoke = [];
  for (let i = 0; i < 7; i++) smoke.push(G.blob(0.2 + i * 0.07, { seed: i, amp: 0.3, ws: 8, hs: 6 }).translate(Math.sin(i) * 0.1, vb + 1.2 + i * 0.32, 0));
  b.add(vent, G.merge(smoke), b.std('#1a1a1a', { alpha: 0.7, rough: 1, name: 'smoke' }));
  for (let i = 0; i < 8; i++) { const a = i * 0.8; b.add(vent, G.sweep([[Math.cos(a) * 0.7, vb - 0.02, Math.sin(a) * 0.7], [Math.cos(a) * 0.75, vb + 0.25, Math.sin(a) * 0.75 + 0.05], [Math.cos(a) * 0.72, vb + 0.35, Math.sin(a) * 0.72 + 0.1]], 0.05, { seg: 6, radial: 5 }), b.std('#d6453d', { rough: 0.6, name: 'tubeworm' })); }

  const life = b.part('sea_life', root, { label: 'Sea life', info: 'A few of the animals of each zone: a shoal of fish near the surface, a swordfish in the twilight zone and an anglerfish in the midnight zone, with its glowing lure. Most of the ocean volume is dark and nearly empty.' });
  for (let i = 0; i < 5; i++) fish(b, life, { p: [-8 + i * 0.7, TOP - 0.08 - (i % 2) * 0.05, -1 + (i % 3)], s: 0.42, color: i % 2 ? '#f0a02a' : '#3b9ae0' });
  fish(b, life, { p: [-5, TOP - 0.7, 1], s: 1.1, color: '#8a9ab0' });
  fish(b, life, { p: [-4, TOP - 2.6, -1.5], s: 0.9, color: '#3a2a2a' });
  b.add(life, G.sphere(0.07, 8, 6), b.std('#c8ffd0', { emissive: '#8affb0', rough: 0.4, name: 'lure' }), { p: [-3.3, TOP - 2.2, -1.5] });

  const ds = b.part('depth_scale', root, { label: 'Depth scale', info: 'A ruler down the side in kilometres below sea level. The deepest point of the ocean, the Challenger Deep in the Mariana Trench, is about 11 kilometres down. Mount Everest is less than 9 kilometres tall, so it would fit under water.', fixed: true });
  for (let k = 0; k <= 11; k++) {
    b.add(ds, G.box(0.9, 0.04, 0.04), 'white', { p: [-21.4, TOP - k, HD + 0.1] });
    b.add(ds, G.text(`${k} KM`, { size: 0.5, depth: 0.04, weight: 0.07, align: 'right' }), 'white', { p: [-22.1, TOP - k - 0.18, HD + 0.1] });
  }
  b.add(ds, G.box(0.06, 11, 0.06), 'white', { p: [-21, TOP - 5.5, HD + 0.1] });

  const sub = b.moving('submersible', root, { at: [-16.5, TOP + 0.3, HD + 0.6], label: 'Submersible', info: 'A small crewed submarine built to survive the pressure. In 2012 and 2019 crews went down to the bottom of the Mariana Trench. Lights and cameras are all it can use, since no sunlight gets to the bottom.' });
  const sp = [-16.5, TOP + 0.3, HD + 0.6];
  b.add(sub.part, G.sphere(0.45, 16, 12), b.std('#f2cf2e', { rough: 0.4, coat: 0.5, name: 'sub' }), { p: sp, s: [1.3, 0.9, 0.9] });
  b.add(sub.part, G.sphere(0.2, 10, 8), b.std('#bfe0ff', { alpha: 0.5, rough: 0.1, name: 'sub_window' }), { p: [sp[0] + 0.45, sp[1] + 0.1, sp[2] + 0.2] });
  b.add(sub.part, G.cone(0.45, 4, 14), b.std('#fff6c0', { emissive: '#ffe890', alpha: 0.18, rough: 1, double: true, name: 'sub_light' }), { p: [sp[0] + 2.7, sp[1] - 0.1, sp[2]], r: [0, 0, -Math.PI / 2] });
  const wp = [[0, 0], [3, 1.5], [6, 3.5], [9, 6], [12, 9]];
  b.clip('dive', [{ node: sub.pivot, move: wp.map(([t, x]) => [t, [x, Math.min(TOP + 0.3, bedY(sp[0] + x, 0) + 0.8) - sp[1], 0]]) }]);
}

const zonesAll = ZONES.map((z) => `part_${z[0]}`);
export const actions = [
  { id: 'dive', label: 'Dive to the bottom', description: 'The submersible sinks through the four zones, with light fading to nothing, down the continental slope to the abyssal plain.', parts: ['part_submersible', ...zonesAll], durationSec: 12, loop: false, reversible: true },
  { id: 'vent', label: 'Black smoker', description: 'Hot, dark water pours from the chimney of the vent on the mid-ocean ridge in a plume.', parts: ['part_hydrothermal_vent'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_hydrothermal_vent', params: { scale: 3 } }] },
  { id: 'currents', label: 'Waves and currents', description: 'Waves run across the surface and the sunlit zone.', parts: ['part_sunlit_zone'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'wave_ripple', part: 'part_sunlit_zone' }] },
  { id: 'glow', label: 'Deep sea glow', description: 'The anglerfish\'s lure and the vent glow in the dark. Many deep animals make their own light.', parts: ['part_sea_life', 'part_hydrothermal_vent'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_sea_life' }] },
];
