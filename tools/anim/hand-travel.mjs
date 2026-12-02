import * as THREE from 'three';
import { clipDuration, sampleAnimation, worldPose } from './skeleton.mjs';

const HANDS = ['hand_l', 'hand_r'];

// How far a hand moves over a clip, in metres: the largest distance between any two of `samples` evenly spaced poses, taken for
// each hand in the world frame (root motion is removed from the clips, so this is what a viewer sees from a fixed camera),
// then the larger of the two hands. A loop is sampled without its last frame, which equals the first.
// `localsAt(t)` returns Map bone -> { q?, t? } like sampleAnimation does.
export function handTravel(skel, duration, localsAt, { samples = 12 } = {}) {
  const pts = HANDS.map(() => []);
  for (let i = 0; i < samples; i++) {
    const w = worldPose(skel, localsAt((duration * i) / samples));
    HANDS.forEach((h, k) => pts[k].push(w.get(h).p.clone()));
  }
  let max = 0;
  for (const list of pts) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) max = Math.max(max, list[a].distanceTo(list[b]));
  return max;
}

// A clip as the retargeter builds it ({ rot: Map bone -> Float32Array, pos, n, fps, duration }).
export function builtClipTravel(skel, clip, opts) {
  const at = (t) => {
    const i = Math.min(clip.n - 1, Math.round(t * clip.fps));
    const locals = new Map();
    for (const [bone, arr] of clip.rot) locals.set(bone, { q: new THREE.Quaternion().fromArray(arr, i * 4) });
    locals.set('pelvis', { ...locals.get('pelvis'), t: new THREE.Vector3().fromArray(clip.pos, i * 3) });
    return locals;
  };
  return handTravel(skel, clip.duration, at, opts);
}

// An animation read from a pack glb.
export function packClipTravel(skel, animation, opts) {
  return handTravel(skel, clipDuration(animation), (t) => sampleAnimation(animation, t), opts);
}
