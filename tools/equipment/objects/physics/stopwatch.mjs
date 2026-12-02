// Mechanical stopwatch, metres.
export const meta = { grade: '3-5', description: 'A stopwatch with a round dial, a long hand that sweeps once a minute and a button on top. Run it to see the hand go round.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const R = 0.028;
  const cs = b.part('case', root, { label: 'Case', info: 'A steel case with a ring on top for a cord.' });
  b.add(cs, G.at(G.torus(R + 0.0015, 0.0025, 8, 48), { p: [0, R + 0.012, 0.0] }), 'chrome');
  b.add(cs, G.at(G.profile([[0, -0.004], [R, -0.004], [R + 0.003, 0.0], [R + 0.003, 0.0], [R, 0.004]], { seg: 48 }), { r: [Math.PI / 2, 0, 0], p: [0, R + 0.012, 0] }), 'chrome');
  b.add(cs, G.torus(0.006, 0.0014, 6, 18), 'chrome', { p: [0, R * 2 + 0.019, 0], r: [0, 0, 0] });
  const stand = b.part('foot', root, { label: 'Foot', info: 'A little ring so the stopwatch can stand.', fixed: true });
  b.add(stand, G.rcyl(0.012, 0.012, 0.002, 18), 'iron', { p: [0, 0.006, 0] });
  const dial = b.part('dial', root, { label: 'Dial', info: 'A white face with sixty small marks. One turn of the long hand is one minute.' });
  b.add(dial, G.at(G.profile([[0, 0], [R - 0.001, 0]], { seg: 48 }), { r: [Math.PI / 2, 0, 0], p: [0, R + 0.012, 0.0013] }), b.std('#f6f4ee', { rough: 0.5, double: true, name: 'dial' }));
  const ticks = [];
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; const l = i % 5 === 0 ? 0.005 : 0.0025; ticks.push(G.at(G.box(i % 5 === 0 ? 0.0014 : 0.0007, l, 0.0003), { p: [Math.sin(a) * (R - 0.003 - l / 2), R + 0.012 + Math.cos(a) * (R - 0.003 - l / 2), 0.0016], r: [0, 0, -a] })); }
  b.add(dial, G.merge(ticks), 'black');
  [0, 15, 30, 45].forEach((n, k) => { const a = (k * Math.PI) / 2; b.add(dial, G.text(String(n), { size: 0.0045, depth: 0.0003, weight: 0.0007 }), 'black', { p: [Math.sin(a) * (R - 0.0115), R + 0.012 + Math.cos(a) * (R - 0.0115) - 0.002, 0.0017] }); });
  const hand = b.moving('hand', root, { at: [0, R + 0.012, 0.002], label: 'Long hand', info: 'The red hand. It goes once round the dial in sixty seconds.' });
  b.add(hand.part, G.extrudeB([[-0.0008, -0.005], [0.0008, -0.005], [0.0004, R - 0.005], [-0.0004, R - 0.005]], 0.0008, { bevel: 0.0001 }), b.std('#d6232b', { rough: 0.4, name: 'hand' }), { p: [0, R + 0.012, 0.002] });
  b.add(hand.part, G.cyl(0.002, 0.002, 0.002, 10), 'chrome', { p: [0, R + 0.012, 0.0025], r: [Math.PI / 2, 0, 0] });
  const btn = b.moving('button', root, { at: [0, R * 2 + 0.019, 0], label: 'Button', info: 'Press once to start, again to stop, and a third time to reset.' });
  b.add(btn.part, G.rcyl(0.006, 0.01, 0.0015, 16), 'chrome', { p: [0, R * 2 + 0.018, 0] });
  b.clip('run', [{ node: hand.pivot, rotate: Array.from({ length: 13 }, (_, k) => [(k / 12) * 6, [0, 0, -(k / 12) * Math.PI * 2]]) }, { node: btn.pivot, move: [[0, [0, 0, 0]], [0.1, [0, -0.002, 0]], [0.25, [0, 0, 0]], [6, [0, 0, 0]]] }]);
}

export const actions = [{ id: 'run', label: 'Start', description: 'The button is pressed and the long hand sweeps round the dial. Six real seconds stand for a whole minute.', parts: ['part_hand', 'part_button', 'part_dial'], durationSec: 2, loop: true, reversible: true }];
