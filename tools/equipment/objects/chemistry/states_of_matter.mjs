import { rng } from '../../kit.mjs';
import { arrowGeo } from '../../chem.mjs';

// Three glass boxes of the same particles as a solid, a liquid and a gas, on a hot plate, metres.
export const meta = {
  grade: '6-8',
  description: 'The same particles in three glass boxes: packed in rows as a solid, loose and touching as a liquid, far apart and fast as a gas. Heat the plate to make every state move faster, and read the names of the changes between them.',
};

const S = 0.16;
const Y0 = 0.04;
const RP = 0.0085;
const XS = [-0.2, 0, 0.2];
const clusters = 6;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rand = rng('states-of-matter');

  const base = b.part('base', root, { label: 'Base', info: 'A bench plate for the hot plate and the three boxes.', fixed: true });
  b.add(base, G.rbox(0.66, 0.016, 0.24, 0.004), 'iron', { p: [0, 0.008, 0] });
  const heater = b.part('hot_plate', root, { label: 'Hot plate', info: 'Heat energy goes in here. More heat makes the particles move faster, and enough heat turns a solid to a liquid and a liquid to a gas.', fixed: true });
  b.add(heater, G.rbox(0.62, 0.024, 0.2, 0.005), b.std('#2f3540', { rough: 0.5, name: 'plate' }), { p: [0, 0.028, 0] });
  for (const x of XS) for (const z of [-0.05, 0, 0.05]) b.add(heater, G.rbox(0.13, 0.002, 0.008, 0.001), b.std('#ff7a2a', { emissive: '#ff5a10', rough: 0.6, name: 'coil' }), { p: [x, 0.0405, z] });

  const label = b.part('labels', root, { label: 'State names', info: 'The three states of matter. The particles are the same in each, only their arrangement and speed change.', fixed: true });
  ['SOLID', 'LIQUID', 'GAS'].forEach((t, i) => b.add(label, G.text(t, { size: 0.018, depth: 0.002, weight: 0.0028 }), 'white', { p: [XS[i], 0.022, 0.1015] }));

  const box = (i, nm, lab, info) => {
    const p = b.part(`${nm}_box`, root, { label: lab, info });
    b.add(p, G.rbox(S, S, S, 0.006), b.mat('glass!'), { p: [XS[i], Y0 + S / 2, 0] });
    return p;
  };
  box(0, 'solid', 'Box of solid', 'A solid keeps its shape and its volume because its particles are locked in place.');
  box(1, 'liquid', 'Box of liquid', 'A liquid keeps its volume but takes the shape of its container, because its particles can slide past each other.');
  box(2, 'gas', 'Box of gas', 'A gas fills all of its container, because its particles are far apart and move freely.');

  // Positions of the particles, relative to the middle of each box floor.
  const solid = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) solid.push([(i - 1.5) * 0.0185, RP + 0.003 + j * 0.0185, (k - 1.5) * 0.0185]);
  const scatter = (n, min, lo, hi) => {
    const out = [];
    let tries = 0;
    while (out.length < n && tries++ < 6000) {
      const p = [lo[0] + rand() * (hi[0] - lo[0]), lo[1] + rand() * (hi[1] - lo[1]), lo[2] + rand() * (hi[2] - lo[2])];
      if (out.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) >= min)) out.push(p);
    }
    return out;
  };
  const liquid = scatter(44, 0.0178, [-0.06, RP + 0.003, -0.06], [0.06, 0.07, 0.06]);
  const gas = scatter(11, 0.05, [-0.04, 0.04, -0.04], [0.04, S - 0.05, 0.04]);

  const groupFor = (nm, lab, info, i, pts, color) => {
    const part = b.part(`${nm}_particles`, root, { label: lab, info });
    const pvs = Array.from({ length: clusters }, (_, c) => b.group(`pivot_${nm}_${c}`, part, { p: [XS[i], Y0, 0] }));
    const mat = b.std(color, { rough: 0.3, coat: 0.6, name: `particle_${nm}` });
    for (let c = 0; c < clusters; c++) {
      const own = pts.filter((_, k) => k % clusters === c);
      if (own.length) b.add(pvs[c], G.merge(own.map((p) => G.at(G.sphere(RP, 14, 10), { p }))), mat);
    }
    return pvs;
  };
  const sPv = groupFor('solid', 'Solid particles', 'Packed tightly in a regular pattern. They cannot move from their places, they only vibrate on the spot.', 0, solid, '#4a86d6');
  const lPv = groupFor('liquid', 'Liquid particles', 'Still touching, but in no fixed pattern. They slide past each other, which is why a liquid flows.', 1, liquid, '#4a86d6');
  const gPv = groupFor('gas', 'Gas particles', 'Far apart and moving fast in straight lines until they hit a wall or each other. Most of a gas is empty space.', 2, gas, '#4a86d6');

  const arrows = (nm, lab, info, y, dir, color, texts) => {
    const part = b.part(nm, root, { label: lab, info });
    const geo = (len) => G.at(arrowGeo(len, 0.0045), { r: [0, 0, dir * (-Math.PI / 2)] });
    [[-0.1, texts[0]], [0.1, texts[1]]].forEach(([x, t]) => {
      b.add(part, geo(0.1), color, { p: [x - dir * 0.05, y, 0] });
      b.add(part, G.text(t, { size: 0.013, depth: 0.0015, weight: 0.002 }), color, { p: [x, y + 0.014, 0] });
    });
    return part;
  };
  arrows('heating_arrows', 'Changes on heating', 'Adding heat melts a solid into a liquid, and boils or evaporates a liquid into a gas. The particles gain energy and move faster.', Y0 + S + 0.03, 1, b.std('#e8452d', { emissive: '#a02820', rough: 0.5, name: 'hot_arrow' }), ['MELTING', 'BOILING']);
  arrows('cooling_arrows', 'Changes on cooling', 'Taking heat away condenses a gas into a liquid and freezes a liquid into a solid. The particles slow down and settle.', Y0 + S + 0.065, -1, b.std('#3b8ae0', { emissive: '#1f5aa8', rough: 0.5, name: 'cold_arrow' }), ['FREEZING', 'CONDENSING']);

  // Jiggle: each cluster takes its own random path inside a small box.
  const walk = (amp, steps, dur) => Array.from({ length: steps + 1 }, (_, k) => [(k / steps) * dur, k === steps ? [0, 0, 0] : [(rand() - 0.5) * 2 * amp, (rand() - 0.5) * 2 * amp * 0.6, (rand() - 0.5) * 2 * amp]]);
  const tracks = (amps, steps, dur) => [[sPv, amps[0]], [lPv, amps[1]], [gPv, amps[2]]].flatMap(([pvs, a]) => pvs.map((pv) => ({ node: pv, move: walk(a, steps, dur) })));
  b.clip('jiggle', tracks([0.0012, 0.006, 0.026], 8, 1.6));
  b.clip('heat', tracks([0.0028, 0.011, 0.04], 12, 1.2));
}

