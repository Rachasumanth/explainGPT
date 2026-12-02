// A pair of office scissors lying on a table, one unit is a centimetre: 20 cm long, blades 9.5 cm. It is written upright in the x-y plane and
// then laid flat. Each half is one piece of steel and plastic, crossing the other at the screw.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A pair of scissors with two steel blades that cross at a screw, and two plastic finger rings. Squeeze the rings and the blades close. Snip them open and shut, or open them wide.',
};

export async function build(b) {
  const { G } = b;
  const lay = b.group('', b.root, { p: [-1.5, 0.43, 0], r: [-Math.PI / 2, 0, 0] });
  const steel = b.std('#c5cad1', { metal: 0.9, rough: 0.35, name: 'scissor_steel' });
  const handles = { a: b.std('#d6453d', { rough: 0.55, name: 'grip_red' }), b: b.std('#2f6fd1', { rough: 0.55, name: 'grip_blue' }) };
  const halves = [];
  for (const [id, s, name] of [['a', 1, 'left'], ['b', -1, 'right']]) {
    const z = s * 0.15;
    const piv = b.group(`pivot_${name}_half`, lay, { r: [0, 0, s * 0.12] });
    const half = b.part(`${name}_half`, piv, { label: `${name === 'left' ? 'Left' : 'Right'} half`, info: 'One half of the scissors: a blade on one side of the screw and a finger ring on the other. Each half is a lever with the screw as its pivot, so the blades move the opposite way to the fingers.' });
    const blade = b.part(`${name}_blade`, half, { label: `${name === 'left' ? 'Left' : 'Right'} blade`, info: 'A flat blade of hardened steel with a sharp edge along the inside. The two edges slide past each other like a pair of knives and shear the paper in the gap between them. The blade tips are slightly curved inwards so they press together.' });
    const bg = G.extrudeB([[-1.4, -0.1 * s], [9.8, 0], [1.0, 2.1 * s], [-1.4, 1.7 * s]].map(([x, y]) => [x, y]), 0.3, { bevel: 0.05 });
    b.add(blade, bg, steel, { p: [0, 0, z] });
    const grip = b.part(`${name}_handle`, half, { label: `${name === 'left' ? 'Left' : 'Right'} handle`, info: 'The finger ring, covered in plastic so it is comfortable and does not slip. A big ring for the thumb and a smaller one for the fingers is typical, and it is a lever: pressing at the ring moves the blade a short way.' });
    b.add(grip, G.sweep([[-1, 0.6 * s, z], [-3, -0.6 * s, z], [-4.6, -1.8 * s, z]], 0.3, { seg: 8, radial: 8 }), steel);
    b.add(grip, G.torus(1.9, 0.3, 8, 28), handles[id], { p: [-6.3, -3.0 * s, z] });
    halves.push(piv);
  }
  const sc = b.part('screw', lay, { label: 'Pivot screw', info: 'The screw that holds the two halves together and acts as the pivot, called the fulcrum. It is tight enough that the blades touch, and loose enough to turn. The nearer the screw to the tip, the less force at the blades.', fixed: true });
  b.add(sc, G.cyl(0.55, 0.55, 0.9, 14).rotateX(Math.PI / 2), b.std('#8a9098', { metal: 0.8, rough: 0.4, name: 'screw' }));
  b.add(sc, G.cyl(0.18, 0.18, 0.3, 6).rotateX(Math.PI / 2).translate(0, 0, 0.46), b.std('#2a2d31', { rough: 0.6, name: 'slot' }));
  const snip = [[0, 0], [0.4, 0.55], [0.8, -0.12], [1.2, 0.55], [1.6, -0.12], [2.0, 0]];
  b.clip('snip', halves.map((n, k) => ({ node: n, rotate: snip.map(([t, a]) => [t, [0, 0, (k ? -1 : 1) * a]]) })));
  b.clip('open_wide', halves.map((n, k) => ({ node: n, rotate: [[0, [0, 0, 0]], [1.2, [0, 0, (k ? -1 : 1) * 0.45]], [2.4, [0, 0, (k ? -1 : 1) * 0.45]]] })));
}

export const actions = [
  { id: 'snip', label: 'Snip', description: 'The two halves close and open three times, as the rings are squeezed and let go. The blades slide past each other to cut.', parts: ['part_left_half', 'part_right_half'], durationSec: 2, loop: true, reversible: true },
  { id: 'open_wide', label: 'Open wide', description: 'The rings spread and the blades open to a wide V, ready to take a sheet of paper, then they hold open.', parts: ['part_left_half', 'part_right_half', 'part_screw'], durationSec: 2.4, loop: false, reversible: true, params: { clipLoop: false } },
];
