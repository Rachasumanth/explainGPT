import * as THREE from 'three';
import { mirrorName } from './bone-map.mjs';
import { sampleAnimation, worldPose } from './skeleton.mjs';

const inv = (q) => q.clone().invert();

// World-space retarget: the source bone's absolute orientation is carried over, offset by the constant difference
// between the source reference pose and the teacher's rest pose. This keeps arm directions right even though the
// two rigs have different local bone axes and the source arms start in a different pose.
export function prepareRetarget({ srcSkel, tgtSkel, srcRefLocals, map, between }) {
  const srcRef = worldPose(srcSkel, srcRefLocals);
  const tgtRest = worldPose(tgtSkel);
  const offsets = new Map();
  for (const [src, tgt] of Object.entries(map)) {
    if (!srcRef.has(src) || !tgtRest.has(tgt)) continue;
    offsets.set(src, inv(srcRef.get(src).q).multiply(tgtRest.get(tgt).q));
  }
  const srcPelvis = Object.keys(map).find((k) => map[k] === 'pelvis');
  const heightRatio = tgtRest.get('pelvis').p.y / srcRef.get(srcPelvis).p.y;
  return { srcSkel, tgtSkel, map, between, srcRef, tgtRest, offsets, srcPelvis, heightRatio };
}

// Reflect a world-space rotation across the character's YZ plane (left becomes right).
const reflect = (q) => new THREE.Quaternion(q.x, -q.y, -q.z, q.w);

// Turn a set of desired world rotations (Map target bone -> Quaternion) into local rotations for the whole teacher skeleton.
export function solveLocals(ctx, desired, pelvisDelta) {
  const { tgtSkel, between } = ctx;
  const world = new Map();
  const locals = new Map();
  for (const [name, a, b, k] of between) {
    if (desired.has(a) && desired.has(b)) desired.set(name, desired.get(a).clone().slerp(desired.get(b), k));
  }
  for (const bone of tgtSkel.order) {
    const parentQ = bone.parent ? world.get(bone.parent.name) : new THREE.Quaternion();
    let q; let t;
    if (desired.has(bone.name)) {
      q = inv(parentQ ?? new THREE.Quaternion()).multiply(desired.get(bone.name));
      locals.set(bone.name, { q });
    } else q = bone.rest.q;
    if (bone.name === 'pelvis' && pelvisDelta) {
      t = bone.rest.t.clone().add(pelvisDelta.clone().applyQuaternion(inv(parentQ ?? new THREE.Quaternion())));
      locals.set(bone.name, { ...(locals.get(bone.name) ?? { q }), t });
    }
    world.set(bone.name, (parentQ ?? new THREE.Quaternion()).clone().multiply(q));
  }
  return { locals, world };
}

// Desired world rotations (Map target bone -> Quaternion) of the teacher for a source animation at source time t.
export function desiredWorld(ctx, animation, t, mirror = false) {
  const sw = worldPose(ctx.srcSkel, sampleAnimation(animation, t));
  const desired = new Map();
  for (const [src, tgt] of Object.entries(ctx.map)) {
    if (!ctx.offsets.has(src)) continue;
    const wq = sw.get(src).q.clone().multiply(ctx.offsets.get(src));
    if (mirror) {
      const dW = wq.clone().multiply(inv(ctx.tgtRest.get(tgt).q));
      const mt = mirrorName(tgt);
      desired.set(mt, reflect(dW).multiply(ctx.tgtRest.get(mt)?.q ?? ctx.tgtRest.get(tgt).q));
    } else desired.set(tgt, wq);
  }
  return { desired, sw };
}

