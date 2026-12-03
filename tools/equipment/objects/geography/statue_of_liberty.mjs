import { helix } from '../../mech.mjs';

// The Statue of Liberty on her star-shaped fort, one unit is ten metres: 9.3 units from the ground to the tip of the torch (93 m). The copper skin is a lathe for
// the robe, with an arm, tablet, crown and torch. The cutaway shows the iron pylon inside and the stair that winds up it.
export const meta = {
  grade: '6-8',
  unit: 10,
  description: 'The Statue of Liberty: a green copper figure in a long robe holding a torch up in her right hand and a tablet in her left, with a spiked crown, on a tall stone pedestal on a star-shaped fort. Light the torch, or cut the statue open to see the iron frame and the staircase inside.',
};

const BASE = 2.7;

export async function build(b) {
  const { G } = b;
  const patina = b.std('#6fb59f', { rough: 0.62, metal: 0.25, double: true, name: 'copper_patina' });
  const stone = b.std('#8f8a7e', { rough: 0.95, name: 'liberty_stone' });
  const fort = b.part('fort', b.root, { label: 'Fort Wood', info: 'The star-shaped fort that the statue stands on. It was built in 1811 to guard New York harbour. A star shape lets defenders at every wall see along the other walls.', fixed: true });
  const star = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; const r = i % 2 ? 3.4 : 4.7; return [Math.cos(a) * r, Math.sin(a) * r]; });
  b.add(fort, G.extrudeB(star, 0.9, { bevel: 0.06 }).rotateX(-Math.PI / 2), b.std('#756f62', { rough: 0.95, name: 'fort_stone' }), { p: [0, 0.45, 0] });
  b.add(fort, G.cyl(2.9, 2.9, 0.2, 40), b.std('#6e9a4a', { rough: 1, name: 'fort_grass' }), { p: [0, 0.95, 0] });
  const ped = b.part('pedestal', b.root, { label: 'Pedestal', info: 'A stone pedestal 27 metres high, made of granite and concrete, the biggest block of concrete in the world when it was built. Americans paid for it with small gifts, because the French had given the statue itself.', fixed: true });
  b.add(ped, G.rbox(3.0, 1.0, 3.0, 0.05), stone, { p: [0, 1.5, 0] });
  b.add(ped, G.profile([[1.65, 2.0], [1.45, 2.1], [1.3, BASE]], { seg: 4 }), stone);
  b.add(ped, G.rbox(2.5, 1.6, 2.5, 0.05), stone, { p: [0, 2.2, 0] });
  b.add(ped, G.rbox(2.7, 0.18, 2.7, 0.03), b.std('#7a766c', { rough: 0.95, name: 'liberty_cornice' }), { p: [0, BASE - 0.05, 0] });

  const robe = b.part('robe', b.root, { label: 'Robe and body', info: 'The body is a thin skin of copper, only about 2.4 millimetres thick, the thickness of two pennies. It was beaten into shape over wooden moulds. The green is not paint: it is a layer of corrosion, called verdigris, that formed on the copper in air and rain, and it protects the metal below.' });
  b.add(robe, G.profile([[0, BASE], [1.15, BASE + 0.05], [1.08, BASE + 0.7], [0.82, BASE + 1.5], [0.62, BASE + 2.2], [0.56, BASE + 2.8], [0.62, BASE + 3.4], [0.55, BASE + 3.9], [0.2, BASE + 4.2], [0, BASE + 4.25]], { seg: 40, smooth: 4 }), patina);
  const head = b.part('head', b.root, { label: 'Head and crown', info: 'The face is about 3 metres across. The crown has seven rays, said to stand for the seven seas and seven continents. Each ray is about 2.7 metres long, and visitors can stand inside the crown and look out of the windows between the rays.' });
  b.add(head, G.sphere(0.3, 18, 14), patina, { p: [0, BASE + 4.45, 0.02], s: [0.9, 1.15, 1] });
  b.add(head, G.merge(Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + (i / 6) * Math.PI; return G.cone(0.05, 0.62, 6).rotateZ(-a + Math.PI / 2 - Math.PI / 2).translate(0, 0, 0).rotateZ(0).translate(0, 0, 0); }).map((g, i) => { const a = (i / 6) * Math.PI - Math.PI / 2; const gg = G.cone(0.05, 0.62, 6); gg.rotateZ(-a); gg.translate(Math.sin(a) * 0.45 - 0, BASE + 4.85 + Math.cos(a) * 0.18, 0.05); return gg; })), patina);
  const arm = b.part('torch_arm', b.root, { label: 'Raised arm', info: 'The right arm is 12.8 metres long, and holds the torch high. It is carried by an iron framework inside, and there is a ladder inside it, but it has been closed to visitors since 1916.' });
  b.add(arm, G.sweep([[0.5, BASE + 3.7, 0], [0.82, BASE + 4.15, 0.05], [1.0, BASE + 4.9, 0.05], [1.05, BASE + 5.6, 0.05]], (t) => 0.2 - 0.06 * t, { seg: 20, radial: 12 }), patina);
  const torch = b.part('torch', b.root, { label: 'Torch', info: 'The torch is gilded: covered with thin gold leaf. It was changed in 1986 for a new one with a flame covered in 24 carat gold that is lit by floodlights, since the first flame was replaced for leaking.' });
  b.add(torch, G.profile([[0.1, BASE + 5.5], [0.1, BASE + 5.9], [0.26, BASE + 5.95], [0.3, BASE + 6.1, 1], [0.2, BASE + 6.15], [0.08, BASE + 6.0]], { seg: 20, smooth: 1 }), b.std('#d9a62e', { metal: 0.8, rough: 0.4, name: 'torch_gold', double: true }), { p: [1.05, 0, 0.05] });
  const flame = b.moving('flame', b.root, { at: [1.05, BASE + 6.2, 0.05], label: 'Flame', info: 'The golden flame of the torch, the light of liberty. It is covered in gold leaf and lit at night.' });
  b.add(flame.part, G.profile([[0, BASE + 6.2], [0.18, BASE + 6.32], [0.2, BASE + 6.6], [0.1, BASE + 6.95], [0, BASE + 7.1]], { seg: 16, smooth: 3 }), b.std('#ffd24a', { emissive: '#ffb020', rough: 0.4, name: 'flame_gold', double: true }), { p: [1.05, 0, 0.05] });
  const tab = b.part('tablet', b.root, { label: 'Tablet', info: 'A tablet in the left hand with the date of the Declaration of Independence, JULY IV MDCCLXXVI, in Roman numerals: 4 July 1776.' });
  b.add(tab, G.rbox(0.9, 0.55, 0.12, 0.03), patina, { p: [-0.5, BASE + 3.2, 0.5], r: [0.2, -0.25, 0.05] });
  b.add(tab, G.sweep([[-0.45, BASE + 3.5, 0.1], [-0.55, BASE + 3.3, 0.35], [-0.5, BASE + 3.15, 0.52]], 0.12, { seg: 8, radial: 8 }), patina);

  const frame = b.part('iron_frame', b.root, { label: 'Iron frame', info: 'A skeleton of iron designed by Gustave Eiffel, who also built the Eiffel Tower. A tall central pylon carries the load, and flexible iron straps hold the thin copper skin away from the iron, so that the skin can move with heat and wind. The different metals also had to be insulated, or the iron would rust away.' });
  b.add(frame, G.cyl(0.14, 0.14, 4.0, 14), b.std('#575a5e', { metal: 0.6, rough: 0.55, name: 'liberty_iron' }), { p: [0, BASE + 2.0, 0] });
  const ribs = [];
  for (const y of [0.5, 1.4, 2.3, 3.2]) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const r = [1.0, 0.72, 0.58, 0.58][[0.5, 1.4, 2.3, 3.2].indexOf(y)]; ribs.push(G.sweep([[0.14 * Math.cos(a), BASE + y, 0.14 * Math.sin(a)], [r * 0.55 * Math.cos(a), BASE + y + 0.1, r * 0.55 * Math.sin(a)], [r * 0.9 * Math.cos(a), BASE + y + 0.25, r * 0.9 * Math.sin(a)]], 0.035, { seg: 6, radial: 5 })); }
  b.add(frame, G.merge(ribs), b.std('#575a5e', { metal: 0.6, rough: 0.55, name: 'liberty_iron' }));
  const stair = b.part('stairs', b.root, { label: 'Spiral staircase', info: 'A spiral staircase of 162 steps winds up from the pedestal to the crown, round the central pylon. Visitors climb the whole way, as there is no lift in the statue.' });
  b.add(stair, G.sweep(helix(0.42, 3.6, 6, BASE + 0.4, 14).map(([x, y, z]) => [x, y, z]), 0.07, { seg: 90, radial: 5 }), b.std('#9aa0a8', { metal: 0.7, rough: 0.5, name: 'liberty_stair' }));
  flame.pivot.setScale([1, 1, 1]);
  b.clip('flicker', [{ node: flame.pivot, scale: [[0, [1, 1, 1]], [0.4, [1.1, 1.25, 1.1]], [0.8, [0.95, 0.9, 0.95]], [1.2, [1, 1, 1]]] }]);
}

const shell = ['part_robe', 'part_head', 'part_torch_arm'];
export const actions = [
  { id: 'light_torch', label: 'Light the torch', description: 'The torch flame glows and flickers. The first flame was an electric light shining through glass, which was meant to be seen by ships far away.', parts: ['part_flame', 'part_torch'], durationSec: 1.2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_flame' }] },
  { id: 'flicker', label: 'Flame flickers', description: 'The golden flame grows and shrinks a little, as a real fire would.', parts: ['part_flame'], durationSec: 1.2, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut her open', description: 'Cuts the statue in half from front to back to show the iron pylon, its ribs and the spiral staircase that winds up the middle.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
