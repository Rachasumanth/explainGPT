// A dry-powder fire extinguisher standing on its base, one unit is a centimetre: 52 cm tall, 15 cm across. The pin pulls out, the lever squeezes, and a
// cone of powder grows out of the nozzle (a pivot at scale 0.001 at rest). The body is a shell for a cutaway.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A red fire extinguisher with a brass valve, a squeeze handle with a safety pin, a pressure gauge, a hose and a nozzle. Pull the pin and squeeze to spray, or cut the body open to see the powder and the tube inside.',
};

export async function build(b) {
  const { G } = b;
  const body = b.part('body', b.root, { label: 'Cylinder', info: 'A steel cylinder painted red, so it is easy to find in an emergency. It holds the extinguishing powder under pressure, so the cylinder has to be strong. It is tested every few years.' });
  b.add(body, G.profile([[0, 0], [6.4, 0, 1], [7.4, 0.5, 1], [7.5, 1.4, 1], [7.5, 38, 1], [7.1, 42.5], [5.8, 45.4], [3.4, 46.8], [0, 47]], { seg: 40, smooth: 3 }), b.std('#c9302a', { rough: 0.45, coat: 0.3, double: true, name: 'extinguisher_paint' }));
  const label = b.part('label', b.root, { label: 'Label', info: 'A label with pictures of the fires it can be used on, and how to use it: pull the pin, aim at the base of the fire, squeeze the handle, sweep from side to side.' });
  b.add(label, G.cyl(7.56, 7.56, 18, 40, true), b.std('#e8e4d4', { rough: 0.7, double: true, name: 'label_paper' }), { p: [0, 24, 0] });
  b.add(label, G.cyl(7.58, 7.58, 3.5, 40, true), b.std('#c9302a', { rough: 0.6, double: true, name: 'label_stripe' }), { p: [0, 29, 0] });
  const valve = b.part('valve', b.root, { label: 'Valve head', info: 'The brass head screwed on the top. A valve inside holds the pressure in until you squeeze the handle, and then lets the powder escape through the hose.' });
  b.add(valve, G.rcyl(3.2, 5.5, 0.8, 24), 'brass', { p: [0, 48.5, 0] });
  b.add(valve, G.rbox(8, 3.2, 3.6, 0.6), 'brass', { p: [1.6, 50.6, 0] });
  const gauge = b.part('gauge', b.root, { label: 'Pressure gauge', info: 'A dial that shows whether there is enough pressure inside. The needle should be in the green part. If it falls into the red, the extinguisher has leaked and needs servicing.' });
  b.add(gauge, G.cyl(2.6, 2.6, 1.4, 28).rotateX(Math.PI / 2), 'chrome', { p: [-1.8, 49.6, 3.2] });
  b.add(gauge, G.cyl(2.2, 2.2, 0.2, 28).rotateX(Math.PI / 2), b.std('#f2f0e4', { rough: 0.5, name: 'dial_face' }), { p: [-1.8, 49.6, 4.0] });
  b.add(gauge, G.torus(1.5, 0.28, 6, 24, Math.PI * 0.8).rotateZ(Math.PI * 0.1), b.std('#2f9d4a', { rough: 0.6, name: 'green_zone' }), { p: [-1.8, 49.6, 4.15] });
  b.add(gauge, G.box(0.12, 1.8, 0.1), 'black', { p: [-1.8 + 0.2, 50.2, 4.2], r: [0, 0, -0.25] });
  const handle = b.moving('handle', b.root, { at: [-2.3, 52.2, 0], label: 'Squeeze handle', info: 'The lever on top. You squeeze it towards the carrying handle and it opens the valve. Let go and the spring shuts it, so you can stop the spray when you need to.' });
  b.add(handle.part, G.rbox(10, 0.9, 3, 0.3), b.std('#9b2018', { rough: 0.45, coat: 0.2, name: 'lever_paint' }), { p: [3, 53.4, 0], r: [0, 0, -0.04] });
  const carry = b.part('carry_handle', b.root, { label: 'Carrying handle', info: 'The fixed handle that you hold the extinguisher by. The lever works against it as you squeeze.' });
  b.add(carry, G.rbox(10, 0.9, 3, 0.3), b.std('#9b2018', { rough: 0.45, coat: 0.2, name: 'lever_paint' }), { p: [1.8, 51.0, 0] });
  const pin = b.moving('pin', b.root, { at: [4.2, 52.2, 0], label: 'Safety pin', info: 'A pin through the handle that stops it being squeezed by accident. It has a plastic tag that breaks when the pin is pulled, so you can see if the extinguisher has been used.' });
  b.add(pin.part, G.cyl(0.25, 0.25, 5, 8).rotateX(Math.PI / 2), 'steel', { p: [4.2, 52.2, 0] });
  b.add(pin.part, G.torus(1.3, 0.2, 6, 20), 'steel', { p: [4.2, 52.2, 3.6] });
  const hose = b.part('hose', b.root, { label: 'Hose', info: 'A flexible rubber hose from the valve to the nozzle so you can aim the spray at the base of the fire while the heavy cylinder stays put.' });
  b.add(hose, G.sweep([[5.2, 49.5, 0], [9, 47, 2], [10.5, 38, 3.5], [8.5, 31, 6], [9, 28, 9]], 0.9, { seg: 36, radial: 10 }), b.std('#23252a', { rough: 0.8, name: 'hose' }));
  const nozzle = b.part('nozzle', b.root, { label: 'Nozzle', info: 'A wide horn at the end of the hose. It spreads the powder out into a cloud so that it covers the flames.' });
  b.add(nozzle, G.cyl(1.9, 0.9, 5, 14).rotateX(Math.PI / 2 - 0.35).rotateY(0.5), b.std('#23252a', { rough: 0.8, name: 'hose' }), { p: [10.6, 27, 11.2], r: [0, 0, 0] });
  const tube = b.part('siphon_tube', b.root, { label: 'Siphon tube', info: 'A tube inside that runs from the valve right down to the bottom. The pressure above the powder pushes it up this tube and out through the hose.' });
  b.add(tube, G.cyl(0.7, 0.7, 47, 12), b.std('#b9bec6', { metal: 0.5, rough: 0.45, name: 'siphon' }), { p: [0, 24.5, 0] });
  const powder = b.part('powder', b.root, { label: 'Extinguishing powder', info: 'A fine powder, mostly ammonium phosphate, that smothers a fire. It coats the burning material and cuts off the oxygen. It works on wood, paper and oil, and on electrical fires too.' });
  b.add(powder, G.cyl(6.9, 6.9, 30, 36), b.std('#e8d9a8', { rough: 1, name: 'powder' }), { p: [0, 16.5, 0] });
  const spray = b.moving('spray', b.root, { at: [11.5, 26, 12.2], label: 'Spray of powder', info: 'A cloud of powder that puffs from the nozzle. Aim it at the base of the fire, where the fuel is, not at the flames.' });
  b.add(spray.part, G.cone(7, 20, 24), b.std('#f2ece0', { alpha: 0.5, rough: 1, double: true, name: 'spray' }), { p: [11.5 + 7.5, 26 - 2.0, 12.2 + 9], r: [-2.0, 0, -0.8] });
  spray.pivot.setScale([0.001, 0.001, 0.001]);
  b.clip('spray_on', [
    { node: pin.pivot, move: [[0, [0, 0, 0]], [0.5, [0, 0, 6]], [3.2, [0, 0, 6]]] },
    { node: handle.pivot, rotate: [[0, [0, 0, 0]], [0.6, [0, 0, 0]], [1.0, [0, 0, 0.1]], [3.2, [0, 0, 0.1]]] },
    { node: spray.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.0, [0.001, 0.001, 0.001]], [1.6, [1, 1, 1]], [3.2, [1.05, 1.05, 1.05]]] },
  ]);
  b.clip('pull_pin', [{ node: pin.pivot, move: [[0, [0, 0, 0]], [0.6, [0, 0, 6]]] }]);
}

const shell = ['part_body', 'part_label'];
export const actions = [
  { id: 'spray_on', label: 'Pull, squeeze, spray', description: 'The pin is pulled out, the handle is squeezed down and a cloud of powder sprays from the nozzle. The standard way is PASS: Pull, Aim, Squeeze, Sweep.', parts: ['part_pin', 'part_handle', 'part_spray', 'part_nozzle'], durationSec: 3.2, loop: false, reversible: true, params: { clipLoop: false }, effects: [{ id: 'vapor_plume', part: 'part_spray' }] },
  { id: 'pull_pin', label: 'Pull the pin', description: 'Just the safety pin slides out of the handle, which unlocks it.', parts: ['part_pin', 'part_handle'], durationSec: 0.6, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut it open', description: 'Cuts the cylinder in half to show the powder inside and the tube that carries it up to the valve.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
