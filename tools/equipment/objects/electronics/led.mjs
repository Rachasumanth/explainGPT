// 5 mm LED, one unit is a millimetre.
export const meta = { grade: '9-12', unit: 0.001, description: 'A red 5 millimetre LED with a clear dome, a tiny chip in a reflector cup and two legs of different length. Light it up, or cut the dome to see the chip.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  b.root.setTranslation([0, 0.0182, 0]);
  const dome = b.part('dome', root, { label: 'Epoxy dome', info: 'A clear plastic lens that shapes the light into a cone. The red tint is in the plastic.' });
  b.add(dome, G.profile([[2.9, 5.8], [2.9, 7.5], [2.8, 9.2], [2.2, 10.5], [1.2, 11.2], [0, 11.5]], { seg: 28, smooth: 4 }), b.std('#ff6a5a', { alpha: 0.55, rough: 0.05, coat: 1, double: true, name: 'led_dome' }));
  b.add(dome, G.profile([[3.0, 5.8], [3.0, 6.8], [3.6, 6.8], [3.6, 5.8]], { seg: 28 }), b.std('#ff6a5a', { alpha: 0.6, rough: 0.1, double: true, name: 'led_flange' }));
  const cup = b.part('reflector_cup', root, { label: 'Reflector cup', info: 'A little metal bowl under the chip. It bounces sideways light up through the dome.' });
  b.add(cup, G.profile([[0.5, 5.2], [1.4, 6.8], [1.4, 7.0], [0.4, 5.4]], { seg: 16 }), b.std('#c9ccd0', { metal: 1, rough: 0.2, double: true, name: 'cup' }));
  const chip = b.part('chip', root, { label: 'LED chip', info: 'A crystal about a third of a millimetre wide. When current passes through, electrons drop to a lower level and give out light.' });
  b.add(chip, G.box(0.5, 0.25, 0.5), b.std('#ff2a1a', { emissive: '#ff2a1a', rough: 0.5, name: 'chip' }), { p: [0, 5.55, 0] });
  b.add(chip, G.sweep([[0, 5.7, 0], [-1.0, 7.2, 0], [-1.3, 5.8, 0]], 0.06, { seg: 8, radial: 4 }), 'gold');
  const legs = b.part('legs', root, { label: 'Legs', info: 'The long leg is the anode and goes to plus. The short leg is the cathode and goes to minus. An LED only lights one way round.' });
  b.add(legs, G.box(0.5, 24, 0.5), 'steel', { p: [-1.27, -6.2, 0] });
  b.add(legs, G.box(0.5, 19, 0.5), 'steel', { p: [1.27, -3.7, 0] });
  b.add(legs, G.rbox(1.3, 5.8, 0.8, 0.1), 'steel', { p: [-1.27, 2.9, 0] });
  b.add(legs, G.rbox(1.3, 5.8, 0.8, 0.1), 'steel', { p: [1.27, 2.9, 0] });
  const beam = b.moving('light', root, { at: [0, 11.5, 0], label: 'Light cone', info: 'The cone of red light leaving the dome.' });
  b.add(beam.part, G.profile([[0.6, 11.6], [7, 26], [0.2, 11.6]], { seg: 24 }), b.std('#ff4a3a', { emissive: '#ff3a2a', alpha: 0.28, rough: 1, double: true, name: 'beam' }));
  b.place(beam.pivot, { p: [0, 11.5, 0], s: 0.001 });
  b.clip('light_up', [{ node: beam.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [1, 1, 1]]] }]);
}

const shell = ['part_dome'];
export const actions = [
  { id: 'light_up', label: 'Light up', description: 'Current flows the right way round and the chip glows, sending a cone of red light out of the dome.', parts: ['part_chip', 'part_light'], durationSec: 0.5, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'glow_pulse', part: 'part_chip' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the dome to show the chip in its cup and the thin gold wire.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1, loop: false, reversible: true },
];
