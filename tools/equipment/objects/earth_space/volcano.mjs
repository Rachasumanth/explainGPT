import { noise3, rng } from '../../kit.mjs';

// Stratovolcano on a block of rock layers, one unit is 100 m. The cutaway shows the magma chamber, the conduit up to
// the crater and a side vent, and the eruption pushes a lava flow down the flank and a cloud of ash above it.
export const meta = {
  grade: '6-8',
  unit: 100,
  description: 'A cone volcano on a block of rock layers. Cut it open to find the magma chamber and the conduit to the crater, then trigger an eruption with lava flow and an ash cloud.',
};

const W = 150;
const H = 52;
const R = 50;
const RC = 6.2;
const BASE = 20;
const CRATER_DEPTH = 2.6;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function build(b) {
  const { G } = b;
  const nz = noise3(7);
  const nz2 = noise3(19);
  // Height of the ground above the block top at x, z.
  const height = (x, z) => {
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const gullies = nz(Math.cos(a) * 4.5, Math.sin(a) * 4.5, r * 0.05) * smooth(6, 20, r) * (1 - smooth(46, 70, r));
    const cone = r < R ? H * Math.pow(1 - r / R, 1.55) : 0;
    let y = cone + gullies * 1.6 * (cone / H) + nz2(x * 0.05, 0.3, z * 0.05) * 0.6 * smooth(30, 70, r);
    if (r < RC * 1.6) {
      const rim = H * Math.pow(1 - RC / R, 1.55);
      y = rim + 0.5 * Math.cos((r / (RC * 1.6)) * Math.PI) * 0 - CRATER_DEPTH * (1 - smooth(RC * 0.2, RC, r)) * (1 - smooth(RC, RC * 1.6, r));
    }
    return Math.max(y, 0) + 0.35;
  };
  const rimY = H * Math.pow(1 - RC / R, 1.55) + 0.35;
  const craterFloor = BASE + rimY - CRATER_DEPTH;

  const wobble = b.group('pivot_volcano', b.root);

  // Rock layers: four slabs with a different rock in each, so the block reads as a cross-section.
  const bed = b.part('bedrock', wobble, { label: 'Rock layers', info: 'Layers of rock under the volcano. The deeper layers are older and denser. Magma pushes up through them.' });
  const strata = ['#4a4a52', '#8d7f77', '#b49a72', '#5d4733'];
  strata.forEach((c, i) => b.add(bed, G.rbox(W, BASE / 4, W, 0.25), b.std(c, { rough: 0.95, double: true, name: `strata_${i}` }), { p: [0, (BASE / 4) * (i + 0.5), 0] }));

  const ground = b.part('terrain', wobble, { label: 'Volcano slopes', info: 'The cone is built from layers of lava and ash from earlier eruptions. Gullies are cut by rain running down the flanks.' });
  const ter = G.terrain(W, W, height, { nx: 76, nz: 76 });
  G.paint(ter, (x, y, z, nx, ny) => {
    const h = y / H;
    const r = Math.hypot(x, z);
    const grass = [0.38, 0.5, 0.26];
    const forest = [0.2, 0.34, 0.18];
    const rock = [0.45, 0.42, 0.39];
    const ash = [0.2, 0.19, 0.19];
    const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
    let c = mix(grass, forest, smooth(0.03, 0.18, h));
    c = mix(c, rock, Math.min(1, smooth(0.32, 0.55, h) + smooth(0.78, 0.5, ny) * smooth(0.1, 0.3, h)));
    c = mix(c, ash, smooth(0.8, 1.0, h));
    if (r < RC * 1.2) c = mix(c, [0.62, 0.25, 0.1], 0.5);
    return c;
  });
  b.add(ground, ter, b.std('#ffffff', { rough: 0.95, double: true, name: 'terrain' }), { p: [0, BASE, 0] });

  const rand = rng('volcano-trees');
  const trees = [];
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2;
    const r = 20 + rand() * 50;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(x) > W / 2 - 3 || Math.abs(z) > W / 2 - 3) continue;
    const y = height(x, z);
    if (y > H * 0.3) continue;
    const s = 0.9 + rand() * 0.7;
    trees.push(G.at(G.cone(0.9 * s, 3.2 * s, 7), { p: [x, BASE + y + 1.5 * s, z] }));
  }
  const forest = b.part('forest', wobble, { label: 'Forest', info: 'Trees on the lower slopes. Volcanic soil is rich, which is why people have farmed around volcanoes for thousands of years.' });
  b.add(forest, G.merge(trees), 'plastic:#2f5e2c');

  // Crater rim and the lava pool in it
  const crater = b.part('crater', wobble, { label: 'Crater', info: 'The bowl at the top where the conduit opens. Gas, ash and lava leave the volcano here.' });
  b.add(crater, G.paint(G.profile([[RC * 1.1, BASE + rimY + 0.2], [RC * 0.85, BASE + rimY - 0.6], [RC * 0.5, craterFloor + 0.5], [RC * 0.35, craterFloor + 0.2]], { seg: 28, smooth: 4 }), () => [0.22, 0.12, 0.09]), b.std('#ffffff', { rough: 1, double: true, name: 'crater_wall' }));
  b.add(crater, G.cyl(RC * 0.42, RC * 0.42, 0.2, 24), 'lava', { p: [0, craterFloor + 0.15, 0] });

  // Plumbing under the cone
  const chamberC = [0, BASE * 0.42, 0];
  const chamber = b.part('magma_chamber', wobble, { label: 'Magma chamber', info: 'A pocket of molten rock several kilometres down. When pressure builds, the magma looks for a way up.' });
  b.add(chamber, G.blob(8, { seed: 11, amp: 0.22, freq: 1.7, squash: [1.5, 0.75, 1.25] }), 'lava', { p: chamberC });
  const conduit = b.part('conduit', wobble, { label: 'Conduit', info: 'The pipe that carries magma from the chamber to the crater.' });
  const path = [chamberC, [0.8, BASE * 0.7, 0.4], [-0.6, BASE + 6, -0.3], [0, BASE + rimY * 0.55, 0.2], [0, craterFloor + 0.2, 0]];
  b.add(conduit, G.sweep(path, (t) => 2.4 - t * 1.0, { seg: 30, radial: 12 }), 'lava');
  const vent = b.part('side_vent', wobble, { label: 'Side vent', info: 'A branch of the conduit that reaches the surface on the flank. Some eruptions start here instead of at the summit.' });
  b.add(vent, G.sweep([[0.5, BASE + 6, 0], [9, BASE + 7.5, 4], [18, BASE + 8, 10], [22, BASE + height(22, 11) - 0.2, 11]], 0.9, { seg: 14, radial: 8 }), 'lava');
  b.add(vent, G.at(G.cone(2.8, 2.2, 14), { p: [22, BASE + height(22, 11) + 0.6, 11] }), b.std('#3a2f2a', { rough: 1, name: 'cinder' }));

  // Lava flow, hidden until the eruption, growing outwards from the crater rim
  const a0 = -0.9;
  const rimPt = [Math.cos(a0) * RC * 1.15, BASE + rimY + 0.3, Math.sin(a0) * RC * 1.15];
  const flowPts = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const r = RC * 1.15 + t * (R * 0.78 - RC * 1.15);
    const a = a0 + Math.sin(t * 5) * 0.12;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    return [x, BASE + height(x, z) + 0.45, z];
  });
  const flow = b.moving('lava_flow', wobble, { at: rimPt, label: 'Lava flow', info: 'Molten rock running down the slope. It cools into dark, hard rock as it travels.' });
  b.add(flow.part, G.sweep(flowPts, (t) => 1.5 - t * 0.9, { seg: 40, radial: 8 }), 'lava');
  b.place(flow.pivot, { p: rimPt, s: 0.001 });

  // Ash cloud, hidden until the eruption
  const cloud = b.moving('ash_cloud', wobble, { at: [0, BASE + rimY, 0], label: 'Ash cloud', info: 'Gas and ash thrown high into the air. Ash can drift for thousands of kilometres and block sunlight.' });
  const puffs = [[0, 12, 0, 7], [6, 20, 2, 8.5], [-5, 24, -2, 9], [1, 32, 1, 10], [8, 38, -3, 8], [-7, 40, 4, 7], [0, 46, 0, 8]].map(([x, y, z, r], i) => G.at(G.blob(r, { seed: 30 + i, amp: 0.16, freq: 1.3, ws: 18, hs: 12 }), { p: [x, BASE + rimY + y, z] }));
  b.add(cloud.part, G.merge(puffs), b.std('#6b6661', { rough: 1, alpha: 0.9, name: 'ash' }));
  b.place(cloud.pivot, { p: [0, BASE + rimY, 0], s: 0.001 });

  // Travelling magma, for the rising-magma action
  const pulse = b.moving('rising_magma', wobble, { at: chamberC, label: 'Rising magma', info: 'A pulse of fresh magma climbing the conduit. As it rises the pressure drops, gas bubbles out and the magma speeds up.' });
  b.add(pulse.part, G.sphere(3.0, 20, 14), b.std('#ffd24a', { emissive: '#ffb020', rough: 0.6, name: 'hot_magma' }), { p: chamberC });
  b.place(pulse.pivot, { p: chamberC, s: 0.001 });

  // ---- animations ----
  b.clip('erupt', [
    { node: flow.pivot, scale: [[0, [0.001, 0.001, 0.001]], [2.5, [0.001, 0.001, 0.001]], [8, [1, 1, 1]]] },
    { node: cloud.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1, [0.3, 0.3, 0.3]], [6, [1, 1, 1]]], move: [[0, [0, 0, 0]], [6, [0, 10, 0]]] },
    { node: wobble, move: [[0, [0, 0, 0]], [0.1, [0.15, 0, 0.1]], [0.2, [-0.15, 0, -0.1]], [0.3, [0.1, 0, 0.12]], [0.4, [0, 0, 0]], [8, [0, 0, 0]]] },
  ]);
  b.clip('magma_rise', [
    { node: pulse.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [1, 1, 1]], [4.5, [0.8, 0.8, 0.8]], [5, [0.001, 0.001, 0.001]]], move: path.map(([x, y, z], i) => [(i / (path.length - 1)) * 5, [x - chamberC[0], y - chamberC[1], z - chamberC[2]]]) },
  ]);
  const shake = Array.from({ length: 13 }, (_, i) => [i * 0.1, i % 2 ? [0.25 * (i % 4 === 1 ? 1 : -1), 0, 0.2 * (i % 3 === 0 ? 1 : -1)] : [0, 0, 0]]);
  shake[12] = [1.2, [0, 0, 0]];
  b.clip('rumble', [{ node: wobble, move: shake }]);
}

const shell = ['part_terrain', 'part_bedrock'];

export const actions = [
  { id: 'erupt', label: 'Erupt', description: 'The volcano erupts: fire and smoke from the crater, a lava flow down the slope and an ash cloud rising.', parts: ['part_crater', 'part_lava_flow', 'part_ash_cloud'], durationSec: 8, loop: false, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_crater', params: { scale: 0.22 } }, { id: 'vapor_plume', part: 'part_crater', params: { scale: 0.45 } }] },
  { id: 'magma_rise', label: 'Magma rises', description: 'A pulse of magma climbs from the chamber through the conduit to the crater.', parts: ['part_magma_chamber', 'part_conduit', 'part_rising_magma'], durationSec: 5, loop: false, reversible: true },
  { id: 'rumble', label: 'Rumble', description: 'The ground shakes the way it does before an eruption.', parts: ['part_terrain'], durationSec: 1.2, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the volcano open to show the magma chamber, the conduit, the side vent and the rock layers.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
