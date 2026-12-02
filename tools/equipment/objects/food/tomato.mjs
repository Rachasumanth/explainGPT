import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 21,
  description: 'A whole tomato with a green calyx. It is a fruit, and cutting it shows the seeds in jelly in separate chambers.',
  profile: [[0.0, 0.3], [2.4, 0.2], [3.8, 1.1], [4.2, 2.6], [3.6, 4.2], [2.0, 5.0], [0.6, 4.7], [0.0, 4.3]],
  skin: { color: '#d63a2c', rough: 0.3, coat: 0.8 },
  skinInfo: 'A thin glossy skin that keeps the juice in.',
  flesh: { color: '#e8553a' }, fleshScale: 0.9, fleshInfo: 'Soft flesh with a lot of water and a little acid.',
  core: { shape: 'ellipsoid', r: 1.4, h: 2.6, y: 2.7, color: '#f4a07a', info: 'A firm centre where the chambers meet.' },
  seeds: { n: 16, size: 0.22, ring: 2.1, y: 2.7, spread: 0.18, color: '#f2e6b0', info: 'Seeds covered in jelly. The jelly stops them sprouting inside the fruit.' },
  stem: { path: [[0, 4.5, 0], [0, 5.1, 0]], r: 0.22, color: '#3f9a4a', sepals: true, info: 'The green star on top is the calyx, what is left of the flower.' },
});
