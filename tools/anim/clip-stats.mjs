import * as THREE from 'three';
import { worldPose } from './skeleton.mjs';

const DOWN = new THREE.Vector3(0, -1, 0);

// Posture facts about a built clip, measured on the teacher skeleton, 10 samples per second.
// upright: the whole clip stays standing (pelvis near standing height, head well above it).
// armsDown: the upper arms never leave 30 degrees of hanging.
// travel: how far the pelvis ends up from where it started, in metres (root motion is removed, so this is the in-place sway).
export function clipStats(tgtSkel, clip) {
  const rest = worldPose(tgtSkel);
  const restPelvis = rest.get('pelvis').p.y;
  const step = Math.max(1, Math.round(clip.fps / 10));
  let minPelvis = Infinity; let minHead = Infinity; let maxArm = 0;
  for (let i = 0; i < clip.n; i += step) {
    const locals = new Map();
    for (const [bone, arr] of clip.rot) locals.set(bone, { q: new THREE.Quaternion().fromArray(arr, i * 4) });
    locals.set('pelvis', { ...locals.get('pelvis'), t: new THREE.Vector3().fromArray(clip.pos, i * 3) });
    const w = worldPose(tgtSkel, locals);
    const pelvis = w.get('pelvis').p;
    minPelvis = Math.min(minPelvis, pelvis.y);
    minHead = Math.min(minHead, w.get('head').p.y - pelvis.y);
    for (const s of ['l', 'r']) maxArm = Math.max(maxArm, w.get(`lowerarm_${s}`).p.clone().sub(w.get(`upperarm_${s}`).p).normalize().angleTo(DOWN));
  }
  const r = (v) => Math.round(v * 100) / 100;
  return {
    upright: minPelvis > 0.78 * restPelvis && minHead > 0.45,
    armsDown: maxArm < (30 * Math.PI) / 180,
    minPelvis: r(minPelvis),
  };
}
