// Mortar and pestle, metres.
export const meta = { grade: '6-8', description: 'A porcelain mortar bowl with a pestle and a heap of crystals. Press and turn the pestle to grind the crystals into powder, which dissolves faster and reacts faster because there is more surface.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const m = b.part('mortar', root, { label: 'Mortar', info: 'A thick bowl of porcelain with a rough inside. The roughness gives the pestle something to grip while it crushes.', fixed: true });
  b.add(m, G.profile([[0, 0], [0.032, 0], [0.04, 0.008], [0.058, 0.03], [0.062, 0.05], [0.066, 0.055], [0.066, 0.058], [0.058, 0.058], [0.054, 0.05], [0.04, 0.026], [0.0, 0.016]], { seg: 36, smooth: 2 }), b.std('#f4f1ea', { rough: 0.35, coat: 0.5, double: true, name: 'mortar' }));
  b.add(m, G.rbox(0.014, 0.01, 0.02, 0.004), b.std('#f4f1ea', { rough: 0.35, coat: 0.5, name: 'mortar' }), { p: [0.068, 0.056, 0] });
  const pow = b.group('pivot_powder', root, { p: [0, 0.017, 0], s: [1, 1, 1] });
  const cryst = b.part('crystals', root, { label: 'Crystals', info: 'Lumps of crystal. Grinding breaks them into smaller and smaller pieces.' });
  const chunks = [];
  for (let i = 0; i < 14; i++) { const a = i * 2.4; const r = 0.022 * Math.sqrt((i + 0.5) / 14); chunks.push(G.at(G.rbox(0.011, 0.01, 0.011, 0.002), { p: [Math.cos(a) * r, 0.017 + 0.004 + (i % 3) * 0.002, Math.sin(a) * r], r: [i, i * 1.3, 0] })); }
  b.add(cryst, G.merge(chunks), b.std('#8fd0e8', { alpha: 0.8, rough: 0.1, name: 'crystal' }));
  const powder = b.part('powder', pow, { label: 'Powder', info: 'The same material ground fine. A fine powder has far more surface area than the same mass of lumps, so it dissolves and reacts much faster.' });
  b.add(powder, G.profile([[0, 0], [0.026, 0], [0.034, 0.003], [0, 0.007]], { seg: 24 }), b.std('#cfe8f0', { rough: 1, name: 'powder' }), { p: [0, 0, 0] });
  pow.setScale([1, 0.001, 1]);
  const pe = b.moving('pestle', root, { at: [0, 0.058, 0], label: 'Pestle', info: 'A heavy stick with a rounded end. You press down and turn it, which crushes the crystals between the pestle and the rough bowl.' });
  b.add(pe.part, G.profile([[0.0, 0.018], [0.014, 0.022], [0.011, 0.07], [0.009, 0.14], [0.011, 0.16], [0.0, 0.162]], { seg: 20, smooth: 2 }), b.std('#f4f1ea', { rough: 0.35, coat: 0.5, name: 'pestle' }), { p: [0, 0, 0] });
  b.place(pe.pivot, { p: [0, 0.058, 0], r: [0, 0, 0] });
  const spin = Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI * 4; return [(k / 12) * 4, [Math.cos(a) * 0.01 - 0.01, 0, Math.sin(a) * 0.01]]; });
  b.clip('grind', [
    { node: pe.pivot, move: spin },
    { node: pow, scale: [[0, [1, 0.001, 1]], [1, [1, 0.001, 1]], [4, [1, 1, 1]]] },
  ]);
}

export const actions = [{ id: 'grind', label: 'Grind', description: 'The pestle presses and circles in the bowl. The lumps are crushed and a layer of fine powder builds up.', parts: ['part_pestle', 'part_crystals', 'part_powder'], durationSec: 4, loop: false, reversible: true }];
