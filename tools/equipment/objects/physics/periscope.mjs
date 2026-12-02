// A simple periscope in two telescoping square tubes, metres: 5.6 cm square and 62 cm tall, with a base. Light comes in through
// the window at the top on the +X side, is turned down by a mirror at 45 degrees, goes down the tube and is turned out by a second mirror
// through the window at the bottom on the -X side, which is where the eye is. The inner tube slides up 30 cm.
export const meta = {
  grade: '6-8',
  description: 'A periscope with two tubes that slide, a mirror at 45 degrees at the top and another at the bottom, and windows at the top and bottom on opposite sides. A ray of light enters the top window, bounces off both mirrors and leaves by the lower window. Extend it to see over a higher wall, or cut the tube open.',
};

const S = 0.056;
const T = 0.003;
const TOP0 = 0.62;
const LIFT = 0.3;
const MY_B = 0.14;

export async function build(b) {
  const { G } = b;
  const base = b.part('base', b.root, { label: 'Base', info: 'A heavy square base that keeps the tall tube upright.', fixed: true });
  b.add(base, G.rbox(0.18, 0.03, 0.14, 0.006), 'iron', { p: [0, 0.015, 0] });

  const wall = (w, h, hole, mat) => G.extrudeB([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], T, { bevel: 0.0006, holes: hole ? [hole] : [] });
  const win = (cx, y0, y1, w) => [[cx - w / 2, y0], [cx - w / 2, y1], [cx + w / 2, y1], [cx + w / 2, y0]];
  const tube = (part, side, y0, h, windows, name) => {
    const m = b.std('#a9b4c4', { metal: 0.5, rough: 0.5, double: true, name });
    // four walls: +X, -X (with windows), +Z, -Z
    const sets = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [sx, sz] of sets) {
      const hole = windows.find((w) => w.sx === sx && w.sz === sz);
      const g = wall(side, h, hole ? win(0, hole.y0 - y0, hole.y1 - y0, side * 0.7) : null);
      b.add(part, g, sz > 0 ? b.std('#d6ecf8', { alpha: 0.2, rough: 0.1, double: true, name: name + '_clear' }) : m, { p: [sx * side / 2, y0, sz * side / 2], r: [0, sx ? -sx * Math.PI / 2 : (sz > 0 ? 0 : Math.PI), 0] });
    }
  };
  const outer = b.part('outer_tube', b.root, { label: 'Outer tube', info: 'The lower tube, fixed to the base. It holds the lower mirror and has the eyepiece window on the side facing the viewer. The inner tube slides inside it. Real periscopes in submarines are much longer, 10 m or more, and use lenses as well as mirrors, so that the image is magnified and sharp.' });
  tube(outer, S, 0.03, 0.54, [{ sx: -1, sz: 0, y0: MY_B - 0.025, y1: MY_B + 0.035 }], 'outer_tube');
  const inner = b.moving('inner_tube', b.root, { at: [0, 0.3, 0], label: 'Inner tube', info: 'The upper tube, which slides inside the outer one. It holds the top mirror and the window that looks out. Pushed up, it lets the user look over a wall or a crowd, and a submarine pushes it up out of the water to look, while the boat stays hidden below the surface.' });
  tube(inner.part, S - 2 * T - 0.002, 0.3, TOP0 - 0.3, [{ sx: 1, sz: 0, y0: TOP0 - 0.075, y1: TOP0 - 0.015 }], 'inner_tube');
  b.add(inner.part, G.rbox(S - 2 * T, 0.004, S - 2 * T, 0.001), 'steel', { p: [0, TOP0 + 0.002, 0] });

  const mt = b.moving('top_mirror', b.root, { at: [0, TOP0 - 0.045, 0], label: 'Top mirror', info: 'A flat mirror at 45 degrees to the tube. A ray coming in from the side hits it at 45 degrees and is reflected at 45 degrees on the other side of the normal, which turns it through 90 degrees, straight down the tube. It slides up with the inner tube.' });
  b.add(mt.part, G.rbox(0.07, 0.002, 0.04, 0.0006), b.std('#e9eef2', { metal: 1, rough: 0.04, name: 'mirror' }), { p: [0, TOP0 - 0.045, 0], r: [0, 0, Math.PI / 4] });
  b.add(mt.part, G.rbox(0.074, 0.0016, 0.044, 0.0006), 'woodDark', { p: [0.0016 * 0.7, TOP0 - 0.045 - 0.0016 * 0.7, 0], r: [0, 0, Math.PI / 4] });
  const mb = b.part('bottom_mirror', b.root, { label: 'Bottom mirror', info: 'A second mirror, parallel to the first, at the bottom. It turns the ray from going down to going out to the side again, the same way it was going when it came in, so the image is not turned over or reversed. The image is the right way up, and the eye looks as if it were at the top.' });
  b.add(mb, G.rbox(0.07, 0.002, 0.04, 0.0006), b.std('#e9eef2', { metal: 1, rough: 0.04, name: 'mirror' }), { p: [0, MY_B, 0], r: [0, 0, Math.PI / 4] });
  b.add(mb, G.rbox(0.074, 0.0016, 0.044, 0.0006), 'woodDark', { p: [-0.0016 * 0.7, MY_B + 0.0016 * 0.7, 0], r: [0, 0, Math.PI / 4] });

  const ray = b.std('#ffcf4a', { emissive: '#ffb020', rough: 1, name: 'ray' });
  const ri = b.moving('incoming_ray', b.root, { at: [0, TOP0 - 0.045, 0], label: 'Ray coming in', info: 'The light from the object that is being looked at, travelling in the -X direction into the top window. It slides up with the top mirror.' });
  b.add(ri.part, G.sweep([[0.3, TOP0 - 0.045, 0], [0.12, TOP0 - 0.045, 0], [0, TOP0 - 0.045, 0]], 0.0017, { seg: 4, radial: 6 }), ray);
  b.place(ri.pivot, { p: [0, TOP0 - 0.045, 0], s: 0.001 });
  const rv = b.moving('ray_in_tube', b.root, { at: [0, MY_B, 0], label: 'Ray in the tube', info: 'The part of the path down the middle of the tube. When the tube is extended this part gets longer, but the ray stays as bright, as light does not fade much in clean air, but the field of view becomes narrower.' });
  b.add(rv.part, G.sweep([[0, MY_B, 0], [0, (MY_B + TOP0 - 0.045) / 2, 0], [0, TOP0 - 0.045, 0]], 0.0017, { seg: 4, radial: 6 }), ray);
  b.place(rv.pivot, { p: [0, MY_B, 0], s: 0.001 });
  const ro = b.moving('outgoing_ray', b.root, { at: [0, MY_B, 0], label: 'Ray going to the eye', info: 'The light as it leaves by the lower window, going to the eye of the viewer, travelling in the same direction as it came in. The eye sees it as if it came from the object straight ahead.' });
  b.add(ro.part, G.sweep([[0, MY_B, 0], [-0.06, MY_B, 0], [-0.12, MY_B, 0]], 0.0017, { seg: 4, radial: 6 }), ray);
  b.place(ro.pivot, { p: [0, MY_B, 0], s: 0.001 });
  const eye = b.part('eyepiece', b.root, { label: 'Eyepiece window', info: 'The open window at the bottom, on the side facing away from the object, with a rim round it. The viewer puts the eye here and looks at the lower mirror, and sees what the top mirror sees, as if the eye were at the top of the tube.' });
  const rim = (cx, y, sx) => { const w = S * 0.6; const h = 0.06; const t = 0.006; const d = 0.012; return G.merge([G.box(d, t, w + 2 * t).translate(0, h / 2 + t / 2, 0), G.box(d, t, w + 2 * t).translate(0, -h / 2 - t / 2, 0), G.box(d, h, t).translate(0, 0, w / 2 + t / 2), G.box(d, h, t).translate(0, 0, -w / 2 - t / 2)]).translate(cx + sx * d / 2, y, 0); };
  b.add(eye, rim(-S / 2, MY_B + 0.005, -1), b.std('#2c3038', { rough: 0.6, name: 'window_rim' }));
  b.add(inner.part, rim(S / 2 - 0.004, TOP0 - 0.045, 1), b.std('#2c3038', { rough: 0.6, name: 'window_rim' }));

  b.clip('trace_ray', [{ node: ri.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [1, 1, 1]]] }, { node: rv.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.5, [0.001, 0.001, 0.001]], [1.0, [1, 1, 1]]] }, { node: ro.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.0, [0.001, 0.001, 0.001]], [1.5, [1, 1, 1]]] }]);
  const L0 = TOP0 - 0.045 - MY_B;
  b.clip('extend', [
    { node: inner.pivot, move: [[0, [0, 0, 0]], [2, [0, LIFT, 0]]] },
    { node: mt.pivot, move: [[0, [0, 0, 0]], [2, [0, LIFT, 0]]] },
    { node: ri.pivot, move: [[0, [0, 0, 0]], [2, [0, LIFT, 0]]] },
    { node: rv.pivot, scale: [[0, [1, 1, 1]], [2, [1, 1 + LIFT / L0, 1]]] },
  ]);
}

const shell = ['part_outer_tube', 'part_inner_tube'];
export const actions = [
  { id: 'trace_ray', label: 'Trace the ray', description: 'A ray of light shows its path: in through the top window, down to the bottom mirror after the first reflection, and out at the lower window to the eye.', parts: ['part_incoming_ray', 'part_ray_in_tube', 'part_outgoing_ray', 'part_top_mirror', 'part_bottom_mirror'], durationSec: 1.5, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'extend', label: 'Extend the periscope', description: 'The inner tube slides up 30 cm, carrying the top mirror and the window with it, and the ray in the tube gets longer. The user can see over a higher wall.', parts: ['part_inner_tube', 'part_top_mirror', 'part_incoming_ray', 'part_ray_in_tube'], durationSec: 2, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut the tubes open', description: 'Cuts the tubes in half, to show the two mirrors at 45 degrees and the clear path inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
