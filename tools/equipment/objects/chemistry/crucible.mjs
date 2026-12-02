import { rodGeo } from '../../chem.mjs';

// Crucible with a lid on a pipeclay triangle, metres.
export const meta = { grade: '9-12', description: 'A small porcelain crucible with a loose lid, sitting in a pipeclay triangle on a tripod. It is heated very hot to burn or decompose a solid, and the lid is lifted a little now and then to let air in. Light the burner and tilt the lid.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const tri = b.part('tripod', root, { label: 'Tripod', info: 'A steel tripod with a ring on top.', fixed: true });
  b.add(tri, G.at(G.torus(0.06, 0.004, 8, 36), { r: [Math.PI / 2, 0, 0] }), 'steel', { p: [0, 0.16, 0] });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; b.add(tri, rodGeo([Math.cos(a) * 0.06, 0.16, Math.sin(a) * 0.06], [Math.cos(a) * 0.085, 0.0, Math.sin(a) * 0.085], 0.0035, 8), 'steel'); }
  const pt = b.part('pipeclay_triangle', root, { label: 'Pipeclay triangle', info: 'Three pieces of clay pipe on wire, which holds the crucible over the flame. Clay survives a flame that would melt the steel.' });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const c = (((i + 1) % 3) / 3) * Math.PI * 2; b.add(pt, rodGeo([Math.cos(a) * 0.045, 0.165, Math.sin(a) * 0.045], [Math.cos(c) * 0.045, 0.165, Math.sin(c) * 0.045], 0.0045, 8), b.std('#e8e0d0', { rough: 0.9, name: 'pipeclay' })); }
  const cr = b.part('crucible', root, { label: 'Crucible', info: 'A little cup of porcelain that stands very high temperatures. The sample inside can be heated to red heat without the cup cracking.' });
  b.add(cr, G.profile([[0, 0.168], [0.012, 0.168], [0.02, 0.18], [0.026, 0.205], [0.0275, 0.21]], { seg: 28, smooth: 2 }), b.std('#f4f1ea', { rough: 0.3, coat: 0.7, double: true, name: 'porcelain' }));
  b.add(cr, G.profile([[0, 0.172], [0.012, 0.172], [0.018, 0.183], [0.022, 0.195], [0, 0.195]], { seg: 24, smooth: 1 }), b.std('#2f2a28', { rough: 0.9, name: 'sample' }));
  const lid = b.moving('lid', root, { at: [-0.029, 0.212, 0], label: 'Lid', info: 'A loose lid. It keeps the heat in, but it is not sealed, so it can be tilted to let air reach the sample and to let gas out.' });
  b.add(lid.part, G.profile([[0, 0.218], [0.016, 0.216], [0.03, 0.212]], { seg: 28 }), b.std('#f4f1ea', { rough: 0.3, coat: 0.7, double: true, name: 'porcelain' }), { p: [0, 0, 0] });
  b.add(lid.part, G.sphere(0.004, 8, 6), 'white', { p: [0, 0.219, 0] });
  const fp = b.group('pivot_flame', root, { p: [0, 0.02, 0], s: 0.001 });
  const fl = b.part('flame', fp, { label: 'Flame', info: 'A hot blue Bunsen flame. Its tip is the hottest part and touches the base of the crucible.' });
  b.add(fl, G.profile([[0, 0], [0.012, 0], [0.012, 0.012], [0.008, 0.1], [0, 0.145]], { seg: 20, smooth: 3 }), b.std('#5aa0ff', { emissive: '#3a78ff', alpha: 0.75, rough: 1, double: true, name: 'blue_flame' }));
  b.add(fl, G.cyl(0.012, 0.014, 0.03, 14), 'brass', { p: [0, -0.015, 0] });
  const off = [0.001, 0.001, 0.001];
  b.clip('heat', [{ node: fp, scale: [[0, off], [0.6, [1, 1, 1]], [4.4, [1, 1, 1]], [5, off]] }, { node: lid.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, 0, 0]], [2.2, [0, 0, 0.35]], [3.4, [0, 0, 0.35]], [4, [0, 0, 0]]] }]);
  b.clip('tilt_lid', [{ node: lid.pivot, rotate: [[0, [0, 0, 0]], [0.6, [0, 0, 0.4]], [1.4, [0, 0, 0.4]], [2, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'heat', label: 'Heat the crucible', description: 'The flame heats the crucible until it glows. The lid is lifted a little for air partway through, then put back.', parts: ['part_flame', 'part_crucible', 'part_lid'], durationSec: 5, loop: false, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_crucible' }] },
  { id: 'tilt_lid', label: 'Tilt the lid', description: 'The lid is tipped to one side, which lets air in to the hot sample and lets gases out.', parts: ['part_lid'], durationSec: 2, loop: false, reversible: true },
];
