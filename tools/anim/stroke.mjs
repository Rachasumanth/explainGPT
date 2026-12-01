import * as THREE from 'three';
import { worldPose } from './skeleton.mjs';

// The gesture peak: when the hands or head are furthest from where they started, measured relative to the chest.
export function strokeTime(tgtSkel, clip) {
  const names = ['hand_l', 'hand_r', 'head'];
  let first = null; let best = -1; let bestI = 0;
  const q = new THREE.Quaternion();
  for (let i = 0; i < clip.n; i++) {
    const locals = new Map();
    for (const [bone, arr] of clip.rot) locals.set(bone, { q: new THREE.Quaternion().fromArray(arr, i * 4) });
    locals.set('pelvis', { ...(locals.get('pelvis') ?? {}), t: new THREE.Vector3().fromArray(clip.pos, i * 3) });
    const w = worldPose(tgtSkel, locals);
    const chest = w.get('spine_05'); q.copy(chest.q).invert();
    const rel = names.map((n) => w.get(n).p.clone().sub(chest.p).applyQuaternion(q));
    if (!first) first = rel;
    const d = Math.max(...rel.map((p, k) => p.distanceTo(first[k])));
    if (d > best + 1e-4) { best = d; bestI = i; }
  }
  return Math.round((bestI / clip.fps) * 100) / 100;
}
