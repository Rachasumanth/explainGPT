import { rod } from '../../mech.mjs';

// The Eiffel Tower, one unit is ten metres: 33 units (330 m) tall, 12.5 wide at the base. Four curved legs rise from the corners and join, with three platforms
// at 57, 115 and 276 metres. A lift car rides up a leg in the 'lift' clip, which follows the curve of the leg.
export const meta = {
  grade: '6-8',
  unit: 10,
  description: 'The Eiffel Tower in Paris, with its four curved iron legs, arches at the base, three platforms, a lattice of cross braces and a lantern on top. Ride the lift up a leg, switch on the sparkle lights, or fly the flag at the top.',
};

const Wb = 6.25;
const Wt = 0.55;
const w = (y) => Wt + (Wb - Wt) * Math.exp(-y / 7.2);
const levels = [0, 1.5, 3, 4.5, 5.7, 7.4, 9.2, 11.5, 14, 17, 20, 23.5, 27.6, 30.2, 32];
const iron = (name) => ({ name, rough: 0.6, metal: 0.45 });

export async function build(b) {
  const { G } = b;
  const ironMat = b.std('#7a6a58', iron('eiffel_iron'));
  const dark = b.std('#5f5144', iron('eiffel_dark'));
  const corners = (y) => [[w(y), w(y)], [-w(y), w(y)], [-w(y), -w(y)], [w(y), -w(y)]];
  const legs = b.part('legs', b.root, { label: 'Legs', info: 'Four huge curved legs of wrought iron, set on stone and concrete piers. Their curve is not for decoration: it is the shape that best resists the wind. The legs rise, curve inwards and meet in a single tower.', fixed: true });
  const lg = [];
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i];
    const y1 = levels[i + 1];
    const r = 0.38 * Math.max(0.2, 1 - y0 / 33);
    corners(y0).forEach(([x0, z0], k) => { const [x1, z1] = corners(y1)[k]; lg.push(rod([x0, y0, z0], [x1, y1, z1], r, 8)); });
  }
  b.add(legs, G.merge(lg), ironMat);
  b.add(legs, G.merge(corners(0).map(([x, z]) => G.rbox(1.0, 0.45, 1.0, 0.1).translate(x, 0.22, z))), b.std('#8a8780', { rough: 0.95, name: 'pier_stone' }));
  const brace = b.part('lattice', b.root, { label: 'Lattice bracing', info: 'Thousands of crossing iron bars in X shapes make each face a rigid truss. A truss is a frame of triangles, which cannot be squashed out of shape. The tower weighs about 10 000 tonnes, but the bars are so open that it is mostly air.', fixed: true });
  const br = [];
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i];
    const y1 = levels[i + 1];
    const c0 = corners(y0);
    const c1 = corners(y1);
    for (let f = 0; f < 4; f++) {
      const a = f;
      const bb = (f + 1) % 4;
      br.push(rod([c0[a][0], y0, c0[a][1]], [c1[bb][0], y1, c1[bb][1]], 0.07, 5), rod([c0[bb][0], y0, c0[bb][1]], [c1[a][0], y1, c1[a][1]], 0.07, 5), rod([c1[a][0], y1, c1[a][1]], [c1[bb][0], y1, c1[bb][1]], 0.09, 5));
    }
  }
  b.add(brace, G.merge(br), dark);
  const arches = b.part('arches', b.root, { label: 'Base arches', info: 'Four big arches join the legs at the bottom. They look good and share the load, but the first designers also added them so that the tower would look lighter.', fixed: true });
  b.add(arches, G.merge([0, 1, 2, 3].map((f) => { const ang = (f * Math.PI) / 2; const pts = Array.from({ length: 21 }, (_, i) => { const t = (i / 20) * Math.PI; const y = 0.3 + Math.sin(t) * 3.9; const q = w(y); const x = -Math.cos(t) * q * 0.99; const z = q; return [x * Math.cos(ang) - z * Math.sin(ang), y, x * Math.sin(ang) + z * Math.cos(ang)]; }); return G.sweep(pts, 0.17, { seg: 36, radial: 7 }); })), ironMat);
  for (const [name, y, half, label, info] of [['platform_1', 5.7, w(5.7) + 0.5, 'First platform', 'The first platform, at 57 metres, is wide enough to hold a restaurant, a shop and a museum. It is the lowest of the three and the biggest.'], ['platform_2', 11.5, w(11.5) + 0.35, 'Second platform', 'The second platform at 115 metres. Most visitors change lifts here, because the lift to the top works in a different way from the ones lower down.'], ['platform_3', 27.6, w(27.6) + 0.25, 'Top platform', 'The top platform at 276 metres, which is higher than any building could be in 1889. It has a viewing area, and above it is Gustave Eiffel\'s small office.']]) {
    const p = b.part(name, b.root, { label, info, fixed: true });
    b.add(p, G.rbox(half * 2, 0.35, half * 2, 0.08), b.std('#9b8d7c', iron('platform_floor')), { p: [0, y, 0] });
    b.add(p, G.merge([[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => G.box(dx ? 0.06 : half * 2, 0.5, dz ? 0.06 : half * 2).translate(dx * half, y + 0.4, dz * half))), dark);
  }
  const top = b.part('spire', b.root, { label: 'Spire and lantern', info: 'A tapering spire with a beacon on top. In 1889 this was 300 metres tall and the tallest structure in the world, until a taller building went up in New York 41 years later. Antennas on top have added about 24 metres.', fixed: true });
  b.add(top, G.profile([[0.55, 27.7], [0.4, 29], [0.32, 31], [0.6, 31.2, 1], [0.6, 32.1], [0.1, 32.5], [0.05, 33]], { seg: 12, smooth: 1 }), ironMat);
  const lights = b.part('lights', b.root, { label: 'Sparkle lights', info: 'Every night, for five minutes at the start of each hour, 20 000 bulbs flash all over the tower. They were put up for the year 2000 and were meant to last a year, but people liked them so much that they stayed.', fixed: true });
  const ls = [];
  for (let i = 0; i < 60; i++) { const y = 3 + (i * 31) / 60; const k = i % 4; const [x, z] = corners(y)[k]; ls.push(G.sphere(0.12, 6, 5).translate(x, y, z)); }
  b.add(lights, G.merge(ls), b.std('#ffe9a0', { emissive: '#ffd24a', rough: 0.5, name: 'tower_lights' }));
  const flag = b.part('flag', b.root, { label: 'Flag', info: 'The French tricolour: blue, white and red. It flies from a mast on the very top.', fixed: true });
  b.add(flag, G.cyl(0.03, 0.03, 1.2, 6), 'steel', { p: [0, 33.5, 0] });
  b.add(flag, G.box(0.84, 0.5, 0.02), b.std('#2a4db0', { rough: 0.8, double: true, name: 'flag_blue' }), { p: [0.5, 33.9, 0] });
  b.add(flag, G.box(0.28, 0.5, 0.03), b.std('#f2f0e8', { rough: 0.8, double: true, name: 'flag_white' }), { p: [0.5, 33.9, 0] });
  b.add(flag, G.box(0.28, 0.5, 0.03), b.std('#d6453d', { rough: 0.8, double: true, name: 'flag_red' }), { p: [0.78, 33.9, 0] });

  const car = b.moving('lift_car', b.root, { at: [w(0.4), 0.4, w(0.4)], label: 'Lift car', info: 'A lift car that goes up the curved leg at a slant. The first lifts used water power; today they are electric. Visitors travel up 115 metres in under a minute.' });
  b.add(car.part, G.rbox(0.55, 0.45, 0.45, 0.06), b.std('#d6453d', { rough: 0.5, name: 'lift_car' }), { p: [w(0.4), 0.6, w(0.4)] });
  const keys = Array.from({ length: 11 }, (_, i) => i / 10);
  const yk = (u) => 0.4 + u * 11.1;
  b.clip('lift', [{ node: car.pivot, move: keys.map((u) => { const y = yk(u); return [u * 6, [w(y) - w(0.4), y - 0.4, w(y) - w(0.4)]]; }) }]);
}

export const actions = [
  { id: 'lift', label: 'Ride the lift', description: 'The red lift car climbs the slanted east leg from the ground up to the second platform. The slope follows the curve of the leg, so the car leans closer to the middle of the tower as it goes up.', parts: ['part_lift_car', 'part_legs'], durationSec: 6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'sparkle', label: 'Sparkle lights', description: 'The 20 000 bulbs flash and shine all over the tower, as they do for five minutes at every hour after dark.', parts: ['part_lights'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_lights' }] },
  { id: 'show_platforms', label: 'Show the platforms', description: 'The three platforms glow in turn from the bottom up: 57 m, 115 m and 276 m above the ground.', parts: ['part_platform_1', 'part_platform_2', 'part_platform_3'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_platform_1' }, { id: 'glow_pulse', part: 'part_platform_2' }, { id: 'glow_pulse', part: 'part_platform_3' }] },
];
