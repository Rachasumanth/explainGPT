// Optical bench, metres: a lamp with an arrow-shaped object, a convex lens and a screen on a metre rail. The object sits
// at twice the focal length, so the sharp image is the same size, upside down, at twice the focal length on the other side.
export const meta = {
  grade: '9-12',
  description: 'A one-metre rail with a lamp and arrow object, a convex lens and a sliding screen. Slide the screen until the upside-down image of the arrow is sharp.',
};

const F = 0.15;
const RAIL_Y = 0.05;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rail = b.part('rail', root, { label: 'Rail', info: 'A straight metal bar. Everything slides along it, so the lamp, lens and screen stay on one line.', fixed: true });
  b.add(rail, G.rbox(1.0, 0.03, 0.05, 0.004), 'aluminium', { p: [0, 0.015 + 0.02, 0] });
  for (const x of [-0.4, 0.4]) b.add(rail, G.rbox(0.06, 0.04, 0.12, 0.005), 'iron', { p: [x, 0.02, 0] });
  const scale = b.part('scale', root, { label: 'Scale', info: 'Centimetre marks along the rail, so distances can be read to the millimetre.', fixed: true });
  const ticks = [];
  for (let i = 0; i <= 90; i++) ticks.push(G.at(G.box(0.0007, 0.0006, i % 10 === 0 ? 0.012 : i % 5 === 0 ? 0.008 : 0.005), { p: [-0.45 + i * 0.01, 0.0353, 0.012] }));
  b.add(scale, G.merge(ticks), 'black');
  for (let i = 0; i <= 9; i++) b.add(scale, G.text(String(i * 10), { size: 0.007, depth: 0.0004, weight: 0.001 }), 'black', { p: [-0.45 + i * 0.1, 0.0353, 0.0235], r: [-Math.PI / 2, 0, 0] });
  const carriage = (x, name) => { b.add(rail, G.rbox(0.03, 0.012, 0.06, 0.003), 'steel', { p: [x, RAIL_Y - 0.01 + 0.0, 0] }); b.add(rail, G.cyl(0.006, 0.006, 0.02, 8), 'steel', { p: [x, 0.046, 0] }); void name; };
  // Lamp and the object
  const lamp = b.part('lamp', root, { label: 'Lamp', info: 'A lamp box that lights the object from behind.' });
  b.add(lamp, G.rbox(0.07, 0.07, 0.07, 0.008), 'plastic:#2c3038', { p: [-0.36, 0.075, 0] });
  b.add(lamp, G.rbox(0.004, 0.05, 0.05, 0.001), b.std('#fff4cc', { emissive: '#ffd45a', name: 'glow' }), { p: [-0.322, 0.075, 0] });
  carriage(-0.36, 'lamp');
  const obj = b.part('object', root, { label: 'Object arrow', info: 'An arrow cut out of a card. It is the thing the lens makes an image of.' });
  b.add(obj, G.at(G.extrudeB([[0, -0.012], [0, 0.012], [-0.016, 0.012], [0, 0.03], [0.016, 0.012], [0.0, 0.012], [0, -0.012]].slice(0, 5), 0.002, { bevel: 0.0004 }), { r: [0, Math.PI / 2, 0] }), b.std('#ffcf3a', { emissive: '#ffb81c', rough: 0.6, name: 'arrow' }), { p: [-0.3, 0.085, 0] });
  b.add(obj, G.rbox(0.004, 0.06, 0.05, 0.001), 'black', { p: [-0.304, 0.075, 0] });
  // Lens in its holder
  const lens = b.part('lens', root, { label: 'Convex lens', info: `Focal length ${F * 100} centimetres. It bends light from each point of the arrow so that it meets again on the screen.` });
  b.add(lens, G.at(G.profile([[0, -0.0045], [0.022, -0.0022, 1], [0.034, 0.0], [0.022, 0.0022], [0, 0.0045]], { seg: 36, smooth: 3 }), { r: [0, 0, 0] }), b.std('#d8ecf8', { alpha: 0.35, rough: 0.02, coat: 1, double: true, name: 'lens_glass' }), { p: [-0.15, 0.085, 0], r: [0, 0, Math.PI / 2] });
  b.add(lens, G.at(G.profile([[0.034, -0.003], [0.04, -0.003], [0.04, 0.003], [0.034, 0.003]], { seg: 36 }), { r: [0, 0, 0] }), 'black', { p: [-0.15, 0.085, 0], r: [0, 0, Math.PI / 2] });
  carriage(-0.15, 'lens');
  b.add(lens, G.cyl(0.004, 0.004, 0.03, 8), 'steel', { p: [-0.15, 0.06, 0] });
  // Screen on a slider
  const slider = b.group('pivot_screen', root, { p: [0, 0, 0] });
  const screen = b.part('screen', slider, { label: 'Screen', info: 'A white card. The image only looks sharp where the light from every point of the arrow comes together, which is one position on the rail.' });
  b.add(screen, G.rbox(0.004, 0.08, 0.07, 0.001), b.std('#f4f4ee', { rough: 0.8, name: 'screen' }), { p: [0.15, 0.085, 0] });
  b.add(screen, G.rbox(0.03, 0.012, 0.06, 0.003), 'steel', { p: [0.15, RAIL_Y - 0.01, 0] });
  b.add(screen, G.cyl(0.004, 0.004, 0.03, 8), 'steel', { p: [0.15, 0.06, 0] });
  const image = b.moving('image', slider, { at: [0.15, 0.085, 0], label: 'Image', info: 'The same size as the object and upside down, because the object sits at twice the focal length.' });
  b.add(image.part, G.at(G.extrudeB([[0, 0.012], [0, -0.012], [-0.016, -0.012], [0, -0.03], [0.016, -0.012]], 0.001, { bevel: 0.0002 }), { r: [0, Math.PI / 2, 0] }), b.std('#ffcf3a', { emissive: '#ffb81c', alpha: 0.95, rough: 0.6, name: 'image' }), { p: [0.1485, 0.085, 0] });
  b.place(image.pivot, { p: [0.15, 0.085, 0], s: 0.001 });
  // Rays from the arrow tip through the lens to the image tip
  const rays = b.moving('rays', root, { at: [-0.15, 0.085, 0], label: 'Rays', info: 'Two rays from the tip of the arrow: one straight through the middle of the lens, one parallel to the rail that bends through the focus.' });
  const mat = b.std('#ffe680', { emissive: '#ffd24a', alpha: 0.8, rough: 1, name: 'ray' });
  b.add(rays.part, G.sweep([[-0.3, 0.115, 0], [-0.15, 0.085, 0], [0.15, 0.055, 0]], 0.0012, { seg: 12, radial: 5 }), mat);
  b.add(rays.part, G.sweep([[-0.3, 0.115, 0], [-0.15, 0.115, 0], [0.15, 0.055, 0]], 0.0012, { seg: 12, radial: 5 }), mat);
  b.place(rays.pivot, { p: [-0.15, 0.085, 0], s: 0.001 });

  b.clip('focus_image', [
    { node: slider, move: [[0, [0.12, 0, 0]], [2.0, [0, 0, 0]]] },
    { node: image.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.7, [0.001, 0.001, 0.001]], [2.2, [1, 1, 1]]] },
  ]);
  b.clip('show_rays', [{ node: rays.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.0, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'focus_image', label: 'Focus image', description: 'The screen slides along the rail until the image of the arrow comes into sharp focus.', parts: ['part_screen', 'part_image', 'part_lens'], durationSec: 2.2, loop: false, reversible: true },
  { id: 'show_rays', label: 'Show rays', description: 'Two rays from the tip of the arrow are drawn through the lens to the tip of the image.', parts: ['part_rays', 'part_lens', 'part_object'], durationSec: 1, loop: true, reversible: true, params: { clipLoop: false } },
  { id: 'light_on', label: 'Lamp on', description: 'The lamp glows and lights the arrow.', parts: ['part_lamp', 'part_object'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_lamp' }] },
];
