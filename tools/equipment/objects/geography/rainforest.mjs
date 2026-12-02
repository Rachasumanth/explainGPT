import * as THREE from 'three';
import { noise3, rng } from '../../kit.mjs';

// Tropical rainforest as a block of forest, one unit is ten metres. Four layers of trees stand on thin soil, with a
// river through the middle and a toucan in the canopy. The cutaway shows the shallow roots in the soil layers.
export const meta = {
  grade: '3-5',
  unit: 10,
  description: 'A block of tropical rainforest with its four layers: tall emergent trees, the dense canopy, the understory and the forest floor. A river winds through, a toucan flies between the trees, and a cutaway shows the thin soil and the shallow roots.',
};

const W = 9;
const BASE = 1.05;
const SLAB_TOP = BASE - 0.13;
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rand = rng('rainforest');
  const nz = noise3(31);
  const riverZ = (x) => Math.sin(x * 0.75 + 0.6) * 1.2 + 0.9;
  const riverDist = (x, z) => Math.abs(z - riverZ(x));
  const WATER = BASE + 0.02;
  const ground = (x, z) => {
    const hills = nz(x * 0.35, 1.3, z * 0.35) * 0.18 + nz(x * 0.9, 4, z * 0.9) * 0.05 + 0.12;
    const bank = smooth(0.2, 0.9, riverDist(x, z));
    return Math.max(-0.12, hills * (0.35 + 0.65 * bank) - (1 - bank) * 0.28 + 0.02);
  };

  const stack = b.group('pivot_forest', root);
  const soil = b.part('soil_layers', stack, { label: 'Soil layers', info: 'Rainforest soil is thin and poor. Rain washes the minerals out, and almost all the nutrients are in the leaf litter and the living plants, not in the ground.' });
  [['#3b2a1c', 0.2], ['#7a4326', 0.32], ['#b9783f', 0.4]].forEach(([c, h], i, arr) => {
    const y0 = arr.slice(0, i).reduce((s, [, hh]) => s + hh, 0);
    b.add(soil, G.box(W, h, W), b.std(c, { rough: 1, double: true, name: `soil_${i}` }), { p: [0, SLAB_TOP - y0 - h / 2, 0] });
  });
  // Walls from the top soil layer up to the ground, so the block has no gap at its sides.
  const wall = [];
  const N = 90;
  for (const [fx, fz] of [[(t) => -W / 2 + t * W, () => -W / 2], [(t) => -W / 2 + t * W, () => W / 2], [() => -W / 2, (t) => -W / 2 + t * W], [() => W / 2, (t) => -W / 2 + t * W]].map(([f, g]) => [f, g])) {
    const pos = [];
    const idx = [];
    for (let i = 0; i <= N; i++) {
      const x = fx(i / N);
      const z = fz(i / N);
      pos.push(x, SLAB_TOP, z, x, BASE + ground(x, z), z);
      if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    wall.push(geo);
  }
  b.add(soil, G.merge(wall), b.std('#3b2a1c', { rough: 1, double: true, name: 'soil_0' }));

  const terrain = b.part('terrain', stack, { label: 'Forest floor ground', info: 'The ground is covered in fallen leaves that rot quickly in the heat and wet, and the trees take the nutrients straight back up.' });
  const ter = G.terrain(W, W, ground, { nx: 90, nz: 90 });
  G.paint(ter, (x, y, z) => {
    const d = riverDist(x, z);
    const t = nz(x * 1.5, 2, z * 1.5) * 0.5 + 0.5;
    if (d < 0.5) return [0.45 + t * 0.1, 0.36 + t * 0.06, 0.24];
    return [0.1 + t * 0.07, 0.2 + t * 0.1, 0.09 + t * 0.03];
  });
  b.add(terrain, ter, b.std('#ffffff', { rough: 0.95, double: true, name: 'ground' }), { p: [0, BASE, 0] });

  const river = b.part('river', stack, { label: 'River', info: 'Rainforests are rain-fed. Rivers like the Amazon carry a fifth of all the river water that reaches the sea.' });
  b.add(river, G.rbox(W - 0.02, 0.01, W - 0.02, 0.003), b.std('#3f7f8a', { alpha: 0.78, rough: 0.05, double: true, name: 'river_water' }), { p: [0, WATER - 0.06, 0] });

  // Tree placement, kept off the river and apart from each other
  const spots = [];
  const place = (n, min, edge, dist) => {
    const out = [];
    for (let tries = 0; out.length < n && tries < 4000; tries++) {
      const x = (rand() - 0.5) * (W - edge * 2);
      const z = (rand() - 0.5) * (W - edge * 2);
      if (riverDist(x, z) < dist) continue;
      if ([...spots, ...out].some(([sx, sz, sr]) => Math.hypot(sx - x, sz - z) < Math.max(min, sr))) continue;
      out.push([x, z, min]);
    }
    spots.push(...out);
    return out;
  };
  const gy = (x, z) => BASE + ground(x, z);

  // Emergent trees: the tallest, standing above everything else
  const emergentLayer = b.part('emergent_layer', stack, { label: 'Emergent layer', info: 'A few giant trees, forty to sixty metres tall, rise above the rest in full sun and wind. Their umbrella crowns hold the nests of eagles and harpies.' });
  const em = place(5, 1.6, 0.9, 1.1);
  const trunks = [];
  const crowns = [];
  em.forEach(([x, z], i) => {
    const y0 = gy(x, z);
    const H = 3.9 + rand() * 0.6;
    trunks.push(G.at(G.profile([[0.17, 0], [0.1, 0.4], [0.075, 1.2], [0.065, H * 0.8], [0.05, H]], { seg: 10, smooth: 2 }), { p: [x, y0, z] }));
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + i;
      trunks.push(G.at(G.extrude([[0, 0], [0.32, 0], [0, 0.9]], 0.025), { p: [x + Math.cos(a) * 0.03, y0, z + Math.sin(a) * 0.03], r: [0, -a, 0] }));
    }
    const c = G.blob(0.95, { seed: 40 + i, amp: 0.14, freq: 2, ws: 20, hs: 12, squash: [1, 0.36, 1] });
    G.paint(c, (px, py, pz) => { const t = nz(px * 2 + i, py * 2, pz * 2) * 0.5 + 0.5; return [0.1 + t * 0.06, 0.34 + t * 0.12, 0.13 + t * 0.04]; });
    crowns.push(G.at(c, { p: [x, y0 + H + 0.05, z] }));
  });
  b.add(emergentLayer, G.merge(trunks), b.std('#6b5a48', { rough: 0.95, name: 'emergent_trunk' }));
  b.add(emergentLayer, G.merge(crowns), b.std('#ffffff', { rough: 0.8, name: 'emergent_crown' }));

  // Canopy: a roof of branches at about 25 to 30 metres where most of the life is
  const canopyPv = b.group('pivot_canopy', stack, { p: [0, BASE, 0] });
  const canopy = b.part('canopy_layer', canopyPv, { label: 'Canopy layer', info: 'A near-solid roof of leaves at twenty to thirty metres. It catches most of the sun and rain and holds more than half the forest\'s animals, including monkeys, parrots and tree frogs.' });
  const cs = place(34, 0.9, 0.5, 0.7);
  const ctr = [];
  const ccr = [];
  cs.forEach(([x, z], i) => {
    const y0 = ground(x, z);
    const H = 2.3 + rand() * 0.5;
    ctr.push(G.at(G.profile([[0.07, 0], [0.05, H * 0.6], [0.035, H]], { seg: 8, smooth: 1 }), { p: [x, y0, z] }));
    const r = 0.5 + rand() * 0.28;
    const c = G.blob(r, { seed: 70 + i, amp: 0.16, freq: 2.2, ws: 16, hs: 10, squash: [1.1, 0.62, 1.1] });
    G.paint(c, (px, py, pz) => { const t = nz(px * 2.5 + i, py * 2, pz * 2.5) * 0.5 + 0.5; return [0.1 + t * 0.07, 0.3 + t * 0.16, 0.1 + t * 0.05]; });
    ccr.push(G.at(c, { p: [x, y0 + H + 0.1, z] }));
  });
  b.add(canopy, G.merge(ctr), b.std('#5e4d3c', { rough: 0.95, name: 'canopy_trunk' }));
  b.add(canopy, G.merge(ccr), b.std('#ffffff', { rough: 0.8, name: 'canopy_leaves' }));

  // Understory: young trees and palms in the shade
  const understory = b.part('understory_layer', canopyPv, { label: 'Understory layer', info: 'Shade-loving shrubs, small trees and palms with huge leaves to catch the little light that gets through. Only about five percent of the sunlight arrives here.' });
  const us = place(46, 0.5, 0.4, 0.6);
  const ut = [];
  const ul = [];
  us.forEach(([x, z], i) => {
    const y0 = ground(x, z);
    const H = 0.7 + rand() * 0.6;
    ut.push(G.at(G.cyl(0.018, 0.026, H, 6), { p: [x, y0 + H / 2, z] }));
    const n = 5 + (i % 3);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + i;
      ul.push(G.at(G.sphere(0.2, 8, 6), { p: [x + Math.cos(a) * 0.17, y0 + H + 0.02, z + Math.sin(a) * 0.17], s: [1.5, 0.18, 0.5], r: [0, -a, 0.15] }));
    }
  });
  b.add(understory, G.merge(ut), b.std('#6b5a48', { rough: 0.95, name: 'palm_stem' }));
  b.add(understory, G.merge(ul), b.std('#2f7f3a', { rough: 0.6, double: true, name: 'palm_leaf' }));

  // Forest floor
  const floor = b.part('forest_floor', canopyPv, { label: 'Forest floor', info: 'Dark and damp. Fallen leaves, logs and fungi rot away within weeks. Few plants grow here, but it is full of insects, fungi and animals such as jaguars and tapirs.' });
  const ft = [];
  const fl = [];
  for (let i = 0; i < 70; i++) {
    const x = (rand() - 0.5) * (W - 0.6);
    const z = (rand() - 0.5) * (W - 0.6);
    if (riverDist(x, z) < 0.5) continue;
    const y0 = ground(x, z);
    const kind = i % 7;
    if (kind < 4) for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; fl.push(G.at(G.cone(0.05, 0.3, 5), { p: [x + Math.cos(a) * 0.07, y0 + 0.12, z + Math.sin(a) * 0.07], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5] })); }
    else if (kind < 6) { ft.push(G.at(G.cyl(0.012, 0.012, 0.08, 6), { p: [x, y0 + 0.04, z] })); fl.push(G.at(G.hemi(0.05, 10, 4), { p: [x, y0 + 0.08, z], s: [1, 0.6, 1] })); }
  }
  b.add(floor, G.merge(fl), b.std('#3f8a3a', { rough: 0.7, double: true, name: 'fern' }));
  b.add(floor, G.merge(ft), b.std('#e8dfc8', { rough: 0.6, name: 'mushroom_stem' }));
  const logP = [-2.6, -2.2];
  b.add(floor, G.at(G.cyl(0.07, 0.085, 1.3, 10), { p: [logP[0], gy(logP[0], logP[1]) + 0.07, logP[1]], r: [0.1, 0.7, Math.PI / 2] }), b.std('#4a3626', { rough: 1, name: 'log' }));

  // Vines hanging from the emergent crowns
  const vines = b.part('lianas', canopyPv, { label: 'Lianas', info: 'Woody vines that start on the ground and climb to the light, then hang between the trees. Monkeys and sloths use them as bridges.' });
  const vg = em.slice(0, 4).flatMap(([x, z], i) => [0, 1, 2].map((k) => {
    const a = k * 2.1 + i;
    return G.sweep([[x + Math.cos(a) * 0.6, gy(x, z) - BASE + 3.9, z + Math.sin(a) * 0.6], [x + Math.cos(a) * 0.75, gy(x, z) - BASE + 3.0, z + Math.sin(a) * 0.75], [x + Math.cos(a) * 0.65, gy(x, z) - BASE + 2.3, z + Math.sin(a) * 0.65], [x + Math.cos(a) * 0.7, gy(x, z) - BASE + 1.7, z + Math.sin(a) * 0.7]], 0.014, { seg: 8, radial: 5 });
  }));
  b.add(vines, G.merge(vg), b.std('#3f5a2a', { rough: 0.9, name: 'liana' }));

  // Roots, shallow and wide
  const roots = b.part('roots', stack, { label: 'Shallow roots', info: 'Roots stay in the top few centimetres, where the nutrients are. The giant trees stay up with buttress roots that fan out from the trunk like fins.' });
  const rg = [];
  [...em, ...cs.slice(0, 10)].forEach(([x, z], i) => {
    const y0 = gy(x, z);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + i;
      const L = i < em.length ? 1.0 : 0.55;
      rg.push(G.sweep([[x, y0 - 0.02, z], [x + Math.cos(a) * L * 0.5, y0 - 0.14, z + Math.sin(a) * L * 0.5], [x + Math.cos(a) * L, y0 - 0.2, z + Math.sin(a) * L]], i < em.length ? 0.03 : 0.02, { seg: 6, radial: 5 }));
    }
  });
  b.add(roots, G.merge(rg), b.std('#d9c29a', { rough: 0.9, name: 'root' }));

  // Toucan, perched on a branch at the edge of a canopy tree
  const perch = [cs[2][0] + 0.3, gy(cs[2][0], cs[2][1]) - BASE + 2.9, cs[2][1]];
  const bird = b.moving('toucan', canopyPv, { at: perch, label: 'Toucan', info: 'A toucan with a bill as long as its body. The bill is light and hollow, and it helps the bird reach fruit on thin branches and keep cool. Toucans eat fruit and spread the seeds across the forest.' });
  const body = G.blob(0.11, { seed: 3, amp: 0.05, ws: 14, hs: 10, squash: [1.5, 1, 0.85] });
  b.add(bird.part, body, b.std('#17181a', { rough: 0.6, name: 'toucan_black' }), { p: perch });
  b.add(bird.part, G.at(G.sphere(0.07, 12, 8), { s: [0.9, 1, 0.8] }), b.std('#f8f2d0', { rough: 0.6, name: 'toucan_throat' }), { p: [perch[0] + 0.12, perch[1] + 0.01, perch[2]] });
  b.add(bird.part, G.at(G.sphere(0.065, 12, 8)), b.std('#17181a', { rough: 0.6, name: 'toucan_black' }), { p: [perch[0] + 0.15, perch[1] + 0.07, perch[2]] });
  b.add(bird.part, G.extrudeB([[0, 0.035], [0.26, 0.02], [0.26, -0.015], [0.02, -0.04]], 0.06, { bevel: 0.01 }), b.std('#f2a22e', { rough: 0.4, coat: 0.4, name: 'toucan_bill' }), { p: [perch[0] + 0.19, perch[1] + 0.07, perch[2]] });
  b.add(bird.part, G.at(G.extrude([[0, 0.03], [-0.28, 0.02], [-0.28, -0.03], [0, -0.03]], 0.035), { p: [perch[0] - 0.14, perch[1] - 0.04, perch[2]], r: [0, 0, 0.1] }), b.std('#17181a', { rough: 0.6, name: 'toucan_black' }));
  for (const s of [-1, 1]) b.add(bird.part, G.at(G.sphere(0.1, 10, 6), { s: [1.3, 0.12, 0.5], r: [0.2 * s, 0, 0] }), b.std('#17181a', { rough: 0.6, name: 'toucan_black' }), { p: [perch[0] - 0.02, perch[1] + 0.01, perch[2] + s * 0.11] });

  const R = 1.4;
  const flight = Array.from({ length: 17 }, (_, k) => {
    const th = (k / 16) * Math.PI * 2;
    return [(k / 16) * 6, [R * (Math.cos(th) - 1), 0.25 * Math.sin(2 * th), R * Math.sin(th)]];
  });
  b.clip('fly', [
    { node: bird.pivot, move: flight, rotate: Array.from({ length: 17 }, (_, k) => [(k / 16) * 6, [0, -(k / 16) * Math.PI * 2, 0]]) },
  ]);
  const sway = Array.from({ length: 9 }, (_, k) => [(k / 8) * 4, [0, 0, Math.sin((k / 8) * Math.PI * 2) * 0.014]]);
  b.clip('sway', [{ node: canopyPv, rotate: sway }]);
}

