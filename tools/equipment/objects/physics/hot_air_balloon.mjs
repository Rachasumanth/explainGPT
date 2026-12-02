import { rod } from '../../mech.mjs';

// Hot air balloon tethered on the ground, metres. The envelope is about 22 m tall and holds roughly 2,800 cubic metres.
// Hot air is lighter than cold air, so the balloon lifts when the burner heats the air inside.
export const meta = {
  grade: '3-5',
  unit: 1,
  description: 'A hot air balloon with its striped envelope, hot air inside, burner and flame, fuel tanks, wicker basket, suspension cables and the vent at the top. Fire the burner, vent the air, and lift off.',
};

const MOUTH = 4.4;
const PROFILE = [[2.1, MOUTH], [3.3, MOUTH + 0.9], [5.4, 7.2], [6.9, 10.2], [7.5, 13.2], [6.9, 16.5], [5.2, 19.1], [2.8, 21], [1.2, 21.7]];
const COLORS = [[0.85, 0.2, 0.18], [0.97, 0.78, 0.2], [0.2, 0.4, 0.8], [0.97, 0.97, 0.94]];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const ground = b.part('tether_post', root, { label: 'Tether post', info: 'A stake and rope that stop the balloon from floating away while it is being filled and heated.', fixed: true });
  b.add(ground, G.rcyl(0.5, 0.3, 0.06, 14), 'iron', { p: [4.6, 0.15, 0] });
  b.add(ground, rod([4.6, 0.3, 0], [1.2, 1.0, 0], 0.03, 5), b.std('#c8b48a', { rough: 1, name: 'rope' }));

  const lift = b.group('pivot_balloon', root, {});

  const env = b.part('envelope', lift, { label: 'Envelope', info: 'The big nylon bag. It is sewn from long panels called gores, and treated to survive heat. It holds the hot air, and a lighter-than-air volume of about 2,800 cubic metres is what lifts the load.' });
  const e = G.profile(PROFILE, { seg: 48, smooth: 3 });
  G.paint(e, (x, y, z) => { const a = Math.atan2(x, z); const gore = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 24); const band = y > 17.8 ? 3 : y > 7 && y < 9 ? 3 : y > 15.5 && y < 16.7 ? 3 : gore % 3; return COLORS[band]; });
  b.add(env, e, b.std('#ffffff', { rough: 0.7, double: true, name: 'envelope' }));
  const skirt = b.part('skirt', lift, { label: 'Skirt', info: 'A ring of fireproof fabric at the mouth of the envelope. It keeps the flame away from the nylon above it.' });
  b.add(skirt, G.profile([[2.1, MOUTH - 1.1], [2.1, MOUTH]], { seg: 32 }), b.std('#e86a20', { rough: 0.9, double: true, name: 'skirt' }));
  b.add(skirt, G.torus(2.1, 0.06, 6, 36), 'steel', { p: [0, MOUTH - 1.1, 0], r: [Math.PI / 2, 0, 0] });

  const air = b.part('hot_air', lift, { label: 'Hot air', info: 'Air at about 100 degrees Celsius inside, while the air outside is perhaps 20. Hot air spreads out and is lighter than the same volume of cold air, so it floats upwards, like a cork in water, and takes the balloon with it.' });
  b.add(air, G.profile(PROFILE.map(([r, y]) => [r * 0.94, y + (y - 13) * 0.003]), { seg: 36, smooth: 3 }), b.std('#ffb060', { alpha: 0.35, emissive: '#ff8a20', rough: 1, double: true, name: 'hot_air' }));

  const vent = b.moving('vent', lift, { at: [0, 21.5, 0], label: 'Vent', info: 'A round panel at the top, held shut by hot air pressure and a few tapes. The pilot pulls a rope to open it and let hot air out, so the balloon sinks. It is how a pilot descends.' });
  b.add(vent.part, G.profile([[0, 21.55], [1.5, 21.52], [1.6, 21.4]], { seg: 24 }), b.std('#f2f2f0', { rough: 0.6, double: true, name: 'vent' }));
  b.add(vent.part, G.torus(1.5, 0.05, 6, 28), 'steel', { p: [0, 21.55, 0], r: [Math.PI / 2, 0, 0] });

  const cab = b.part('cables', lift, { label: 'Suspension cables', info: 'Steel wire cables run from the burner frame up to the envelope load tapes. They carry the weight of the basket, the fuel and the passengers.' });
  const cr = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; cr.push(rod([Math.cos(a) * 1.0, 2.5, Math.sin(a) * 1.0], [Math.cos(a) * 2.05, MOUTH - 0.1, Math.sin(a) * 2.05], 0.02, 4)); }
  b.add(cab, G.merge(cr), 'steel');

  const basket = b.part('basket', lift, { label: 'Basket', info: 'A woven wicker basket. Wicker is light, strong and a little springy, so it absorbs the bump of landing. The pilot and the passengers stand in it.' });
  b.add(basket, G.rbox(1.8, 0.1, 1.8, 0.03), 'woodDark', { p: [0, 0.1, 0] });
  for (const [w, d, x, z] of [[1.8, 0.07, 0, 0.9], [1.8, 0.07, 0, -0.9], [0.07, 1.8, 0.9, 0], [0.07, 1.8, -0.9, 0]]) b.add(basket, G.rbox(w, 1.1, d, 0.025), b.std('#b98550', { rough: 0.9, name: 'wicker' }), { p: [x, 0.65, z] });
  b.add(basket, G.merge([[1.9, 0.12, 0.12, 0, 1.2, 0.9], [1.9, 0.12, 0.12, 0, 1.2, -0.9], [0.12, 0.12, 1.9, 0.9, 1.2, 0], [0.12, 0.12, 1.9, -0.9, 1.2, 0]].map(([w, h, d, x, y, z]) => G.rbox(w, h, d, 0.04).translate(x, y, z))), 'wood');

  const tanks = b.part('fuel_tanks', lift, { label: 'Propane tanks', info: 'Two steel tanks of liquid propane. A tank holds enough for one to two hours of flight, and the pilot keeps a second tank as a spare.' });
  for (const x of [-0.45, 0.45]) {
    b.add(tanks, G.profile([[0, 0.22], [0.26, 0.28], [0.3, 0.4], [0.3, 1.0], [0.24, 1.12], [0, 1.16]], { seg: 20, smooth: 2 }), b.std('#d8d8d4', { metal: 0.6, rough: 0.35, name: 'tank' }), { p: [x, 0.0, 0.2] });
    b.add(tanks, G.cyl(0.04, 0.04, 0.18, 8), 'brass', { p: [x, 1.25, 0.2] });
  }

  const frame = b.part('burner_frame', lift, { label: 'Burner frame', info: 'Four steel poles that stand on the basket and hold the burner above the passengers\' heads, under the mouth of the envelope.' });
  for (const [x, z] of [[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]]) b.add(frame, rod([x, 1.15, z], [x * 0.6, 2.5, z * 0.6], 0.05, 6), 'steel');
  b.add(frame, G.rcyl(0.8, 0.08, 0.02, 4).translate(0, 2.55, 0), 'steel');
  const burner = b.part('burner', lift, { label: 'Burner', info: 'Liquid propane is pushed through a coil that the flame has already heated, so it turns into gas and burns in a flame about 3 metres tall. A short blast heats the air in the envelope.' });
  b.add(burner, G.sweep([[-0.4, 2.65, 0], [0, 2.8, 0.35], [0.4, 2.65, 0], [0, 2.8, -0.35], [-0.4, 2.65, 0]], 0.04, { seg: 24, radial: 6, caps: false }), 'copper');
  b.add(burner, G.cyl(0.1, 0.14, 0.2, 14), 'brass', { p: [0, 2.7, 0] });
  const fl = b.moving('flame', lift, { at: [0, 2.8, 0], label: 'Flame', info: 'The burner flame. It points up into the envelope, and the pilot gives it short bursts to keep the air hot.' });
  b.add(fl.part, G.profile([[0, 2.8], [0.2, 2.95], [0.26, 3.5], [0.16, 4.3], [0, 4.8]], { seg: 16, smooth: 3 }), b.std('#ffb347', { emissive: '#ff8a1f', alpha: 0.85, rough: 1, double: true, name: 'flame' }));
  b.add(fl.part, G.profile([[0, 2.85], [0.1, 2.95], [0.13, 3.4], [0, 3.9]], { seg: 14, smooth: 3 }), b.std('#fff2b8', { emissive: '#ffe9a0', rough: 1, name: 'flame_core' }));
  b.place(fl.pivot, { p: [0, 2.8, 0], s: 0.001 });

  b.clip('burn', [{ node: fl.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.3, [1, 1, 1]], [1.3, [1, 1.1, 1]], [1.6, [0.001, 0.001, 0.001]]] }]);
  b.clip('vent', [{ node: vent.pivot, rotate: [[0, [0, 0, 0]], [0.8, [0.9, 0, 0]], [2.0, [0.9, 0, 0]], [2.8, [0, 0, 0]]], move: [[0, [0, 0, 0]], [0.8, [0, 0.9, 0]], [2.0, [0, 0.9, 0]], [2.8, [0, 0, 0]]] }]);
  b.clip('lift_off', [{ node: lift, move: [[0, [0, 0, 0]], [1.5, [0, 0.3, 0]], [4, [0, 9, 0]], [5, [0, 9, 0]]] }]);
}

const shell = ['part_envelope', 'part_skirt'];
export const actions = [
  { id: 'burn', label: 'Fire the burner', description: 'A short blast of flame heats the air inside the envelope.', parts: ['part_burner', 'part_flame', 'part_hot_air'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_hot_air' }] },
  { id: 'vent', label: 'Open the vent', description: 'The panel at the top lifts and hot air escapes, so the balloon will sink.', parts: ['part_vent'], durationSec: 2.8, loop: false, reversible: true },
  { id: 'lift_off', label: 'Lift off', description: 'With the air hot enough the balloon is lighter than the air it pushes aside and rises.', parts: ['part_envelope', 'part_basket', 'part_hot_air'], durationSec: 5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the envelope and the skirt to show the hot air inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
