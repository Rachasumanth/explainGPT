import * as THREE from 'three';
import { G } from './kit.mjs';

/**
 * A square block of ground for landscape and building scenes: stacked soil layers, a painted height field on top and
 * walls between them so the sides are closed. `ground(x, z)` is a height in the object's units; `minH` is its lowest value.
 * Returns the parts and `surface(x, z)`, the y of the top of the ground.
 */
export function terrainBlock(b, parent, { W, ground, minH = 0, slabs, paint, label = 'Ground', info = 'The ground the scene stands on.', soilLabel = 'Soil layers', soilInfo = 'Layers of earth under the ground, each a different colour.', nx = 90 }) {
  const total = slabs.reduce((s, [, h]) => s + h, 0);
  const lift = 0.02 - minH;
  const surface = (x, z) => total + lift + ground(x, z);
  const soil = b.part('soil_layers', parent, { label: soilLabel, info: soilInfo });
  slabs.forEach(([c, h], i) => {
    const y0 = slabs.slice(0, i).reduce((s, [, hh]) => s + hh, 0);
    b.add(soil, G.box(W, h, W), b.std(c, { rough: 1, double: true, name: `soil_${i}` }), { p: [0, total - y0 - h / 2, 0] });
  });
  const wall = [];
  const N = nx;
  for (const [fx, fz] of [[(t) => -W / 2 + t * W, () => -W / 2], [(t) => -W / 2 + t * W, () => W / 2], [() => -W / 2, (t) => -W / 2 + t * W], [() => W / 2, (t) => -W / 2 + t * W]]) {
    const pos = [];
    const idx = [];
    for (let i = 0; i <= N; i++) {
      const x = fx(i / N);
      const z = fz(i / N);
      pos.push(x, total, z, x, surface(x, z), z);
      if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    wall.push(geo);
  }
  b.add(soil, G.merge(wall), b.std(slabs[0][0], { rough: 1, double: true, name: 'soil_wall' }));
  const terrain = b.part('terrain', parent, { label, info });
  const ter = G.terrain(W, W, (x, z) => surface(x, z), { nx, nz: nx });
  if (paint) G.paint(ter, paint);
  b.add(terrain, ter, b.std('#ffffff', { rough: 0.95, double: true, name: 'ground' }));
  return { terrain, soil, surface, total, lift };
}

/** A stack of boxes that narrows to the top, as a stepped pyramid. Returns geometries, courses from the bottom. */
export function steppedPyramid({ half, height, courses, top = 0, at = [0, 0, 0], paint }) {
  const out = [];
  const h = height / courses;
  for (let i = 0; i < courses; i++) {
    const t = (i + 0.5) / courses;
    const w = Math.max(half * 2 * (1 - t) + top, 0.01);
    const g = G.box(w, h * 0.985, w);
    if (paint) G.paint(g, (x, y, z) => paint(i, courses, x, y, z));
    out.push(G.at(g, { p: [at[0], at[1] + h * (i + 0.5), at[2]] }));
  }
  return out;
}