const shell = ['part_terrain', 'part_soil_layers', 'part_river'];
export const actions = [
  { id: 'rain', label: 'Rain', description: 'A tropical downpour. Rainforests get two to ten metres of rain a year, and the canopy catches most of it before it reaches the ground.', parts: ['part_canopy_layer', 'part_river'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'rain_streaks', part: 'part_canopy_layer', params: { scale: 1.4 } }] },
  { id: 'transpiration', label: 'Forest breathing', description: 'The trees pull water up from the roots and release it as vapour through their leaves, which forms clouds and makes the forest produce much of its own rain.', parts: ['part_canopy_layer', 'part_emergent_layer'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'vapor_plume', part: 'part_canopy_layer', params: { scale: 0.7 } }] },
  { id: 'show_layers', label: 'Name the layers', description: 'Points out the four layers from top to bottom: emergent, canopy, understory and forest floor.', parts: ['part_emergent_layer', 'part_canopy_layer', 'part_understory_layer', 'part_forest_floor'], durationSec: 2, loop: false, reversible: true, effects: ['part_emergent_layer', 'part_canopy_layer', 'part_understory_layer', 'part_forest_floor'].map((part) => ({ id: 'label_pop', part })) },
  { id: 'fly', label: 'Toucan flies', description: 'The toucan leaves its branch, circles through the canopy and lands again.', parts: ['part_toucan'], durationSec: 6, loop: true, reversible: true },
  { id: 'sway', label: 'Wind in the canopy', description: 'The canopy, the understory and the vines sway a little in the wind.', parts: ['part_canopy_layer', 'part_understory_layer', 'part_forest_floor', 'part_lianas'], durationSec: 4, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the ground open to show how thin the soil is and how the roots spread wide and shallow instead of deep.', parts: [...shell, 'part_roots'], params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
