// Gestures the open packs do not contain (pointing, spreading arms, palms down, hand to chin ...).
// A gesture is a list of keyframes giving arm directions in the character's own frame, applied on top of a retargeted
// idle or walk, so legs, spine and breathing still come from motion capture.
import * as THREE from 'three';
import { retargetClip, closeLoop, desiredWorld, carryArms, plantLegs } from './retarget.mjs';
import { clipDuration } from './skeleton.mjs';
import { poseFingers } from './fingers.mjs';
import { armSwing } from './arm-swing.mjs';

const V = (a) => new THREE.Vector3(...a).normalize();
const ease = (x) => x * x * (3 - 2 * x);
const DEG = Math.PI / 180;

// Direction in the character frame: out = away from the body on that arm's side, up, fwd = towards the students.
const dir = ({ out = 0, up = 0, fwd = 0 }, side) => V([out * side, up, fwd]);

function sampleKeys(keys, t, pick) {
  if (!keys.length) return null;
  if (t <= keys[0].t) return pick(keys[0], keys[0], 0);
  for (let i = 0; i < keys.length - 1; i++) {
    if (t <= keys[i + 1].t) { const k = (t - keys[i].t) / (keys[i + 1].t - keys[i].t || 1); return pick(keys[i], keys[i + 1], ease(Math.min(1, Math.max(0, k)))); }
  }
  return pick(keys[keys.length - 1], keys[keys.length - 1], 0);
}

// Per arm keys: [{ t, up: {out,up,fwd}, lo: {out,up,fwd}, roll (deg), w (0..1) }]. A missing arm in a key means weight 0.
function armTrack(spec, armKey) {
  const keys = []; let last = null;
  for (const k of spec.keys) {
    const a = k[armKey];
    if (a) { last = { t: k.t, w: a.w ?? 1, up: a.up, lo: a.lo, roll: a.roll ?? 0, fingers: a.fingers ?? 'relaxed' }; keys.push(last); }
    else if (last) keys.push({ ...last, t: k.t, w: 0 });
    else keys.push({ t: k.t, w: 0, up: { up: -1 }, lo: { up: -1 }, roll: 0, fingers: 'relaxed' });
  }
  return keys;
}

const lerpDir = (a, b, k, side) => dir(a, side).lerp(dir(b, side), k).normalize();

