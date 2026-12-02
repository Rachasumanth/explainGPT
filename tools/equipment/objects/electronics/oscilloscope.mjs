
// An analogue cathode-ray oscilloscope on a bench, one unit is a millimetre: 320 mm wide, 170 mm high and 420 mm deep, with a 100 mm
// screen. Inside, an electron gun at the back fires a beam at the screen, and two pairs of metal plates bend it up and down and left and
// right. Newer digital scopes do the same job with a chip and a flat display, but the principle of the display is the same.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'A cathode-ray oscilloscope showing a sine wave: case with a green graticule screen, knobs for time per division and volts per division, an input socket and probe, and, once the case is cut away, the glass tube with its electron gun, deflection plates and the beam that draws the trace.',
};

const CW = 320;
const CH = 170;
const CD = 420;
const FEET = 8;
const SX = -70;
const SY = 108;
const FZ = CD / 2;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const cs = b.part('case', root, { label: 'Case', info: 'A metal case with a handle on top, vent slots, and rubber feet. It shields the electron beam from stray magnetic fields, which would bend it and spoil the picture. It is shown see-through here so that the parts can be seen.' });
  const mat = b.std('#5a6068', { rough: 0.5, metal: 0.4, alpha: 0.4, double: true, name: 'case_metal' });
  b.add(cs, G.box(CW, CH, 4), mat, { p: [0, FEET + CH / 2, -CD / 2 + 2] });
  for (const sx of [-1, 1]) b.add(cs, G.box(4, CH, CD), mat, { p: [sx * (CW / 2 - 2), FEET + CH / 2, 0] });
  b.add(cs, G.box(CW, 4, CD), mat, { p: [0, FEET + CH - 2, 0] });
  b.add(cs, G.box(CW, 4, CD), mat, { p: [0, FEET + 2, 0] });
  b.add(cs, G.merge([-1, 1].flatMap((sx) => [-1, 1].map((sz) => G.cyl(10, 12, FEET, 12).translate(sx * 130, FEET / 2, sz * 170)))), 'rubber');
  b.add(cs, G.sweep([[-60, FEET + CH, 0], [-60, FEET + CH + 22, 0], [60, FEET + CH + 22, 0], [60, FEET + CH, 0]], 5, { seg: 16, radial: 8 }), b.std('#1c1c1e', { rough: 0.6, name: 'handle' }));
  const fr = b.part('front_panel', root, { label: 'Front panel', info: 'The panel facing the user, with the screen bezel and the controls. Its labels show the settings: the time for each division across the screen and the volts for each division up it.', fixed: true });
  b.add(fr, G.box(CW - 8, CH - 8, 3), b.std('#d8d8d2', { rough: 0.5, name: 'panel' }), { p: [0, FEET + CH / 2, FZ - 1.5] });
  b.add(fr, G.box(130, 108, 3.4), b.std('#1c1c1e', { rough: 0.6, name: 'bezel' }), { p: [SX, SY + FEET - 8, FZ + 0.2] });

  const crt = b.part('crt_tube', root, { label: 'Cathode-ray tube', info: 'A glass bottle with the air pumped out. The inside of its wide face is coated with a material that glows where electrons hit it. In the narrow neck at the back is the electron gun. The air has to go because otherwise the electrons would bump into air molecules and never reach the screen.' });
  b.add(crt, G.profile([[0, -170], [20, -170], [21, -140], [21, -40], [34, 40], [52, 140], [54, 190], [50, 200], [0, 200]], { seg: 28, smooth: 2 }).rotateX(Math.PI / 2), b.std('#bfe0ff', { alpha: 0.28, rough: 0.05, double: true, name: 'glass' }), { p: [SX, SY + FEET, 0] });
  b.add(crt, G.cyl(48, 48, 2, 24).rotateX(Math.PI / 2), b.std('#2f6a3a', { emissive: '#2a8a3a', rough: 0.5, name: 'phosphor' }), { p: [SX, SY + FEET, 198] });
  b.add(crt, G.cyl(24, 24, 18, 12).rotateX(Math.PI / 2), b.std('#2a2a2e', { rough: 0.5, name: 'base' }), { p: [SX, SY + FEET, -178] });

  const gun = b.part('electron_gun', root, { label: 'Electron gun', info: 'A heated metal cathode boils off electrons, and metal rings with high voltage on them speed them up to 20,000 kilometres a second and squeeze them into a thin beam. The intensity knob sets how many electrons get through, and so how bright the spot is. The focus knob makes the spot small and sharp.' });
  b.add(gun, G.cyl(8, 8, 28, 12).rotateX(Math.PI / 2), b.std('#c0703f', { metal: 1, rough: 0.35, name: 'cathode' }), { p: [SX, SY + FEET, -150] });
  b.add(gun, G.merge([-110, -90, -72].map((z) => G.cyl(11, 11, 8, 14).rotateX(Math.PI / 2).translate(0, 0, z))), 'steel', { p: [SX, SY + FEET, 0] });

  const dp = b.part('deflection_plates', root, { label: 'Deflection plates', info: 'Two pairs of metal plates in the neck. The signal to be measured, boosted by an amplifier, is put across the vertical pair, which pulls the beam up or down. An internal sweep voltage goes across the other pair and pulls the beam steadily from left to right and back. The two together draw the graph of the signal against time.' });
  for (const s of [-1, 1]) {
    b.add(dp, G.box(2, 22, 32), b.std('#d9dde2', { metal: 1, rough: 0.3, name: 'plate' }), { p: [SX + s * 14, SY + FEET, -30] });
    b.add(dp, G.box(22, 2, 26), b.std('#d9dde2', { metal: 1, rough: 0.3, name: 'plate' }), { p: [SX, SY + FEET + s * 14, 0] });
  }

  const bm = b.part('electron_beam', root, { label: 'Electron beam', info: 'The beam of electrons from gun to screen. Electrons are tiny and carry negative charge, so a voltage on the plates bends their path. The beam has almost no mass, so it can follow signals millions of times a second, which no mechanical pointer could do.' });
  b.add(bm, G.cyl(1.6, 3.4, 300, 8).rotateX(Math.PI / 2), b.std('#8affb0', { emissive: '#4aff8a', alpha: 0.6, rough: 1, name: 'beam' }), { p: [SX, SY + FEET, 48] });

  const tr = b.group('pivot_trace', root, { p: [SX, SY + FEET, FZ + 3] });
  const trace = b.part('trace', tr, { label: 'Trace and graticule', info: 'The green line is a sine wave: the voltage of the signal against time. The grid of 8 by 10 squares, the graticule, is how it is measured. The distance across the screen is time and the distance up is voltage, so the period and the amplitude are counted off in squares.' });
  const pts = Array.from({ length: 61 }, (_, i) => { const x = -50 + i * (100 / 60); return [x, Math.sin((i / 60) * Math.PI * 4) * 22, 0]; });
  b.add(trace, G.sweep(pts, 1.1, { seg: 90, radial: 5 }), b.std('#9affb8', { emissive: '#4aff8a', rough: 0.5, name: 'trace' }));
  const gl = [];
  for (let k = -5; k <= 5; k++) gl.push(G.box(0.4, 80, 0.2).translate(k * 10, 0, -0.2));
  for (let k = -4; k <= 4; k++) gl.push(G.box(100, 0.4, 0.2).translate(0, k * 10, -0.2));
  b.add(trace, G.merge(gl), b.std('#2a6a3a', { emissive: '#1a5a2a', rough: 0.6, name: 'graticule' }));

  const ps = b.part('power_supply', root, { label: 'Power supply', info: 'A transformer and circuits that make the voltages the scope needs from the mains: low voltages for the amplifiers and a very high voltage, a couple of thousand volts, to accelerate the electron beam. The high voltage can still shock when the scope is switched off, which is why the case must be left shut.' });
  b.add(ps, G.rbox(80, 70, 80, 4), b.std('#2a2a2e', { rough: 0.5, name: 'transformer' }), { p: [105, FEET + 40, -130] });
  b.add(ps, G.merge([0, 1, 2].map((k) => G.torus(36, 5, 8, 22).rotateX(Math.PI / 2).translate(105, FEET + 30 + k * 12, -130))), 'copper');
  const amp = b.part('amplifier_board', root, { label: 'Amplifier board', info: 'A circuit board that boosts the small input signal so that it can move the beam, and that makes the sweep voltage. The volts per division knob switches resistors in or out to set how much it boosts.' });
  b.add(amp, G.box(190, 2, 150), b.std('#2f7a3a', { rough: 0.5, name: 'pcb' }), { p: [0, FEET + 6, 90] });
  b.add(amp, G.merge(Array.from({ length: 14 }, (_, i) => G.rbox(10 + (i % 3) * 3, 6, 8, 1).translate(-80 + i * 12, 0, (i % 2) * 20 - 10))), b.std('#2a2a2e', { rough: 0.6, name: 'chip' }), { p: [0, FEET + 10, 90] });

  const mkKnob = (name, label, info, x, y, color) => {
    const k = b.moving(name, root, { at: [x, y, FZ + 2], label, info });
    b.add(k.part, G.rcyl(14, 14, 2, 24).rotateX(Math.PI / 2), b.std('#1c1c1e', { rough: 0.5, name: 'knob' }), { p: [x, y, FZ + 9] });
    b.add(k.part, G.box(2.4, 12, 3), b.std(color, { rough: 0.5, name: 'pointer' }), { p: [x, y + 5, FZ + 17] });
    return k;
  };
  const kt = mkKnob('knob_timebase', 'Time-per-division knob', 'Sets how fast the beam sweeps across the screen: a high setting makes each square mean a long time, so a slow signal fits, and a low one stretches the trace out to show fast detail. It goes from seconds to nanoseconds per division.', 75, 130, '#f2cf2e');
  const kv = mkKnob('knob_voltage', 'Volts-per-division knob', 'Sets how tall the trace is for a given voltage. A low volts per division makes small signals look big. The knob changes the gain of the amplifier in front of the vertical plates.', 125, 130, '#6ab0ff');
  const kg = mkKnob('knob_trigger', 'Trigger level knob', 'Starts the sweep at the same point of the wave each time, so that repeating waves sit still on the screen and do not run across it. Without a trigger the trace would slide across the screen.', 100, 80, '#ff8a4a');

  const io = b.part('input_socket', root, { label: 'Input socket', info: 'A BNC socket where the signal comes in. The twist-lock connector has a centre pin for the signal and an outer shell for the ground, so the cable is shielded against noise.' });
  b.add(io, G.cyl(9, 9, 14, 14).rotateX(Math.PI / 2), b.std('#c9ccd0', { metal: 1, rough: 0.3, name: 'bnc' }), { p: [125, 40, FZ + 6] });
  b.add(io, G.cyl(3, 3, 16, 10).rotateX(Math.PI / 2), b.std('#e2b53c', { metal: 1, rough: 0.3, name: 'pin' }), { p: [125, 40, FZ + 7] });
  const pr = b.part('probe', root, { label: 'Probe', info: 'A lead with a spring clip at its tip and a ground clip. It touches the point in a circuit to be measured. A good probe has a resistor in its tip so it hardly loads the circuit, which makes it a ten times attenuator.' });
  b.add(pr, G.sweep([[125, 40, FZ + 14], [125, 30, FZ + 40], [100, 4, FZ + 90], [20, 4, FZ + 120], [-80, 4, FZ + 130]], 2.4, { seg: 30, radial: 6 }), b.std('#1c1c1e', { rough: 0.6, name: 'cable' }));
  b.add(pr, G.cyl(6, 6, 70, 10).rotateZ(Math.PI / 2), b.std('#2f5aa8', { rough: 0.5, name: 'probe' }), { p: [-110, 6, FZ + 130] });
  b.add(pr, G.cone(2, 24, 8).rotateZ(Math.PI / 2), 'steel', { p: [-155, 6, FZ + 130] });

  b.clip('amplitude', [{ node: tr, scale: [[0, [1, 1, 1]], [1.5, [1, 0.4, 1]], [3, [1, 1.6, 1]], [4.5, [1, 1, 1]]] }, { node: kv.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, 0, 0.9]], [3, [0, 0, -0.9]], [4.5, [0, 0, 0]]] }]);
  b.clip('timebase', [{ node: tr, scale: [[0, [1, 1, 1]], [1.5, [0.5, 1, 1]], [3, [1, 1, 1]]] }, { node: kt.pivot, rotate: [[0, [0, 0, 0]], [1.5, [0, 0, -1.0]], [3, [0, 0, 0]]] }]);
  b.clip('trigger', [{ node: kg.pivot, rotate: [[0, [0, 0, 0]], [2, [0, 0, 1.2]], [4, [0, 0, 0]]] }]);
}

