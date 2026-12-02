import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 81,
  lie: true,
  description: 'A whole mango with a smooth yellow and red skin, sweet orange flesh and a flat stone in the middle. Cut it open to see how big the stone is.',
  profile: [[0.0, 0.0], [1.6, 0.5], [3.2, 2.4], [3.9, 5.0], [3.5, 8.0], [2.0, 10.0], [0.0, 10.8]],
  skin: { paint: (x, y, z, nz) => { const t = Math.min(1, Math.max(0, 0.5 + nz(x * 0.5, y * 0.3, z * 0.5) * 0.6 + y * 0.03 - 0.2)); return [0.95 - t * 0.1, 0.65 + t * 0.2 - 0.3 * (1 - t), 0.1 + (1 - t) * 0.1]; }, rough: 0.45, coat: 0.5 },
  skinInfo: 'Smooth skin that goes from green to yellow and red as the fruit ripens.',
  flesh: { color: '#f6b43a' }, fleshScale: 0.9, fleshInfo: 'Sweet, juicy, orange flesh. The colour is from carotene, the same pigment as in carrots.',
  core: { shape: 'ellipsoid', r: 1.5, h: 8.2, y: 5.3, rz: 0.55, color: '#ecd9a8', label: 'Stone', info: 'A large flat seed case. Inside it is the seed that can grow into a mango tree.' },
  stem: { path: [[0, 10.5, 0], [0.2, 11.6, 0.1]], r: 0.3, color: '#6a8a3a', info: 'The stalk that joined the mango to the tree.' },
});
