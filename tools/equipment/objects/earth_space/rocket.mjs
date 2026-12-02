// Two-stage launch vehicle on its pad, about 52 m tall, built in metres. The vehicle is a stack of parts inside pivots,
// so separation, fairing and satellite deployment are real motion about real joints.
export const meta = {
  grade: '6-8',
  description: 'A two-stage launch rocket on its pad: kerosene and liquid oxygen tanks, five engines, an interstage, a second stage and a payload fairing that opens to release a satellite.',
};

const R = 2.4;
const DECK = 1.4;
const S1_BOT = 5.0;
const S1_TOP = 27.0;
const S2_BOT = 28.6;
const S2_TOP = 40.6;
const FAIR_TOP = 52.4;
const NOZZLE_Y = 2.3;
const ALT = 26;

// Fairing outline: cylinder then an ogive nose, radius by height above the fairing base.
const ogive = (n = 18) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [R * Math.sqrt(Math.max(0, 1 - t ** 1.8)), 5.6 + (FAIR_TOP - S2_TOP - 5.6) * t];
});

export async function build(b) {
  const { G } = b;
  const white = 'paint:#f2f2f0!';
  const root = b.root;

  // ---- launch pad (fixed) ----
  const pad = b.part('pad', root, { label: 'Launch pad', info: 'Concrete deck with a flame trench. The exhaust blasts through the opening under the engines.', fixed: true });
  // Deck in four slabs around a square opening, the flame trench. The exhaust goes down through it.
  const HOLE = 4.6;
  const slabs = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([sx, sz]) => {
    const w = sx ? 11 - HOLE : 2 * HOLE;
    const d = sz ? 11 - HOLE : 22;
    const cx = sx ? sx * (HOLE + (11 - HOLE) / 2) : 0;
    const cz = sz ? sz * (HOLE + (11 - HOLE) / 2) : 0;
    return G.at(G.rbox(sx ? w : w, DECK, sx ? 22 : d, 0.2), { p: [cx, DECK / 2, cz] });
  });
  b.add(pad, G.merge(slabs), 'concrete');
  b.add(pad, G.rbox(26, 0.3, 26, 0.1), b.std('#6e6e6a', { rough: 1 }), { p: [0, 0.15, 0] });
  b.add(pad, G.rbox(2 * HOLE, 0.1, 2 * HOLE, 0.03), b.std('#2a2623', { rough: 1, name: 'trench_floor' }), { p: [0, 0.35, 0] });
  const mount = b.part('launch_mount', root, { label: 'Launch mount', info: 'Four steel struts and clamps hold the rocket over the flame trench until the engines reach full thrust.', fixed: true });
  const struts = [];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    struts.push(G.sweep([[sx * 5.6, DECK + 0.3, sz * 5.6], [sx * 4.6, DECK + 0.5, sz * 4.6], [sx * 2.0, S1_BOT - 0.6, sz * 2.0]], 0.3, { seg: 8, radial: 8 }));
    struts.push(G.at(G.rbox(1.0, 0.9, 1.0, 0.12), { p: [sx * 2.0, S1_BOT - 0.4, sz * 2.0] }));
  }
  b.add(mount, G.merge(struts), 'iron');
  b.add(mount, G.merge([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => G.at(G.rbox(1.6, 0.6, 1.6, 0.1), { p: [sx * 5.6, DECK + 0.3, sz * 5.6] }))), 'steel');

  // ---- gantry tower (fixed) with a swing arm ----
  const gantry = b.part('gantry', root, { label: 'Service tower', info: 'Steel lattice tower. Crews use it to reach the rocket, and the swing arm carries fuel lines and power until liftoff.', fixed: true });
  const TX = 8.0;
  const TH = 44;
  const beams = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) beams.push(G.at(G.box(0.38, TH, 0.38), { p: [TX + sx * 1.5, DECK + TH / 2, sz * 1.5] }));
  const levels = 9;
  for (let l = 0; l <= levels; l++) {
    const y = DECK + (l / levels) * TH;
    beams.push(G.at(G.box(3.2, 0.26, 0.26), { p: [TX, y, 1.5] }), G.at(G.box(3.2, 0.26, 0.26), { p: [TX, y, -1.5] }), G.at(G.box(0.26, 0.26, 3.2), { p: [TX + 1.5, y, 0] }), G.at(G.box(0.26, 0.26, 3.2), { p: [TX - 1.5, y, 0] }));
    if (l < levels) {
      const yc = y + TH / levels / 2;
      const len = Math.hypot(3.0, TH / levels);
      const tilt = Math.atan2(3.0, TH / levels);
      for (const [dx, dz, ry, sgn] of [[0, 1.5, 0, 1], [0, -1.5, 0, -1], [1.5, 0, Math.PI / 2, 1], [-1.5, 0, Math.PI / 2, -1]]) {
        beams.push(G.at(G.box(0.15, len, 0.15), { p: [TX + dx, yc, dz], r: [0, ry, sgn * tilt * (l % 2 ? 1 : -1)] }));
      }
    }
  }
  b.add(gantry, G.merge(beams), b.std('#b8402f', { rough: 0.55, coat: 0.4, name: 'tower_paint' }));
  b.add(gantry, G.rbox(3.8, 0.35, 3.8, 0.08), 'iron', { p: [TX, DECK + TH + 0.2, 0] });
  b.add(gantry, G.cyl(0.05, 0.05, 6, 8), 'steel', { p: [TX, DECK + TH + 3.3, 0] });
  b.add(gantry, G.sphere(0.35, 12, 8), 'plastic:red', { p: [TX, DECK + TH + 6.4, 0] });
  const arm = b.moving('swing_arm', root, { at: [TX - 1.5, 38, -1.5], label: 'Swing arm', info: 'Reaches from the tower to the rocket with fuel, power and data lines. It swings clear just before liftoff.', fixed: true });
  b.add(arm.part, G.rbox(4.2, 0.7, 0.7, 0.1), 'steel', { p: [TX - 3.6, 38, -1.5] });
  b.add(arm.part, G.rbox(0.6, 1.1, 1.0, 0.1), 'iron', { p: [TX - 5.7, 38, -1.5] });

  // ---- the vehicle ----
  const vehicle = b.group('pivot_vehicle', root);
  const stage1 = b.group('pivot_stage1', vehicle);
  const flame = b.group('pivot_flame', stage1, { p: [0, NOZZLE_Y, 0], s: [1, 0.001, 1] });

  // First stage: shell, interior tanks, ribs, plumbing
  const s1 = b.part('first_stage', stage1, { label: 'First stage', info: 'Carries most of the propellant. It burns for about two and a half minutes, then drops away.' });
  const shell1 = b.part('first_stage_shell', s1, { label: 'First stage skin', info: 'Thin aluminium skin that holds the tanks and carries the load of everything above it.' });
  const skin = G.paint(G.profile([[R - 0.12, S1_BOT], [R, S1_BOT + 0.12], [R, S1_TOP - 0.12], [R - 0.12, S1_TOP]], { seg: 36 }), (x, y) => {
    const soot = Math.max(0, 1 - (y - S1_BOT) / 6) * 0.55;
    return [0.95 - soot * 0.75, 0.95 - soot * 0.78, 0.94 - soot * 0.8];
  });
  b.add(shell1, skin, 'paint:#ffffff!');
  const seams = [];
  for (const y of [9.5, 16, 21.5]) seams.push(G.at(G.torus(R + 0.015, 0.03, 4, 36), { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }));
  b.add(shell1, G.merge(seams), b.std('#9aa0a6', { rough: 0.5, name: 'seam' }));
  b.add(shell1, G.bend(G.text('EXPLAIN', { size: 0.95, depth: 0.06, weight: 0.15, align: 'center' }), R + 0.02), 'black', { p: [0, 18.4, 0] });
  const band = G.decalBand(R + 0.03, R + 0.03, 1.4, Math.PI * 2, 36);
  await b.decal(shell1, { preset: 'checker', a: '#f2f2f0', b: '#1b1c1f', n: 2, cols: 24 }, band, { p: [0, 23.8, 0] });
  await b.decal(shell1, { preset: 'vstripes', a: '#d6453d', b: '#f2f2f0', n: 8 }, G.decalBand(R + 0.03, R + 0.03, 0.9, Math.PI * 2, 36), { p: [0, 6.3, 0] });

  const lox = b.part('oxidizer_tank', s1, { label: 'Liquid oxygen tank', info: 'Holds liquid oxygen at about minus 183 degrees Celsius. Burning fuel needs oxygen, and in space there is no air to supply it.' });
  b.add(lox, G.profile([[0, 14.2], [R - 0.55, 15.0, 1], [R - 0.3, 16.2], [R - 0.3, 24.8], [R - 0.55, 26.0], [0, 26.6]], { seg: 28, smooth: 4 }), 'paint:#8ec9ff');
  const rp1 = b.part('fuel_tank', s1, { label: 'Kerosene tank', info: 'Holds RP-1, a refined kerosene. It burns with the oxygen to make the hot gas that pushes the rocket up.' });
  b.add(rp1, G.profile([[0, 6.4], [R - 0.55, 7.0, 1], [R - 0.3, 8.2], [R - 0.3, 12.6], [R - 0.55, 13.8], [0, 14.2]], { seg: 28, smooth: 4 }), 'paint:#e6a63a');
  const ribs = b.part('ribs', s1, { label: 'Frames', info: 'Ring frames that stop the thin skin from buckling.' });
  const rings = [];
  for (let y = S1_BOT + 1; y < S1_TOP; y += 3.4) rings.push(G.at(G.torus(R - 0.14, 0.07, 6, 40), { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }));
  b.add(ribs, G.merge(rings), 'aluminium');
  const lines = b.part('feed_lines', s1, { label: 'Propellant lines', info: 'The oxygen line runs down outside the kerosene tank to the engines.' });
  b.add(lines, G.sweep([[R - 0.7, 14.6, 0.5], [R - 0.3, 14.0, 0.3], [R - 0.25, 10.0, 0.2], [R - 0.7, 6.4, 0.6], [1.3, 4.6, 0]], 0.17, { seg: 26, radial: 8 }), 'steel');
  b.add(lines, G.sweep([[-R + 0.7, 14.6, -0.5], [-R + 0.3, 14.0, -0.3], [-R + 0.25, 10.0, -0.2], [-R + 0.7, 6.4, -0.6], [-1.3, 4.6, 0]], 0.17, { seg: 26, radial: 8 }), 'steel');

  // Engines and fins
  const eng = b.part('engines', stage1, { label: 'Engine cluster', info: 'Five engines. Each burns fuel with oxygen in a small chamber and sends the hot gas out of the bell, and the push on the rocket is the reaction.' });
  const bell = G.profile([[0.22, 0], [0.3, -0.35], [0.46, -1.1], [0.62, -2.0], [0.7, -2.6]], { seg: 20, smooth: 5 });
  const bells = [];
  for (const [x, z] of [[0, 0], [1.45, 0], [-1.45, 0], [0, 1.45], [0, -1.45]]) bells.push(G.at(bell.clone(), { p: [x, NOZZLE_Y + 2.6, z] }));
  b.add(eng, G.merge(bells), b.std('#6b5a4a', { metal: 1, rough: 0.45, double: true, name: 'bell' }));
  const chambers = [];
  for (const [x, z] of [[0, 0], [1.45, 0], [-1.45, 0], [0, 1.45], [0, -1.45]]) chambers.push(G.at(G.rcyl(0.38, 0.9, 0.1, 20), { p: [x, NOZZLE_Y + 3.0, z] }), G.at(G.cyl(0.18, 0.18, 0.7, 12), { p: [x * 0.7, NOZZLE_Y + 3.9, z * 0.7] }));
  b.add(eng, G.merge(chambers), 'brass');
  b.add(eng, G.rcyl(R - 0.1, 0.5, 0.08, 40), 'iron', { p: [0, S1_BOT - 0.5, 0] });
  const fins = b.part('fins', stage1, { label: 'Fins', info: 'Four fins keep the rocket pointing straight while it is low and the air is thick.' });
  const finGeo = [];
  for (let i = 0; i < 4; i++) finGeo.push(G.at(G.extrudeB([[R - 0.2, S1_BOT + 0.2], [R + 2.7, S1_BOT - 0.8], [R + 2.7, S1_BOT + 1.4], [R - 0.2, S1_BOT + 7.5]], 0.34, { bevel: 0.07 }), { r: [0, (i * Math.PI) / 2 + Math.PI / 4, 0] }));
  b.add(fins, G.merge(finGeo), 'paint:#d6453d');

  // Exhaust (scaled to nothing until ignition)
  const exhaust = b.part('flame', flame, { label: 'Exhaust flame', info: 'Hot exhaust gas leaving the nozzles at several times the speed of sound.' });
  b.add(exhaust, G.profile([[0, -17], [0.7, -10, 1], [1.7, -4], [2.3, -0.6], [2.2, 0]], { seg: 24, smooth: 5 }), 'flame');
  b.add(exhaust, G.profile([[0, -9], [0.35, -5], [0.95, -1.5], [1.1, 0]], { seg: 20, smooth: 5 }), b.std('#fff3b0', { emissive: '#ffe28a', alpha: 0.9, rough: 1, double: true, name: 'core' }));

  // Interstage
  const inter = b.part('interstage', vehicle, { label: 'Interstage', info: 'The ring between the stages. Small charges or latches release it, and the second stage engine starts inside it.' });
  b.add(inter, G.profile([[R - 0.1, S1_TOP], [R, S1_TOP + 0.1], [R, S2_BOT - 0.1], [R - 0.1, S2_BOT]], { seg: 36 }), 'paint:#1b1c1f!');
  b.add(inter, G.rcyl(R + 0.06, 0.2, 0.05, 48), 'steel', { p: [0, S1_TOP + 0.4, 0] });
  b.add(inter, G.rcyl(R + 0.06, 0.2, 0.05, 48), 'steel', { p: [0, S2_BOT - 0.4, 0] });

  // Second stage
  const upper = b.group('pivot_upper', vehicle);
  const s2 = b.part('second_stage', upper, { label: 'Second stage', info: 'Lights after the first stage drops away. It runs outside the thick air, where its long nozzle works best.' });
  const shell2 = b.part('second_stage_shell', s2, { label: 'Second stage skin', info: 'Skin of the upper stage.' });
  b.add(shell2, G.profile([[R - 0.1, S2_BOT], [R, S2_BOT + 0.1], [R, S2_TOP - 0.1], [R - 0.1, S2_TOP]], { seg: 36 }), white);
  await b.decal(shell2, { preset: 'stripes', a: '#3b73d1', b: '#f2f2f0', n: 3 }, G.decalBand(R + 0.03, R + 0.03, 0.7, Math.PI * 2, 36), { p: [0, S2_TOP - 1.2, 0] });
  const tank2 = b.part('second_stage_tank', s2, { label: 'Upper stage tanks', info: 'A single tank with a shared bulkhead holds oxygen above and kerosene below.' });
  b.add(tank2, G.profile([[0, 30.4], [R - 0.6, 31.0, 1], [R - 0.35, 32.0], [R - 0.35, 38.4], [R - 0.6, 39.4], [0, 39.9]], { seg: 28, smooth: 4 }), 'paint:#a9b8c8');
  b.add(tank2, G.cyl(R - 0.35, R - 0.35, 0.1, 40), 'plastic:#d6453d', { p: [0, 34.5, 0] });
  const vac = b.part('vacuum_engine', s2, { label: 'Vacuum engine', info: 'One engine with a very long bell. In near-vacuum the gas can keep expanding, so a bigger bell wrings out more push.' });
  b.add(vac, G.profile([[0.24, S2_BOT + 1.4], [0.34, S2_BOT + 0.7], [0.62, S2_BOT - 0.3], [1.05, S2_BOT - 1.2], [1.4, S2_BOT - 1.7]], { seg: 20, smooth: 5 }), b.std('#6b5a4a', { metal: 1, rough: 0.45, double: true, name: 'bell' }));
  b.add(vac, G.rcyl(0.5, 0.9, 0.1, 20), 'brass', { p: [0, S2_BOT + 1.9, 0] });
  const flame2 = b.group('pivot_flame2', upper, { p: [0, S2_BOT - 1.7, 0], s: [1, 0.001, 1] });
  const ex2 = b.part('flame_upper', flame2, { label: 'Upper stage flame', info: 'A thin, pale flame: in near-vacuum there is little air to make the plume glow.' });
  b.add(ex2, G.profile([[0, -7], [0.5, -3.5], [1.2, -0.5], [1.4, 0]], { seg: 20, smooth: 4 }), b.std('#9ec9ff', { emissive: '#6aa7ff', alpha: 0.6, rough: 1, double: true, name: 'flame_blue' }));

  // Fairing halves, hinged at the base so they open outwards
  const fairBase = S2_TOP;
  const half = (sign) => {
    const name = sign > 0 ? 'fairing_right' : 'fairing_left';
    const m = b.moving(name, upper, { at: [sign * R, fairBase + 0.2, 0], label: sign > 0 ? 'Fairing, right half' : 'Fairing, left half', info: 'One half of the nose cover. It protects the satellite from air and noise, then splits open once the air is thin.' });
    const prof = [[R - 0.08, 0], [R, 0.1], ...ogive()].map(([r, y]) => [r, y + fairBase]);
    b.add(m.part, G.profile(prof, { seg: 24, phiStart: sign > 0 ? 0 : Math.PI, phiLen: Math.PI }), white);
    return m;
  };
  const fl = half(-1);
  const fr = half(1);
  for (const m of [fl, fr]) b.add(m.part, G.rbox(0.18, 0.8, 0.5, 0.05), 'steel', { p: [m === fl ? -R : R, fairBase + 0.6, 0] });

  // Satellite inside
  const sat = b.moving('satellite', upper, { at: [0, fairBase + 1.2, 0], label: 'Satellite', info: 'The payload. Solar panels fold flat for the ride and unfold once it is free.' });
  const body = b.part('satellite_body', sat.part, { label: 'Satellite body', info: 'Wrapped in gold foil that reflects sunlight and keeps the electronics at a steady temperature.' });
  b.add(body, G.rbox(1.5, 1.5, 2.3, 0.1), 'gold', { p: [0, fairBase + 2.6, 0] });
  b.add(body, G.rbox(1.55, 0.6, 1.0, 0.05), 'iron', { p: [0, fairBase + 3.2, 0] });
  b.add(body, G.rcyl(0.7, 0.4, 0.05, 24), 'steel', { p: [0, fairBase + 1.45, 0] });
  const dish = b.part('antenna', sat.part, { label: 'Antenna', info: 'A dish that sends pictures and measurements back to Earth.' });
  b.add(dish, G.cyl(0.05, 0.05, 1.0, 8), 'steel', { p: [0, fairBase + 4.0, 0.2] });
  b.add(dish, G.profile([[0, 0], [0.45, 0.08], [0.85, 0.3]], { seg: 24, smooth: 4 }), b.std('#e8e8e8', { rough: 0.35, metal: 0.4, double: true, name: 'dish' }), { p: [0, fairBase + 4.6, 0.2], r: [-0.35, 0, 0] });
  const wings = [];
  for (const sign of [-1, 1]) {
    const hinge = b.moving(sign > 0 ? 'wing_right' : 'wing_left', sat.part, { at: [sign * 0.78, fairBase + 2.6, 0], label: sign > 0 ? 'Solar wing, right' : 'Solar wing, left', info: 'Two panels of solar cells on a hinge. Light turns into electricity that runs the satellite.' });
    const seg = async (parent, x0, w) => {
      b.add(parent, G.rbox(w, 0.06, 1.8, 0.02), b.std('#1f3f8f', { rough: 0.3, metal: 0.3, coat: 0.5, name: 'cells' }), { p: [x0, fairBase + 2.6, 0] });
      await b.decal(parent, { preset: 'grid', line: '#9fb7e6', n: 6, w: 1.4 }, G.decalPlane(w, 1.8), { p: [x0, fairBase + 2.64, 0], r: [-Math.PI / 2, 0, 0] });
    };
    await seg(hinge.part, sign * (0.78 + 1.0), 2.0);
    b.place(hinge.pivot, { p: [sign * 0.78, fairBase + 2.6, 0], r: [0, 0, sign * 1.5] });
    const outer = b.moving(sign > 0 ? 'wing_tip_right' : 'wing_tip_left', hinge.part, { at: [sign * 2.78, fairBase + 2.6, 0], label: sign > 0 ? 'Solar wing tip, right' : 'Solar wing tip, left' });
    await seg(outer.part, sign * (2.78 + 1.0), 2.0);
    b.place(outer.pivot, { r: [0, 0, -sign * 3.05] });
    wings.push({ hinge: hinge.pivot, tip: outer.pivot, sign });
  }

  // ---- animations ----
  const ease = (t) => t * t;
  b.clip('ignite', [{ node: flame, scale: [[0, [1, 0.001, 1]], [0.6, [1.5, 0.16, 1.5]], [1.4, [1.4, 0.12, 1.4]]] }, { node: vehicle, move: [[0, [0, 0, 0]], [0.1, [0.03, 0, 0.02]], [0.2, [-0.03, 0, -0.02]], [0.3, [0.02, 0, 0.03]], [1.4, [0, 0, 0]]] }]);
  const rise = [0, 0.6, 1.2, 2, 3, 4.5, 6].map((t) => [t, [0, ALT * ease(t / 6) * (t / 6 + 0.35) / 1.35, 0]]);
  b.clip('liftoff', [
    { node: flame, scale: [[0, [1.4, 0.12, 1.4]], [1.2, [1.1, 0.5, 1.1]], [6, [1.1, 1, 1.1]]] },
    { node: vehicle, move: rise },
    { node: arm.pivot, rotate: [[0, [0, 0, 0]], [1.0, [0, 1.35, 0]], [6, [0, 1.35, 0]]] },
  ]);
  const at = [0, ALT, 0];
  b.clip('separate_stage', [
    { node: arm.pivot, rotate: [[0, [0, 1.35, 0]], [3.5, [0, 1.35, 0]]] },
    { node: vehicle, move: [[0, at], [3.5, [0, ALT + 9, 0]]] },
    { node: flame, scale: [[0, [1, 1, 1]], [0.7, [0.6, 0.3, 0.6]], [1.0, [0.001, 0.001, 0.001]]] },
    { node: stage1, move: [[0, [0, 0, 0]], [1.0, [0, 0, 0]], [3.5, [0, -16, 0]]], rotate: [[0, [0, 0, 0]], [1.0, [0, 0, 0]], [3.5, [0.35, 0, 0.12]]] },
    { node: flame2, scale: [[0, [0.001, 0.001, 0.001]], [1.2, [0.001, 0.001, 0.001]], [2.2, [1, 1, 1]]] },
  ]);
  const open = 1.15;
  const fairOpen = (t) => [{ node: fl.pivot, rotate: [[0, [0, 0, 0]], [t, [0, 0, open]]], move: [[0, [0, 0, 0]], [t, [-1.2, 0, 0]]] }, { node: fr.pivot, rotate: [[0, [0, 0, 0]], [t, [0, 0, -open]]], move: [[0, [0, 0, 0]], [t, [1.2, 0, 0]]] }];
  const fairHeld = (t) => [{ node: fl.pivot, rotate: [[0, [0, 0, open]], [t, [0, 0, open]]], move: [[0, [-1.2, 0, 0]], [t, [-1.2, 0, 0]]] }, { node: fr.pivot, rotate: [[0, [0, 0, -open]], [t, [0, 0, -open]]], move: [[0, [1.2, 0, 0]], [t, [1.2, 0, 0]]] }];
  b.clip('deploy_fairing', [
    { node: vehicle, move: [[0, [0, ALT + 9, 0]], [3, [0, ALT + 12, 0]]] },
    { node: stage1, move: [[0, [0, -16, 0]], [3, [0, -16, 0]]], rotate: [[0, [0.35, 0, 0.12]], [3, [0.35, 0, 0.12]]] },
    { node: flame2, scale: [[0, [1, 1, 1]], [3, [1, 1, 1]]] },
    { node: flame, scale: [[0, [0.001, 0.001, 0.001]], [3, [0.001, 0.001, 0.001]]] },
    ...fairOpen(3),
  ]);
  const wingTracks = wings.flatMap(({ hinge, tip, sign }) => [
    { node: hinge, rotate: [[0, [0, 0, 0]], [1.5, [0, 0, 0]], [3.2, [0, 0, -sign * 1.5]]] },
    { node: tip, rotate: [[0, [0, 0, 0]], [2.0, [0, 0, 0]], [4.2, [0, 0, sign * 3.05]]] },
  ]);
  b.clip('deploy_satellite', [
    { node: vehicle, move: [[0, [0, ALT + 12, 0]], [4.5, [0, ALT + 12, 0]]] },
    { node: stage1, move: [[0, [0, -16, 0]], [4.5, [0, -16, 0]]], rotate: [[0, [0.35, 0, 0.12]], [4.5, [0.35, 0, 0.12]]] },
    { node: flame2, scale: [[0, [0.001, 0.001, 0.001]], [4.5, [0.001, 0.001, 0.001]]] },
    { node: flame, scale: [[0, [0.001, 0.001, 0.001]], [4.5, [0.001, 0.001, 0.001]]] },
    ...fairHeld(4.5),
    { node: sat.pivot, move: [[0, [0, 0, 0]], [2.0, [0, 4.5, 0]], [4.5, [0, 7.5, 0]]] },
    ...wingTracks,
  ]);
}

