import { BURETTE, buretteRig, dripKeys, flaskAt } from '../../lab.mjs';

// Burette on a stand over a conical flask, metres.
export const meta = {
  grade: '9-12',
  description: 'A 50 ml burette clamped over a conical flask. Open the stopcock a quarter turn and drops fall into the flask while the level in the burette drops against the scale.',
};

const T = { open: 0.3, close: 2.7, end: 3.2 };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rig = buretteRig(b);
  const B = BURETTE;
  b.add(rig.stand, G.rcyl(0.062, 0.004, 0.001, 36), b.std('#d9dcdc', { rough: 0.7, name: 'tile' }), { p: [0, 0.018, 0] });
  flaskAt(b, { at: [0, 0.02, 0], liquid: '#e6eef3', fill: 0.35 });

  const drop = b.moving('drop', root, { at: [B.x, B.tipY, 0], label: 'Falling drop', info: 'A single drop. About twenty drops make one millilitre, so a careful hand can deliver a tenth of a millilitre.' });
  b.add(drop.part, G.sphere(0.0034, 12, 10), b.std('#bcd7e6', { alpha: 0.85, rough: 0.05, name: 'drop' }), { p: [B.x, B.tipY - 0.003, 0] });
  b.place(drop.pivot, { p: [B.x, B.tipY, 0], s: 0.001 });

  const scaleOn = [0.001, 0.001, 0.001];
  const lowered = 0.84;
  b.clip('release', [
    { node: rig.stopcock.pivot, rotate: [[0, [0, 0, 0]], [T.open, [0, 0, 0]], [T.open + 0.25, [0, 0, Math.PI / 2]], [T.close, [0, 0, Math.PI / 2]], [T.close + 0.25, [0, 0, 0]], [T.end, [0, 0, 0]]] },
    { node: rig.lPivot, scale: [[0, [1, 1, 1]], [T.open, [1, 1, 1]], [T.close, [1, lowered, 1]], [T.end, [1, lowered, 1]]] },
    { node: drop.pivot, ...dripKeys(T.open + 0.15, T.close) },
  ]);
  b.clip('drip', [{ node: drop.pivot, scale: [[0, scaleOn], [0.05, [1, 1, 1]], [0.55, [1, 1, 1]], [0.56, scaleOn], [1, scaleOn]], move: [[0, [0, 0, 0]], [0.05, [0, 0, 0]], [0.55, [0, -0.1, 0]], [1, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'release', label: 'Open the stopcock', description: 'The stopcock turns a quarter turn, drops fall into the flask and the level in the burette drops. Then the tap is closed again.', parts: ['part_stopcock', 'part_titrant', 'part_drop', 'part_scale'], durationSec: 3.2, loop: false, reversible: true },
  { id: 'drip', label: 'Drip', description: 'One drop forms at the tip, falls into the flask and another begins. Near the end of a titration the tap is opened for single drops like this.', parts: ['part_drop', 'part_burette'], durationSec: 1, loop: true, reversible: true },
  { id: 'swirl', label: 'Swirl the flask', description: 'The liquid in the flask is swirled so each drop mixes in before the next one arrives.', parts: ['part_flask_liquid', 'part_flask'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_flask_liquid' }] },
  { id: 'read_scale', label: 'Read the scale', description: 'Points out the scale and the level of the liquid. Read the bottom of the curved surface at eye level, and subtract the start from the end to get the volume used.', parts: ['part_scale', 'part_titrant'], durationSec: 1.5, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_scale' }, { id: 'highlight_outline', part: 'part_titrant' }] },
];
