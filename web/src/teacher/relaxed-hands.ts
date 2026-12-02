import { Quaternion, Vector3, type Object3D } from 'three';

const DEG = Math.PI / 180;
const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const;
const SIDES = ['l', 'r'] as const;

/** Bend at the middle knuckle (finger_02), in degrees. Flat bind-pose hands sit near 20, a closed fist near 100. */
export const MIN_BEND_DEG = 32;
export const MAX_BEND_DEG = 70;
/** The last joint follows the middle one by this share, so the finger curls as one. */
const TIP_SHARE = 0.6;

const AXIS = new Vector3(0, 0, 1);
const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const spin = new Quaternion();

interface Finger {
  mid: Object3D;
  tip: Object3D;
  base: Object3D;
}

function bendDeg(f: Finger): number {
  f.base.getWorldPosition(a);
  f.mid.getWorldPosition(b);
  f.tip.getWorldPosition(c);
  b.sub(a);
  c.sub(f.mid.getWorldPosition(a));
  return Math.acos(Math.max(-1, Math.min(1, b.dot(c) / (b.length() * c.length() || 1)))) / DEG;
}

function turn(f: Finger, deg: number, sign: number) {
  spin.setFromAxisAngle(AXIS, deg * DEG * sign);
  f.mid.quaternion.multiply(spin);
  spin.setFromAxisAngle(AXIS, deg * TIP_SHARE * DEG * sign);
  f.tip.quaternion.multiply(spin);
  f.mid.updateMatrixWorld(true);
}

/**
 * Keeps the fingers in a loosely curled range after the body clips ran. The clips either hold a closed fist (the pack
 * idles) or leave the model's flat bind-pose hand (authored gestures), neither reads as relaxed. Only the bend of each
 * finger is corrected, the hand and arm keep the clip's motion.
 */
export function createRelaxedHands(root: Object3D) {
  const hands = SIDES.map((side) => {
    const hand = root.getObjectByName(`hand_${side}`);
    const fingers: Finger[] = [];
    for (const name of FINGERS) {
      const base = root.getObjectByName(`${name}_01_${side}`);
      const mid = root.getObjectByName(`${name}_02_${side}`);
      const tip = root.getObjectByName(`${name}_03_${side}`);
      if (base && mid && tip) fingers.push({ base, mid, tip });
    }
    return { side, hand, fingers, sign: 0 };
  }).filter((h) => h.hand && h.fingers.length);

  // Which way along the local axis closes the finger differs per rig. Try it once on a bent finger and keep the answer.
  function signFor(f: Finger): number {
    const before = bendDeg(f);
    turn(f, 10, 1);
    const sign = bendDeg(f) > before ? 1 : -1;
    turn(f, 10, -1);
    return sign;
  }

  return {
    /** Call after the mixer has written the pose. */
    apply() {
      for (const h of hands) {
        h.hand!.updateWorldMatrix(true, true);
        for (const f of h.fingers) {
          const bend = bendDeg(f);
          if (!h.sign && bend > 12) h.sign = signFor(f);
          const sign = h.sign || 1;
          if (bend < MIN_BEND_DEG) turn(f, MIN_BEND_DEG - bend, sign);
          else if (bend > MAX_BEND_DEG) turn(f, MAX_BEND_DEG - bend, sign);
        }
      }
    },
  };
}
export type RelaxedHands = ReturnType<typeof createRelaxedHands>;
