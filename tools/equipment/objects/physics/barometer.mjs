// An aneroid barometer on a stand, metres: a brass case 20 cm across and 5.5 cm deep, with a dial that reads from 950 to 1050 hectopascals
// over 240 degrees. The corrugated capsule is drawn with 4 plates, the real ones have 2 to 8. A real barometer is built to the
// same size, and its needle moves by about 0.5 mm for each hectopascal.
export const meta = {
  grade: '6-8',
  description: 'An aneroid barometer: a brass case, glass front, a dial from 950 to 1050 hPa with Stormy to Dry, a pointer and a gold set hand, and inside a sealed corrugated capsule, spring and levers. Let the pressure rise or fall and watch the needle, or take the dial off.',
};

const CX = 0;
const CY = 0.155;
const DEG = Math.PI / 180;
const ang = (hPa) => (-120 + (hPa - 950) * 2.4) * DEG;
const at = (r, a, z) => [CX + Math.sin(a) * r, CY + Math.cos(a) * r, z];

export async function build(b) {
  const { G } = b;
  const base = b.part('stand', b.root, { label: 'Stand', info: 'A wooden foot and a post that hold the barometer upright on a table. Many barometers hang on a wall instead.', fixed: true });
  b.add(base, G.rbox(0.16, 0.022, 0.1, 0.006), 'woodDark', { p: [0, 0.011, 0] });
  b.add(base, G.cyl(0.011, 0.014, CY - 0.1 - 0.022 + 0.01, 14), 'brass', { p: [0, 0.022 + (CY - 0.1 - 0.022 + 0.01) / 2, -0.015] });

  const cs = b.part('case', b.root, { label: 'Brass case', info: 'A drum of polished brass that holds the works and keeps out dust. A tiny hole lets the air in, because the capsule inside must feel the air pressure outside it, otherwise the barometer would read the pressure in the box, which would not change with the weather.' });
  b.add(cs, G.at(G.profile([[0, -0.045], [0.098, -0.045, 1], [0.1, -0.04], [0.1, 0.012]], { seg: 48 }), { r: [Math.PI / 2, 0, 0] }), b.std('#c9a24a', { metal: 1, rough: 0.28, coat: 0.4, double: true, name: 'case_brass' }), { p: [CX, CY, 0] });
  b.add(cs, G.at(G.torus(0.1, 0.004, 8, 60), {}), b.std('#d8b45a', { metal: 1, rough: 0.22, coat: 0.5, name: 'bezel' }), { p: [CX, CY, 0.013] });
  const gl = b.part('glass', b.root, { label: 'Glass', info: 'A clear glass cover, held in a ring called the bezel. It keeps dust and fingers off the dial and the hands. A small knob on the back, or a screw, lets the user turn the set hand without lifting the glass.' });
  b.add(gl, G.at(G.cyl(0.096, 0.096, 0.002, 48), { r: [Math.PI / 2, 0, 0] }), b.std('#d8ecf8', { alpha: 0.18, rough: 0.02, coat: 1, double: true, name: 'barometer_glass' }), { p: [CX, CY, 0.012] });

  const dl = b.part('dial', b.root, { label: 'Dial', info: 'The face, with a scale of air pressure in hectopascals, hPa, from 950 to 1050 over 240 degrees. Normal sea level pressure is 1013 hPa. The old words, such as Stormy, Rain, Change, Fair and Very Dry, tell the weather that usually comes with the pressure: low pressure with wet and windy weather, and high pressure with calm and dry.' });
  b.add(dl, G.at(G.cyl(0.092, 0.092, 0.002, 48), { r: [Math.PI / 2, 0, 0] }), b.std('#d0c6a8', { rough: 0.6, name: 'dial_face' }), { p: [CX, CY, 0] });
  const ticks = [];
  for (let h = 950; h <= 1050; h += 2) { const a = ang(h); const long = h % 10 === 0; const len = long ? 0.012 : 0.006; const [x, y] = at(0.086 - len / 2, a, 0.0012); ticks.push(G.box(0.0007, len, 0.0006).rotateZ(-a).translate(x, y, 0.0012)); }
  b.add(dl, G.merge(ticks), b.std('#2a2a2e', { rough: 0.6, name: 'tick' }));
  for (const [h, w] of [[960, 'STORMY'], [980, 'RAIN'], [1000, 'CHANGE'], [1020, 'FAIR'], [1040, 'DRY']]) {
    const a = ang(h);
    const p = at(0.056, a, 0.0014);
    b.add(dl, G.text(w, { size: 0.0075, depth: 0.0004, weight: 0.001 }), b.std('#2a2a2e', { rough: 0.6, name: 'dial_text' }), { p: [p[0], p[1] - 0.003, p[2]] });
    const q = at(0.07, a, 0.0014);
    b.add(dl, G.text(String(h), { size: 0.0075, depth: 0.0004, weight: 0.001 }), b.std('#2a2a2e', { rough: 0.6, name: 'dial_text' }), { p: [q[0], q[1] - 0.0032, q[2]] });
  }
  b.add(dl, G.text('hPa', { size: 0.008, depth: 0.0004, weight: 0.001 }), b.std('#2a2a2e', { rough: 0.6, name: 'dial_text' }), { p: [CX, CY - 0.04, 0.0014] });
  b.add(dl, G.text('BAROMETER', { size: 0.0058, depth: 0.0004, weight: 0.0008 }), b.std('#2a2a2e', { rough: 0.6, name: 'dial_text' }), { p: [CX, CY + 0.026, 0.0014] });

  const set = b.moving('set_hand', b.root, { at: [CX, CY, 0.0045], label: 'Set hand (gold)', info: 'A gold or brass hand that the user turns with a knob, or by hand, so that it lies over the needle. When the weather is looked at again, the difference between the two shows whether the pressure has gone up or down in the meantime, which is a better guide to the weather than the pressure itself.' });
  b.add(set.part, G.extrudeB([[-0.0016, 0], [0.0016, 0], [0.0008, 0.07], [0, 0.076], [-0.0008, 0.07]], 0.0006, { bevel: 0.0001 }), b.std('#d8b040', { metal: 1, rough: 0.25, name: 'set_hand' }), { p: [CX, CY, 0.0045] });
  b.place(set.pivot, { r: [0, 0, -ang(1000)] });
  const nd = b.moving('needle', b.root, { at: [CX, CY, 0.0065], label: 'Needle', info: 'The black pointer that shows the pressure now, here 1013 hPa. It sits on a spindle that is turned by a chain, which a lever pulls as the capsule moves. The tip moves only about 0.5 mm for each hectopascal, a very small movement magnified by the levers and chain, 100 times or more.' });
  b.add(nd.part, G.extrudeB([[-0.0022, -0.02], [0.0022, -0.02], [0.0008, 0.08], [0, 0.086], [-0.0008, 0.08]], 0.0006, { bevel: 0.0001 }), b.std('#1a1a1e', { rough: 0.3, coat: 0.5, name: 'needle' }), { p: [CX, CY, 0.0065] });
  b.add(nd.part, G.at(G.cyl(0.005, 0.005, 0.003, 16), { r: [Math.PI / 2, 0, 0] }), b.std('#c9a24a', { metal: 1, rough: 0.3, name: 'hub' }), { p: [CX, CY, 0.0078] });
  b.place(nd.pivot, { r: [0, 0, -ang(1013)] });

  const cap = b.moving('capsule', b.root, { at: [0, CY - 0.045, -0.03], label: 'Aneroid capsule', info: 'The heart of the instrument: a flat, round box of thin corrugated metal, with nearly all the air pumped out, and sealed, which is what aneroid means, "without liquid". When the air pressure rises the outside pushes it flatter, and when the pressure falls the box springs out. Here four are stacked for a bigger movement.' });
  for (let i = 0; i < 4; i++) { b.add(cap.part, G.cyl(0.026, 0.026, 0.005, 36), b.std('#aeb4bb', { metal: 1, rough: 0.35, name: 'capsule' }), { p: [0, CY - 0.045 + i * 0.0062, -0.03] }); b.add(cap.part, G.torus(0.02, 0.0012, 5, 28), b.std('#8a9096', { metal: 1, rough: 0.4, name: 'corrugation' }), { p: [0, CY - 0.045 + i * 0.0062 + 0.0027, -0.03], r: [Math.PI / 2, 0, 0] }); }
  const sp = b.part('spring', b.root, { label: 'Spring', info: 'A strong leaf spring over the capsule that holds it open against the weight of the air, as the capsule would collapse under it. The spring and the capsule together decide how much the capsule moves for each change of pressure, and the spring is also tuned with a screw for the temperature, as heat changes its stiffness.' });
  b.add(sp, G.merge([G.sweep([[-0.05, CY - 0.002, -0.04], [-0.02, CY - 0.012, -0.04], [0.02, CY - 0.012, -0.04], [0.05, CY - 0.002, -0.04]], 0.0022, { seg: 14, radial: 6 })]), b.std('#8a6a2a', { metal: 1, rough: 0.35, name: 'spring' }));
  b.add(sp, G.cyl(0.002, 0.002, 0.02, 8), 'steel', { p: [0, CY - 0.02, -0.04] });
  const lk = b.part('levers_and_chain', b.root, { label: 'Levers and chain', info: 'A set of levers which magnify the movement of the capsule and a fine chain that turns the needle spindle. A small spring, the hairspring, keeps the chain taut so that the needle does not shake or lag. It is a miniature of the works of a watch, and they are made in the same way.' });
  b.add(lk, G.sweep([[0, CY - 0.012, -0.03], [0.018, CY - 0.002, -0.032], [0.026, CY + 0.012, -0.03]], 0.0015, { seg: 8, radial: 5 }), 'brass');
  b.add(lk, G.sweep([[0.026, CY + 0.012, -0.03], [0.012, CY + 0.012, -0.024], [0, CY + 0.001, -0.02]], 0.0006, { seg: 8, radial: 4 }), 'steel');
  b.add(lk, G.sweep(Array.from({ length: 26 }, (_, i) => { const t = i / 25; const a = t * Math.PI * 5; const r = 0.003 + 0.01 * t; return [CX + Math.cos(a) * r, CY + Math.sin(a) * r, -0.016]; }), 0.0004, { seg: 50, radial: 4 }), b.std('#c8ccd2', { metal: 1, rough: 0.3, name: 'hairspring' }));
  b.add(lk, G.at(G.cyl(0.003, 0.003, 0.02, 10), { r: [Math.PI / 2, 0, 0] }), 'steel', { p: [CX, CY, -0.012] });
  const bp = b.part('back_plate', b.root, { label: 'Movement plate', info: 'A brass plate that holds the works, behind the dial. All the moving parts are joined to it, with small jewel bearings for the spindle, which lessen friction.' });
  b.add(bp, G.at(G.cyl(0.088, 0.088, 0.003, 40), { r: [Math.PI / 2, 0, 0] }), b.std('#b8923e', { metal: 1, rough: 0.35, name: 'plate' }), { p: [CX, CY, -0.044] });
  for (const [x, y] of [[-0.06, 0.06], [0.06, 0.06], [-0.06, -0.06], [0.06, -0.06]]) b.add(bp, G.cyl(0.003, 0.003, 0.034, 8), 'steel', { p: [CX + x, CY + y, -0.027], r: [Math.PI / 2, 0, 0] });

  const swing = (a1) => [[0, [0, 0, 0]], [1.4, [0, 0, -(a1 - ang(1013))]], [2.0, [0, 0, -(a1 - ang(1013))]], [3.4, [0, 0, 0]]];
  b.clip('pressure_rise', [{ node: nd.pivot, rotate: swing(ang(1040)) }, { node: cap.pivot, scale: [[0, [1, 1, 1]], [1.4, [1, 0.88, 1]], [2.0, [1, 0.88, 1]], [3.4, [1, 1, 1]]] }]);
  b.clip('pressure_fall', [{ node: nd.pivot, rotate: swing(ang(975)) }, { node: cap.pivot, scale: [[0, [1, 1, 1]], [1.4, [1, 1.14, 1]], [2.0, [1, 1.14, 1]], [3.4, [1, 1, 1]]] }]);
  b.clip('set_the_hand', [{ node: set.pivot, rotate: [[0, [0, 0, 0]], [1.2, [0, 0, -(ang(1013) - ang(1000))]], [2.4, [0, 0, -(ang(1013) - ang(1000))]], [3.6, [0, 0, 0]]] }]);
}

const shell = ['part_glass', 'part_dial', 'part_case', 'part_needle', 'part_set_hand'];
export const actions = [
  { id: 'pressure_rise', label: 'Pressure rises', description: 'The air pressure goes up to 1040 hPa. The air squeezes the capsule flatter, the levers turn, and the needle swings clockwise to Fair and Dry, and then returns.', parts: ['part_needle', 'part_capsule'], durationSec: 3.4, loop: true, reversible: true },
  { id: 'pressure_fall', label: 'Pressure falls', description: 'The air pressure goes down to 975 hPa, as a storm approaches. The capsule springs out, and the needle swings anticlockwise to Rain and Stormy, and then returns.', parts: ['part_needle', 'part_capsule'], durationSec: 3.4, loop: true, reversible: true },
  { id: 'set_the_hand', label: 'Set the gold hand', description: 'The gold set hand turns by the knob until it lies over the needle, and then goes back. The gap between them later shows whether the pressure has risen or fallen.', parts: ['part_set_hand'], durationSec: 3.6, loop: true, reversible: true },
  { id: 'cutaway', label: 'Take the dial off', description: 'Cuts the front of the case, the glass, the dial and the hands in half to show the capsule, spring, levers and hairspring behind the dial.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
