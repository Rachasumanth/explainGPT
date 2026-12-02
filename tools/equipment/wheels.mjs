import { G } from './kit.mjs';

/**
 * A wheel with a tyre and a rim, axis along Z, on its own spin pivot at `at`. Rotate the returned pivot about Z in a clip to roll it.
 * `R` is the tyre radius and `W` its width. The part is `wheel_<id>`.
 */
export function addWheel(b, parent, id, { R, W, at, label, info, rim = '#c9ced4', spokes = 5, inner = false }) {
  const piv = b.group(`pivot_wheel_${id}`, parent, { p: at });
  const part = b.part(`wheel_${id}`, piv, { label, info });
  const rr = R * 0.62;
  const tyre = G.profile([[rr, -W / 2], [R * 0.9, -W / 2], [R * 0.98, -W * 0.38], [R, 0], [R * 0.98, W * 0.38], [R * 0.9, W / 2], [rr, W / 2]], { seg: 28, smooth: 2 }).rotateX(Math.PI / 2);
  b.add(part, tyre, b.std('#1b1c1f', { rough: 0.92, double: true, name: 'tyre' }));
  const hub = G.profile([[0, -W * 0.3], [rr, -W * 0.3], [rr, W * 0.3], [0, W * 0.3]], { seg: 24 }).rotateX(Math.PI / 2);
  b.add(part, hub, b.std(rim, { metal: 0.6, rough: 0.45, double: true, name: 'rim' }));
  if (!inner) b.add(part, G.merge(Array.from({ length: spokes }, (_, i) => G.box(rr * 0.9, rr * 0.22, W * 0.12).translate(rr * 0.45, 0, 0).rotateZ((i / spokes) * Math.PI * 2).translate(0, 0, W * 0.34))), b.std('#8d939b', { metal: 0.6, rough: 0.5, name: 'spokes' }));
  return piv;
}