const shell = ['part_case'];
export const actions = [
  { id: 'amplitude', label: 'Change volts per division', description: 'The volts per division knob changes the gain and the sine wave gets shorter and then taller on the screen.', parts: ['part_knob_voltage', 'part_trace'], durationSec: 4.5, loop: true, reversible: true },
  { id: 'timebase', label: 'Change time per division', description: 'Turning the time per division knob squeezes the wave up and shows more cycles in each screen width.', parts: ['part_knob_timebase', 'part_trace'], durationSec: 3, loop: true, reversible: true },
  { id: 'beam', label: 'Electron beam', description: 'Electrons stream from the gun through the deflection plates to the screen, where they make the spot of light.', parts: ['part_electron_gun', 'part_electron_beam', 'part_deflection_plates', 'part_crt_tube'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_electron_beam', params: { path: [[-70, 116, -150], [-70, 116, 0], [-70, 116, 198]], speed: 120 } }, { id: 'glow_pulse', part: 'part_trace' }] },
  { id: 'trigger', label: 'Turn the trigger level', description: 'The trigger knob turns and back. It decides where on the wave the sweep starts, so that the picture holds still instead of sliding.', parts: ['part_knob_trigger', 'part_trace'], durationSec: 4, loop: true, reversible: true },
  { id: 'cutaway', label: 'Open the case', description: 'The case is opened up in half so the tube, the gun and the plates, the power supply and the amplifier board can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
