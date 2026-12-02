import * as THREE from 'three';

const DEG = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);

// `carryArms` pulls every arm that is near the body in towards it, which flattens the arm swing of a walk to a few centimetres.
// This puts it back: each arm swings about the shoulder in step with the opposite leg (taken from the thigh the clip already has,
// so the phase is right for any walk, forwards or backwards), and the elbow bends a little more as the arm comes forward.
// `straighten` opens the elbow part of the way towards a straight arm: the formal walk holds the forearms folded across the belly.
// `gain` is degrees of arm swing per degree of thigh swing, `elbow` the extra bend in degrees at full forward swing.
export function armSwing(ctx, { gain = 0.7, elbow = 25, limit = 35, straighten = 0.75 } = {}) {
  const rest = ctx.tgtRest;
  const dirOf = (desired, bone, child) => {
    const local = rest.get(child).p.clone().sub(rest.get(bone).p).applyQuaternion(rest.get(bone).q.clone().invert()).normalize();
    return local.applyQuaternion(desired.get(bone));
  };
  const turn = (desired, names, angle) => {
    const q = new THREE.Quaternion().setFromAxisAngle(X, angle);
    for (const n of names) if (desired.has(n)) desired.set(n, q.clone().multiply(desired.get(n)));
  };
  const chain = (top) => {
    const out = []; const walk = (name) => { out.push(name); for (const c of ctx.tgtSkel.bones.get(name).children) walk(c.name); };
    walk(top); return out;
  };
  const arms = Object.fromEntries(['l', 'r'].map((s) => [s, { upper: chain(`upperarm_${s}`), lower: chain(`lowerarm_${s}`) }]));
  return (desired) => {
    for (const s of ['l', 'r']) {
      const o = s === 'l' ? 'r' : 'l';
      const leg = dirOf(desired, `thigh_${o}`, `calf_${o}`);
      // Angle of the opposite thigh from straight down, positive when the knee is in front.
      const fwd = Math.atan2(leg.z, -leg.y) / DEG;
      const swing = Math.max(-limit, Math.min(limit, fwd * gain));
      if (straighten > 0) {
        const u = dirOf(desired, `upperarm_${s}`, `lowerarm_${s}`);
        const l = dirOf(desired, `lowerarm_${s}`, `hand_${s}`);
        const q = new THREE.Quaternion().setFromUnitVectors(l, l.clone().lerp(u, straighten).normalize());
        for (const n of arms[s].lower) if (desired.has(n)) desired.set(n, q.clone().multiply(desired.get(n)));
      }
      // Rotating about +X by a negative angle moves a hanging arm forward.
      turn(desired, arms[s].upper, -swing * DEG);
      turn(desired, arms[s].lower, -Math.max(0, swing / limit) * elbow * DEG);
    }
  };
}
