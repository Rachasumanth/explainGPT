// Filament light bulb, one unit is a millimetre. Glass, screw base and the parts inside the glass.
export const meta = { grade: '6-8', unit: 0.001, description: 'An old-style filament bulb with its glass, a coiled tungsten filament, two support wires, a glass stem and a screw base. Switch it on, open the glass, or screw it into a socket.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('screw_base', root, { label: 'Screw base', info: 'A threaded brass cap. The thread is one contact, the dot on the bottom is the other.' });
  b.add(base, G.profile([[7, 0], [13.5, 0], [13.5, 2], [12.5, 4], [13.5, 6], [12.5, 8], [13.5, 10], [12.5, 12], [13.5, 14], [12.5, 16], [13, 19], [13, 24]], { seg: 28 }), b.std('#c9a24a', { metal: 1, rough: 0.3, double: true, name: 'brass' }));
  b.add(base, G.profile([[0, 0], [5, 0], [6.5, 1.2], [6.5, 3], [0, 3]], { seg: 16 }), 'steel', { p: [0, -1.5, 0] });
  b.add(base, G.rcyl(11.5, 3, 0.4, 24), 'black', { p: [0, 1.8, 0] });
  const glass = b.part('glass', root, { label: 'Glass bulb', info: 'Thin glass full of argon and nitrogen. Without oxygen the filament cannot burn away.' });
  b.add(glass, G.profile([[13, 24], [14, 30], [20, 42], [28, 58], [31, 76], [28, 94], [18, 106], [8, 112], [0, 114]], { seg: 40, smooth: 5 }), b.std('#dcedf5', { alpha: 0.22, rough: 0.03, coat: 1, double: true, name: 'bulb_glass' }));
  const stem = b.part('glass_stem', root, { label: 'Glass stem', info: 'A solid glass post that holds the wires and seals the bottom of the bulb.' });
  b.add(stem, G.profile([[7, 24], [6, 30], [3.5, 42], [3.5, 60]], { seg: 14 }), b.std('#cfe0e8', { alpha: 0.7, rough: 0.1, name: 'stem_glass' }));
  b.add(stem, G.profile([[11, 24], [11, 31], [0, 35]], { seg: 20 }), b.std('#cfe0e8', { alpha: 0.7, rough: 0.1, name: 'stem_glass' }));
  const sup = b.part('support_wires', root, { label: 'Support wires', info: 'Two thick wires that carry current up from the base to the ends of the filament.' });
  b.add(sup, G.sweep([[-3, 30, 0], [-5, 50, 0], [-8, 66, 0], [-6, 74, 0]], 0.9, { seg: 14, radial: 6 }), 'copper');
  b.add(sup, G.sweep([[3, 30, 0], [5, 50, 0], [8, 66, 0], [6, 74, 0]], 0.9, { seg: 14, radial: 6 }), 'copper');
  b.add(sup, G.sweep([[-1, 38, 0], [-0.5, 56, 0], [-0.5, 70, 0]], 0.5, { seg: 8, radial: 5 }), 'steel');
  const fil = b.part('filament', root, { label: 'Filament', info: 'A coil of tungsten wire thinner than a hair, and about two metres long when straightened. Current heats it to roughly 2500 degrees and it glows white.' });
  b.add(fil, G.sweep(Array.from({ length: 60 }, (_, i) => { const t = i / 59; return [-6 + t * 12, 74 + Math.cos(t * 12 * Math.PI * 2) * 2.0, Math.sin(t * 12 * Math.PI * 2) * 2.0]; }), 0.55, { seg: 120, radial: 5, caps: true }), b.std('#d9d4c8', { emissive: '#ff9a2a', rough: 0.4, metal: 0.6, name: 'tungsten' }));
  const halo = b.moving('glow', root, { at: [0, 74, 0], label: 'Glow', info: 'The light given off by the hot filament.' });
  b.add(halo.part, G.sphere(28, 24, 16), b.std('#ffe9a0', { emissive: '#ffd36a', alpha: 0.3, rough: 1, double: true, name: 'halo' }), { p: [0, 74, 0] });
  b.place(halo.pivot, { p: [0, 74, 0], s: 0.001 });
  b.clip('switch_on', [{ node: halo.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.15, [0.5, 0.5, 0.5]], [0.5, [1, 1, 1]]] }]);
  b.clip('flicker', [{ node: halo.pivot, scale: [[0, [1, 1, 1]], [0.1, [0.6, 0.6, 0.6]], [0.2, [1, 1, 1]], [0.35, [0.3, 0.3, 0.3]], [0.5, [0.9, 0.9, 0.9]], [0.7, [1, 1, 1]]] }]);
}

const shell = ['part_glass'];
export const actions = [
  { id: 'switch_on', label: 'Switch on', description: 'Current flows, the filament heats up and the bulb lights.', parts: ['part_filament', 'part_glow'], durationSec: 0.5, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'glow_pulse', part: 'part_filament' }] },
  { id: 'flicker', label: 'Flicker', description: 'The glow wavers, as a bulb does when the supply is unsteady.', parts: ['part_glow', 'part_filament'], durationSec: 0.7, loop: true, reversible: true },
  { id: 'cutaway', label: 'Open the glass', description: 'Clears the glass bulb so the filament, the support wires and the stem can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1, loop: false, reversible: true },
];
