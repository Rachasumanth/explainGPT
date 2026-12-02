import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 41,
  lie: true,
  seg: 48,
  description: 'A whole watermelon with its green striped rind. Cut it open to see the red flesh and the black seeds, and how thin the rind is.',
  profile: [[0.0, 0.0], [3.5, 0.5], [7.4, 3.0], [8.6, 8.0], [8.4, 14.0], [7.2, 19.0], [3.4, 21.7], [0.0, 22.2]],
  skin: { paint: (x, y, z, nz) => { const a = Math.atan2(z, x); const s = Math.sin(a * 9 + nz(x * 0.2, y * 0.2, z * 0.2) * 2.2) > 0.1; return s ? [0.1, 0.38, 0.14] : [0.28, 0.6, 0.28]; }, rough: 0.4, coat: 0.5 },
  skinInfo: 'A tough green rind with darker stripes. It is almost all water, like the rest of the melon.',
  flesh: { color: '#e8334a' }, fleshScale: 0.86, fleshInfo: 'Red, sweet flesh that is about 92 per cent water. The colour comes from lycopene, the same pigment as in tomatoes.',
  core: { shape: 'ellipsoid', r: 2.4, h: 14, y: 11, color: '#f7a0a8', info: 'A paler heart where the seeds begin.' },
  seeds: { n: 40, size: 0.34, ring: 4.4, y: 11, spread: 0.7, color: '#1b1c1f', info: 'Black seeds scattered through the flesh. Some melons are bred without them.' },
  stem: { path: [[0, 21.8, 0], [0.3, 23, 0.2]], r: 0.5, color: '#6a8a3a', info: 'A short stalk that joined the melon to its vine.' },
});
