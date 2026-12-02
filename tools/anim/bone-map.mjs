// Bone name maps from each source rig to the teacher skeleton (see docs/character-rig.md).
// Source bones not listed here are ignored. Target bones without a source keep their rest pose, or follow a "between" rule.

const sides = ['l', 'r'];
const fingers = ['index', 'middle', 'ring', 'pinky'];

function ualMap() {
  const m = { pelvis: 'pelvis', spine_01: 'spine_01', spine_02: 'spine_03', spine_03: 'spine_05', neck_01: 'neck_01', Head: 'head' };
  for (const s of sides) {
    Object.assign(m, { [`clavicle_${s}`]: `clavicle_${s}`, [`upperarm_${s}`]: `upperarm_${s}`, [`lowerarm_${s}`]: `lowerarm_${s}`, [`hand_${s}`]: `hand_${s}`,
      [`thigh_${s}`]: `thigh_${s}`, [`calf_${s}`]: `calf_${s}`, [`foot_${s}`]: `foot_${s}`, [`ball_${s}`]: `ball_${s}` });
    for (const f of [...fingers, 'thumb']) for (const i of ['01', '02', '03']) m[`${f}_${i}_${s}`] = `${f}_${i}_${s}`;
  }
  return m;
}

function kaykitMap() {
  const m = { hips: 'pelvis', spine: 'spine_02', chest: 'spine_05', head: 'head' };
  for (const [s, side] of [['l', 'l'], ['r', 'r']]) {
    Object.assign(m, { [`upperarm.${s}`]: `upperarm_${side}`, [`lowerarm.${s}`]: `lowerarm_${side}`, [`hand.${s}`]: `hand_${side}`,
      [`upperleg.${s}`]: `thigh_${side}`, [`lowerleg.${s}`]: `calf_${side}`, [`foot.${s}`]: `foot_${side}`, [`toes.${s}`]: `ball_${side}` });
  }
  return m;
}

// Bandai Namco Research Motion Dataset: Hips, Spine, Chest, Neck, Head, arms from Shoulder, legs from UpperLeg.
function bandaiMap() {
  const m = { Hips: 'pelvis', Spine: 'spine_02', Chest: 'spine_05', Neck: 'neck_01', Head: 'head' };
  for (const s of sides) {
    const S = s.toUpperCase();
    Object.assign(m, { [`Shoulder_${S}`]: `clavicle_${s}`, [`UpperArm_${S}`]: `upperarm_${s}`, [`LowerArm_${S}`]: `lowerarm_${s}`, [`Hand_${S}`]: `hand_${s}`,
      [`UpperLeg_${S}`]: `thigh_${s}`, [`LowerLeg_${S}`]: `calf_${s}`, [`Foot_${S}`]: `foot_${s}`, [`Toes_${S}`]: `ball_${s}` });
  }
  return m;
}

// CMU Acclaim skeleton. The hand bones carry the wrist turn as well, because lwrist is their parent.
function cmuMap() {
  const m = { root: 'pelvis', lowerback: 'spine_01', upperback: 'spine_03', thorax: 'spine_05', lowerneck: 'neck_01', upperneck: 'neck_02', head: 'head' };
  for (const s of sides) {
    Object.assign(m, { [`${s}clavicle`]: `clavicle_${s}`, [`${s}humerus`]: `upperarm_${s}`, [`${s}radius`]: `lowerarm_${s}`, [`${s}hand`]: `hand_${s}`,
      [`${s}femur`]: `thigh_${s}`, [`${s}tibia`]: `calf_${s}`, [`${s}foot`]: `foot_${s}`, [`${s}toes`]: `ball_${s}` });
  }
  return m;
}

export const SOURCE_MAPS = { ual: ualMap(), kaykit: kaykitMap(), bandai: bandaiMap(), cmu: cmuMap() };

// Target bones that get a rotation interpolated between two neighbours that do have one.
export const BETWEEN = {
  ual: [['spine_02', 'spine_01', 'spine_03', 0.5], ['spine_04', 'spine_03', 'spine_05', 0.5], ['neck_02', 'neck_01', 'head', 0.5]],
  bandai: [['spine_01', 'pelvis', 'spine_02', 0.5], ['spine_03', 'spine_02', 'spine_05', 0.33], ['spine_04', 'spine_02', 'spine_05', 0.66], ['neck_02', 'neck_01', 'head', 0.5]],
  cmu: [['spine_02', 'spine_01', 'spine_03', 0.5], ['spine_04', 'spine_03', 'spine_05', 0.5]],
  kaykit: [['spine_01', 'pelvis', 'spine_02', 0.5], ['spine_03', 'spine_02', 'spine_05', 0.33], ['spine_04', 'spine_02', 'spine_05', 0.66], ['neck_01', 'spine_05', 'head', 0.4], ['neck_02', 'spine_05', 'head', 0.75]],
};

// Source rig -> the pack whose skeleton stands for the rig (every pack of a rig shares one skeleton).
export const REFERENCE = { ual: 'ual1', kaykit: 'kaykit-general' };

export const mirrorName = (n) => (n.endsWith('_l') ? `${n.slice(0, -2)}_r` : n.endsWith('_r') ? `${n.slice(0, -2)}_l` : n);

// Every mapped target bone must exist on the teacher skeleton and no target bone may be driven twice.
export function checkMap(map, targetBones, sourceBones) {
  const errors = [];
  const seen = new Map();
  for (const [src, tgt] of Object.entries(map)) {
    if (!targetBones.has(tgt)) errors.push(`target bone ${tgt} (from ${src}) is not on the teacher`);
    if (sourceBones && !sourceBones.has(src)) errors.push(`source bone ${src} is not on the source rig`);
    if (seen.has(tgt)) errors.push(`${tgt} is driven by both ${seen.get(tgt)} and ${src}`);
    seen.set(tgt, src);
  }
  return errors;
}
