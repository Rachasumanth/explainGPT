import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 61,
  description: 'A whole onion with its papery skin and white layers inside. Cut it open to see the rings and the small green shoot in the middle.',
  profile: [[0.0, 0.3], [1.6, 0.4], [3.2, 1.4], [3.9, 3.2], [3.5, 5.0], [2.2, 6.4], [0.9, 7.4], [0.3, 8.2]],
  skin: { paint: (x, y, z, nz) => { const d = nz(x * 3, y * 1.2, z * 3) * 0.08; return [0.72 + d, 0.46 + d, 0.2 + d]; }, rough: 0.7, coat: 0.2 },
  skinInfo: 'Dry papery skin that stops the onion drying out and keeps it for months.',
  flesh: { color: '#f2e6f2' }, fleshScale: 0.9, fleshInfo: 'Layers of thick, juicy leaf bases wrapped round each other. They store food for the plant. Sulfur compounds in them make your eyes water.',
  core: { shape: 'cyl', r: 0.45, h: 4.2, y: 3.4, color: '#b8d98a', info: 'The bud in the middle. It would grow into the next shoot if the onion were planted.' },
  stem: { path: [[0, 7.6, 0], [0.1, 8.4, 0], [0.2, 9.0, 0.1]], r: 0.2, color: '#c8a060', info: 'The dried neck where the green leaves were.' },
});
