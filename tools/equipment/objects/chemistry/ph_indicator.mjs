// Universal indicator in five test tubes with a colour chart and a dropper, metres.
export const meta = {
  grade: '6-8',
  description: 'Five test tubes of universal indicator from strong acid to strong base, a pH colour chart, two litmus papers and a dropper. Add drops, compare the colours and read the pH.',
};

const TUBES = [
  { id: 'acid', ph: 1, color: '#e0262b', name: 'Strong acid, pH 1', info: 'Stomach acid and battery acid sit here. Universal indicator turns red.' },
  { id: 'weak_acid', ph: 4, color: '#f0902b', name: 'Weak acid, pH 4', info: 'Orange juice and vinegar are weak acids. The indicator is orange.' },
  { id: 'neutral', ph: 7, color: '#3fa84a', name: 'Neutral, pH 7', info: 'Pure water is neutral. The indicator is green.' },
  { id: 'weak_base', ph: 10, color: '#3b73d1', name: 'Weak base, pH 10', info: 'Baking soda and soap are weak bases. The indicator is blue.' },
  { id: 'base', ph: 13, color: '#7a4fb5', name: 'Strong base, pH 13', info: 'Bleach and oven cleaner are strong bases. The indicator is violet.' },
];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rack = b.part('rack', root, { label: 'Test tube rack', info: 'A wooden rack that holds the tubes upright.', fixed: true });
  b.add(rack, G.rbox(0.3, 0.012, 0.07, 0.003), 'wood', { p: [0, 0.006, 0] });
  b.add(rack, G.rbox(0.3, 0.012, 0.07, 0.003), 'wood', { p: [0, 0.06, 0] });
  for (const x of [-0.14, 0.14]) b.add(rack, G.rbox(0.012, 0.07, 0.07, 0.003), 'wood', { p: [x, 0.035, 0] });
  const tubes = [];
  const profile = [[0, 0], [0.009, 0.001], [0.0115, 0.01], [0.0115, 0.1], [0.0125, 0.103]];
  TUBES.forEach((t, i) => {
    const x = (i - 2) * 0.055;
    const part = b.part(`tube_${t.id}`, root, { label: t.name, info: t.info });
    b.add(part, G.profile(profile, { seg: 20 }), b.mat('glass!'), { p: [x, 0.012, 0] });
    b.add(part, G.profile([[0, 0.002], [0.0098, 0.01], [0.0098, 0.07], [0, 0.07]], { seg: 20 }), b.mat(`liquid:${t.color}`), { p: [x, 0.012, 0] });
    b.add(part, G.text(String(t.ph), { size: 0.01, depth: 0.0005, weight: 0.0014 }), 'black', { p: [x, 0.076, 0.0125] });
    tubes.push(part);
  });
  const chart = b.part('colour_chart', root, { label: 'pH colour chart', info: 'The colours of universal indicator at each pH from 1 to 14. Compare a tube to the strip to read its pH.' });
  b.add(chart, G.rbox(0.3, 0.05, 0.004, 0.001), 'white', { p: [0, 0.04, -0.06], r: [-0.25, 0, 0] });
  const cols = ['#e0262b', '#e8402a', '#f0602a', '#f0902b', '#f2c12e', '#cfd62f', '#3fa84a', '#2fa88a', '#2f98c8', '#3b73d1', '#4f5fc4', '#6a4fb5', '#7a3fa0', '#5a2a80'];
  cols.forEach((c, i) => b.add(chart, G.box(0.0205, 0.028, 0.0015), b.std(c, { rough: 0.5, name: `ph_${i + 1}` }), { p: [-0.1335 + i * 0.0205, 0.0405, -0.0575], r: [-0.25, 0, 0] }));
  const litmus = b.part('litmus_papers', root, { label: 'Litmus papers', info: 'Red litmus turns blue in a base and blue litmus turns red in an acid. They only tell you which side of neutral, not how strong.' });
  b.add(litmus, G.rbox(0.008, 0.001, 0.05, 0.0004), b.std('#d6453d', { rough: 0.9, name: 'red_litmus' }), { p: [0.22, 0.0016, 0.0] });
  b.add(litmus, G.rbox(0.008, 0.001, 0.05, 0.0004), b.std('#3b73d1', { rough: 0.9, name: 'blue_litmus' }), { p: [0.235, 0.0016, 0.0] });
  const drop = b.moving('dropper', root, { at: [0.0, 0.2, 0.0], label: 'Dropper', info: 'A glass tube with a rubber bulb. Squeeze to draw up liquid, squeeze again to let a drop fall.' });
  b.add(drop.part, G.profile([[0.002, 0.12], [0.0045, 0.14], [0.0045, 0.19]], { seg: 14 }), b.mat('glass!'), { p: [0, 0, 0.0] });
  b.add(drop.part, G.profile([[0.0, 0.19], [0.008, 0.195], [0.009, 0.212], [0.005, 0.226], [0.0, 0.228]], { seg: 14, smooth: 2 }), 'rubber');
  b.place(drop.pivot, { p: [0.0, 0.2, 0.0] });
  const drops = b.moving('drop', root, { at: [0.0, 0.12, 0.0], label: 'Falling drop', info: 'One drop of indicator solution.' });
  b.add(drops.part, G.sphere(0.0025, 10, 8), b.std('#3fa84a', { alpha: 0.9, rough: 0.1, name: 'drop' }), { p: [0.0, 0.12, 0.0] });
  b.place(drops.pivot, { p: [0.0, 0.12, 0.0], s: 0.001 });
  b.clip('add_drops', [
    { node: drop.pivot, move: [[0, [0, 0, 0]], [0.8, [0, 0, 0]], [1.0, [0, -0.01, 0]], [1.2, [0, 0, 0]], [2.2, [0, 0, 0]]] },
    { node: drops.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.9, [0.001, 0.001, 0.001]], [1.0, [1, 1, 1]], [1.5, [1, 1, 1]], [1.6, [0.001, 0.001, 0.001]]], move: [[0, [0, 0, 0]], [1.0, [0, 0, 0]], [1.6, [0, -0.07, 0]], [2.2, [0, -0.07, 0]]] },
  ]);
}

const names = TUBES.map((t) => `part_tube_${t.id}`);
export const actions = [
  { id: 'add_drops', label: 'Add a drop', description: 'The dropper moves over the neutral tube and lets a drop of indicator fall into it.', parts: ['part_dropper', 'part_drop', 'part_tube_neutral'], durationSec: 2.2, loop: false, reversible: true },
  { id: 'show_scale', label: 'Label the pH', description: 'Name every tube with its pH and what kind of solution it holds.', parts: names, durationSec: 1, loop: true, reversible: true, effects: names.map((p) => ({ id: 'label_pop', part: p })) },
  { id: 'swirl', label: 'Swirl', description: 'The liquid in every tube sloshes as if the rack were shaken.', parts: names, durationSec: 1, loop: true, reversible: true, effects: names.map((p) => ({ id: 'liquid_wave', part: p })) },
];
