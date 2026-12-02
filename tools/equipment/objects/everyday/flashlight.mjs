// A torch standing on its end cap, one unit is a centimetre: 22 cm tall, 5 cm wide. Two AA cells sit in a tube behind a spring, the head
// holds a mirror-like reflector, an LED and a clear lens. The beam is a pivot at scale 0.001 until it is switched on.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A torch with a ribbed grip, a push button, a reflector with an LED, a clear lens and an end cap. Two batteries and a spring sit inside the tube. Press the button for a beam, unscrew the cap to take the batteries out, or cut it open.',
};

export async function build(b) {
  const { G } = b;
  const body = b.part('body', b.root, { label: 'Barrel', info: 'The tube you hold. It is made of aluminium, which is light and does not rust, and it has a rough pattern on the surface so it does not slip. The tube also holds the batteries and acts as part of the electric path.' });
  b.add(body, G.profile([[0, 0.6], [2.2, 0.6], [2.5, 1.2], [2.5, 15], [2.35, 15.4], [0, 15.4]], { seg: 36, smooth: 1 }), b.std('#2f6fd1', { rough: 0.5, metal: 0.35, coat: 0.2, double: true, name: 'barrel' }));
  const grip = b.part('grip', b.root, { label: 'Grip rings', info: 'Rubber rings round the barrel give your fingers something to hold, even with wet hands.' });
  b.add(grip, G.merge(Array.from({ length: 7 }, (_, i) => G.torus(2.52, 0.14, 6, 32).rotateX(Math.PI / 2).translate(0, 3 + i * 0.7, 0))), b.std('#1e2024', { rough: 0.9, name: 'grip_rubber' }));
  const sw = b.moving('button', b.root, { at: [0, 10.5, 2.5], label: 'Switch button', info: 'A rubber push button. Pressing it joins two bits of metal inside so the circuit is complete, and the light comes on. Letting go of it, or pressing a second time, breaks the circuit.' });
  b.add(sw.part, G.cyl(0.9, 0.9, 0.9, 16).rotateX(Math.PI / 2), b.std('#d6453d', { rough: 0.5, name: 'button' }), { p: [0, 10.5, 2.75] });

  const bat = b.part('batteries', b.root, { label: 'Batteries', info: 'Two AA cells end to end. Each gives 1.5 volts, so together they give 3 volts. The flat end is the negative (minus) end and the end with a bump is positive (plus), and they have to go in the right way round.' });
  for (const y of [1.6 + 3.2, 1.6 + 3.2 + 5.1]) {
    b.add(bat, G.cyl(0.95, 0.95, 5, 18), b.std('#f2cf2e', { rough: 0.4, metal: 0.3, name: 'aa_body' }), { p: [0, y, 0] });
    b.add(bat, G.cyl(0.35, 0.35, 0.3, 10), 'steel', { p: [0, y + 2.6, 0] });
  }
  const spr = b.part('spring', b.root, { label: 'Spring', info: 'A spring at the bottom pushes the batteries up against the contacts so there is always a firm connection, even if the torch is dropped.' });
  b.add(spr, G.sweep(Array.from({ length: 80 }, (_, i) => { const t = i / 79; return [Math.cos(t * 7 * Math.PI * 2) * 0.8, 1 + t * 2.4, Math.sin(t * 7 * Math.PI * 2) * 0.8]; }), 0.1, { seg: 120, radial: 5 }), 'steel');

  const cap = b.moving('cap', b.root, { at: [0, 0, 0], label: 'End cap', info: 'A screw cap that closes the bottom. Unscrew it to change the batteries. A metal contact in the cap touches the negative end of the batteries.' });
  b.add(cap.part, G.rcyl(2.3, 1.2, 0.35, 28), b.std('#1e2024', { rough: 0.7, name: 'cap' }), { p: [0, 0.6, 0] });
  b.add(cap.part, G.torus(1.7, 0.18, 6, 24).rotateX(Math.PI / 2), 'steel', { p: [0, 1.3, 0] });

  const head = b.part('head', b.root, { label: 'Head', info: 'The wide top of the torch, which holds the reflector and the lens.' });
  b.add(head, G.profile([[2.3, 15.4], [3.9, 18.6], [4.5, 21.4], [4.2, 21.6], [3.5, 18.8], [2.1, 15.6]], { seg: 40, smooth: 2 }), b.std('#2f6fd1', { rough: 0.5, metal: 0.35, coat: 0.2, double: true, name: 'barrel' }));
  const refl = b.part('reflector', b.root, { label: 'Reflector', info: 'A shiny bowl shape behind the LED. Light that goes backwards or sideways bounces off it and is sent forwards, so most of the light ends up in the beam.' });
  b.add(refl, G.profile([[0.1, 17.1], [1.3, 17.4], [2.5, 18.6], [3.6, 20.6], [3.9, 21.2]], { seg: 40, smooth: 3 }), b.std('#d9dde2', { metal: 1, rough: 0.2, double: true, name: 'mirror' }));
  const led = b.part('led', b.root, { label: 'LED', info: 'A light emitting diode. It makes light when a small current passes through it, and uses much less power than an old filament bulb, so the batteries last for hours.' });
  b.add(led, G.sphere(0.65, 14, 10), b.std('#fffbe0', { rough: 0.3, emissive: '#fff2b0', name: 'led' }), { p: [0, 17.5, 0] });
  const lens = b.part('lens', b.root, { label: 'Lens', info: 'A clear plastic window that covers the head and keeps dust and water off the LED.' });
  b.add(lens, G.cyl(4.2, 4.2, 0.3, 36), 'glass', { p: [0, 21.45, 0] });
  const beam = b.moving('beam', b.root, { at: [0, 21.6, 0], label: 'Light beam', info: 'The cone of light. Light travels in straight lines, so it spreads out as it leaves the lens, and the bright spot gets bigger and dimmer the further away the wall is.' });
  b.add(beam.part, G.cone(14, 34, 32), b.std('#ffe27a', { alpha: 0.3, rough: 1, emissive: '#ffd24a', double: true, name: 'beam' }), { p: [0, 21.6 + 17, 0], r: [Math.PI, 0, 0] });
  beam.pivot.setScale([0.001, 0.001, 0.001]);

  b.clip('beam_on', [{ node: beam.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.4, [1, 1, 1]]] }, { node: sw.pivot, move: [[0, [0, 0, 0]], [0.12, [0, 0, -0.5]], [0.4, [0, 0, -0.5]]] }]);
  b.clip('unscrew', [{ node: cap.pivot, rotate: [[0, [0, 0, 0]], [1.6, [0, Math.PI * 4, 0]]], move: [[0, [0, 0, 0]], [1.6, [0, 0, 0]], [2.6, [0, -3, 0]]] }]);
}

const shell = ['part_body', 'part_head', 'part_grip'];
export const actions = [
  { id: 'beam_on', label: 'Switch on', description: 'The button goes in, the LED lights and a cone of light grows out through the lens.', parts: ['part_button', 'part_led', 'part_beam'], durationSec: 0.4, loop: false, reversible: true, params: { clipLoop: false }, effects: [{ id: 'glow_pulse', part: 'part_led' }] },
  { id: 'unscrew', label: 'Unscrew the cap', description: 'The end cap turns four times and drops away. The spring and the batteries are then free to come out, which is how you change them.', parts: ['part_cap', 'part_spring'], durationSec: 2.6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut open', description: 'Cuts the barrel and the head in half to show the two batteries, the spring, the reflector and the LED inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
