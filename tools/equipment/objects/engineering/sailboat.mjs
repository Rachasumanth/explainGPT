import { grid } from '../../shapes.mjs';
import { envelope, mixc } from '../../animalkit.mjs';
import { pivotAt } from '../../anatomy.mjs';

// A small cruising sailboat on the sea, metres: 8 m long, 2.9 m beam, mast 10.2 m, bow towards +X. The sea is a block of water 12.4 m wide
// so that the keel shows through it. The sails are drawn flat with a little curve. A real hull is thicker and has a lot more fittings.
export const meta = {
  grade: '6-8',
  unit: 1,
  description: 'A sailboat floating in the sea, with a white hull, a wooden deck, a cabin, a tall mast, a boom, a mainsail, a jib, a fin keel under the water and a rudder. Hoist the sails, swing the boom, rock it on the waves, or cut the hull open to see the cabin.',
};

const L = 8;
const W = envelope([[0, 0], [0.08, 0.26], [0.3, 0.8], [0.62, 1], [0.9, 0.9], [1, 0.84]]);
const Dp = envelope([[0, 0.3], [0.5, 1], [1, 0.5]]);
const TOP = (t) => 1.55 + 0.35 * (1 - t) ** 2;
const X = (t) => L / 2 - L * t;
const BEAM = 1.45;
const DRAFT = 0.95;
const WL = 0.95;

