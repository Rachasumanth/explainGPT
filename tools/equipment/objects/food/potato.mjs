import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 71,
  lie: true,
  description: 'A whole potato with brown skin and pale flesh. A potato is an underground stem: the dark spots are eyes where new shoots would grow.',
  profile: [[0.0, 0.0], [1.8, 0.4], [3.0, 1.8], [3.4, 4.0], [3.1, 6.4], [2.0, 7.8], [0.0, 8.4]],
  skin: { paint: (x, y, z, nz) => { const s = nz(x * 2, y * 2, z * 2) * 0.1; const eye = nz(x * 7 + 5, y * 7, z * 7) > 0.72; return eye ? [0.25, 0.17, 0.1] : [0.62 + s, 0.47 + s, 0.28 + s]; }, rough: 0.9, coat: 0 },
  skinInfo: 'Thin brown skin with dark eyes. Eyes sprout when the potato is left in the light.',
  flesh: { color: '#f3e6a8' }, fleshScale: 0.94, fleshInfo: 'Starchy flesh: a store of energy for a new plant, and a food for people.',
  core: { shape: 'ellipsoid', r: 1.2, h: 5.5, y: 4.2, color: '#ede0a0', alpha: 0.7, label: 'Vascular ring', info: 'A ring of tubes under the skin that carried water and sugar into the tuber.' },
});