export const actions = [
  { id: 'jiggle', label: 'Show the motion', description: 'Solid particles shiver on the spot, liquid particles shuffle past one another and gas particles dash about the whole box.', parts: ['part_solid_particles', 'part_liquid_particles', 'part_gas_particles'], durationSec: 1.6, loop: true, reversible: true },
  { id: 'heat', label: 'Heat it', description: 'The hot plate glows and every particle moves faster and further. The solid vibrates harder, the liquid churns and the gas races about.', parts: ['part_hot_plate', 'part_solid_particles', 'part_liquid_particles', 'part_gas_particles'], durationSec: 1.2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_hot_plate' }] },
  { id: 'phase_changes', label: 'Name the changes', description: 'Points out the arrows: melting and boiling when heat goes in, freezing and condensing when heat comes out.', parts: ['part_heating_arrows', 'part_cooling_arrows'], durationSec: 2, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_heating_arrows' }, { id: 'label_pop', part: 'part_cooling_arrows' }, { id: 'glow_pulse', part: 'part_heating_arrows' }] },
  { id: 'compare_states', label: 'Compare the states', description: 'Outlines each box in turn so the packing of the particles can be compared: tight, loose and far apart.', parts: ['part_solid_box', 'part_liquid_box', 'part_gas_box'], durationSec: 2, loop: false, reversible: true, effects: [{ id: 'highlight_outline', part: 'part_solid_box' }, { id: 'highlight_outline', part: 'part_liquid_box' }, { id: 'highlight_outline', part: 'part_gas_box' }] },
];
