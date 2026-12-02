import { plate } from '../../recipes.mjs';

// Shallow water tank with a dipper, metres.
export const meta = {
  grade: '9-12',
  description: 'A shallow glass tank of water with a bar that dips in and out. It sends straight waves across the water, the way light and sound waves spread.',
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'stand', 0.5, 0.36, 0.05, b.std('#33383f', { rough: 0.6, name: 'stand' }), { label: 'Stand', info: 'A frame that holds the tank above a white sheet. A lamp above casts the wave pattern onto it.' });
  const tank = b.part('tank', root, { label: 'Tank', info: 'A shallow tray with a glass floor. Waves are clearest in a few millimetres of water.' });
  b.add(tank, G.rbox(0.46, 0.012, 0.32, 0.004), b.std('#d6e6ee', { alpha: 0.4, rough: 0.05, double: true, name: 'tray_glass' }), { p: [0, 0.056, 0] });
  for (const [x, z, w, d] of [[0, 0.16, 0.46, 0.008], [0, -0.16, 0.46, 0.008], [0.23, 0, 0.008, 0.32], [-0.23, 0, 0.008, 0.32]]) b.add(tank, G.rbox(w, 0.03, d, 0.002), b.std('#d6e6ee', { alpha: 0.4, rough: 0.05, double: true, name: 'tray_glass' }), { p: [x, 0.068, z] });
  const water = b.part('water', root, { label: 'Water', info: 'About five millimetres deep. A wave spreads as a ridge of height travelling over the surface.' });
  b.add(water, G.rbox(0.45, 0.006, 0.31, 0.002), b.std('#4aa8e8', { alpha: 0.55, rough: 0.05, coat: 0.5, double: true, name: 'water' }), { p: [0, 0.0625, 0] });
  const dip = b.moving('dipper', root, { at: [-0.18, 0.1, 0], label: 'Dipper', info: 'A bar driven up and down by a motor. Each dip makes one wave crest.' });
  b.add(dip.part, G.rbox(0.008, 0.012, 0.28, 0.002), 'brass', { p: [-0.18, 0.068, 0] });
  b.add(dip.part, G.cyl(0.003, 0.003, 0.06, 8), 'steel', { p: [-0.18, 0.1, 0.1] });
  b.add(dip.part, G.cyl(0.003, 0.003, 0.06, 8), 'steel', { p: [-0.18, 0.1, -0.1] });
  const motor = b.part('motor', root, { label: 'Motor', info: 'A small motor on a bracket that shakes the dipper at a steady rate.', fixed: true });
  b.add(motor, G.rbox(0.05, 0.04, 0.2, 0.006), 'plastic:#2f6fb8', { p: [-0.21, 0.14, 0] });
  const lamp = b.part('lamp', root, { label: 'Lamp', info: 'A lamp above the tank. Wave crests act like lenses and make bright lines on the sheet below.', fixed: true });
  b.add(lamp, G.rcyl(0.03, 0.05, 0.005, 20), b.std('#fff4cc', { emissive: '#ffd45a', name: 'lamp' }), { p: [0, 0.34, 0] });
  b.add(lamp, G.cyl(0.004, 0.004, 0.25, 8), 'steel', { p: [0.2, 0.2, 0.14] });
  b.clip('dip', [{ node: dip.pivot, move: Array.from({ length: 9 }, (_, k) => [(k / 8) * 0.8, [0, -0.01 * Math.sin((k / 8) * Math.PI * 2) ** 2, 0]]) }]);
}

export const actions = [
  { id: 'ripples', label: 'Make waves', description: 'The dipper bobs in the water and straight waves run across the tank.', parts: ['part_dipper', 'part_water'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'wave_ripple', part: 'part_water' }] },
  { id: 'dip', label: 'Dip', description: 'The bar dips in and out of the water at about one and a quarter times a second.', parts: ['part_dipper'], durationSec: 0.8, loop: true, reversible: true },
];
