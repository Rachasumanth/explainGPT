// A training board with three logic gates, one unit is a millimetre: 300 mm by 200 mm. Two toggle switches, A and B, feed an AND gate,
// an OR gate and a NOT gate, and a lamp shows each output. The gates are drawn as the symbols, and a real one is a chip with four gates.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'A logic gate trainer board with two switches, A and B, the symbols of an AND gate, an OR gate and a NOT gate, wires between them, a lamp for each output, and the truth tables printed beside them. Flip the switches, or cycle through all four input pairs and watch the lamps.',
};

const flat = [-Math.PI / 2, 0, 0];
const TOP = 6;

export async function build(b) {
  const { G } = b;
  const board = b.part('board', b.root, { label: 'Board', info: 'A green circuit board that holds the parts and has the labels printed on it in white. A real logic gate is a tiny circuit of transistors in a chip, here shown as the standard symbol. The two states are 0 and 1, which are low and high voltage, such as 0 V and 5 V.', fixed: true });
  b.add(board, G.rbox(300, 6, 200, 3), b.std('#1f5a3a', { rough: 0.45, coat: 0.4, name: 'pcb' }), { p: [0, 3, 0] });
  const copper = b.std('#d8b050', { rough: 0.35, metal: 0.8, name: 'trace_a' });
  const silver = b.std('#aeb8c0', { rough: 0.35, metal: 0.8, name: 'trace_b' });
  const seg = (a, c, h) => { const dx = c[0] - a[0]; const dz = c[1] - a[1]; return G.box(Math.abs(dx) + 1.6, 0.6, Math.abs(dz) + 1.6).translate((a[0] + c[0]) / 2, TOP + h, (a[1] + c[1]) / 2); };
  const run = (pts, h) => G.merge(pts.slice(1).map((p, i) => seg(pts[i], p, h)));

  const sw = {};
  for (const [id, z, label, info] of [['a', -40, 'Switch A', 'Input A. Flip the lever up for 1 (high voltage) and down for 0 (low). It is a toggle switch, which connects the wire to the supply, or to ground.'], ['b', 40, 'Switch B', 'Input B. The second input, used by the AND and the OR gate. The NOT gate has only one input and ignores it.']]) {
    const base = b.part(`switch_${id}_base`, b.root, { label: `${label} body`, info: 'The metal and plastic body of the toggle switch, which holds the contacts and the lever.' });
    b.add(base, G.rbox(18, 8, 14, 2), b.std('#4a4e56', { rough: 0.5, coat: 0.3, name: 'switch_body' }), { p: [-118, TOP + 4, z] });
    b.add(base, G.text(id.toUpperCase(), { size: 9, depth: 0.3, weight: 1.2 }), b.std('#d8d8d0', { rough: 0.6, name: 'silk' }), { p: [-118, TOP + 0.4, z + 15], r: flat });
    const lv = b.moving(`switch_${id}`, b.root, { at: [-118, TOP + 8, z], label, info });
    b.add(lv.part, G.cyl(1.4, 1.8, 17, 12), 'steel', { p: [-118, TOP + 8 + 8.5, z] });
    b.add(lv.part, G.sphere(3.0, 12, 8), b.std('#d6232b', { rough: 0.4, coat: 0.5, name: 'lever_tip' }), { p: [-118, TOP + 8 + 17, z] });
    lv.pivot.setRotation([Math.sin(-0.5 / 2), 0, 0, Math.cos(-0.5 / 2)]);
    sw[id] = lv.pivot;
  }

  const outline = (kind) => {
    if (kind === 'and') { const pts = [[-25, -18], [7, -18]]; for (let i = 1; i < 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; pts.push([7 + Math.cos(a) * 18, Math.sin(a) * 18]); } pts.push([7, 18], [-25, 18]); return pts; }
    if (kind === 'or') {
      const top = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [-22 + 47 * t, 18 * (1 - Math.pow(t, 1.7))]; });
      const back = Array.from({ length: 9 }, (_, i) => { const t = (i + 1) / 10; return [-22 + 10 * Math.sin(t * Math.PI), -18 + 36 * t]; });
      return [...top, ...top.slice(0, -1).reverse().map(([x, y]) => [x, -y]), ...back];
    }
    return [[-18, -16], [-18, 16], [16, 0]];
  };
  const gates = [['and', -65, 'AND gate', 'The output is 1 only when both inputs are 1: A AND B. It is like two switches in a row on a lamp circuit: both have to be on. It is used when two conditions both have to be true, such as a door shut and a key turned.'], ['or', 0, 'OR gate', 'The output is 1 when either input is 1, or both: A OR B. It is like two switches side by side: closing one is enough. It is used when any of two things may start the same action, such as two buttons that set off one alarm.'], ['not', 65, 'NOT gate (inverter)', 'The output is the opposite of the one input: when A is 1 the output is 0, when A is 0 the output is 1. The little circle at the point of the triangle stands for the inversion. It is the simplest gate, made with just one transistor and a resistor.']];
  for (const [kind, z, label, info] of gates) {
    const gp = b.part(`${kind}_gate`, b.root, { label, info });
    const shape = outline(kind);
    const gm = b.std({ and: '#d6a03a', or: '#3f9c98', not: '#c25a52' }[kind], { rough: 0.55, name: `gate_${kind}` });
    b.add(gp, G.extrudeB(shape, 3, { bevel: 0.8 }), gm, { p: [0, TOP + 1.6, z], r: [Math.PI / 2, 0, 0] });
    if (kind === 'not') b.add(gp, G.torus(3, 0.8, 8, 20), gm, { p: [19.6, TOP + 1.6, z], r: [Math.PI / 2, 0, 0] });
    b.add(gp, G.text(kind.toUpperCase(), { size: 9, depth: 0.3, weight: 1.2 }), b.std('#d8d8d0', { rough: 0.6, name: 'silk' }), { p: [-8, TOP + 0.4, z + 31], r: flat });
  }

  const tr = b.part('traces', b.root, { label: 'Wires (traces)', info: 'The copper tracks on the board that carry the signals. Gold ones carry A, and silver ones carry B. Where they cross they are not joined, as they would be on a real board by a link on the other side. The bus on the left feeds each gate its inputs.' });
  b.add(tr, G.merge([run([[-118, -40], [-75, -40]], 0.3), run([[-75, -73], [-75, 65]], 0.3), run([[-75, -73], [-25, -73]], 0.3), run([[-75, -8], [-23, -8]], 0.3), run([[-75, 65], [-18, 65]], 0.3)]), copper);
  b.add(tr, G.merge([run([[-118, 40], [-60, 40]], 0.9), run([[-60, -57], [-60, 40]], 0.9), run([[-60, -57], [-25, -57]], 0.9), run([[-60, 8], [-23, 8]], 0.9)]), silver);
  b.add(tr, G.merge([run([[25, -65], [100, -65]], 0.3), run([[25, 0], [100, 0]], 0.3), run([[23, 65], [100, 65]], 0.3)]), b.std('#d8b050', { rough: 0.35, metal: 0.8, name: 'trace_out' }));

  const dots = b.part('junction_dots', b.root, { label: 'Junction dots', info: 'A dot where two wires meet means they are joined and carry the same signal. Where wires cross with no dot they are not joined. Here input A is split to three gates and input B to two.' });
  b.add(dots, G.merge([[-75, -40], [-75, -8], [-60, 8], [-60, -57]].map(([x, z]) => G.cyl(2.8, 2.8, 1.2, 14).translate(x, TOP + 1.3, z))), b.std('#f2f0e6', { rough: 0.35, metal: 0.6, name: 'junction' }));
  const leds = [];
  for (const [kind, z] of [['and', -65], ['or', 0], ['not', 65]]) {
    const hs = b.part(`${kind}_lamp`, b.root, { label: `${kind.toUpperCase()} lamp`, info: 'The lamp that shows the output of the gate: lit for 1 and dark for 0. It is an LED with a resistor in series, which is on when the output is high.' });
    b.add(hs, G.profile([[5.5, 0], [5.5, 2], [4.2, 2], [4.2, 9], [0, 9]], { seg: 20, smooth: 0 }), b.std('#7a2a24', { alpha: 0.7, rough: 0.1, coat: 0.9, double: true, name: 'lamp_dome' }), { p: [115, TOP, z] });
    b.add(hs, G.text('Y', { size: 7, depth: 0.3, weight: 1 }), b.std('#d8d8d0', { rough: 0.6, name: 'silk' }), { p: [115, TOP + 0.4, z + 17], r: flat });
    const gl = b.moving(`${kind}_lamp_glow`, b.root, { at: [115, TOP + 4, z], label: `${kind.toUpperCase()} lamp lit`, info: 'The lamp lit up, which means that the output of the gate is 1.' });
    b.add(gl.part, G.sphere(4.2, 14, 10), b.std('#ff6a50', { emissive: '#ff3a20', alpha: 0.95, rough: 0.3, name: 'lamp_glow' }), { p: [115, TOP + 5, z] });
    b.place(gl.pivot, { p: [115, TOP + 4, z], s: 0.001 });
    leds.push([kind, gl.pivot]);
  }

  const tt = b.part('truth_tables', b.root, { label: 'Truth tables', info: 'A truth table lists every pair of inputs and the output each gives. AND: 0 0 gives 0, 0 1 gives 0, 1 0 gives 0, 1 1 gives 1. OR: only 0 0 gives 0. NOT: 0 gives 1 and 1 gives 0. With n inputs there are 2 to the power n rows.' });
  const rows = { and: ['A B Y', '0 0 0', '0 1 0', '1 0 0', '1 1 1'], or: ['A B Y', '0 0 0', '0 1 1', '1 0 1', '1 1 1'], not: ['A Y', '0 1', '1 0'] };
  for (const [kind, z] of [['and', -65], ['or', 0], ['not', 65]]) rows[kind].forEach((t, i) => b.add(tt, G.text(t, { size: 4.2, depth: 0.2, weight: 0.55 }), b.std('#d8d8d0', { rough: 0.6, name: 'silk' }), { p: [52, TOP + 0.4, z - 16 + i * 8], r: flat }));

  const step = (vals, T) => { const out = []; vals.forEach((v, i) => { out.push([i * T + (i ? 0.05 : 0), v]); out.push([(i + 1) * T - (i < vals.length - 1 ? 0.0 : 0), v]); }); return out.filter((k, i, a) => i === 0 || k[0] > a[i - 1][0]); };
  const ON = [1, 1, 1];
  const OFF = [0.001, 0.001, 0.001];
  const lampKeys = (states) => step(states.map((s) => (s ? ON : OFF)), 2);
  const lever = (states) => { const keys = []; states.forEach((s, i) => { keys.push([i * 2 + (i ? 0.05 : 0), [s ? 1.0 : 0, 0, 0]], [(i + 1) * 2, [s ? 1.0 : 0, 0, 0]]); }); return keys.filter((k, i, a) => i === 0 || k[0] > a[i - 1][0]); };
  const L = Object.fromEntries(leds);
  // States A,B: 00, 01, 10, 11
  b.clip('cycle_inputs', [
    { node: sw.a, rotate: lever([0, 0, 1, 1]) },
    { node: sw.b, rotate: lever([0, 1, 0, 1]) },
    { node: L.and, scale: lampKeys([0, 0, 0, 1]) },
    { node: L.or, scale: lampKeys([0, 1, 1, 1]) },
    { node: L.not, scale: lampKeys([1, 1, 0, 0]) },
  ]);
  b.clip('flip_a', [
    { node: sw.a, rotate: [[0, [0, 0, 0]], [1, [0, 0, 0]], [1.3, [1.0, 0, 0]], [3, [1.0, 0, 0]]] },
    { node: L.or, scale: [[0, OFF], [1.29, OFF], [1.3, ON], [3, ON]] },
    { node: L.not, scale: [[0, ON], [1.29, ON], [1.3, OFF], [3, OFF]] },
  ]);
  b.clip('flip_b', [
    { node: sw.b, rotate: [[0, [0, 0, 0]], [1, [0, 0, 0]], [1.3, [1.0, 0, 0]], [3, [1.0, 0, 0]]] },
    { node: L.or, scale: [[0, OFF], [1.29, OFF], [1.3, ON], [3, ON]] },
    { node: L.not, scale: [[0, ON], [3, ON]] },
  ]);
}

