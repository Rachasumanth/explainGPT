// Tuning fork on a wooden resonator box, metres.
export const meta = { grade: '6-8', description: 'A steel tuning fork on a wooden sound box. Strike it and the two prongs swing in and out 440 times a second, and the box makes the note louder.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const box = b.part('resonator_box', root, { label: 'Resonator box', info: 'A hollow wooden box open at one end. The air inside vibrates with the fork, so the note is much louder than the fork alone.', fixed: true });
  b.add(box, G.rbox(0.16, 0.09, 0.07, 0.004), 'wood', { p: [0, 0.045, 0] });
  b.add(box, G.cyl(0.02, 0.02, 0.002, 20), 'black', { p: [0.082, 0.045, 0], r: [0, 0, Math.PI / 2] });
  b.add(box, G.rbox(0.014, 0.014, 0.016, 0.003), 'steel', { p: [0, 0.097, 0] });
  const handle = b.part('stem', root, { label: 'Stem', info: 'The handle. It carries the vibration into the box.' });
  b.add(handle, G.cyl(0.0045, 0.0045, 0.06, 10), 'steel', { p: [0, 0.13, 0] });
  const left = b.moving('left_prong', root, { at: [-0.0095, 0.16, 0], label: 'Left prong', info: 'One of the two prongs. They move in and out together, which is why the note is pure.' });
  b.add(left.part, G.rbox(0.008, 0.14, 0.01, 0.002), 'steel', { p: [-0.0095, 0.23, 0] });
  const right = b.moving('right_prong', root, { at: [0.0095, 0.16, 0], label: 'Right prong', info: 'The other prong.' });
  b.add(right.part, G.rbox(0.008, 0.14, 0.01, 0.002), 'steel', { p: [0.0095, 0.23, 0] });
  b.add(handle, G.at(G.profile([[0.0095, 0], [0.0045, 0.004], [0.0, 0.006]], { seg: 10 }), { p: [0, 0.158, 0] }), 'steel');
  const T = 0.5;
  const k8 = Array.from({ length: 9 }, (_, k) => k);
  b.clip('vibrate', [
    { node: left.pivot, rotate: k8.map((k) => [(k / 8) * T, [0, 0, 0.05 * Math.sin((k / 8) * Math.PI * 4)]]) },
    { node: right.pivot, rotate: k8.map((k) => [(k / 8) * T, [0, 0, -0.05 * Math.sin((k / 8) * Math.PI * 4)]]) },
  ]);
}

export const actions = [{ id: 'vibrate', label: 'Strike', description: 'The prongs swing in and out, much slower than in life so the movement can be seen, and ripples spread from the box.', parts: ['part_left_prong', 'part_right_prong', 'part_resonator_box'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'wave_ripple', part: 'part_resonator_box' }] }];
