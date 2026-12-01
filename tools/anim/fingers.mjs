import * as THREE from 'three';

const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const DEG = Math.PI / 180;

// Hand shapes as curl angles (degrees) for the three joints of each finger and the thumb.
const SHAPES = {
  relaxed: null,
  fist: { fingers: [70, 90, 60], thumb: [20, 30, 20] },
  thumbs_up: { fingers: [70, 90, 60], thumb: [0, 0, 0] },
  point: { fingers: { index: [0, 0, 0], others: [75, 95, 65] }, thumb: [10, 20, 10] },
  flat: { fingers: [0, 0, 0], thumb: [0, 0, 0] },
};

// Finger bones curl about their local Z axis on this rig (checked visually, see tools/anim/README in docs).
const CURL_AXIS = new THREE.Vector3(0, 0, 1);

export function poseFingers(desired, rest, side, shape, weight, handWorld) {
  const def = SHAPES[shape];
  const restHand = rest.get(`hand_${side}`).q;
  // Fingers follow the hand by default: express their rest orientation relative to the new hand orientation.
  const follow = (name) => handWorld.clone().multiply(restHand.clone().invert()).multiply(rest.get(name).q);
  for (const f of [...FINGERS, 'thumb']) {
    for (const j of ['01', '02', '03']) {
      const n = `${f}_${j}_${side}`;
      if (!rest.has(n)) continue;
      let w = follow(n);
      if (def && weight > 0.001) {
        const set = f === 'thumb' ? def.thumb : Array.isArray(def.fingers) ? def.fingers : (def.fingers[f] ?? def.fingers.others);
        const ang = (set[Number(j) - 1] ?? 0) * DEG;
        // Curl is applied in the bone's own frame, on top of the followed rest orientation.
        w = w.clone().multiply(new THREE.Quaternion().setFromAxisAngle(CURL_AXIS, ang * (side === 'l' ? 1 : 1)));
      }
      desired.set(n, desired.get(n)?.clone().slerp(w, weight) ?? w);
    }
  }
}
