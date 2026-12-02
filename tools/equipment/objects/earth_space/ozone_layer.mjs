import { arrow } from '../../mech.mjs';
import { rng } from '../../kit.mjs';

// A slice of the atmosphere over a patch of ground, one unit is a kilometre: 60 km wide, 20 km deep and 108 km tall, with the heights of
// the layers true. The ozone molecules are about a million times too big (a real one is 0.3 nanometres across), they are drawn as bent
// three-ball shapes so you can see them, and there are only a few hundred of them.
export const meta = {
  grade: '9-12',
  unit: 1000,
  description: 'The atmosphere in layers, with ozone molecules in the stratosphere soaking up the sun\'s ultraviolet. UV-C stops high up, UV-B stops in the ozone layer, UV-A reaches the ground. A hole in the layer lets UV-B through. Watch a CFC molecule rise, break up and destroy ozone.',
};

const Y0 = 3;
const LAY = [['troposphere', 3, 15, '#7ab8f0', 0.14, 'Troposphere', 'The bottom layer, up to 15 kilometres thick at the equator and less at the poles. It holds nearly all the air and water vapour, so this is where weather happens. It gets colder with height, about 6 degrees Celsius for each kilometre.'], ['stratosphere', 15, 50, '#8a7ae0', 0.12, 'Stratosphere', 'From 15 to 50 kilometres. It is calm and dry and airliners fly in its lower part. It gets warmer with height because the ozone in it takes in UV from the sun and turns it into heat. The ozone layer is in this layer.'], ['mesosphere', 50, 85, '#6a8ae8', 0.1, 'Mesosphere', 'From 50 to 85 kilometres, the coldest layer, down to about minus 90 degrees Celsius. This is where most meteors burn up, as shooting stars, because the air is thick enough to heat them by friction.'], ['thermosphere', 85, 108, '#e86ab0', 0.1, 'Thermosphere', 'Above 85 kilometres. The air is extremely thin but very hot, over 1,000 degrees, because it takes in the strongest UV and X-rays. Auroras glow here, and the International Space Station orbits in it.']];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rnd = rng('ozone');
  const gr = b.part('ground', root, { label: 'Ground', info: 'A patch of land and sea level at the bottom. Everything alive on the surface is protected by the layers above.', fixed: true });
  b.add(gr, G.box(60, Y0, 20), b.std('#4a8a3a', { rough: 1, name: 'ground' }), { p: [0, Y0 / 2, 0] });
  b.add(gr, G.box(18, Y0 * 0.7, 20.2), b.std('#3a78c8', { rough: 0.2, name: 'sea' }), { p: [21, Y0 * 0.85, 0] });
  const src = b.part('source', root, { label: 'Factory', info: 'Aerosol cans, fridges and air conditioners made before the 1990s released CFCs, gases that were then thought harmless. The gas does not break down in the lower air, so over some years it drifts up to the stratosphere. The Montreal Protocol of 1987 banned them and the layer is slowly healing.' });
  b.add(src, G.box(6, 2.2, 5), b.std('#9a9aa0', { rough: 0.8, name: 'factory' }), { p: [-22, Y0 + 1.1, 0] });
  b.add(src, G.cyl(0.6, 0.7, 4, 10), b.std('#6a6a70', { rough: 0.8, name: 'stack' }), { p: [-23.5, Y0 + 4.2, 0] });

  for (const [name, y0, y1, c, a, label, info] of LAY) {
    const p = b.part(name, root, { label, info });
    b.add(p, G.box(60, y1 - y0, 20), b.std(c, { alpha: a, rough: 0.2, double: true, name: `${name}_air` }), { p: [0, (y0 + y1) / 2, 0] });
  }
  const lab = b.part('layer_labels', root, { label: 'Layer names', info: 'The names and heights of the layers of the atmosphere.', fixed: true });
  [['TROPOSPHERE 0-15 KM', 6], ['STRATOSPHERE 15-50 KM', 44], ['MESOSPHERE 50-85 KM', 66], ['THERMOSPHERE 85+ KM', 94]].forEach(([s, y]) => b.add(lab, G.text(s, { size: 2.1, depth: 0.2, weight: 0.3, align: 'left' }), 'white', { p: [-29, y, 10.1] }));
  b.add(lab, G.text('OZONE LAYER', { size: 2.1, depth: 0.2, weight: 0.3, align: 'left' }), b.std('#9ad0ff', { emissive: '#6ab0ff', name: 'ozone_label' }), { p: [-29, 29, 10.1] });

  // Ozone molecules: bent O3, two in the layer, one group in the "hole" region
  const o3 = (cx, cy, cz, k) => {
    const a = rnd() * Math.PI * 2;
    const dir = [Math.cos(a), 0, Math.sin(a)];
    const side = [-dir[2], 0, dir[0]];
    const arm = 0.62 * k;
    const half = (117 / 2) * (Math.PI / 180);
    return [G.sphere(0.42 * k, 7, 5).translate(cx, cy, cz), ...[-1, 1].map((s) => G.sphere(0.36 * k, 7, 5).translate(cx + (dir[0] * Math.cos(half) + side[0] * Math.sin(half) * s) * arm * 1.6, cy + 0.1, cz + (dir[2] * Math.cos(half) + side[2] * Math.sin(half) * s) * arm * 1.6))];
  };
  const HOLE = [6, 21];
  const oz = b.part('ozone_layer', root, { label: 'Ozone layer', info: 'A belt of ozone, O3, three oxygen atoms joined in a bent shape, between 15 and 35 kilometres up. There is not much of it: compressed to the pressure at the ground it would be 3 millimetres thick. It absorbs most of the sun\'s harmful UV-B and all of the UV-C.' });
  const og = [];
  const hg = [];
  for (let i = 0; i < 260; i++) {
    const x = -28 + rnd() * 56; const y = 18 + rnd() * 20 + (Math.sin(x * 0.3) * 1.5); const z = -9 + rnd() * 18;
    const inHole = x > HOLE[0] && x < HOLE[1];
    (inHole ? hg : og).push(...o3(x, y, z, 1));
  }
  b.add(oz, G.merge(og), b.std('#4a8aff', { emissive: '#2a5ad0', rough: 0.4, name: 'ozone' }));
  b.add(oz, G.box(60, 20, 20), b.std('#5ab0ff', { alpha: 0.12, rough: 0.3, double: true, name: 'ozone_band' }), { p: [0, 28, 0] });
  const hole = b.moving('ozone_hole', root, { at: [(HOLE[0] + HOLE[1]) / 2, 28, 0], label: 'Ozone hole', info: 'A region where the ozone has thinned a great deal. Over Antarctica in spring more than half of the ozone is destroyed, because the polar clouds and the cold help chlorine reactions along. The extra UV that gets through can cause skin cancer and cataracts and harms plants and plankton.' });
  b.add(hole.part, G.merge(hg), b.std('#4a8aff', { emissive: '#2a5ad0', rough: 0.4, name: 'ozone' }));

  const arr = (x0, y0, y1, slope, r) => { const dx = (y0 - y1) * slope; return arrow([x0, y0, 4], [x0 + dx, y1, 4], r); };
  const uv = b.part('uv_rays', root, { label: 'UV rays', info: 'Ultraviolet light from the sun in three kinds. UV-C (violet) is the most dangerous and is stopped high up. UV-B (blue) is mostly absorbed by ozone and gives sunburn and skin cancer if it gets through. UV-A (cyan) mostly passes through and tans and ages the skin.' });
  b.add(uv, G.merge([-26, -22, -18, -14].map((x) => arr(x, 108, 88, 0.3, 0.3))), b.std('#b04aff', { emissive: '#8a2aff', rough: 0.5, name: 'uvc' }));
  b.add(uv, G.merge([-11, -7, -3, 0.5].map((x) => arr(x, 108, 38, 0.3, 0.3))), b.std('#3a6aff', { emissive: '#2a4aff', rough: 0.5, name: 'uvb' }));
  b.add(uv, G.merge([-24, -9, 3].map((x) => arr(x, 108, Y0 + 0.2, 0.3, 0.3))), b.std('#3adaf0', { emissive: '#2ab8d0', rough: 0.5, name: 'uva' }));
  const leak = b.moving('uv_leak', root, { at: [14, 108, 4], label: 'UV-B through the hole', info: 'Where the layer is thin, UV-B reaches the ground. At the edges of the hole the amount of sunburn-causing UV can go up several times in a few days.' });
  b.add(leak.part, G.merge([8.5, 12, 15.5, 19].map((x) => arr(x, 108, Y0 + 0.2, 0.3, 0.3))), b.std('#ff4a4a', { emissive: '#ff2a2a', rough: 0.5, name: 'uvb_leak' }));
  b.place(leak.pivot, { p: [14, 108, 4], s: 0.001 });

  const sun = b.part('sun', root, { label: 'Sun', info: 'The source of UV light, as well as visible light and heat. About 10 percent of the sun\'s light is UV.', fixed: true });
  b.add(sun, G.sphere(4.2, 20, 14), b.std('#ffd84a', { emissive: '#ffb81c', rough: 0.5, name: 'sun' }), { p: [-30, 114, 0] });

  const cfc = b.moving('cfc_molecule', root, { at: [-22, 10, 0], label: 'CFC molecule', info: 'A chlorofluorocarbon: a carbon atom bonded to chlorine and fluorine atoms. In the stratosphere, UV light knocks a chlorine atom off. One chlorine atom can then destroy about 100,000 ozone molecules before it is removed.' });
  const cp = [-22, 10, 0];
  b.add(cfc.part, G.sphere(0.7, 10, 8), 'black', { p: cp });
  for (const [dx, dy, dz, c] of [[1.1, 0.6, 0.3, '#3ac04a'], [-0.9, 0.9, 0.5, '#3ac04a'], [0.1, -1.0, 0.9, '#3ac04a'], [0.2, 0.3, -1.2, '#d0d0ff']]) b.add(cfc.part, G.sphere(0.9, 10, 8), b.std(c, { rough: 0.4, name: 'halogen' }), { p: [cp[0] + dx, cp[1] + dy, cp[2] + dz] });
  const cl = b.moving('chlorine_atom', root, { at: [13.5, 29, 0], label: 'Free chlorine atom', info: 'After UV breaks a CFC molecule up, one chlorine atom is free. It takes one oxygen atom from an ozone molecule to make chlorine monoxide and leaves ordinary oxygen, then it gets free again and repeats it. It is a catalyst, so it is not used up.' });
  b.add(cl.part, G.sphere(1.0, 12, 10), b.std('#3ac04a', { emissive: '#1a8a2a', rough: 0.4, name: 'chlorine' }), { p: [13.5, 29, 0] });
  b.place(cl.pivot, { p: [13.5, 29, 0], s: 0.001 });

  const up = [[0, [0, 0, 0]], [1.5, [4, 4, 0]], [3, [10, 8, 0]], [4.5, [20, 14, 0]], [5.5, [35.5, 19, 0]]];
  b.clip('deplete', [
    { node: cfc.pivot, move: up, scale: [[0, [1, 1, 1]], [5.5, [1, 1, 1]], [6, [0.001, 0.001, 0.001]], [10, [0.001, 0.001, 0.001]]] },
    { node: cl.pivot, scale: [[0, [0.001, 0.001, 0.001]], [5.5, [0.001, 0.001, 0.001]], [6, [1, 1, 1]], [9, [1, 1, 1]], [10, [1, 1, 1]]], move: [[0, [0, 0, 0]], [6, [0, 0, 0]], [8, [-2, -1, 1]], [10, [1, 1, -1]]] },
    { node: hole.pivot, scale: [[0, [1, 1, 1]], [6, [1, 1, 1]], [9, [0.001, 0.001, 0.001]], [10, [0.001, 0.001, 0.001]]] },
    { node: leak.pivot, scale: [[0, [0.001, 0.001, 0.001]], [8.5, [0.001, 0.001, 0.001]], [10, [1, 1, 1]]] },
  ]);
}

export const actions = [
  { id: 'deplete', label: 'CFC destroys ozone', description: 'A CFC molecule rises from the factory to the stratosphere. UV breaks it and frees a chlorine atom, the ozone molecules in the patch around it are destroyed, and UV-B starts to reach the ground through the gap.', parts: ['part_cfc_molecule', 'part_chlorine_atom', 'part_ozone_hole', 'part_uv_leak', 'part_source'], durationSec: 10, loop: false, reversible: true },
  { id: 'uv_filter', label: 'Sunlight and UV', description: 'The three kinds of UV glow as they come down. UV-C stops in the thermosphere and mesosphere, UV-B stops in the ozone layer, UV-A reaches the ground.', parts: ['part_uv_rays', 'part_sun'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'light_ray', part: 'part_uv_rays' }] },
  { id: 'ozone_glow', label: 'Ozone layer', description: 'The molecules of the ozone layer glow to show where they are, a belt between 15 and 35 kilometres up, one third of the way up the stratosphere.', parts: ['part_ozone_layer', 'part_ozone_hole'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_ozone_layer' }] },
];
