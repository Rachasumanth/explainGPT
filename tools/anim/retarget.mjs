import * as THREE from 'three';
import { mirrorName } from './bone-map.mjs';
import { sampleAnimation, worldPose } from './skeleton.mjs';

const inv = (q) => q.clone().invert();
const DEG = Math.PI / 180;

// Canonical pose directions in the character frame (+X is the character's left, +Y up, +Z forward), parent to child.
// Arms point sideways and legs straight down, which is how both the packs and the teacher can be brought to the same pose
// regardless of the pose their own rest frame happens to hold (the teacher rests in an A-pose, the packs in a T-pose).
const SPINE_CHAIN = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05', 'neck_01', 'neck_02', 'head'];
const UP = [0, 1, 0]; const DOWN = [0, -1, 0];
const CANON_DIRS = { upperarm: (s) => [s, 0, 0], lowerarm: (s) => [s, 0, 0], thigh: () => DOWN, calf: () => DOWN };

// Rotation taking the character axes to the skeleton's world axes, from where the hips and the head are.
export function characterFrame(posOf) {
  const l = posOf('thigh_l'); const r = posOf('thigh_r'); const pelvis = posOf('pelvis'); const head = posOf('head') ?? posOf('neck_01');
  if (!l || !r || !pelvis || !head) return new THREE.Quaternion();
  const x = l.clone().sub(r).normalize();
  const up = head.clone().sub(pelvis);
  const y = up.sub(x.clone().multiplyScalar(up.dot(x))).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

// World rotations of every mapped bone in the canonical pose. A bone with a mapped child is turned (shortest way, so its
// roll from the rest pose stays) until it points along its canonical direction. Hands, fingers, feet and the head have no
// direction that means the same on both rigs, so they keep their rest orientation relative to the nearest turned ancestor.
// Feet are in that group on purpose: the line from ankle to toe is not level on a flat foot, and it differs per rig.
export function canonicalPose(skel, rest, frame, toTgt) {
  const mapped = new Set(Object.keys(toTgt));
  const byTgt = new Map(Object.entries(toTgt).map(([s, t]) => [t, s]));
  const canon = new Map();
  const childOf = (tgt) => {
    const base = tgt.replace(/_[lr]$/, '');
    const side = tgt.endsWith('_l') ? 'l' : tgt.endsWith('_r') ? 'r' : '';
    const next = { upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' }[base];
    if (next) return byTgt.get(`${next}_${side}`);
    const i = SPINE_CHAIN.indexOf(tgt);
    if (i < 0 || tgt === 'head') return undefined;
    // Skip children that sit exactly at the bone's own origin (CMU's root and its lower back), they give no direction.
    for (const c of SPINE_CHAIN.slice(i + 1)) if (byTgt.has(c) && rest.has(byTgt.get(c)) && rest.get(byTgt.get(c)).p.distanceTo(rest.get(byTgt.get(tgt)).p) > 1e-3) return byTgt.get(c);
    return undefined;
  };
  for (const bone of skel.order) {
    if (!mapped.has(bone.name) || !rest.has(bone.name)) continue;
    const tgt = toTgt[bone.name];
    const base = tgt.replace(/_[lr]$/, '');
    const side = tgt.endsWith('_l') ? 1 : -1;
    const child = childOf(tgt);
    const want = SPINE_CHAIN.includes(tgt) ? UP : CANON_DIRS[base]?.(side);
    const me = rest.get(bone.name);
    if (child && want && rest.has(child)) {
      const now = rest.get(child).p.clone().sub(me.p).normalize();
      const goal = new THREE.Vector3(...want).applyQuaternion(frame);
      canon.set(bone.name, new THREE.Quaternion().setFromUnitVectors(now, goal).multiply(me.q));
      continue;
    }
    // The sole decides how a foot is turned, not the ankle to toe line, so a flat foot in the rest pose stays flat.
    if (base === 'foot' || base === 'ball') { canon.set(bone.name, me.q.clone()); continue; }
    let anc = bone.parent;
    while (anc && !canon.has(anc.name)) anc = anc.parent;
    canon.set(bone.name, anc ? canon.get(anc.name).clone().multiply(inv(rest.get(anc.name).q)).multiply(me.q) : me.q.clone());
  }
  return canon;
}

// World-space retarget. Both skeletons are first put in the same canonical pose (see canonicalPose). A bone's offset is the
// difference between the two canonical rotations, so it depends on the rigs only and never on a frame of any animation.
// `restPelvis` overrides the source pelvis position that pelvis movement is measured from (for sources whose rest pose is
// not a standing pose).
export function prepareRetarget({ srcSkel, tgtSkel, map, between, restPelvis, mocap = false }) {
  const srcRest = worldPose(srcSkel);
  const tgtRest = worldPose(tgtSkel);
  const srcByTgt = Object.fromEntries(Object.entries(map).map(([s, t]) => [t, s]));
  const srcFrame = characterFrame((n) => srcRest.get(srcByTgt[n])?.p);
  const tgtFrame = characterFrame((n) => tgtRest.get(n)?.p);
  // H turns the source's world into the teacher's world, so rigs that face another way (or lie in another axis) line up.
  const H = tgtFrame.clone().multiply(inv(srcFrame));
  const srcCanon = canonicalPose(srcSkel, srcRest, srcFrame, map);
  const tgtCanon = canonicalPose(tgtSkel, tgtRest, tgtFrame, Object.fromEntries(Object.values(map).map((t) => [t, t])));
  const offsets = new Map();
  for (const [src, tgt] of Object.entries(map)) {
    if (!srcCanon.has(src) || !tgtCanon.has(tgt)) continue;
    offsets.set(src, inv(H.clone().multiply(srcCanon.get(src))).multiply(tgtCanon.get(tgt)));
  }
  const srcPelvis = Object.keys(map).find((k) => map[k] === 'pelvis');
  const pelvisRest = restPelvis ?? srcRest.get(srcPelvis).p;
  const heightRatio = tgtRest.get('pelvis').p.y / pelvisRest.clone().applyQuaternion(H).y;
  // Height of the hips above the lowest foot joint while standing, on both rigs, used to keep mocap feet on the floor.
  const footY = (rest, names) => Math.min(...names.map((n) => rest.get(n)?.p.y ?? Infinity));
  const srcFeet = ['foot_l', 'foot_r', 'ball_l', 'ball_r'].map((n) => srcByTgt[n]).filter(Boolean);
  const srcStand = pelvisRest.y - footY(srcRest, srcFeet);
  const tgtStand = tgtRest.get('pelvis').p.y - footY(tgtRest, ['foot_l', 'foot_r', 'ball_l', 'ball_r']);
  return { srcSkel, tgtSkel, map, between, srcRest, tgtRest, srcCanon, tgtCanon, H, offsets, srcPelvis, pelvisRest, heightRatio, mocap, srcFeet, srcStand, standRatio: tgtStand / srcStand };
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
export function desiredWorld(ctx, animation, t, mirror = false, pre = null) {
  const sw = worldPose(ctx.srcSkel, sampleAnimation(animation, t));
  const desired = new Map();
  for (const [src, tgt] of Object.entries(ctx.map)) {
    if (!ctx.offsets.has(src)) continue;
    const wq = ctx.H.clone().multiply(sw.get(src).q).multiply(ctx.offsets.get(src));
    if (pre) wq.premultiply(pre);
    if (mirror) {
      const dW = wq.clone().multiply(inv(ctx.tgtCanon.get(tgt)));
      const mt = mirrorName(tgt);
      desired.set(mt, reflect(dW).multiply(ctx.tgtCanon.get(mt) ?? ctx.tgtCanon.get(tgt)));
    } else desired.set(tgt, wq);
  }
  return { desired, sw };
}

// Where the source character faces at time t, as a turn about the vertical axis that brings it to face +Z.
function headingFix(ctx, sw) {
  const byTgt = Object.fromEntries(Object.entries(ctx.map).map(([s, t]) => [t, s]));
  const frame = characterFrame((n) => sw.get(byTgt[n])?.p);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(ctx.H.clone().multiply(frame));
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(fwd.x, fwd.z));
}

// Floor level of a mocap clip: a low percentile of the lowest foot joint, so a jump or a roll does not move the floor.
function floorLevel(ctx, animation, times) {
  const lows = times.map((t) => {
    const sw = worldPose(ctx.srcSkel, sampleAnimation(animation, t));
    return Math.min(...ctx.srcFeet.map((n) => sw.get(n).p.y));
  }).sort((a, b) => a - b);
  return lows[Math.floor(lows.length * 0.05)];
}

// Retarget one source animation window onto the teacher. Returns uniformly sampled local rotations per bone.
// Mocap sources (ctx.mocap) are brought to face +Z at the start of the window, played in place, and kept on the floor.
// `travel` keeps their horizontal movement of the pelvis (used by none of the clips today).
export function retargetClip(ctx, animation, { t0 = 0, t1, fps = 30, speed = 1, mirror = false, duration: forced, wrap = false, modify, carriage = !ctx.mocap, neutralLegs = false, travel = false }) {
  const span = t1 - t0;
  const duration = forced ?? span / speed;
  const n = Math.max(2, Math.round(duration * fps) + 1);
  const rot = new Map(); const pos = new Float32Array(n * 3);
  const names = new Set([...Object.values(ctx.map), ...ctx.between.map((b) => b[0])]);
  for (const nm of names) rot.set(nm, new Float32Array(n * 4));
  const srcTime = (tOut) => t0 + (wrap ? (tOut * speed) % span : Math.min(tOut * speed, span));
  let heading = new THREE.Quaternion(); let floor = 0;
  if (ctx.mocap) {
    heading = headingFix(ctx, worldPose(ctx.srcSkel, sampleAnimation(animation, t0)));
    floor = floorLevel(ctx, animation, Array.from({ length: Math.max(8, Math.round(span * 10)) }, (_, i) => t0 + (span * i) / Math.max(7, Math.round(span * 10) - 1)));
  }
  for (let i = 0; i < n; i++) {
    const tOut = Math.min(duration, i / fps);
    const { desired, sw } = desiredWorld(ctx, animation, srcTime(tOut), mirror, ctx.mocap ? heading : null);
    if (carriage) carryArms(ctx, desired);
    if (neutralLegs) plantLegs(ctx, desired);
    if (modify) modify(desired, { ctx, tOut, i, n });
    const src = sw.get(ctx.srcPelvis).p;
    let dp;
    if (ctx.mocap) {
      // Height above the floor relative to standing height, scaled to the teacher. Horizontal drift is dropped unless asked for.
      dp = new THREE.Vector3(travel ? src.x - ctx.pelvisRest.x : 0, ((src.y - floor) - ctx.srcStand) * ctx.standRatio, travel ? src.z - ctx.pelvisRest.z : 0);
      if (travel) dp.applyQuaternion(heading);
    } else dp = src.clone().sub(ctx.pelvisRest).applyQuaternion(ctx.H).multiplyScalar(ctx.heightRatio);
    if (neutralLegs) dp.set(0, 0, 0);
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

// Game rigs idle with the arms 25 to 45 degrees away from the body (room for armour and weapons), which looks like an A-pose
// on a slim character. Arms that are close to the body are pulled in further, arms that are raised for a gesture stay where they are:
// the angle from straight down is scaled by 0.35 below 45 degrees and the scale returns to 1 at 95 degrees. The whole arm
// turns rigidly about the shoulder, so the elbow bend and hand pose of the source are kept.
export function carriedAngle(deg) {
  const k = Math.min(1, Math.max(0, (deg - 45) / 50));
  return deg * (0.35 + 0.65 * k * k * (3 - 2 * k));
}

export function carryArms(ctx, desired) {
  const down = new THREE.Vector3(0, -1, 0);
  for (const side of ['l', 'r']) {
    const top = `upperarm_${side}`; const elbow = `lowerarm_${side}`;
    const q = desired.get(top);
    if (!q || !ctx.tgtRest.has(elbow)) continue;
    const local = ctx.tgtRest.get(elbow).p.clone().sub(ctx.tgtRest.get(top).p).applyQuaternion(inv(ctx.tgtRest.get(top).q)).normalize();
    const dir = local.applyQuaternion(q);
    const angle = dir.angleTo(down);
    if (angle < 1e-4) continue;
    const goal = carriedAngle(angle * (180 / Math.PI)) * DEG;
    // Slide the direction along the great circle towards straight down.
    const axis = new THREE.Vector3().crossVectors(dir, down).normalize();
    const turn = new THREE.Quaternion().setFromAxisAngle(axis, angle - goal);
    const moved = [];
    const collect = (bone) => { for (const c of bone.children) { moved.push(c.name); collect(c); } };
    collect(ctx.tgtSkel.bones.get(top));
    desired.set(top, turn.clone().multiply(q));
    for (const n of moved) if (desired.has(n)) desired.set(n, turn.clone().multiply(desired.get(n)));
  }
}

// Standing clips from the packs often stand with one foot well ahead of the other (the UAL idle has 40 cm between the feet),
// which reads as a frozen stride on a teacher. For those clips the legs go back to the teacher's own standing pose and the
// pelvis stays over the feet. Hips and spine keep the source motion, so weight shifts and breathing remain.
export function plantLegs(ctx, desired) {
  for (const side of ['l', 'r']) for (const base of ['thigh', 'calf', 'foot', 'ball']) {
    const n = `${base}_${side}`;
    if (desired.has(n)) desired.set(n, ctx.tgtRest.get(n).q.clone());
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
