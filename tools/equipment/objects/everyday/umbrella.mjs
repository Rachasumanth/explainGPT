// An open umbrella standing on its handle, one unit is a centimetre: 100 cm across, 85 cm tall. Eight ribs hinge at the top, each carries a
// wedge of cloth, and eight stretchers join the ribs to a runner that slides on the shaft. The runner and the stretchers are driven from the
// rib angle, so the mechanism stays joined while the umbrella folds.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'An umbrella with a striped canopy, eight ribs, eight stretchers, a sliding runner, a shaft and a curved handle. Close it and the runner slides down while the ribs fold in against the shaft, then open it again.',
};

const N = 8;
const TOP = 82;
const PROFILE = [[0, 0], [10, -0.8], [20, -3.3], [30, -7.5], [40, -13.3], [50, -20.8]];
const RIB = PROFILE.map(([r, y]) => [r, y]);
const D = 25;
const A0 = [D, -(D * D) / 120];
const ROD = 30;
const CLOSE = -1.1;

const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
// Height of the runner for a rib turned by `a`, so the stretcher keeps its length.
const runnerY = (a) => { const p = rot(A0, a); return p[1] - Math.sqrt(ROD * ROD - p[0] * p[0]); };
const ease = (t) => t * t * (3 - 2 * t);

