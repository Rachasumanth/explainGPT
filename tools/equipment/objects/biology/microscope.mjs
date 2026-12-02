// Compound light microscope with a binocular head, in metres (about 38 cm tall). The stage moves for focus, the
// turret swings the next lens into place, and a beam shows the light path from the lamp to the eyes.
export const meta = {
  grade: '6-8',
  description: 'A compound light microscope: lamp, condenser, stage with a slide, three objective lenses on a turret, focus knobs and a binocular head. Focus it, change lens, switch the lamp on and follow the light.',
};

const IVORY = 'paint:#c9ccc2';
const knurl = (r, h) => {
  const pts = [[0, 0]];
  for (let i = 0; i < 24; i++) pts.push([r * (i % 2 ? 1 : 0.93), 0.02 * 0 + (i / 24) * h]);
  return pts;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const metal = 'chrome';

  // Base with rubber feet and the lamp window
  const base = b.part('base', root, { label: 'Base', info: 'A heavy foot keeps the microscope steady. The lamp is built into it.', fixed: true });
  b.add(base, G.extrudeB([[-0.1, -0.09], [0.1, -0.09], [0.115, -0.02], [0.115, 0.07], [0.08, 0.1], [-0.08, 0.1], [-0.115, 0.07], [-0.115, -0.02]].map(([x, z]) => [x, z]), 0.036, { bevel: 0.007 }), IVORY, { p: [0, 0.018, 0], r: [Math.PI / 2, 0, 0] });
  for (const [x, z] of [[-0.085, -0.07], [0.085, -0.07], [-0.08, 0.075], [0.08, 0.075]]) b.add(base, G.rcyl(0.011, 0.006, 0.002, 14), 'rubber', { p: [x, 0.003, z] });
  const lamp = b.part('lamp', root, { label: 'Lamp', info: 'An LED lamp in the base. Light from here passes up through the slide.', fixed: true });
  b.add(lamp, G.rcyl(0.022, 0.006, 0.002, 24), b.std('#fff4cc', { emissive: '#ffd45a', rough: 0.4, name: 'lamp' }), { p: [0, 0.038, 0.01] });

  // Arm: a curved plate rising at the back and reaching over to the head
  const arm = b.part('arm', root, { label: 'Arm', info: 'The arm joins the base to the head. Carry the microscope by it, with a hand under the base.', fixed: true });
  const armOutline = [[-0.02, 0.0], [0.02, 0.0], [0.025, 0.12], [0.03, 0.22], [0.05, 0.3], [0.09, 0.345], [0.15, 0.352], [0.17, 0.335], [0.15, 0.31], [0.095, 0.3], [0.07, 0.27], [0.062, 0.2], [0.058, 0.1], [0.06, 0.0]];
  b.add(arm, G.extrudeB(armOutline.map(([z, y]) => [z * 0.55, y * 0.7]), 0.045, { bevel: 0.009 }), IVORY, { p: [0, 0.036, -0.075], r: [0, -Math.PI / 2, 0] });
  await b.decal(arm, { preset: 'stripes', a: '#2a7fb8', b: '#e4e1d6', n: 3 }, G.decalPlane(0.02, 0.012), { p: [0.0234, 0.13, -0.052], r: [0, Math.PI / 2, 0] });

  // Focus knobs, one each side
  const knobs = b.moving('focus_knobs', root, { at: [0, 0.14, -0.05], label: 'Focus knobs', info: 'The large knob moves the stage a long way, the small one a very little. You focus roughly with the large one, then finish with the small one.' });
  for (const s of [-1, 1]) {
    b.add(knobs.part, G.at(G.profile(knurl(0.026, 0.02), { seg: 36 }), { r: [0, 0, Math.PI / 2], p: [s * 0.045, 0.14, -0.05] }), 'black');
    b.add(knobs.part, G.at(G.rcyl(0.026, 0.004, 0.001, 36), { r: [0, 0, Math.PI / 2], p: [s * 0.057, 0.14, -0.05] }), 'chrome');
    b.add(knobs.part, G.at(G.profile(knurl(0.015, 0.014), { seg: 30 }), { r: [0, 0, Math.PI / 2], p: [s * 0.067, 0.14, -0.05] }), 'rubber');
  }

  // Stage, slide and condenser all move together when you focus
  const focus = b.group('pivot_focus', root);
  const stage = b.part('stage', focus, { label: 'Stage', info: 'The platform that holds the slide. Two clips pin the slide so it does not slip.' });
  b.add(stage, G.extrudeB([[-0.065, -0.05], [0.065, -0.05], [0.065, 0.05], [-0.065, 0.05]].map(([x, z]) => [x, z]), 0.014, { bevel: 0.004 }), 'black', { p: [0, 0.134, 0.02], r: [Math.PI / 2, 0, 0] });
  b.add(stage, G.rbox(0.02, 0.006, 0.05, 0.002), metal, { p: [0.05, 0.145, 0.01] });
  b.add(stage, G.rbox(0.05, 0.003, 0.004, 0.001), metal, { p: [0.0, 0.1445, -0.005] });
  const slide = b.part('slide', focus, { label: 'Slide', info: 'A glass slide with the specimen under a thin cover glass.' });
  b.add(slide, G.rbox(0.075, 0.0012, 0.026, 0.0004), b.std('#cfe6ef', { alpha: 0.5, rough: 0.05, double: true, name: 'slide_glass' }), { p: [0, 0.1455, 0.01] });
  b.add(slide, G.cyl(0.0045, 0.0045, 0.0004, 20), b.std('#b04a8a', { alpha: 0.85, rough: 0.3, name: 'specimen' }), { p: [0, 0.1468, 0.01] });
  b.add(slide, G.rbox(0.016, 0.0006, 0.016, 0.0002), b.std('#e8f4f8', { alpha: 0.5, rough: 0.05, double: true, name: 'cover_glass' }), { p: [0, 0.1474, 0.01] });
  b.add(slide, G.rbox(0.02, 0.0009, 0.012, 0.0003), 'white', { p: [-0.026, 0.1462, 0.01] });
  const cond = b.part('condenser', focus, { label: 'Condenser and diaphragm', info: 'A lens under the stage that gathers the lamp light into a cone. The diaphragm sets how wide that cone is.' });
  b.add(cond, G.profile([[0.008, 0.108], [0.016, 0.109], [0.02, 0.122], [0.02, 0.131], [0.017, 0.133], [0.008, 0.133]], { seg: 28, smooth: 2 }), metal);
  b.add(cond, G.profile([[0.0, 0.1325], [0.012, 0.1325], [0.012, 0.1335], [0, 0.1335]], { seg: 20 }), b.std('#cfe6ef', { alpha: 0.5, rough: 0.05, double: true, name: 'lens' }));
  b.add(cond, G.rbox(0.03, 0.004, 0.006, 0.001), 'black', { p: [0.0, 0.118, 0.02] });

  // Head with two eyepieces
  const head = b.part('head', root, { label: 'Head', info: 'The head splits the image so both eyes can look at once. Prisms inside bend the light up into the eyepieces.' });
  b.add(head, G.rbox(0.07, 0.05, 0.06, 0.012), b.std('#e4e1d6', { rough: 0.4, coat: 0.7, double: true, name: 'head' }), { p: [0, 0.248, 0.0] });
  const eyes = b.part('eyepieces', root, { label: 'Eyepieces', info: 'Lenses you look through. They magnify the image from the objective, usually ten times.' });
  for (const s of [-1, 1]) {
    const tilt = [0.52, 0, 0];
    b.add(eyes, G.cyl(0.0105, 0.0105, 0.075, 20), 'black', { p: [s * 0.03, 0.2925, 0.029], r: tilt });
    b.add(eyes, G.rcyl(0.014, 0.014, 0.004, 20), 'rubber', { p: [s * 0.03, 0.3275, 0.0495], r: tilt });
    b.add(eyes, G.rcyl(0.0105, 0.007, 0.002, 20), 'chrome', { p: [s * 0.03, 0.3305, 0.0512], r: tilt });
  }

  // Turret and the three objectives
  const turretPivot = b.group('pivot_turret', root, { p: [0, 0.2, -0.016] });
  const turret = b.part('turret', turretPivot, { label: 'Turret', info: 'The rotating disc that holds the lenses. Turn it until the next lens clicks into place.' });
  b.add(turret, G.rcyl(0.04, 0.012, 0.003, 36), IVORY, { p: [0, 0, 0] });
  const objs = b.part('objectives', turretPivot, { label: 'Objective lenses', info: 'Three lenses of different power. The shortest gives the widest view, the longest the closest.' });
  const set = [['4X', 0.022, '#d6453d'], ['10X', 0.032, '#46a85a'], ['40X', 0.044, '#3b73d1']];
  for (const [i, [name, len, color]] of set.entries()) {
    const a = (i * Math.PI * 2) / 3;
    const x = Math.sin(a) * 0.026;
    const z = Math.cos(a) * 0.026;
    b.add(objs, G.profile([[0.0035, -len - 0.002], [0.0072, -len], [0.0105, -len * 0.5], [0.0115, -0.002], [0.0115, 0.0]], { seg: 22, smooth: 2 }), b.std('#c8ccd2', { metal: 1, rough: 0.3, double: true, name: 'barrel' }), { p: [x, -0.006, z] });
    b.add(objs, G.cyl(0.0119, 0.0119, 0.004, 22), b.std(color, { rough: 0.4, name: 'ring' }), { p: [x, -0.011, z] });
    b.add(objs, G.at(G.bend(G.text(name, { size: 0.006, depth: 0.0006, weight: 0.0009 }), 0.0116), { r: [0, a, 0] }), 'white', { p: [x, -0.019, z] });
  }
  const optics = b.part('optics', turretPivot, { label: 'Lens stack', info: 'Each objective holds several glass lenses stacked to cancel colour fringes and blur.' });
  for (const [i, [, len]] of set.entries()) {
    const a = (i * Math.PI * 2) / 3;
    for (const k of [0.3, 0.55, 0.8]) b.add(optics, G.rcyl(0.0058, 0.0014, 0.0004, 18), b.std('#cfe6ef', { alpha: 0.55, rough: 0.05, double: true, name: 'lens' }), { p: [Math.sin(a) * 0.026, -0.006 - len * k, Math.cos(a) * 0.026] });
  }
  b.place(turretPivot, { p: [0, 0.2, -0.016], r: [0, -2.0944, 0] });

  // Light path, hidden until the lamp is on
  const beamPivot = b.group('pivot_beam', root, { s: [1, 0.001, 1] });
  const beam = b.part('light_path', beamPivot, { label: 'Light path', info: 'Light from the lamp is gathered by the condenser, passes through the specimen, is magnified by the objective and again by the eyepiece.' });
  const lightMat = b.std('#fff0a0', { emissive: '#ffe070', alpha: 0.55, rough: 1, double: true, name: 'beam' });
  b.add(beam, G.profile([[0.004, 0.04], [0.02, 0.04], [0.003, 0.147], [0.0, 0.147]], { seg: 20 }), lightMat, { p: [0, 0, 0.01] });
  b.add(beam, G.sweep([[0, 0.147, 0.01], [0, 0.2, 0.01], [0, 0.24, 0.005]], 0.0022, { seg: 10, radial: 8 }), lightMat);
  for (const s of [-1, 1]) b.add(beam, G.sweep([[0, 0.24, 0.005], [s * 0.03, 0.262, 0.02], [s * 0.03, 0.33, 0.051]], 0.0018, { seg: 12, radial: 8 }), lightMat);

  // ---- animations ----
  b.clip('focus', [
    { node: focus, move: [[0, [0, 0, 0]], [1.2, [0, -0.012, 0]], [2.4, [0, 0.006, 0]], [3.6, [0, 0, 0]]] },
    { node: knobs.pivot, rotate: [[0, [0, 0, 0]], [1.2, [-1.6, 0, 0]], [2.4, [0.8, 0, 0]], [3.6, [0, 0, 0]]] },
  ]);
  b.clip('switch_objective', [{ node: turretPivot, rotate: [[0, [0, 0, 0]], [0.5, [0, 0, 0]], [1.6, [0, 2.0944, 0]]] }]);
  b.clip('light_on', [{ node: beamPivot, scale: [[0, [1, 0.001, 1]], [0.8, [1, 1, 1]]] }]);
}

const shell = ['part_head', 'part_objectives'];

export const actions = [
  { id: 'focus', label: 'Focus', description: 'Turn the focus knobs: the stage moves up and down until the specimen is sharp.', parts: ['part_focus_knobs', 'part_stage', 'part_slide'], durationSec: 3.6, loop: false, reversible: true },
  { id: 'switch_objective', label: 'Change lens', description: 'Rotate the turret so the next objective lens comes over the slide.', parts: ['part_turret', 'part_objectives'], durationSec: 1.6, loop: false, reversible: true },
  { id: 'light_on', label: 'Lamp on', description: 'The lamp lights and a beam shows the path of the light through the specimen and up to the eyepieces.', parts: ['part_lamp', 'part_light_path', 'part_condenser'], durationSec: 0.8, loop: true, reversible: true, params: { clipLoop: false }, effects: [{ id: 'glow_pulse', part: 'part_lamp' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the head and the objective barrels to show the prisms and the glass lenses inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