export async function authorClip(spec, env) {
  const { tgtSkel, ctxs, getDoc, SOURCES } = env;
  const base = spec.base ?? { pack: 'ual1', src: 'Idle_Loop' };
  const src = SOURCES[base.pack];
  const ctx = ctxs[src.rig];
  const anim = (await getDoc(base.pack)).getRoot().listAnimations().find((a) => a.getName() === base.src);
  if (!anim) throw new Error(`${spec.name}: base clip ${base.src} missing`);
  const rest = ctx.tgtRest;
  const mirror = !!spec.mirror;
  const sideOf = (s) => Math.sign(rest.get(`hand_${s}`).p.x) || 1;
  const tracks = {};
  for (const s of ['l', 'r']) {
    // Mirroring a gesture means the other arm plays it.
    const keyArm = mirror ? (s === 'l' ? 'r' : 'l') : s;
    tracks[s] = armTrack(spec, keyArm.toUpperCase());
  }
  const bones = (s) => ({ up: `upperarm_${s}`, lo: `lowerarm_${s}`, hand: `hand_${s}`, clav: `clavicle_${s}` });
  const dRest = (a, b) => rest.get(b).p.clone().sub(rest.get(a).p).normalize();

  let blendCtx = null; let blendAnim = null;
  if (spec.blendTo) {
    const bs = SOURCES[spec.blendTo.pack];
    blendCtx = ctxs[bs.rig];
    blendAnim = (await getDoc(spec.blendTo.pack)).getRoot().listAnimations().find((a) => a.getName() === spec.blendTo.src);
  }
  const blendDur = blendAnim ? clipDuration(blendAnim) : 1;

  const swing = spec.swing ? armSwing(ctx, spec.swing) : null;
  const modify = (desired, { tOut }) => {
    if (blendAnim) {
      const k = Math.min(1, Math.max(0, (tOut - spec.blendTo.from) / (spec.blendTo.to - spec.blendTo.from)));
      if (k > 0) {
        const other = desiredWorld(blendCtx, blendAnim, tOut % blendDur).desired;
        carryArms(blendCtx, other); plantLegs(blendCtx, other);
        for (const [name, q] of other) if (desired.has(name)) desired.set(name, desired.get(name).clone().slerp(q, ease(k)));
      }
    }
    swing?.(desired);
    // The spine bones the source rig drives itself (the rest are interpolated later), the upper ones carry body turn and lean.
    const chest = ['spine_02', 'spine_03', 'spine_04', 'spine_05'].filter((n) => desired.has(n));
    const chestBase = desired.get('spine_05');
    const chestDelta = chestBase.clone().multiply(ctx.tgtCanon.get('spine_05').clone().invert());
    for (const s of ['l', 'r']) {
      const b = bones(s); const side = sideOf(s);
      const kk = sampleKeys(tracks[s], tOut, (a, c, k) => ({ w: a.w + (c.w - a.w) * k, u: lerpDir(a.up, c.up, k, side), l: lerpDir(a.lo, c.lo, k, side), roll: a.roll + (c.roll - a.roll) * k, f: k < 0.5 ? a.fingers : c.fingers }));
      if (kk && kk.w > 0.001) {
        const uDir = kk.u.clone().applyQuaternion(chestDelta); const lDir = kk.l.clone().applyQuaternion(chestDelta);
        const wUp = new THREE.Quaternion().setFromUnitVectors(dRest(b.up, b.lo), uDir).multiply(rest.get(b.up).q);
        const wLo = new THREE.Quaternion().setFromUnitVectors(dRest(b.lo, b.hand), lDir).multiply(rest.get(b.lo).q);
        const wHand = wLo.clone().multiply(rest.get(b.lo).q.clone().invert()).multiply(rest.get(b.hand).q);
        const roll = new THREE.Quaternion().setFromAxisAngle(lDir, kk.roll * DEG * side);
        wHand.premultiply(roll);
        desired.set(b.up, desired.get(b.up).clone().slerp(wUp, kk.w));
        desired.set(b.lo, desired.get(b.lo).clone().slerp(wLo, kk.w));
        desired.set(b.hand, desired.get(b.hand).clone().slerp(wHand, kk.w));
        poseFingers(desired, rest, s, kk.f, kk.w, wHand);
      }
    }
    // Head and shoulders: euler angles in the character frame, applied on top of whatever the base clip does.
    const hk = sampleKeys(spec.keys.map((k) => ({ t: k.t, ...(k.head ?? {}) })), tOut, (a, c, k) => ({ pitch: (a.pitch ?? 0) + ((c.pitch ?? 0) - (a.pitch ?? 0)) * k, yaw: (a.yaw ?? 0) + ((c.yaw ?? 0) - (a.yaw ?? 0)) * k, roll: (a.roll ?? 0) + ((c.roll ?? 0) - (a.roll ?? 0)) * k }));
    if (hk && (hk.pitch || hk.yaw || hk.roll)) {
      const m = mirror ? -1 : 1;
      const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(hk.pitch * DEG, hk.yaw * DEG * m, hk.roll * DEG * m, 'YXZ'));
      desired.set('head', e.multiply(desired.get('head')));
    }
    // Hip isolation for dancing: the pelvis tilts (roll, about the forward axis) and turns (yaw) while the legs and the spine keep their
    // world orientation, so the feet stay planted and the hips swing under a steady chest.
    const hp = sampleKeys(spec.keys.map((k) => ({ t: k.t, roll: k.hips?.roll ?? 0, yaw: k.hips?.yaw ?? 0 })), tOut, (a, c, k) => ({ roll: a.roll + (c.roll - a.roll) * k, yaw: a.yaw + (c.yaw - a.yaw) * k }));
    if (hp && (hp.roll || hp.yaw) && desired.has('pelvis')) {
      const m = mirror ? -1 : 1;
      const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hp.yaw * DEG * m, hp.roll * DEG * m, 'YXZ'));
      desired.set('pelvis', e.multiply(desired.get('pelvis')));
    }
    const by = sampleKeys(spec.keys.map((k) => ({ t: k.t, yaw: k.body?.yaw ?? 0 })), tOut, (a, c, k) => a.yaw + (c.yaw - a.yaw) * k);
    if (by) for (const n of chest) desired.set(n, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (by / chest.length) * DEG * (mirror ? -1 : 1)).multiply(desired.get(n)));
    const sh = sampleKeys(spec.keys.map((k) => ({ t: k.t, shrug: k.shrug ?? 0 })), tOut, (a, c, k) => a.shrug + (c.shrug - a.shrug) * k);
    if (sh > 0.001) for (const s of ['l', 'r']) { const c = `clavicle_${s}`; desired.set(c, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -sideOf(s) * sh * 10 * DEG).multiply(desired.get(c))); }
    if (spec.legs) {
      // Leg keys are { hip, knee } in degrees: the thigh swings forward about the left-right axis and the knee bends back.
      for (const s of ['l', 'r']) {
        const keyed = spec.legs.map((k) => ({ t: k.t, ...((mirror ? (s === 'l' ? k.R : k.L) : (s === 'l' ? k.L : k.R)) ?? { hip: 0, knee: 0 }) }));
        const lk = sampleKeys(keyed, tOut, (a, c, k) => ({ hip: (a.hip ?? 0) + ((c.hip ?? 0) - (a.hip ?? 0)) * k, knee: (a.knee ?? 0) + ((c.knee ?? 0) - (a.knee ?? 0)) * k }));
        if (!lk || (Math.abs(lk.hip) < 0.01 && Math.abs(lk.knee) < 0.01)) continue;
        const thigh = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -lk.hip * DEG);
        const shin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (-lk.hip + lk.knee) * DEG);
        desired.set(`thigh_${s}`, thigh.multiply(desired.get(`thigh_${s}`)));
        for (const n of [`calf_${s}`, `foot_${s}`, `ball_${s}`]) if (desired.has(n)) desired.set(n, shin.clone().multiply(desired.get(n)));
      }
    }
    if (spec.lean) { const l = (spec.lean * DEG) / chest.length * 2; for (const n of chest) desired.set(n, new THREE.Quaternion().setFromEuler(new THREE.Euler(l, 0, 0)).multiply(desired.get(n))); }
  };

  const clip = retargetClip(ctx, anim, { t0: 0, t1: clipDuration(anim), duration: spec.duration, wrap: true, speed: base.speed ?? 1, modify, neutralLegs: spec.neutralLegs ?? !/walk/i.test(base.src), fps: 30 });
  if (spec.loop) closeLoop(clip);
  return { clip, source: `authored for explainGPT on top of ${src.label} "${base.src}"${mirror ? ', mirrored' : ''}` };
}