export async function build(b) {
  const { G } = b;
  const shaft = b.part('shaft', b.root, { label: 'Shaft', info: 'The central rod, usually metal. Everything else is attached to it. The ribs hinge at its top and the runner slides along it.' });
  b.add(shaft, G.cyl(0.55, 0.55, TOP - 4, 12), 'brushed:#9aa0a8', { p: [0, 4 + (TOP - 4) / 2, 0] });
  b.add(shaft, G.cone(0.5, 7, 10), b.std('#3a3d42', { metal: 0.6, rough: 0.4, name: 'ferrule' }), { p: [0, TOP + 3.5, 0] });
  b.add(shaft, G.cyl(2.2, 2.2, 1.6, 14), b.std('#3a3d42', { metal: 0.6, rough: 0.4, name: 'top_notch' }), { p: [0, TOP - 0.2, 0] });

  const handle = b.part('handle', b.root, { label: 'Handle', info: 'A curved wooden or plastic grip shaped like a J, so it hangs over your arm or a chair back. The curve also gives a firm grip when the wind pulls on the canopy.' });
  b.add(handle, G.sweep([[0, 24, 0], [0, 12, 0], [0, 6, 0], [-2.5, 2.2, 0], [-7, 1.6, 0], [-11, 4.5, 0], [-11.5, 8.5, 0]], 1.35, { seg: 30, radial: 12 }), b.std('#6b3f22', { rough: 0.55, coat: 0.25, name: 'handle_wood' }));
  b.add(handle, G.sphere(1.5, 12, 10), b.std('#6b3f22', { rough: 0.55, coat: 0.25, name: 'handle_wood' }), { p: [-11.5, 8.7, 0] });

  const apex = b.group('', b.root, { p: [0, TOP, 0] });
  const runner = b.moving('runner', b.root, { at: [0, TOP + runnerY(0), 0], label: 'Runner', info: 'A small sleeve that slides along the shaft. Springs inside click it into place at the top when the umbrella is open and near the bottom when it is closed.' });
  b.add(runner.part, G.cyl(1.7, 1.7, 3.4, 14), b.std('#2f3237', { rough: 0.5, name: 'runner' }), { p: [0, TOP + runnerY(0), 0] });

  const colors = ['#d6453d', '#dcd2b4', '#d6453d', '#f2f0e8', '#2f6fd1', '#f2f0e8', '#2f6fd1', '#f2f0e8'];
  const ribPivots = [];
  const rodPivots = [];
  const ribs3 = RIB.map(([r, y]) => [r, y, 0]);
  for (let k = 0; k < N; k++) {
    const az = (k / N) * Math.PI * 2;
    const azg = b.group('', apex, { r: [0, az, 0] });
    const panel = b.moving(`panel_${k + 1}`, azg, { at: [0, 0, 0], label: `Rib and cloth ${k + 1}`, info: 'One thin metal rib, hinged at the top of the shaft, and the wedge of waterproof cloth it holds out. Eight of them make the dome. The cloth is nylon or polyester with a coating, so rain beads up and runs off to the edge.' });
    ribPivots.push(panel.pivot);
    b.add(panel.part, G.sweep(ribs3, 0.4, { seg: 14, radial: 6 }), 'brushed:#8e949c');
    // Wedge of cloth from this rib round to the next one.
    b.add(panel.part, G.profile(PROFILE.map(([r, y]) => [r, y - 0.35]), { seg: 10, smooth: 4, phiStart: 0, phiLen: Math.PI / 4 }).rotateY(Math.PI / 2), b.std(colors[k], { rough: 0.85, double: true, name: `cloth_${k}` }));
    const arm = b.group('', b.root, { p: [0, TOP, 0], r: [0, az, 0] });
    const st = b.moving(`stretcher_${k + 1}`, arm, { at: [0, runnerY(0), 0], label: `Stretcher ${k + 1}`, info: 'A short strut from the runner to the middle of a rib. When the runner slides up the shaft it pushes the rib open, like a lever. When it slides down it pulls the rib closed.' });
    st.pivot.setRotation(((a) => [0, 0, Math.sin(a / 2), Math.cos(a / 2)])(Math.atan2(A0[1] - runnerY(0), A0[0])));
    rodPivots.push(st.pivot);
    b.add(st.part, G.cyl(0.3, 0.3, ROD, 6).rotateZ(Math.PI / 2), 'brushed:#8e949c', { p: [ROD / 2, runnerY(0), 0] });
  }

  const T = 2.4;
  const steps = 8;
  const pose = (u) => CLOSE * ease(u);
  const closeKeys = Array.from({ length: steps + 1 }, (_, i) => i / steps);
  const tracks = (rev) => {
    const f = (u) => (rev ? 1 - u : u);
    const out = [];
    for (const rp of ribPivots) {
      out.push({ node: rp, rotate: closeKeys.map((u) => [u * T, [0, 0, pose(f(u))]]), scale: closeKeys.map((u) => [u * T, [1, 1, 1 - 0.8 * ease(f(u))]]) });
    }
    out.push({ node: runner.pivot, move: closeKeys.map((u) => [u * T, [0, runnerY(pose(f(u))) - runnerY(0), 0]]) });
    for (const rp of rodPivots) {
      out.push({ node: rp, move: closeKeys.map((u) => [u * T, [0, runnerY(pose(f(u))) - runnerY(0), 0]]), rotate: closeKeys.map((u) => { const a = pose(f(u)); const p = rot(A0, a); return [u * T, [0, 0, Math.atan2(p[1] - runnerY(a), p[0]) - Math.atan2(A0[1] - runnerY(0), A0[0])]]; }) });
    }
    return out;
  };
  b.clip('close', tracks(false));
  // A one-off shake: each rib tips a little, as in a gust.
  b.clip('gust', ribPivots.map((rp, k) => ({ node: rp, rotate: [[0, [0, 0, 0]], [0.4, [0, 0, 0.05 * (k % 2 ? 1 : -1)]], [0.8, [0, 0, -0.04 * (k % 2 ? 1 : -1)]], [1.2, [0, 0, 0]]] })));
}

const panels = Array.from({ length: N }, (_, k) => `part_panel_${k + 1}`);
const rods = Array.from({ length: N }, (_, k) => `part_stretcher_${k + 1}`);
const parts = [...panels, ...rods, 'part_runner'];
export const actions = [
  { id: 'close', label: 'Close the umbrella', description: 'The runner slides down the shaft and its stretchers pull the ribs in, so the canopy folds against the shaft. Play it backwards to open it.', parts, durationSec: 2.4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'gust', label: 'Gust of wind', description: 'The ribs flex a little, one way and then the other, as a gust hits the canopy. They are springy metal so they come back.', parts: panels, durationSec: 1.2, loop: true, reversible: false },
  { id: 'rain', label: 'Rain on the canopy', description: 'Rain streaks fall on the dome. The coated cloth makes drops run off the edge instead of soaking in.', parts: panels, durationSec: 3, loop: true, reversible: true, effects: [{ id: 'rain_streaks', part: 'part_panel_1' }] },
];
