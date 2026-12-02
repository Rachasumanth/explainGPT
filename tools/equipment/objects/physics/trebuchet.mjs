import { plate } from '../../recipes.mjs';
import { rod } from '../../mech.mjs';

// Desktop trebuchet, metres, throwing towards +x. The long arm starts pointing back and down, the counterweight is up
// at the short end. On release the weight falls, the arm swings up and over, and the ball leaves the sling.
export const meta = {
  grade: '6-8',
  description: 'A model trebuchet with a wooden frame, a swinging counterweight, a long throwing arm and a sling. Fire it to see stored energy turn into the motion of the ball.',
};

const AX = [0, 0.55, 0];
const LONG = 0.62;
const SHORT = 0.17;
const PHI = 0.95;
const SWING = 2.45;
const dirA = (th) => [-Math.cos(PHI - th), -Math.sin(PHI - th)];
const tipAt = (th) => { const d = dirA(th); return [AX[0] + d[0] * LONG, AX[1] + d[1] * LONG]; };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  plate(b, root, 'base_frame', 1.05, 0.34, 0.04, 'wood', { label: 'Base frame', info: 'Two long beams and cross pieces that hold the tower and keep the whole machine from sliding when the weight drops.' });
  const tower = b.part('tower', root, { label: 'Tower', info: 'Two A-shaped frames that carry the axle. The axle sits high so the arm can swing round in a full circle without hitting the ground.', fixed: true });
  for (const z of [-0.11, 0.11]) {
    b.add(tower, rod([-0.2, 0.04, z], [0, 0.55, z], 0.016, 8), 'woodDark');
    b.add(tower, rod([0.2, 0.04, z], [0, 0.55, z], 0.016, 8), 'woodDark');
    b.add(tower, G.rbox(0.3, 0.02, 0.025, 0.005), 'woodDark', { p: [0, 0.2, z] });
  }
  const axle = b.part('axle', root, { label: 'Axle', info: 'A steel rod the arm turns on. It is close to the short end, so the long end sweeps a big circle while the weight moves a short way.', fixed: true });
  b.add(axle, G.cyl(0.011, 0.011, 0.3, 14), 'steel', { p: AX, r: [Math.PI / 2, 0, 0] });

  const arm = b.moving('throwing_arm', root, { at: AX, label: 'Throwing arm', info: 'A long wooden beam. The ball end is about four times as far from the axle as the weight end, so it moves four times as fast.' });
  const dl = dirA(0);
  const shortEnd = [AX[0] - dl[0] * SHORT, AX[1] - dl[1] * SHORT, 0];
  const longEnd = [AX[0] + dl[0] * LONG, AX[1] + dl[1] * LONG, 0];
  b.add(arm.part, rod(shortEnd, longEnd, 0.017, 10), 'wood');
  b.add(arm.part, G.sphere(0.012, 10, 8), 'steel', { p: longEnd });

  // The counterweight hangs from the short end and swings the opposite way so it stays under its hinge
  const cwAt = [shortEnd[0], shortEnd[1], 0];
  const cw = b.moving('counterweight', arm.pivot, { at: [cwAt[0] - AX[0], cwAt[1] - AX[1], 0], label: 'Counterweight', info: 'A box of heavy stones or lead. Its fall is the energy source. It hangs on a hinge so it drops straight down instead of swinging with the arm.' });
  const L0 = [cwAt[0] - AX[0], cwAt[1] - AX[1]];
  b.add(cw.part, G.rbox(0.13, 0.12, 0.2, 0.01), b.std('#5a5f66', { metal: 0.5, rough: 0.5, name: 'weight' }), { p: [L0[0], L0[1] - 0.16, 0] });
  b.add(cw.part, rod([L0[0], L0[1], -0.07], [L0[0], L0[1] - 0.1, -0.07], 0.004, 6), 'steel');
  b.add(cw.part, rod([L0[0], L0[1], 0.07], [L0[0], L0[1] - 0.1, 0.07], 0.004, 6), 'steel');

  const t0 = tipAt(0);
  const ball = b.moving('projectile', root, { at: [t0[0], 0.03, 0], label: 'Projectile', info: 'The ball. It leaves the sling when the cord swings out far enough, and then flies freely like any thrown object, curving down under gravity.' });
  b.add(ball.part, G.sphere(0.03, 16, 12), b.std('#8a4b2f', { rough: 0.8, name: 'ball' }), { p: [t0[0], 0.03, 0] });
  const sling = b.part('sling', ball.pivot, { label: 'Sling', info: 'A cord with a pouch. It lets the ball go on the end of a longer lever and makes it release at the right angle, about 45 degrees up.', p: [-t0[0], -0.03, 0] });
  b.add(sling, G.rbox(0.06, 0.012, 0.05, 0.004), 'fabric:#caa56a', { p: [t0[0], 0.008, 0] });
  b.add(sling, rod([t0[0], 0.01, 0], [longEnd[0], longEnd[1], 0], 0.0025, 4), 'fabric:#d8c7a0');

  const pin = b.part('release_pin', root, { label: 'Release pin', info: 'A pin that holds the arm down. Pull it and the weight is free to fall.', fixed: true });
  b.add(pin, G.cyl(0.006, 0.006, 0.09, 8), 'iron', { p: [t0[0] + 0.03, 0.07, 0.06] });
  b.add(pin, G.rbox(0.04, 0.02, 0.012, 0.004), 'iron', { p: [t0[0] + 0.03, 0.125, 0.06] });

  // Fire: arm angle is smooth ease, the ball follows the tip then flies
  const T = 2.6;
  const ease = (t) => { const x = Math.min(1, t / 1.25); return SWING * x * x * (3 - 2 * x); };
  const keys = Array.from({ length: 27 }, (_, i) => (i / 26) * T);
  b.clip('fire', [
    { node: arm.pivot, rotate: keys.map((t) => [t, [0, 0, -ease(t)]]) },
    { node: cw.pivot, rotate: keys.map((t) => [t, [0, 0, ease(t)]]) },
    { node: ball.pivot, move: (() => {
      const rel = (p) => [p[0] - t0[0], p[1] - 0.03, 0];
      const TR = 0.95;
      const out = [];
      const tr = tipAt(ease(TR));
      const v = [(tipAt(ease(TR + 0.02))[0] - tr[0]) / 0.02, (tipAt(ease(TR + 0.02))[1] - tr[1]) / 0.02];
      for (const t of keys) {
        let p;
        if (t <= TR) { const c = tipAt(ease(t)); p = [c[0] + (t0[0] - tipAt(0)[0]) * 0, Math.max(0.03, c[1])]; } else { const dt = t - TR; p = [tr[0] + v[0] * dt * 0.8, Math.max(0.03, tr[1] + v[1] * dt * 0.8 - 4.9 * dt * dt)]; }
        out.push([t, rel(p)]);
      }
      return out;
    })() },
  ]);
  b.clip('cock', [
    { node: arm.pivot, rotate: [[0, [0, 0, -0.35]], [1.2, [0, 0, 0]]] },
    { node: cw.pivot, rotate: [[0, [0, 0, 0.35]], [1.2, [0, 0, 0]]] },
  ]);
}

export const actions = [
  { id: 'fire', label: 'Fire', description: 'The counterweight falls, the long arm sweeps up and over, and the ball leaves the sling and flies away towards the right.', parts: ['part_throwing_arm', 'part_counterweight', 'part_projectile', 'part_sling'], durationSec: 2.6, loop: false, reversible: true },
  { id: 'cock', label: 'Cock the arm', description: 'The long arm is pulled back down and the counterweight is lifted, so the machine stores energy ready to fire.', parts: ['part_throwing_arm', 'part_counterweight', 'part_release_pin'], durationSec: 1.2, loop: false, reversible: true },
  { id: 'stored_energy', label: 'Stored energy', description: 'The counterweight glows to show the energy stored in its height, which is what the throw is paid for with.', parts: ['part_counterweight'], durationSec: 1.2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_counterweight' }] },
];
