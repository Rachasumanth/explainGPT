// Carbon film resistor, one unit is a millimetre.
export const meta = { grade: '6-8', unit: 0.001, description: 'A resistor with its coloured bands, ceramic body and two wire leads. The bands spell out its value: here brown, black, red, gold means 1000 ohms, give or take 5 per cent.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  b.root.setTranslation([0, 0.0041, 0]);
  const body = b.part('body', root, { label: 'Body', info: 'A ceramic rod with a thin film of carbon on it. The film is what resists the current.' });
  b.add(body, G.at(G.rcyl(1.2, 5.8, 0.3, 20), { r: [0, 0, Math.PI / 2] }), b.std('#d9c39a', { rough: 0.6, coat: 0.2, name: 'resistor' }), { p: [0, 3.5, 0] });
  b.add(body, G.at(G.rcyl(1.5, 1.1, 0.3, 20), { r: [0, 0, Math.PI / 2] }), b.std('#d9c39a', { rough: 0.6, name: 'cap' }), { p: [-3.2, 3.5, 0] });
  b.add(body, G.at(G.rcyl(1.5, 1.1, 0.3, 20), { r: [0, 0, Math.PI / 2] }), b.std('#d9c39a', { rough: 0.6, name: 'cap' }), { p: [3.2, 3.5, 0] });
  const bands = b.part('bands', root, { label: 'Colour bands', info: 'The first two bands are digits, the third is a multiplier and the last is the tolerance. Brown is 1, black is 0, red is times 100 and gold is 5 per cent.' });
  [['#7a4a2a', -2.3], ['#1b1c1f', -1.1], ['#d6232b', 0.1], ['#c9a24a', 2.0]].forEach(([c, x]) => b.add(bands, G.at(G.cyl(1.24, 1.24, 0.65, 20), { r: [0, 0, Math.PI / 2] }), b.std(c, { rough: 0.5, name: 'band' }), { p: [x, 3.5, 0] }));
  const leads = b.part('leads', root, { label: 'Leads', info: 'Tinned copper wires that go through the holes of a circuit board.' });
  for (const s of [-1, 1]) {
    b.add(leads, G.sweep([[s * 4.0, 3.5, 0], [s * 5.4, 3.5, 0], [s * 6.8, 2.5, 0], [s * 6.8, -4, 0]], 0.28, { seg: 12, radial: 6 }), 'steel');
  }
  b.add(leads, G.text('1K', { size: 1.0, depth: 0.1, weight: 0.12 }), 'black', { p: [0, 5.0, 0] });
}

export const actions = [
  { id: 'warm', label: 'Pass current', description: 'Current heats the resistor and it glows faintly: the energy it takes from the current turns into heat.', parts: ['part_body'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_body' }] },
  { id: 'read_value', label: 'Read the bands', description: 'Names every band with its digit or multiplier.', parts: ['part_bands'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'label_pop', part: 'part_bands' }] },
];