export const actions = [
  { id: 'cycle_inputs', label: 'Cycle through all inputs', description: 'The two switches go through all four pairs, 00, 01, 10 and 11, two seconds each, and the lamps show the three outputs. AND lights only at 11, OR lights at every pair but 00, and NOT lights while A is 0.', parts: ['part_switch_a', 'part_switch_b', 'part_and_lamp_glow', 'part_or_lamp_glow', 'part_not_lamp_glow'], durationSec: 8, loop: true, reversible: true },
  { id: 'flip_a', label: 'Flip switch A', description: 'Switch A goes from 0 to 1 with B at 0. The OR lamp lights, since one input is 1. The NOT lamp goes out, since A is no longer 0. The AND lamp stays dark, as B is still 0.', parts: ['part_switch_a', 'part_or_lamp_glow', 'part_not_lamp_glow', 'part_and_lamp_glow'], durationSec: 3, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'flip_b', label: 'Flip switch B', description: 'Switch B goes from 0 to 1 with A at 0. The OR lamp lights, but the AND lamp stays dark, since A is still 0, and the NOT lamp stays lit because it only looks at A.', parts: ['part_switch_b', 'part_or_lamp_glow', 'part_and_lamp_glow', 'part_not_lamp_glow'], durationSec: 3, loop: false, reversible: true, params: { clipLoop: false } },
];