// Retarget one source animation window onto the teacher. Returns uniformly sampled local rotations per bone.
export function retargetClip(ctx, animation, { t0 = 0, t1, fps = 30, speed = 1, mirror = false, duration: forced, wrap = false, modify, relax = 0 }) {
  const span = t1 - t0;
  const duration = forced ?? span / speed;
  const n = Math.max(2, Math.round(duration * fps) + 1);
  const rot = new Map(); const pos = new Float32Array(n * 3);
  const names = new Set([...Object.values(ctx.map), ...ctx.between.map((b) => b[0])]);
  for (const nm of names) rot.set(nm, new Float32Array(n * 4));
  for (let i = 0; i < n; i++) {
    const tOut = Math.min(duration, i / fps);
    const { desired, sw } = desiredWorld(ctx, animation, t0 + (wrap ? (tOut * speed) % span : Math.min(tOut * speed, span)), mirror);
    if (relax) relaxArms(ctx, desired, relax);
    if (modify) modify(desired, { ctx, tOut, i, n });
    const dp = sw.get(ctx.srcPelvis).p.clone().sub(ctx.srcRef.get(ctx.srcPelvis).p).multiplyScalar(ctx.heightRatio);
    if (mirror) dp.x = -dp.x;
    const { locals: out } = solveLocals(ctx, desired, dp);
    for (const [nm, arr] of rot) {
      const q = out.get(nm)?.q ?? ctx.tgtSkel.bones.get(nm).rest.q;
      arr.set([q.x, q.y, q.z, q.w], i * 4);
    }
    const pt = out.get('pelvis')?.t ?? ctx.tgtSkel.bones.get('pelvis').rest.t;
    pos.set([pt.x, pt.y, pt.z], i * 3);
  }
  return { fps, n, duration, rot, pos };
}

// Bring the upper arms a little closer to the body, because both source rigs hold them further out than a teacher would.
export function relaxArms(ctx, desired, degrees) {
  for (const side of ['l', 'r']) {
    const name = `upperarm_${side}`;
    const q = desired.get(name);
    if (!q) continue;
    const out = Math.sign(ctx.tgtRest.get(`hand_${side}`).p.x) || 1;
    desired.set(name, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), out * -degrees * (Math.PI / 180)).multiply(q));
  }
}

// Cross-fade the tail of a clip into its first frame so it can loop without a pop.
export function closeLoop(clip, fraction = 0.25) {
  const k = Math.max(1, Math.round(clip.n * fraction));
  const a = new THREE.Quaternion(); const b = new THREE.Quaternion();
  for (const arr of clip.rot.values()) {
    b.fromArray(arr, 0);
    for (let j = 0; j < k; j++) {
      const i = clip.n - k + j; const w = (j + 1) / k;
      a.fromArray(arr, i * 4).slerp(b, w * w * (3 - 2 * w)).toArray(arr, i * 4);
    }
  }
  const p0 = clip.pos.slice(0, 3);
  for (let j = 0; j < k; j++) {
    const i = clip.n - k + j; const w = (j + 1) / k; const s = w * w * (3 - 2 * w);
    for (let c = 0; c < 3; c++) clip.pos[i * 3 + c] += (p0[c] - clip.pos[i * 3 + c]) * s;
  }
  return clip;
}

// Drop keyframes that linear interpolation reproduces within a tolerance. Keeps the first and last key.
export function simplifyTrack(times, values, stride, tol, angular) {
  const keep = [0];
  const n = times.length;
  const q0 = new THREE.Quaternion(); const q1 = new THREE.Quaternion(); const q = new THREE.Quaternion();
  let anchor = 0;
  for (let i = 2; i < n; i++) {
    let ok = true;
    for (let j = anchor + 1; j < i && ok; j++) {
      const k = (times[j] - times[anchor]) / (times[i] - times[anchor]);
      if (angular) {
        q0.fromArray(values, anchor * 4); q1.fromArray(values, i * 4); q.copy(q0).slerp(q1, k);
        if (q.angleTo(new THREE.Quaternion().fromArray(values, j * 4)) > tol) ok = false;
      } else {
        for (let c = 0; c < stride; c++) { const v = values[anchor * stride + c] + (values[i * stride + c] - values[anchor * stride + c]) * k; if (Math.abs(v - values[j * stride + c]) > tol) ok = false; }
      }
    }
    if (!ok) { keep.push(i - 1); anchor = i - 1; }
  }
  keep.push(n - 1);
  const outT = new Float32Array(keep.length); const outV = new Float32Array(keep.length * stride);
  keep.forEach((src, i) => { outT[i] = times[src]; for (let c = 0; c < stride; c++) outV[i * stride + c] = values[src * stride + c]; });
  return { times: outT, values: outV };
}
