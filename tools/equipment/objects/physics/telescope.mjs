import { rod } from '../../mech.mjs';

// Refracting telescope on a tripod, one unit is a centimetre. An 80 mm objective lens at the front gathers light and
// bends it to a focus near the back, where the eyepiece magnifies the image. The tube points up at 30 degrees.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'A refracting telescope on a tripod: objective lens, tube with baffles, dew shield, rack-and-pinion focuser, eyepiece, finder scope and a pan and tilt head. Point it, focus it and follow the light through the lens.',
};

const HEAD = 112;
const A = 0.52;
const TOP = 62;
const BACK = -22;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const alu = b.std('#e9edf0', { metal: 0.3, rough: 0.35, coat: 0.5, double: true, name: 'tube_white' });
  const black = b.std('#17181a', { rough: 0.5, name: 'black' });
  const alongX = { r: [0, 0, -Math.PI / 2] };

  const tri = b.part('tripod', root, { label: 'Tripod', info: 'Three adjustable legs hold the telescope steady. A telescope magnifies, so even a small wobble becomes a big shake in the view, and a solid stand matters more than the optics.', fixed: true });
  for (const k of [0, 1, 2]) {
    const a = (k / 3) * Math.PI * 2 + 0.4;
    b.add(tri, rod([Math.cos(a) * 52, 1.5, Math.sin(a) * 52], [Math.cos(a) * 4, HEAD - 8, Math.sin(a) * 4], 1.6, 10), b.std('#2a2d33', { metal: 0.6, rough: 0.4, name: 'leg' }));
    b.add(tri, G.rcyl(2.3, 3, 0.8, 12), 'rubber', { p: [Math.cos(a) * 52, 1.5, Math.sin(a) * 52] });
    b.add(tri, rod([Math.cos(a) * 24, 56, Math.sin(a) * 24], [Math.cos(a + 2.094) * 24, 56, Math.sin(a + 2.094) * 24], 0.5, 6), 'steel');
  }
  b.add(tri, G.rcyl(8, 2, 0.5, 6), 'iron', { p: [0, HEAD - 10, 0] });

  const head = b.part('mount_head', root, { label: 'Pan and tilt head', info: 'Lets the telescope turn left and right and up and down. The stars drift across the sky as the Earth turns, so a mount has to be nudged all the time to keep a target in view.' });
  b.add(head, G.rcyl(5, 6, 1, 20), 'iron', { p: [0, HEAD - 6, 0] });
  b.add(head, G.rbox(10, 9, 3, 0.8), b.std('#2a2d33', { metal: 0.5, rough: 0.4, name: 'fork' }), { p: [0, HEAD - 1, 6.5] });
  b.add(head, G.rbox(10, 9, 3, 0.8), b.std('#2a2d33', { metal: 0.5, rough: 0.4, name: 'fork' }), { p: [0, HEAD - 1, -6.5] });
  b.add(head, G.rcyl(1.8, 3, 0.4, 12), 'brass', { p: [0, HEAD, 9.5], r: [Math.PI / 2, 0, 0] });

  const tp = b.group('pivot_tube', root, { p: [0, HEAD, 0], r: [0, 0, A] });
  const tube = b.part('tube', tp, { label: 'Tube', info: 'A light, stiff aluminium tube that holds the lens and the eyepiece the right distance apart and keeps stray light out. The distance from lens to focus is the focal length, here about 85 centimetres.' });
  b.add(tube, G.at(G.profile([[5.4, 0], [5.4, TOP - BACK - 2]], { seg: 32 }), { p: [BACK + 2, 0, 0], ...alongX }), alu);
  b.add(tube, G.at(G.torus(5.4, 0.45, 6, 28), { p: [TOP, 0, 0], r: [0, Math.PI / 2, 0] }), 'steel');
  b.add(tube, G.at(G.rcyl(6.2, 3, 0.3, 24), { p: [-4, 0, 0], ...alongX }), 'steel');
  const dew = b.part('dew_shield', tp, { label: 'Dew shield', info: 'A short sleeve that sticks out past the lens. It shades the glass from stray light and delays dew, which would fog the lens on a cold night.' });
  b.add(dew, G.at(G.profile([[5.9, 0], [5.9, 16]], { seg: 32 }), { p: [TOP, 0, 0], ...alongX }), alu);

  const obj = b.part('objective_lens', tp, { label: 'Objective lens', info: 'The big lens at the front. It is curved outwards on both sides, so it bends parallel rays of light from a faraway star inwards to meet at one point, the focus. A bigger lens collects more light, so faint things look brighter.' });
  b.add(obj, G.at(G.sphere(5.2, 28, 18), { p: [TOP - 3, 0, 0], s: [0.24, 1, 1] }), b.std('#b9e0ff', { alpha: 0.45, rough: 0.05, coat: 0.8, double: true, name: 'lens' }));
  b.add(obj, G.at(G.profile([[4.9, 0], [5.4, 0], [5.4, 1.4], [4.9, 1.4]], { seg: 28 }), { p: [TOP - 3.7, 0, 0], ...alongX }), 'steel');

  const baf = b.part('baffles', tp, { label: 'Baffles', info: 'Black rings inside the tube with round holes in the middle. They block light that bounces off the tube walls so the image stays dark and clear.' });
  b.add(baf, G.merge([4, 16, 28, 40, 52].map((x) => G.at(G.profile([[3.7 - x * 0.01, 0], [5.3, 0], [5.3, 0.4], [3.7 - x * 0.01, 0.4]], { seg: 24 }), { p: [x, 0, 0], ...alongX }))), black);

  const fo = b.part('focuser', tp, { label: 'Focuser', info: 'A rack and pinion: turning the knobs slides the eyepiece tube in and out so the image becomes sharp. Different people, and different distances, need different focus.' });
  b.add(fo, G.at(G.rcyl(3.2, 9, 0.5, 20), { p: [BACK - 1, 0, 0], ...alongX }), black);
  b.add(fo, G.merge([-1, 1].map((s) => G.at(G.rcyl(2.2, 1.6, 0.3, 14), { p: [BACK - 3, 0, s * 4.6], r: [Math.PI / 2, 0, 0] }))), 'brass');
  const draw = b.moving('eyepiece', tp, { at: [BACK - 5, 0, 0], label: 'Eyepiece', info: 'A small lens you look into. It works like a magnifying glass on the image the big lens makes. Magnification is the focal length of the telescope divided by that of the eyepiece, so a 25 millimetre eyepiece gives about 34 times.' });
  b.add(draw.part, G.at(G.rcyl(1.8, 12, 0.4, 16), { p: [BACK - 8, 0, 0], ...alongX }), 'chrome');
  b.add(draw.part, G.at(G.rcyl(2.6, 4.5, 0.6, 16), { p: [BACK - 15, 0, 0], ...alongX }), black);
  b.add(draw.part, G.at(G.sphere(1.5, 14, 10), { p: [BACK - 17.2, 0, 0], s: [0.3, 1, 1] }), b.std('#b9e0ff', { alpha: 0.5, rough: 0.05, double: true, name: 'lens' }));

  const fs = b.part('finder_scope', tp, { label: 'Finder scope', info: 'A small low-power telescope strapped on top. It shows a wide patch of sky, so you can aim the big telescope at something before you look through the narrow main view.' });
  b.add(fs, G.at(G.rcyl(1.5, 24, 0.3, 16), { p: [8, 11, 0], ...alongX }), black);
  b.add(fs, G.at(G.cyl(1.9, 1.9, 4, 16), { p: [20.5, 11, 0], ...alongX }), black);
  b.add(fs, G.merge([0, 17].map((x) => G.at(G.torus(1.7, 0.3, 6, 14), { p: [x - 3, 11, 0], r: [0, Math.PI / 2, 0] }))), 'steel');
  b.add(fs, G.merge([-3, 14].map((x) => G.box(1.2, 5, 1.2).translate(x, 8.2, 0))), 'steel');

  const lp = b.group('pivot_light', tp, { p: [0, 0, 0] });
  const ray = b.part('light_rays', lp, { label: 'Light from a star', info: 'Rays from a faraway star arrive almost parallel. The lens bends them to a point, and then they spread again into the eyepiece, which makes them parallel for your eye.' });
  const rays = [];
  for (const y of [-3.5, 0, 3.5]) {
    const pts = [[TOP + 14, y], [TOP - 3, y], [BACK - 4, 0]].map(([x, yy]) => [x, yy]);
    rays.push(rod([pts[0][0], pts[0][1], 0], [pts[1][0], pts[1][1], 0], 0.18, 5), rod([pts[1][0], pts[1][1], 0], [pts[2][0], pts[2][1], 0], 0.18, 5));
  }
  b.add(ray, G.merge(rays), b.std('#ffe36a', { emissive: '#ffd030', rough: 0.4, name: 'ray' }));
  lp.setScale([0.001, 0.001, 0.001]);

  b.clip('point', [{ node: tp, rotate: [[0, [0, 0, -0.45]], [1.4, [0, 0, 0.3]], [2.6, [0, 0, 0]]] }]);
  b.clip('focus', [{ node: draw.pivot, move: [[0, [0, 0, 0]], [1.2, [-3, 0, 0]], [2.4, [3, 0, 0]], [3.6, [0, 0, 0]]] }]);
  b.clip('show_light', [{ node: lp, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

const shell = ['part_tube', 'part_dew_shield'];
export const actions = [
  { id: 'point', label: 'Point at the sky', description: 'The tube tilts down and then up to a target, the way an observer sweeps across the sky.', parts: ['part_tube', 'part_mount_head'], durationSec: 2.6, loop: false, reversible: true },
  { id: 'focus', label: 'Focus', description: 'The eyepiece slides in and out through the focuser until the picture is sharp.', parts: ['part_eyepiece', 'part_focuser'], durationSec: 3.6, loop: true, reversible: true },
  { id: 'show_light', label: 'Show the light path', description: 'Three rays from a distant star enter the objective lens, are bent to a focus and spread into the eyepiece.', parts: ['part_light_rays', 'part_objective_lens'], durationSec: 0.8, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the tube and the dew shield open to show the lens, the baffles and the light path inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
