import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 91,
  lie: true,
  seg: 28,
  description: 'A whole carrot with its orange root and green leaves. Cut it open to see the paler core running down the middle.',
  profile: [[0.0, 0.0], [0.3, 0.6], [0.9, 3.5], [1.5, 8.0], [1.9, 12.5], [1.8, 14.0], [0.0, 14.4]],
  skin: { paint: (x, y, z, nz) => { const r = nz(x * 6, y * 0.6, z * 6) * 0.05; return [0.95 + r, 0.5 + r, 0.08]; }, rough: 0.6, coat: 0.2 },
  skinInfo: 'Thin orange skin with small rings where side roots once grew.',
  flesh: { color: '#f69a2a' }, fleshScale: 0.9, fleshInfo: 'Crunchy, sweet root full of carotene. The body turns carotene into vitamin A.',
  core: { shape: 'cyl', r: 0.55, h: 13, y: 7.2, color: '#f8c070', info: 'A paler core of tubes that carried water up from the soil to the leaves.' },
  stem: { path: [[0, 14.2, 0], [0.1, 15, 0], [0.3, 16.6, 0.2]], r: 0.4, color: '#4f9a3a', info: 'The top of the root, where the green leaves grew.' },
});