export async function build(b) {
  const { G } = b;
  const sea = b.part('sea', b.root, { label: 'Sea', info: 'A block of sea water. The boat floats because it pushes aside its own weight of water, and the water pushes back up on the hull. This is the buoyancy force. The keel and the rudder hang below the surface in the water.', fixed: true });
  b.add(sea, G.cyl(6.2, 6.2, WL, 48), b.std('#2f7fc0', { alpha: 0.55, rough: 0.15, double: true, name: 'sea' }), { p: [0, WL / 2, 0] });
  const bt = pivotAt(b, b.root, 'boat', [0, 1.0, 0]);
  const boat = bt.inner;

  const hull = b.part('hull', boat, { label: 'Hull', info: 'The body of the boat, shaped like a long pointed bowl that slices the water at the bow and lets it close smoothly at the stern. It is made of fibreglass, glass fibres set in plastic resin. The part below the waterline is painted with a poison that stops weed and barnacles growing.' });
  const hg = grid(36, 18, (t, v) => {
    const a = Math.PI + v * Math.PI;
    const sn = Math.sin(a);
    return [X(t), TOP(t) + Math.sign(sn) * Math.abs(sn) ** 0.85 * DRAFT * Dp(t), Math.cos(a) * BEAM * W(t)];
  });
  G.paint(hg, (x, y) => (y < WL ? [0.1, 0.22, 0.45] : y > WL + 0.35 && y < WL + 0.5 ? [0.16, 0.34, 0.66] : mixc([0.9, 0.9, 0.88], [0.82, 0.84, 0.86], 0.5)));
  b.add(hull, hg, b.std('#ffffff', { rough: 0.5, coat: 0.25, double: true, name: 'hull' }));
  const tr = [];
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; const sn = Math.sin(a); tr.push([Math.cos(a) * BEAM * W(1), TOP(1) + Math.sign(sn) * Math.abs(sn) ** 0.85 * DRAFT * Dp(1)]); }
  b.add(hull, G.extrudeB(tr, 0.06, { bevel: 0.01 }).rotateY(Math.PI / 2), b.std('#e2e2de', { rough: 0.5, name: 'hull_transom' }), { p: [X(1), 0, 0] });
  const dk = b.part('deck', boat, { label: 'Deck', info: 'The top of the hull, which keeps the water out and is the floor the crew walks on. It is made of fibreglass with planks of teak glued on, since teak is oily and does not rot, and the planks give grip when wet.' });
  const dg = grid(36, 8, (t, v) => [X(t), TOP(t) - 0.02, (v * 2 - 1) * BEAM * W(t) * 0.99]);
  G.paint(dg, (x, y, z) => (Math.abs(Math.sin(z * 14)) < 0.08 ? [0.4, 0.28, 0.14] : [0.78, 0.58, 0.34]));
  b.add(dk, dg, b.std('#ffffff', { rough: 0.8, double: true, name: 'deck' }));
  const cb = b.part('cabin', boat, { label: 'Cabin', info: 'A low house on the deck that gives headroom below, and a hatch for the crew to climb down. The small windows are strong, since a wave may break over the top of them.' });
  b.add(cb, G.rbox(2.2, 0.75, 1.5, 0.2), b.std('#e2e2de', { rough: 0.55, name: 'cabin' }), { p: [-0.6, TOP(0.52) + 0.35, 0] });
  b.add(cb, G.merge([-1, 1].map((s) => G.rbox(1.4, 0.26, 0.04, 0.05).translate(-0.6, TOP(0.52) + 0.45, s * 0.76))), b.std('#17202c', { rough: 0.2, name: 'cabin_window' }));
  const intr = b.part('interior', boat, { label: 'Cabin interior', info: 'A bunk to sleep on, a table and a seat inside the hull, below the deck. Real cruising boats also have a galley with a stove and a sink, a toilet and storage under every seat.' });
  b.add(intr, G.rbox(2.4, 0.3, 0.8, 0.06), b.std('#3b5a8a', { rough: 0.95, name: 'bunk' }), { p: [0.9, 1.0, 0.0] });
  b.add(intr, G.rbox(1.0, 0.05, 0.6, 0.02), 'wood', { p: [-0.8, 1.35, 0] });
  b.add(intr, G.cyl(0.05, 0.05, 0.4, 8), 'wood', { p: [-0.8, 1.15, 0] });
  const kl = b.part('keel', boat, { label: 'Fin keel', info: 'A heavy fin under the hull with a lead bulb at the bottom. The weight keeps the boat upright, since it pulls the boat back when the wind heels it over, and the flat fin stops it from sliding sideways, so the boat can sail across the wind.' });
  b.add(kl, G.extrudeB([[-0.2, 0.7], [1.2, 0.7], [0.65, 0.18], [0.25, 0.18]], 0.12, { bevel: 0.02 }), b.std('#31363e', { rough: 0.6, name: 'keel' }), { p: [0, 0, 0] });
  b.add(kl, G.blob(1, { seed: 3, amp: 0, ws: 14, hs: 10, squash: [0.75, 0.16, 0.2] }), b.std('#31363e', { rough: 0.6, name: 'keel' }), { p: [0.5, 0.2, 0] });
  const rd = b.part('rudder', boat, { label: 'Rudder', info: 'A blade at the stern that steers the boat. Turned with the tiller or the wheel, it deflects the water and swings the stern, so the bow turns the other way.' });
  b.add(rd, G.extrudeB([[-3.55, 1.35], [-3.8, 1.35], [-3.85, 0.45], [-3.7, 0.35]], 0.08, { bevel: 0.01 }), b.std('#31363e', { rough: 0.6, name: 'rudder' }));

  const ms = b.part('mast', boat, { label: 'Mast', info: 'A tall tube of aluminium, held up by wires called stays that run to the bow, the stern and the sides. It carries the sails, and takes the whole force of the wind, so the stays matter as much as the mast.' });
  b.add(ms, G.cyl(0.07, 0.06, 8.7, 12), b.std('#c4cad2', { metal: 0.7, rough: 0.4, name: 'mast' }), { p: [0.9, 1.55 + 4.35, 0] });
  b.add(ms, G.merge([G.sweep([[0.9, 9.8, 0], [3.7, 1.9, 0]], 0.012, { seg: 2, radial: 4 }), G.sweep([[0.9, 9.8, 0], [-3.7, 1.7, 0]], 0.012, { seg: 2, radial: 4 }), ...[-1, 1].map((s) => G.sweep([[0.9, 7.6, 0], [0.5, 1.55, s * 1.3]], 0.012, { seg: 2, radial: 4 }))]), b.std('#8d939b', { metal: 0.7, rough: 0.5, name: 'stay' }));
  const bg = b.group('pivot_boom', boat, { p: [0.9, 2.7, 0] });
  const bm = b.part('boom', bg, { label: 'Boom', info: 'A horizontal pole that holds the bottom of the mainsail and swings from side to side. Moving it sets the angle of the sail to the wind, and it must be watched when the boat turns, or it will sweep across the deck.' });
  b.add(bm, G.cyl(0.05, 0.05, 3.5, 10).rotateZ(Math.PI / 2), b.std('#c4cad2', { metal: 0.7, rough: 0.4, name: 'mast' }), { p: [-1.75, 0, 0] });
  const sailMat = b.std('#f0ebdc', { rough: 0.95, double: true, name: 'sail_cloth' });
  const msP = b.group('pivot_mainsail', bg, { p: [0, 0.06, 0] });
  const ma = b.part('mainsail', msP, { label: 'Mainsail', info: 'The big triangular sail behind the mast. The wind blows over its curved surface like over an aeroplane wing, and the pressure difference pulls the boat forward, so a boat can sail at an angle to the wind, even a little towards it.' });
  const tri = (tack, head, clew, bulge) => grid(14, 14, (u, v) => { const p = [0, 1, 2].map((k) => tack[k] + u * (clew[k] - tack[k]) * (1 - v) + v * (head[k] - tack[k])); p[2] += bulge * Math.sin(Math.PI * u) * (1 - v) * (0.4 + v); return p; });
  b.add(ma, tri([0, 0, 0], [0, 7, 0], [-3.3, 0, 0], 0.55), sailMat);
  b.add(ma, G.merge([1.8, 3.6, 5.2].map((y) => G.box(2.0 * (1 - y / 7), 0.03, 0.02).translate(-0.6 * (1 - y / 7), y, 0.12))), b.std('#6a7480', { rough: 0.8, name: 'batten' }));
  const jP = b.group('pivot_jib', boat, { p: [3.5, 1.8, 0] });
  const jb = b.part('jib', jP, { label: 'Jib', info: 'A smaller sail in front of the mast. It guides the air into the gap between itself and the mainsail and speeds it up, so the two sails work better together than apart.' });
  b.add(jb, tri([0, 0, 0], [-2.55, 7, 0], [-3.3, 0.3, 0], 0.4), sailMat);

  b.clip('hoist', [{ node: msP, scale: [[0, [1, 0.001, 1]], [3, [1, 1, 1]]] }, { node: jP, scale: [[0, [1, 0.001, 1]], [1.4, [1, 0.001, 1]], [3.4, [1, 1, 1]]] }]);
  b.clip('swing_boom', [{ node: bg, rotate: [[0, [0, 0, 0]], [1.5, [0, 0.55, 0]], [3, [0, 0, 0]], [4.5, [0, -0.55, 0]], [6, [0, 0, 0]]] }]);
  b.clip('rock', [{ node: bt.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0.1, 0, 0.03]], [3, [0, 0, 0]], [4.5, [-0.1, 0, -0.03]], [6, [0, 0, 0]]] }]);
}

const shell = ['part_hull', 'part_deck', 'part_cabin'];
export const actions = [
  { id: 'hoist', label: 'Hoist the sails', description: 'The mainsail and then the jib climb up from the boom and the bow until they are full height. The sails are hauled up with ropes called halyards.', parts: ['part_mainsail', 'part_jib'], durationSec: 3.4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'swing_boom', label: 'Swing the boom', description: 'The boom and the mainsail swing to one side, back to the middle, and to the other side, to show how the sail is set to the wind.', parts: ['part_boom', 'part_mainsail'], durationSec: 6, loop: true, reversible: true },
  { id: 'rock', label: 'Rock on the waves', description: 'The whole boat rolls and pitches a little as waves pass under it, and the heavy keel brings it back upright each time.', parts: ['part_hull', 'part_keel', 'part_mast'], durationSec: 6, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the hull open', description: 'Cuts the hull, the deck and the cabin in half along the boat to show the bunk and the table inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
