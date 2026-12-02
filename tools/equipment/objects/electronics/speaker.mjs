// Moving-coil loudspeaker in a box, metres.
export const meta = { grade: '9-12', description: 'A loudspeaker with a box, a paper cone, a magnet and a coil of wire. A changing current in the coil pushes the cone in and out, and the moving air is sound.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const cab = b.part('cabinet', root, { label: 'Cabinet', info: 'A wooden box. Its walls stop the sound from the back of the cone cancelling the sound from the front.' });
  b.add(cab, G.rbox(0.22, 0.34, 0.2, 0.01), b.std('#3a2a20', { rough: 0.5, coat: 0.5, name: 'cabinet' }), { p: [0, 0.17, 0] });
  b.add(cab, G.at(G.torus(0.082, 0.004, 8, 48), { p: [0, 0.2, 0.1] }), 'black');
  const cone = b.moving('cone', root, { at: [0, 0.2, 0.1], label: 'Cone', info: 'A stiff paper cone. It moves in and out and pushes the air, which makes sound waves.' });
  b.add(cone.part, G.at(G.profile([[0.012, 0.0], [0.06, -0.012], [0.078, -0.02], [0.082, -0.022]], { seg: 40, smooth: 3 }), { r: [Math.PI / 2, 0, 0] }), b.std('#2a2a2e', { rough: 0.7, double: true, name: 'cone' }), { p: [0, 0.2, 0.104] });
  b.add(cone.part, G.at(G.profile([[0, 0.0], [0.013, 0.004], [0.012, 0.006]], { seg: 20, smooth: 2 }), { r: [Math.PI / 2, 0, 0] }), 'chrome', { p: [0, 0.2, 0.107] });
  const magnet = b.part('magnet', root, { label: 'Magnet', info: 'A strong ring magnet behind the cone. It makes a steady field the coil can push against.' });
  b.add(magnet, G.at(G.rcyl(0.045, 0.02, 0.004, 28), { r: [Math.PI / 2, 0, 0] }), b.std('#444850', { metal: 0.8, rough: 0.4, name: 'magnet' }), { p: [0, 0.2, 0.06] });
  b.add(magnet, G.at(G.rcyl(0.02, 0.02, 0.004, 20), { r: [Math.PI / 2, 0, 0] }), 'steel', { p: [0, 0.2, 0.074] });
  const coil = b.moving('voice_coil', root, { at: [0, 0.2, 0.09], label: 'Voice coil', info: 'A coil of thin wire on a tube joined to the cone. Current through it makes a magnetic field that is pushed and pulled by the magnet.' });
  b.add(coil.part, G.at(G.cyl(0.0185, 0.0185, 0.022, 20), { r: [Math.PI / 2, 0, 0] }), b.std('#c9702a', { metal: 0.8, rough: 0.4, name: 'coil' }), { p: [0, 0.2, 0.085] });
  const T = 0.5;
  const wave = (k) => 0.012 * Math.sin((k / 8) * Math.PI * 2 * 2);
  const ks = Array.from({ length: 9 }, (_, k) => k);
  b.clip('play', [{ node: cone.pivot, move: ks.map((k) => [(k / 8) * T, [0, 0, wave(k)]]) }, { node: coil.pivot, move: ks.map((k) => [(k / 8) * T, [0, 0, wave(k)]]) }]);
}

export const actions = [{ id: 'play', label: 'Play a tone', description: 'The cone moves in and out, much slower than in life so it can be seen, and sound waves spread from the front.', parts: ['part_cone', 'part_voice_coil', 'part_magnet'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'wave_ripple', part: 'part_cabinet' }] }];
