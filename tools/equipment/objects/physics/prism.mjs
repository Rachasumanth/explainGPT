import { plate } from '../../recipes.mjs';

// Glass prism splitting white light, metres.
export const meta = {
  grade: '6-8',
  description: 'A triangular glass prism on a board. A beam of white light goes in on one side and a fan of colours, red to violet, comes out on the other.',
};

const COLORS = ['#ff3b30', '#ff9f0a', '#ffe14d', '#34c759', '#3b82f6', '#8b5cf6'];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'board', 0.46, 0.26, 0.012, b.std('#1d2330', { rough: 0.6, name: 'dark_board' }), { label: 'Board', info: 'A dark board so the light shows up.' });
  const prism = b.part('prism', root, { label: 'Glass prism', info: 'Glass slows light and bends it. Violet slows more than red, so the colours bend by different amounts and spread out.' });
  const tri = [[-0.04, -0.035], [0.04, -0.035], [0.0, 0.0335]];
  b.add(prism, G.at(G.extrudeB(tri, 0.07, { bevel: 0.002 }), { r: [Math.PI / 2, 0, 0], p: [0.0, 0.012 + 0.035, 0.0] }), b.std('#8fc8e8', { alpha: 0.55, rough: 0.02, coat: 1, double: true, name: 'prism_glass' }));
  const src = b.part('lamp', root, { label: 'Light box', info: 'A lamp behind a narrow slit that makes a thin beam of white light.', fixed: true });
  b.add(src, G.rbox(0.07, 0.04, 0.05, 0.006), 'plastic:#2c3038', { p: [-0.185, 0.032, 0.0] });
  b.add(src, G.box(0.002, 0.012, 0.0015), b.std('#fffbe0', { emissive: '#fff2b0', name: 'slit' }), { p: [-0.149, 0.032, 0.0], r: [0, 0, 0] });
  const incident = b.moving('white_beam', root, { at: [-0.04, 0.0305 + 0.012, 0], label: 'White beam', info: 'White light is a mix of every colour.' });
  b.add(incident.part, G.sweep([[-0.148, 0.044, 0], [-0.03, 0.044, 0]], 0.0013, { seg: 2, radial: 6 }), b.std('#fffbe0', { emissive: '#fff2b0', rough: 1, name: 'white_ray' }));
  b.place(incident.pivot, { p: [-0.04, 0.044, 0], s: 0.001 });
  const spectrum = b.moving('spectrum', root, { at: [0.025, 0.044, 0], label: 'Spectrum', info: 'Red bends least and violet most. Raindrops do the same thing and make a rainbow.' });
  COLORS.forEach((c, i) => {
    const spread = (i - 2.5) * 0.045;
    b.add(spectrum.part, G.sweep([[0.025, 0.044, 0], [0.19, 0.044 - 0.03 + spread * 0.75, spread * 0.0 + 0.0]].map(([x, y, z]) => [x, y, i * 0.0 + z - (i - 2.5) * 0.012]), 0.0013, { seg: 2, radial: 6 }), b.std(c, { emissive: c, rough: 1, name: `ray_${i}` }));
  });
  b.place(spectrum.pivot, { p: [0.025, 0.044, 0], s: 0.001 });
  b.clip('disperse', [
    { node: incident.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [1, 1, 1]]] },
    { node: spectrum.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [0.001, 0.001, 0.001]], [1.3, [1, 1, 1]]] },
  ]);
}

export const actions = [
  { id: 'disperse', label: 'Split the light', description: 'A beam of white light enters the prism and leaves as a fan of colours from red to violet.', parts: ['part_white_beam', 'part_prism', 'part_spectrum'], durationSec: 1.3, loop: true, reversible: true, params: { clipLoop: false } },
];
