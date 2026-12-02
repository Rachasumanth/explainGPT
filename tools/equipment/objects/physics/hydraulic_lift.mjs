// Hydraulic jack, one unit is a centimetre. A small pump piston (radius 3) pushes oil into a large ram cylinder
// (radius 9), so the force is multiplied by nine and the ram moves a ninth as far as the pump.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A hydraulic jack with a glass cutaway: a hand pump with a small piston, a pipe full of oil and a large ram that lifts a car. Pumping the handle pushes oil along the pipe and the ram rises, with nine times the force.',
};

const FULC = [-34, 31.2];
const LINK_X = -22;
const PY = 30; // small piston rod pin height at rest
const STROKE = 0.4; // handle rad
const STROKES = 6;
const T = 7.2;
const RAM_UP = 5.4;
const alongX = { r: [0, 0, Math.PI / 2] };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const glassMat = b.mat('glass!');

  const base = b.part('base', root, { label: 'Base', info: 'A steel base plate that carries both cylinders and the handle post.', fixed: true });
  b.add(base, G.rbox(92, 4, 38, 1), 'iron', { p: [0, 2, 0] });
  b.add(base, G.rbox(6, 28, 8, 1), 'iron', { p: [FULC[0], 18, 0] });
  b.add(base, G.rbox(10, 4, 14, 0.8), 'steel', { p: [-22, 6, 0] });
  b.add(base, G.rbox(24, 4, 24, 1), 'steel', { p: [22, 6, 0] });

  const pump = b.part('pump_cylinder', root, { label: 'Pump cylinder', info: 'A narrow glass cylinder. The piston inside pushes oil out at the bottom when the handle goes down.' });
  b.add(pump, G.profile([[3.3, 0], [3.3, 22]], { seg: 28 }), glassMat, { p: [LINK_X, 8, 0] });
  b.add(pump, G.rcyl(4, 1.6, 0.4, 24), 'steel', { p: [LINK_X, 8.2, 0] });
  b.add(pump, G.rcyl(4, 1.6, 0.4, 24), 'steel', { p: [LINK_X, 30.2, 0] });
  const ram = b.part('ram_cylinder', root, { label: 'Ram cylinder', info: 'A wide glass cylinder. Oil pushed in below the ram lifts it. The wider the ram, the bigger the force.' });
  b.add(ram, G.profile([[9.8, 0], [9.8, 22]], { seg: 36 }), glassMat, { p: [22, 8, 0] });
  b.add(ram, G.rcyl(10.8, 1.6, 0.4, 36), 'steel', { p: [22, 8.2, 0] });
  b.add(ram, G.rcyl(10.8, 3, 0.5, 36), 'steel', { p: [22, 30.5, 0] });

  const oil = b.part('oil', root, { label: 'Hydraulic oil', info: 'Oil cannot be squeezed into a smaller space, so a push on it at one place is passed on to every part of it. This is Pascal\'s principle.' });
  const oilMat = b.mat('liquid:#e6a63a');
  b.add(oil, G.profile([[0, 0], [3, 0], [3, 12]], { seg: 24 }), oilMat, { p: [LINK_X, 9.5, 0] });
  b.add(oil, G.profile([[0, 0], [9.2, 0], [9.2, 10]], { seg: 36 }), oilMat, { p: [22, 9.5, 0] });
  b.add(oil, G.sweep([[LINK_X, 11, 0], [LINK_X, 10, 0], [-8, 10, 0], [10, 10, 0], [12, 10, 0]], 1.5, { seg: 18, radial: 14 }), oilMat);

  const pipe = b.part('pipe', root, { label: 'Pipe and valves', info: 'A pipe joins the two cylinders. A one-way valve lets oil go towards the ram but not back, so the ram stays up between strokes.' });
  b.add(pipe, G.at(G.cyl(2.2, 2.2, 22, 16), alongX), glassMat, { p: [-5, 10, 0] });
  b.add(pipe, G.at(G.rcyl(2.8, 2.4, 0.5, 18), alongX), 'brass', { p: [-13, 10, 0] });
  b.add(pipe, G.sphere(1.3, 12, 8), 'steel', { p: [-13, 10, 0] });
  b.add(pipe, G.at(G.rcyl(2.8, 2.4, 0.5, 18), alongX), 'brass', { p: [4, 10, 0] });
  b.add(pipe, G.cyl(0.9, 0.9, 6, 10), 'chrome', { p: [-4, 15, 0] });
  b.add(pipe, G.torus(2.4, 0.6, 8, 18), 'plastic:#d6453d', { p: [-4, 19, 0], r: [Math.PI / 2, 0, 0] });

  // pump piston and rod, riding up and down with the handle link
  const pp = b.group('pivot_pump_piston', root);
  const piston = b.part('pump_piston', pp, { label: 'Pump piston', info: 'The small piston. Going down it pushes oil into the pipe, going up it draws more oil from the reservoir.' });
  b.add(piston, G.rcyl(3.1, 2.4, 0.4, 24), 'steel', { p: [LINK_X, 22, 0] });
  b.add(piston, G.cyl(0.9, 0.9, 16, 10), 'chrome', { p: [LINK_X, 30, 0] });
  b.add(piston, G.rbox(3, 2, 3, 0.4), 'steel', { p: [LINK_X, PY + 1.2, 0] });
  const hp = b.moving('handle', root, { at: [FULC[0], FULC[1], 0], label: 'Handle', info: 'A lever with the pivot close to the piston. A small push at the long end gives a bigger push on the piston.' });
  b.add(hp.part, G.rbox(36, 2.2, 2.6, 0.6), 'steel', { p: [-40, FULC[1], 0] });
  b.add(hp.part, G.rcyl(1.7, 14, 0.5, 14), 'plastic:#1b1c1f', { p: [-52, FULC[1], 0], ...alongX });
  b.add(hp.part, G.rbox(8, 3, 4, 0.6), 'brass', { p: [FULC[0], FULC[1], 0] });
  b.add(hp.part, G.at(G.cyl(0.6, 0.6, 6, 10), { r: [Math.PI / 2, 0, 0] }), 'chrome', { p: [LINK_X, PY + 1.2, 0] });

  // ram, platform and car move together
  const rm = b.group('pivot_ram', root);
  const rp = b.part('ram_piston', rm, { label: 'Ram', info: 'The big piston. The oil pushes up on its whole area, so it lifts a heavy load with a small pump force.' });
  b.add(rp, G.rcyl(8.8, 2.6, 0.4, 32), 'steel', { p: [22, 12, 0] });
  b.add(rp, G.cyl(6.2, 6.2, 22, 24), 'chrome', { p: [22, 24, 0] });
  const plat = b.part('platform', rm, { label: 'Platform', info: 'A steel table on top of the ram that carries the load.' });
  b.add(plat, G.rbox(34, 2.4, 22, 0.6), 'iron', { p: [22, 36.6, 0] });
  const car = b.part('car', rm, { label: 'Car', info: 'A 1,000 kg car. The pump can lift it with only 15 kg of push on the handle.' });
  const body = [[-9, 0], [9, 0], [9, 3.2], [5.6, 3.6], [3.2, 6.4], [-4.5, 6.4], [-7.4, 3.6], [-9, 3.2]];
  b.add(car, G.at(G.extrudeB(body, 8.4, { bevel: 0.6 }), { p: [22, 40.4, 0] }), b.std('#3b73d1', { rough: 0.3, coat: 0.8, name: 'car_paint' }));
  b.add(car, G.at(G.extrudeB([[-3.6, 3.6], [-4.2, 6], [3, 6], [5, 3.6]], 8.6, { bevel: 0.3 }), { p: [22, 40.5, 0] }), b.mat('glass'));
  b.add(car, G.merge([-5.4, 5.4].flatMap((x) => [-4.4, 4.4].map((z) => G.at(G.rcyl(2, 1.6, 0.4, 16), { p: [22 + x, 41.6, z], r: [Math.PI / 2, 0, 0] })))), 'rubber');
  b.add(car, G.merge([-5.4, 5.4].flatMap((x) => [-5.25, 5.25].map((z) => G.at(G.cyl(1.0, 1.0, 0.3, 12), { p: [22 + x, 41.6, z], r: [Math.PI / 2, 0, 0] })))), 'chrome');

  const times = Array.from({ length: STROKES * 8 + 1 }, (_, i) => (i / (STROKES * 8)) * T);
  const ang = (t) => { const u = (t / T) * STROKES; const f = u - Math.floor(u); return f < 0.5 ? STROKE - 4 * STROKE * f : -STROKE + 4 * STROKE * (f - 0.5); };
  const ramAt = (t) => { const u = (t / T) * STROKES; const k = Math.floor(u); const f = u - k; const per = RAM_UP / STROKES; return per * (k + (f > 0.5 ? (f - 0.5) * 2 : 0)); };
  b.clip('pump', [
    { node: hp.pivot, rotate: times.map((t) => [t, [0, 0, ang(Math.min(t, T - 1e-6))]]) },
    { node: pp, move: times.map((t) => [t, [0, 12 * Math.sin(ang(Math.min(t, T - 1e-6))), 0]]) },
    { node: rm, move: times.map((t) => [t, [0, t >= T ? RAM_UP : ramAt(Math.min(t, T - 1e-6)), 0]]) },
  ]);
  b.clip('release', [{ node: rm, move: [[0, [0, RAM_UP, 0]], [3, [0, 0, 0]]] }]);
}

const shell = ['part_pump_cylinder', 'part_ram_cylinder', 'part_pipe'];
const flow = [[-22, 24, 0], [-22, 10, 0], [-5, 10, 0], [22, 10, 0], [22, 17, 0], [22, 10, 0], [-5, 10, 0]].map((p) => p.map((v) => v / 100));

export const actions = [
  { id: 'pump', label: 'Pump the handle', description: 'Each stroke of the handle pushes the small piston down and some oil into the ram cylinder. The one-way valve holds the oil, so the car rises a little more with every stroke.', parts: ['part_handle', 'part_pump_piston', 'part_ram_piston', 'part_platform', 'part_car'], durationSec: T, loop: false, reversible: true },
  { id: 'release', label: 'Release the pressure', description: 'The release valve opens, oil flows back and the car comes down slowly.', parts: ['part_ram_piston', 'part_car', 'part_pipe'], durationSec: 3, loop: false, reversible: true },
  { id: 'oil_flow', label: 'Show oil flow', description: 'Dots follow the oil down the pump cylinder, along the pipe and up into the ram cylinder.', parts: ['part_oil', 'part_pipe'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_oil', params: { path: flow, speed: 0.25 } }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Clears the glass cylinders and pipe so the pistons and oil inside can be seen.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
