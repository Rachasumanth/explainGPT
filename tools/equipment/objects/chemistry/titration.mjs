import { BURETTE, buretteRig, dripKeys, flaskAt } from '../../lab.mjs';

// Acid-base titration: burette over a flask on a magnetic stirrer, with the pH curve beside it, metres.
export const meta = {
  grade: '9-12',
  description: 'Sodium hydroxide from a burette is added to hydrochloric acid with an indicator, on a magnetic stirrer. The flask turns pink at the endpoint, and a graph beside it plots the pH against the volume added.',
};

const T = { open: 0.3, close: 5.6, end: 6.2, pink0: 4.3, pink1: 5.0 };
const VMAX = 30;
const GW = 0.17;
const GH = 0.11;
// pH of 25 ml of acid against base added, a smooth S with the jump at 25 ml.
const ph = (v) => 1 + 12 / (1 + Math.exp(-(v - 25) / 1.1));

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const B = BURETTE;
  const rig = buretteRig(b, { liquid: '#8fc7ea', level: 0.9 });
  const K = 0.85;

  const stirrer = b.part('stirrer', root, { label: 'Magnetic stirrer', info: 'A motor under the plate spins a magnet, and the magnet drags the stir bar round inside the flask. It mixes each drop in without a hand swirling the flask.', fixed: true });
  b.add(stirrer, G.rbox(0.13, 0.03, 0.13, 0.006), b.std('#e4e6e8', { rough: 0.4, coat: 0.5, name: 'stirrer' }), { p: [0, 0.031, 0] });
  b.add(stirrer, G.rcyl(0.05, 0.003, 0.001, 28), 'steel', { p: [0, 0.0475, 0] });
  b.add(stirrer, G.rcyl(0.009, 0.01, 0.002, 16), b.std('#2f3540', { rough: 0.5, name: 'knob' }), { p: [0.04, 0.031, 0.067], r: [Math.PI / 2, 0, 0] });
  b.add(stirrer, G.sphere(0.003, 8, 6), b.std('#46d27a', { emissive: '#46d27a', rough: 0.5, name: 'led' }), { p: [-0.045, 0.043, 0.066] });

  const fl = flaskAt(b, { at: [0, 0.05, 0], k: K, liquid: '#e6eef3', fill: 0.4, label: 'Conical flask', info: 'Holds the acid with a few drops of indicator. The sloping sides keep the liquid in when it is swirled.' });
  // Pink grows from the middle of the liquid when the endpoint is reached.
  const pinkPv = b.group('pivot_endpoint', root, { p: [0, 0.052, 0], s: 0.001 });
  const pink = b.part('endpoint_colour', pinkPv, { label: 'Endpoint colour', info: 'Phenolphthalein is colourless in acid and pink in a base. One drop too many turns the whole flask pale pink, and that is the endpoint.' });
  b.add(pink, G.profile([[0, 0.002], [0.043 * K, 0.002], [0.036 * K, 0.034], [0, 0.034]], { seg: 24 }), b.mat('liquid:#ff3f98'));

  const bar = b.moving('stir_bar', root, { at: [0, 0.056, 0], label: 'Stir bar', info: 'A small magnet coated in plastic. It spins in the flask and mixes the solution.' });
  b.add(bar.part, G.at(G.rcyl(0.004, 0.026, 0.001, 10), { r: [0, 0, Math.PI / 2] }), 'white', { p: [0, 0.056, 0] });

  const drop = b.moving('drop', root, { at: [B.x, B.tipY, 0], label: 'Falling drop', info: 'One drop of base. Near the endpoint a single drop changes the colour, so the tap is opened a drop at a time.' });
  b.add(drop.part, G.sphere(0.0034, 12, 10), b.std('#bcd7e6', { alpha: 0.85, rough: 0.05, name: 'drop' }), { p: [B.x, B.tipY - 0.003, 0] });
  b.place(drop.pivot, { p: [B.x, B.tipY, 0], s: 0.001 });

  // pH curve board
  const gx = 0.26;
  const gy = 0.2;
  const graph = b.part('ph_graph', root, { label: 'pH curve', info: 'pH against millilitres of base added. It rises slowly, then jumps from about 3 to 11 within a drop or two at 25 ml. The middle of the jump is the equivalence point, pH 7 for a strong acid and a strong base.', fixed: true });
  b.add(graph, G.rcyl(0.04, 0.008, 0.002, 24), 'iron', { p: [gx, 0.004, 0] });
  b.add(graph, G.cyl(0.005, 0.005, gy, 10), 'steel', { p: [gx, gy / 2, -0.01] });
  b.add(graph, G.rbox(GW + 0.05, GH + 0.05, 0.008, 0.003), b.std('#f4f2ea', { rough: 0.5, name: 'board' }), { p: [gx, gy + GH / 2 + 0.01, -0.012] });
  const ox = gx - GW / 2;
  const oy = gy + 0.016;
  const X = (v) => ox + (v / VMAX) * GW;
  const Y = (p) => oy + (p / 14) * GH;
  b.add(graph, G.box(GW, 0.0016, 0.001), 'black', { p: [gx, oy, -0.007] });
  b.add(graph, G.box(0.0016, GH, 0.001), 'black', { p: [ox, oy + GH / 2, -0.007] });
  b.add(graph, G.box(GW, 0.0008, 0.0006), b.std('#8c9097', { name: 'guide' }), { p: [gx, Y(7), -0.0065] });
  b.add(graph, G.box(0.0008, GH, 0.0006), b.std('#8c9097', { name: 'guide' }), { p: [X(25), oy + GH / 2, -0.0065] });
  b.add(graph, G.text('PH', { size: 0.011, depth: 0.001, weight: 0.0015, align: 'right' }), 'black', { p: [ox - 0.006, oy + GH - 0.008, -0.0065] });
  b.add(graph, G.text('7', { size: 0.009, depth: 0.001, weight: 0.0012, align: 'right' }), 'black', { p: [ox - 0.006, Y(7) - 0.004, -0.0065] });
  b.add(graph, G.text('ML', { size: 0.011, depth: 0.001, weight: 0.0015, align: 'left' }), 'black', { p: [X(VMAX) - 0.014, oy - 0.017, -0.0065] });
  b.add(graph, G.text('25', { size: 0.009, depth: 0.001, weight: 0.0012 }), 'black', { p: [X(25), oy - 0.014, -0.0065] });
  const pts = Array.from({ length: 41 }, (_, i) => { const v = (i / 40) * VMAX; return [X(v), Y(ph(v)), -0.0055]; });
  b.add(graph, G.sweep(pts, 0.0017, { seg: 80, radial: 6 }), b.std('#3b73d1', { rough: 0.4, name: 'curve' }));

  const mk = b.moving('graph_marker', root, { at: pts[0], label: 'Marker', info: 'Shows where the flask is on the curve right now.' });
  b.add(mk.part, G.sphere(0.0055, 14, 10), b.std('#d6453d', { emissive: '#a02820', rough: 0.4, name: 'marker' }), { p: pts[0] });

  const dripping = dripKeys(T.open + 0.2, T.close);
  const lowered = 0.74;
  const trace = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const t = T.open + 0.25 + ((T.close - T.open - 0.25) * i) / N;
    const v = (VMAX * (t - T.open - 0.25)) / (T.close - T.open - 0.25);
    trace.push([t, [X(v) - pts[0][0], Y(ph(v)) - pts[0][1], 0]]);
  }
  b.clip('titrate', [
    { node: rig.stopcock.pivot, rotate: [[0, [0, 0, 0]], [T.open, [0, 0, 0]], [T.open + 0.25, [0, 0, Math.PI / 2]], [T.close, [0, 0, Math.PI / 2]], [T.close + 0.25, [0, 0, 0]], [T.end, [0, 0, 0]]] },
    { node: rig.lPivot, scale: [[0, [1, 1, 1]], [T.open, [1, 1, 1]], [T.close, [1, lowered, 1]], [T.end, [1, lowered, 1]]] },
    { node: drop.pivot, ...dripping },
    { node: pinkPv, scale: [[0, [0.001, 0.001, 0.001]], [T.pink0, [0.001, 0.001, 0.001]], [T.pink1, [1, 1, 1]], [T.end, [1, 1, 1]]] },
    { node: mk.pivot, move: [[0, [0, 0, 0]], ...trace, [T.end, trace.at(-1)[1]]] },
    { node: bar.pivot, rotate: Array.from({ length: 61 }, (_, k) => [(k / 60) * T.end, [0, (k / 60) * T.end * 12, 0]]) },
  ]);
  b.clip('endpoint', [{ node: pinkPv, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
  b.clip('swirl', [{ node: bar.pivot, rotate: [[0, [0, 0, 0]], [0.1, [0, Math.PI / 2, 0]], [0.2, [0, Math.PI, 0]], [0.3, [0, Math.PI * 1.5, 0]], [0.4, [0, Math.PI * 2, 0]]] }]);
}

export const actions = [
  { id: 'titrate', label: 'Run the titration', description: 'The tap opens and drops of base fall into the acid while the stir bar spins. The marker climbs the pH curve, rising slowly and then jumping, and at the endpoint the flask turns pink.', parts: ['part_stopcock', 'part_titrant', 'part_drop', 'part_endpoint_colour', 'part_graph_marker', 'part_stir_bar'], durationSec: 6.2, loop: false, reversible: true },
  { id: 'swirl', label: 'Stir', description: 'The magnetic stir bar spins in the flask and the liquid moves with it.', parts: ['part_stir_bar', 'part_flask_liquid', 'part_stirrer'], durationSec: 0.4, loop: true, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_flask_liquid' }] },
  { id: 'endpoint', label: 'Endpoint', description: 'One drop too many and the colourless acid turns pink, which tells you the acid has all been neutralised.', parts: ['part_endpoint_colour', 'part_flask'], durationSec: 0.8, loop: false, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_endpoint_colour' }] },
  { id: 'read_curve', label: 'Read the curve', description: 'Points at the pH curve and the equivalence point, where the curve is steepest.', parts: ['part_ph_graph', 'part_graph_marker'], durationSec: 1.5, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_ph_graph' }, { id: 'highlight_outline', part: 'part_graph_marker' }] },
];
