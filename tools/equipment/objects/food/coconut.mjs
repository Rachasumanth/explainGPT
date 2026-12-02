import { fruitObject } from '../../fruit.mjs';
export const { meta, build, actions } = fruitObject({
  seed: 51,
  description: 'A whole coconut with its hairy husk, hard shell, white meat and water inside. Cut it open to find the water.',
  profile: [[0.0, 0.0], [3.2, 0.4], [5.6, 2.4], [6.2, 5.2], [5.4, 8.4], [3.0, 10.6], [0.0, 11.2]],
  skin: { paint: (x, y, z, nz) => { const h = nz(x * 3, y * 0.8, z * 3) * 0.1; return [0.42 + h, 0.28 + h, 0.16]; }, rough: 0.95, coat: 0 },
  skinInfo: 'A husk of coarse fibres that lets the coconut float across the sea for months.',
  flesh: { color: '#fbf6ec' }, fleshScale: 0.82, fleshInfo: 'The white meat, rich in fat. It is the part grated, pressed for coconut milk or dried.',
  core: { shape: 'ellipsoid', r: 3.9, h: 7.6, y: 5.6, color: '#bfe4f2', alpha: 0.7, label: 'Coconut water', info: 'The clear liquid in the middle. Young coconuts have the most.' },
  seeds: { n: 3, size: 0.45, ring: 0.6, y: 10, color: '#2a1c10', label: 'Eyes', info: 'Three dark spots at one end. The seedling grows out of one of them.' },
});