const shellParts = ['part_first_stage_shell', 'part_second_stage_shell', 'part_interstage', 'part_fairing_left', 'part_fairing_right'];

export const actions = [
  { id: 'ignite', label: 'Ignite engines', description: 'The five first stage engines light and the exhaust plume forms.', parts: ['part_engines', 'part_flame'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_flame', params: { down: true, scale: 0.35 } }, { id: 'vapor_plume', part: 'part_pad', params: { scale: 0.5 } }] },
  { id: 'liftoff', label: 'Lift off', description: 'The swing arm pulls away and the rocket climbs on its exhaust.', parts: ['part_first_stage', 'part_swing_arm'], durationSec: 6, loop: false, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_flame', params: { down: true, scale: 0.35 } }, { id: 'vapor_plume', part: 'part_pad', params: { scale: 0.5 } }] },
  { id: 'separate_stage', label: 'Separate stages', description: 'In flight the empty first stage drops away and the second stage engine lights.', parts: ['part_first_stage', 'part_interstage', 'part_second_stage', 'part_vacuum_engine'], durationSec: 3.5, loop: false, reversible: true, effects: [{ id: 'flame_flicker', part: 'part_flame_upper', params: { down: true, scale: 0.25 } }] },
  { id: 'deploy_fairing', label: 'Open fairing', description: 'The two halves of the nose cover swing open to show the satellite.', parts: ['part_fairing_left', 'part_fairing_right', 'part_satellite_body'], durationSec: 3, loop: false, reversible: true },
  { id: 'deploy_satellite', label: 'Release satellite', description: 'The satellite leaves the second stage and unfolds its solar wings.', parts: ['part_satellite_body', 'part_wing_left', 'part_wing_right', 'part_antenna'], durationSec: 4.5, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the skin open to show the tanks, plumbing, engines and the satellite inside.', parts: shellParts, params: { shell: shellParts, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
