// Bunsen burner, metres.
export const meta = { grade: '6-8', description: 'A Bunsen burner with a gas inlet, a barrel and an air collar. Light it, then turn the collar: with the hole shut the flame is yellow and sooty, and with it open the flame is blue and hot.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('base', root, { label: 'Base', info: 'A heavy round foot so the burner cannot tip over.', fixed: true });
  b.add(base, G.profile([[0, 0], [0.05, 0], [0.052, 0.006], [0.04, 0.018], [0.014, 0.025], [0.011, 0.03]], { seg: 40, smooth: 2 }), 'iron');
  const inlet = b.part('gas_inlet', root, { label: 'Gas inlet', info: 'A brass nozzle where the rubber gas tube pushes on. The gas goes up the barrel through a tiny jet.', fixed: true });
  b.add(inlet, G.at(G.cyl(0.0045, 0.0045, 0.04, 10), { r: [0, 0, Math.PI / 2] }), 'brass', { p: [0.04, 0.02, 0] });
  b.add(inlet, G.at(G.rcyl(0.006, 0.01, 0.0015, 12), { r: [0, 0, Math.PI / 2] }), 'brass', { p: [0.062, 0.02, 0] });
  const barrel = b.part('barrel', root, { label: 'Barrel', info: 'A tall tube. Gas and air mix in it before they burn at the top.' });
  b.add(barrel, G.profile([[0.008, 0.03], [0.011, 0.034], [0.011, 0.16], [0.0125, 0.165], [0.0125, 0.172]], { seg: 28 }), b.std('#c9a24a', { metal: 1, rough: 0.3, double: true, name: 'barrel' }));
  const col = b.moving('collar', root, { at: [0, 0.055, 0], label: 'Air collar', info: 'A sleeve with holes. Turning it opens or closes the air holes in the barrel.' });
  b.add(col.part, G.profile([[0.0125, 0.04], [0.0125, 0.07]], { seg: 28 }), 'steel');
  for (const a of [0, Math.PI]) b.add(col.part, G.box(0.006, 0.02, 0.002), 'black', { p: [Math.sin(a) * 0.0127, 0.055, Math.cos(a) * 0.0127], r: [0, a, 0] });
  const pv = b.group('pivot_flame', root, { p: [0, 0.172, 0], s: [1, 0.001, 1] });
  const flame = b.part('flame', pv, { label: 'Flame', info: 'A blue flame shows complete burning with plenty of air: no soot and the most heat. A yellow flame has too little air.' });
  b.add(flame, G.profile([[0.0, 0], [0.011, 0.0], [0.012, 0.012], [0.008, 0.045], [0.0, 0.08]], { seg: 20, smooth: 3 }), b.std('#5aa0ff', { emissive: '#3a78ff', alpha: 0.75, rough: 1, double: true, name: 'blue_flame' }));
  b.add(flame, G.profile([[0.0, 0.0], [0.006, 0.0], [0.006, 0.01], [0.0, 0.03]], { seg: 14, smooth: 2 }), b.std('#cfe6ff', { emissive: '#9fc8ff', rough: 1, double: true, name: 'cone' }));
  b.clip('light', [{ node: pv, scale: [[0, [1, 0.001, 1]], [0.4, [1.2, 0.6, 1.2]], [1.0, [1, 1, 1]]] }]);
  b.clip('adjust_air', [{ node: col.pivot, rotate: [[0, [0, 0, 0]], [1.0, [0, 1.6, 0]], [2.0, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'light', label: 'Light', description: 'The burner is lit and a steady blue flame forms above the barrel.', parts: ['part_flame', 'part_barrel'], durationSec: 1.0, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'flame_flicker', part: 'part_flame', params: { scale: 0.18 } }] },
  { id: 'adjust_air', label: 'Turn the collar', description: 'The collar turns open and closed, which is how the flame is changed between yellow and blue.', parts: ['part_collar'], durationSec: 2, loop: false, reversible: true },
];
