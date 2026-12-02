import { Vector3, type Object3D } from 'three';

const DEG = 180 / Math.PI;
const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const;
type Side = 'l' | 'r';

export interface PoseMetrics {
  /** Angle between each upper arm and the torso's down direction, in degrees. 0 is hanging straight. */
  upperArmDeg: Record<Side, number>;
  /** Mean bend at the middle knuckle of the four fingers, in degrees. 0 is a straight finger, a bind-pose hand is near 20, a fist near 100. */
  fingerCurlDeg: Record<Side, number>;
  /** Smallest single finger bend of the hand. Under a few degrees the hand reads as a flat paddle. */
  minFingerCurlDeg: Record<Side, number>;
}

const a = new Vector3();
const b = new Vector3();
const c = new Vector3();

function pos(root: Object3D, name: string, out: Vector3): Vector3 | null {
  const o = root.getObjectByName(name);
  return o ? o.getWorldPosition(out) : null;
}

function angle(u: Vector3, v: Vector3): number {
  return Math.acos(Math.max(-1, Math.min(1, u.dot(v) / (u.length() * v.length() || 1)))) * DEG;
}

/** Pose numbers of the teacher's arms and hands in world space, for headless checks and tests. Call after the skeleton is updated. */
export function measurePose(root: Object3D): PoseMetrics {
  root.updateWorldMatrix(true, true);
  const out: PoseMetrics = { upperArmDeg: { l: 0, r: 0 }, fingerCurlDeg: { l: 0, r: 0 }, minFingerCurlDeg: { l: 0, r: 0 } };
  const top = pos(root, 'spine_05', new Vector3());
  const hips = pos(root, 'pelvis', new Vector3());
  const down = top && hips ? hips.clone().sub(top) : new Vector3(0, -1, 0);
  for (const side of ['l', 'r'] as const) {
    const shoulder = pos(root, `upperarm_${side}`, a);
    const elbow = pos(root, `lowerarm_${side}`, b);
    if (shoulder && elbow) out.upperArmDeg[side] = angle(elbow.clone().sub(shoulder), down);
    const curls: number[] = [];
    for (const f of FINGERS) {
      const p1 = pos(root, `${f}_01_${side}`, a);
      const p2 = pos(root, `${f}_02_${side}`, b);
      const p3 = pos(root, `${f}_03_${side}`, c);
      if (!p1 || !p2 || !p3) continue;
      curls.push(angle(p2.clone().sub(p1), p3.clone().sub(p2)));
    }
    if (curls.length) {
      out.fingerCurlDeg[side] = curls.reduce((s, v) => s + v, 0) / curls.length;
      out.minFingerCurlDeg[side] = Math.min(...curls);
    }
  }
  return out;
}
