import { rng } from '../../kit.mjs';

// A small spark-gap Tesla coil on a baseboard, metres: a secondary coil 10 cm wide and 46 cm tall under an aluminium toroid, a
// flat primary of 7 turns round its foot, the spark gap, a capacitor bank and a transformer. A real one of this size has about 900
// turns on the secondary, the winding here is drawn as bands. The streamers are a picture, they are not an electric field plot.
export const meta = {
  grade: '9-12',
  description: 'A Tesla coil: a transformer without an iron core that makes very high voltage. The baseboard carries a power transformer, a capacitor, a spark gap, a flat primary coil, a tall secondary coil wound with thin wire and a metal toroid on top. Fire the spark gap, make streamers leap from the toroid, cut the secondary open.',
};

const SR = 0.05;
const SY0 = 0.07;
const SH = 0.46;
const TY = SY0 + SH + 0.04;

export async function build(b) {
  const { G } = b;
  const rand = rng('tesla');
  const base = b.part('baseboard', b.root, { label: 'Baseboard', info: 'A wooden board, which is an insulator, that holds all the parts and keeps them off the table. A Tesla coil makes more than 100,000 volts, so any parts that carry high voltage must be well insulated and well apart.', fixed: true });
  b.add(base, G.rbox(0.62, 0.02, 0.4, 0.005), b.std('#8a6038', { rough: 0.7, name: 'baseboard' }), { p: [0, 0.01, 0] });

  const tf = b.part('power_transformer', b.root, { label: 'Power transformer', info: 'A transformer like the one in a neon sign, which steps the mains voltage up to about 9,000 volts. It charges the capacitor. It has an iron core, unlike the Tesla coil itself, and is the only part of the circuit that is not part of the Tesla resonant circuit.' });
  b.add(tf, G.rbox(0.13, 0.1, 0.1, 0.008), b.std('#6a7078', { metal: 0.5, rough: 0.5, name: 'transformer' }), { p: [-0.22, 0.07, -0.08] });
  for (const dx of [-0.035, 0.035]) b.add(tf, G.cyl(0.01, 0.012, 0.03, 12), b.std('#2a2a2e', { rough: 0.5, name: 'terminal' }), { p: [-0.22 + dx, 0.135, -0.08] });
  const cap = b.part('capacitor', b.root, { label: 'High voltage capacitor', info: 'A set of capacitors that stores energy from the transformer. When the voltage across it is high enough the spark gap breaks down and the stored energy rushes into the primary coil. Together with the primary coil it makes a circuit that rings at a set frequency, like a swing, like 100 kHz.' });
  for (let i = 0; i < 4; i++) b.add(cap, G.cyl(0.02, 0.02, 0.09, 16), b.std('#2a4aa0', { rough: 0.4, coat: 0.5, name: 'capacitor' }), { p: [0.2, 0.065, -0.14 + i * 0.045] });
  b.add(cap, G.box(0.05, 0.004, 0.2), 'brass', { p: [0.2, 0.113, -0.1] });
  const sg = b.part('spark_gap', b.root, { label: 'Spark gap', info: 'Two brass electrodes with a gap of a few millimetres. It works as a switch: air stops the current until the voltage is high enough, 10,000 volts or more, and then it breaks down and the spark closes the circuit in an instant. The bright, noisy spark joins the capacitor to the primary. It is what makes the crackling noise.' });
  for (const s of [-1, 1]) b.add(sg, G.sphere(0.011, 14, 10), 'brass', { p: [0.2, 0.14, 0.09 + s * 0.0125] });
  for (const s of [-1, 1]) b.add(sg, G.cyl(0.004, 0.004, 0.1, 8), 'steel', { p: [0.2, 0.09, 0.09 + s * 0.05] });
  b.add(sg, G.cyl(0.004, 0.004, 0.06, 8), 'steel', { p: [0.2, 0.14, 0.09 + 0.055], r: [Math.PI / 2, 0, 0] });
  b.add(sg, G.cyl(0.004, 0.004, 0.06, 8), 'steel', { p: [0.2, 0.14, 0.09 - 0.055], r: [Math.PI / 2, 0, 0] });
  const spark = b.moving('spark', b.root, { at: [0.2, 0.14, 0.09], label: 'Spark', info: 'The spark across the gap, a thin, bright line of glowing, ionized air.' });
  b.add(spark.part, G.sweep([[0.2, 0.14, 0.0795], [0.203, 0.142, 0.087], [0.197, 0.138, 0.093], [0.2, 0.14, 0.1005]], 0.0012, { seg: 6, radial: 5 }), b.std('#d8e8ff', { emissive: '#8ab8ff', rough: 0.4, name: 'spark' }));
  b.place(spark.pivot, { p: [0.2, 0.14, 0.09], s: 0.001 });

  const pr = b.part('primary_coil', b.root, { label: 'Primary coil', info: 'A flat spiral of seven turns of copper tube, at the foot of the secondary. The primary has few turns, and carries a large current, hundreds of amps, in each burst. It makes a rapidly changing magnetic field that passes through the secondary and drives it at its natural frequency, which is what resonance means.' });
  const spiral = [];
  for (let i = 0; i <= 7 * 14; i++) { const a = (i / 14) * Math.PI * 2; const r = 0.07 + (i / (7 * 14)) * 0.085; spiral.push([Math.cos(a) * r, SY0 + 0.012 + (i / (7 * 14)) * 0.012, Math.sin(a) * r]); }
  b.add(pr, G.sweep(spiral, 0.0032, { seg: 150, radial: 6, caps: true }), b.std('#c0703f', { metal: 1, rough: 0.28, name: 'copper_tube' }));
  for (let k = 0; k < 4; k++) b.add(pr, G.box(0.17, 0.004, 0.012), b.std('#d8ecf8', { alpha: 0.5, rough: 0.1, name: 'acrylic' }), { p: [0, SY0 + 0.005, 0], r: [0, (k / 4) * Math.PI, 0] });

  const sec = b.part('secondary_coil', b.root, { label: 'Secondary coil', info: 'A tall plastic tube wound over its whole length with about 900 turns of thin enamelled copper wire, 0.3 mm thick. It has so many turns that a small voltage in each makes a very large one in the whole coil, like a transformer, and it also works like a tuned circuit with the toroid, ringing at the same frequency as the primary. This is how a voltage of 100,000 volts or more is reached.' });
  const tubeG = G.cyl(SR, SR, SH, 40, true);
  G.paint(tubeG, (x, y, z) => ((Math.floor((y + SH / 2) / 0.0035) % 2) ? [0.78, 0.4, 0.2] : [0.6, 0.28, 0.14]));
  b.add(sec, tubeG, b.std('#ffffff', { metal: 0.9, rough: 0.3, coat: 0.5, double: true, name: 'winding' }), { p: [0, SY0 + SH / 2, 0] });
  b.add(sec, G.cyl(SR + 0.006, SR + 0.006, 0.01, 40), b.std('#e8e0c8', { rough: 0.5, name: 'pvc_base' }), { p: [0, SY0 + 0.005, 0] });
  b.add(sec, G.cyl(SR + 0.003, SR + 0.003, 0.006, 40), b.std('#e8e0c8', { rough: 0.5, name: 'pvc_top' }), { p: [0, SY0 + SH + 0.003, 0] });
  const tor = b.part('toroid', b.root, { label: 'Toroid (top load)', info: 'A smooth, doughnut-shaped aluminium ring on the top. It stores a lot of charge, as the other plate of the capacitor that the secondary coil makes with the ground, and its smooth round shape stops the electricity from escaping in sparks before the voltage is high enough. Its size sets the length of the streamers.' });
  b.add(tor, G.torus(0.11, 0.035, 24, 56), b.std('#c7ccd1', { metal: 1, rough: 0.18, name: 'toroid' }), { p: [0, TY, 0], r: [Math.PI / 2, 0, 0] });
  b.add(tor, G.cyl(0.003, 0.003, 0.04, 8), 'steel', { p: [0, SY0 + SH + 0.02, 0] });
  const gr = b.part('ground_rod', b.root, { label: 'Ground connection', info: 'A wire from the bottom of the secondary to the earth. The current of the secondary goes back to the ground through it. A good ground connection is very important for the safety and for the length of the streamers.' });
  b.add(gr, G.sweep([[0, SY0 + 0.003, 0], [-0.08, 0.03, 0.03], [-0.2, 0.025, 0.12], [-0.26, 0.025, 0.16]], 0.0018, { seg: 12, radial: 5 }), 'copper');

  const st = b.moving('streamers', b.root, { at: [0, TY, 0], label: 'Streamers', info: 'Branching purple lines of glowing air, which leap from the toroid. The electric field at the surface is strong enough to tear electrons off the air molecules, and these make conducting channels of hot ionised gas. Each streamer is as thin as a pencil lead, and the longest of this coil would be about 30 cm. They are not dangerous at a high frequency, but they can burn, and the machine should not be touched.' });
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.3;
    const L = 0.2 + rand() * 0.14;
    const pts = [[Math.cos(a) * 0.14, TY + 0.02, Math.sin(a) * 0.14], [Math.cos(a) * (0.14 + L * 0.35) + (rand() - 0.5) * 0.03, TY + 0.02 + L * 0.5, Math.sin(a) * (0.14 + L * 0.35)], [Math.cos(a) * (0.14 + L * 0.7) + (rand() - 0.5) * 0.04, TY + L * 0.5 - 0.04 * rand(), Math.sin(a) * (0.14 + L * 0.7)], [Math.cos(a) * (0.14 + L) + (rand() - 0.5) * 0.04, TY + L * 0.2 - 0.12 * rand(), Math.sin(a) * (0.14 + L)]];
    b.add(st.part, G.sweep(pts, (t) => 0.0024 * (1 - t * 0.6), { seg: 12, radial: 5 }), b.std('#c8a8ff', { emissive: '#9a6aff', alpha: 0.85, rough: 0.5, name: 'streamer' }));
    b.add(st.part, G.sweep([pts[2], [pts[2][0] + (rand() - 0.5) * 0.12, pts[2][1] + 0.06, pts[2][2] + (rand() - 0.5) * 0.12]], 0.0014, { seg: 4, radial: 4 }), b.std('#c8a8ff', { emissive: '#9a6aff', alpha: 0.8, rough: 0.5, name: 'streamer' }));
  }
  b.place(st.pivot, { p: [0, TY, 0], s: 0.001 });
  b.clip('discharge', [{ node: st.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.15, [1, 1, 1]], [0.3, [0.5, 0.6, 0.5]], [0.45, [1, 1, 1]], [0.6, [0.3, 0.4, 0.3]], [0.8, [0.9, 1, 0.9]], [1.0, [0.001, 0.001, 0.001]]] }]);
  b.clip('fire_gap', [{ node: spark.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.1, [1, 1, 1]], [0.2, [0.001, 0.001, 0.001]], [0.35, [1, 1, 1]], [0.45, [0.001, 0.001, 0.001]], [0.6, [1, 1, 1]], [0.7, [0.001, 0.001, 0.001]]] }]);
}

const shell = ['part_secondary_coil'];
export const actions = [
  { id: 'fire_gap', label: 'Fire the spark gap', description: 'The spark jumps across the gap in short bursts, as the capacitor charges, breaks down the air, and sends its energy into the primary. A real one fires 100 times a second.', parts: ['part_spark', 'part_spark_gap'], durationSec: 0.7, loop: true, reversible: true, effects: [{ id: 'spark_arc', part: 'part_spark_gap' }] },
  { id: 'discharge', label: 'Make streamers', description: 'Purple streamers leap from the toroid, flicker, and die away, as the secondary circuit rings up to very high voltage and the air breaks down round the top.', parts: ['part_streamers', 'part_toroid', 'part_secondary_coil'], durationSec: 1.2, loop: true, reversible: true },
  { id: 'primary_glow', label: 'Ring the primary', description: 'The primary coil glows, to show that the current that passes through it in each burst makes the magnetic field that drives the secondary coil.', parts: ['part_primary_coil', 'part_capacitor'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_primary_coil' }] },
  { id: 'cutaway', label: 'Cut the secondary open', description: 'Cuts the secondary coil in half along its length, to show the hollow plastic tube with the thin copper wire wound on it.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
