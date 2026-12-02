// Plane mirror on a stand with a ray of light, metres.
export const meta = {
  grade: '6-8',
  description: 'A flat mirror on a stand with a narrow beam of light. The beam hits the mirror and bounces away at the same angle on the other side of the normal line.',
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Base board', info: 'A white board with a line drawn square to the mirror, called the normal.', fixed: true });
  b.add(base, G.rbox(0.34, 0.01, 0.24, 0.003), b.std('#f2f2ee', { rough: 0.6, name: 'board' }), { p: [0, 0.005, 0] });
  b.add(base, G.box(0.0015, 0.0006, 0.2), 'black', { p: [0, 0.0103, 0.0] });
  const mirror = b.part('mirror', root, { label: 'Mirror', info: 'A flat sheet of silvered glass. It reflects light so that the angle in equals the angle out.' });
  b.add(mirror, G.rbox(0.2, 0.09, 0.004, 0.001), b.std('#e9eef2', { metal: 1, rough: 0.04, name: 'mirror' }), { p: [0, 0.06, -0.09], r: [0, 0, 0] });
  b.add(mirror, G.rbox(0.206, 0.096, 0.004, 0.002), 'woodDark', { p: [0, 0.06, -0.0935] });
  const stand = b.part('stand', root, { label: 'Mirror stand', info: 'A block that holds the mirror upright.', fixed: true });
  b.add(stand, G.rbox(0.05, 0.016, 0.03, 0.003), 'iron', { p: [0, 0.018, -0.09] });
  const laser = b.part('laser', root, { label: 'Light source', info: 'A small lamp with a slit that makes a thin beam.', fixed: true });
  b.add(laser, G.rbox(0.05, 0.026, 0.026, 0.005), 'plastic:#2c3038', { p: [-0.1, 0.023, 0.1], r: [0, 0.45, 0] });
  const H = [0, 0.014, -0.088];
  const a = (40 * Math.PI) / 180;
  const len = 0.17;
  const rays = b.moving('rays', root, { at: H, label: 'Incident and reflected rays', info: 'The ray going in is the incident ray, the one coming out is the reflected ray. Both make 40 degrees with the normal.' });
  const beam = b.std('#ff4a3a', { emissive: '#ff2a1a', rough: 1, name: 'beam' });
  b.add(rays.part, G.sweep([[-Math.sin(a) * len, H[1], H[2] + Math.cos(a) * len], H], 0.0016, { seg: 2, radial: 6 }), beam);
  b.add(rays.part, G.sweep([H, [Math.sin(a) * len, H[1], H[2] + Math.cos(a) * len]], 0.0016, { seg: 2, radial: 6 }), beam);
  b.place(rays.pivot, { p: H, s: 0.001 });
  b.clip('reflect', [{ node: rays.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.0, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'reflect', label: 'Shine beam', description: 'A beam of light hits the mirror and bounces off at the same angle.', parts: ['part_rays', 'part_mirror'], durationSec: 1, loop: true, reversible: true, params: { clipLoop: false } },
];
