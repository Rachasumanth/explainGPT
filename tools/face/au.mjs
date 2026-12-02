// Facial action units (FACS style) mapped onto the ARKit blendshapes of the teacher head.
// Recipes talk in action units, so a smile always drags the cheeks and lower lids with it and a brow
// lowerer always tightens the lids. A unit value is a number or a [left, right] pair (character's left).

const P = (name, gain) => ({ name, gain, pair: true });
const S = (name, gain) => ({ name, gain, pair: false });

export const AU_DEFS = {
  browInner: [S('browInnerUp', 1)],
  browOuter: [P('browOuterUp', 1)],
  browLower: [P('browDown', 1), P('eyeSquint', 0.12)],
  lidRaise: [P('eyeWide', 1)],
  lidTight: [P('eyeSquint', 1), P('cheekSquint', 0.2)],
  cheekRaise: [P('cheekSquint', 1), P('eyeSquint', 0.35)],
  noseWrinkle: [P('noseSneer', 1), P('browDown', 0.3), P('cheekSquint', 0.2), P('mouthUpperUp', 0.25), P('eyeSquint', 0.2)],
  upperLipRaise: [P('mouthUpperUp', 1), P('noseSneer', 0.3)],
  smile: [P('mouthSmile', 1)],
  dimple: [P('mouthDimple', 1), P('mouthPress', 0.12)],
  lipCornerDown: [P('mouthFrown', 1)],
  // mouthClose pushes the lips together and forward, the pout of a trembling chin.
  chinRaise: [S('mouthShrugLower', 1), P('mouthPress', 0.2), S('mouthClose', 0.25)],
  lipStretch: [P('mouthStretch', 1)],
  funnel: [S('mouthFunnel', 1)],
  pucker: [S('mouthPucker', 1)],
  lipPress: [P('mouthPress', 1)],
  lipRoll: [S('mouthRollLower', 1), S('mouthRollUpper', 0.6)],
  jawDrop: [S('jawOpen', 1), P('mouthLowerDown', 0.3)],
  lowerLipDown: [P('mouthLowerDown', 1)],
  jawForward: [S('jawForward', 1)],
  jawLeft: [S('jawLeft', 1)],
  jawRight: [S('jawRight', 1)],
  mouthLeft: [S('mouthLeft', 1)],
  mouthRight: [S('mouthRight', 1)],
  mouthClose: [S('mouthClose', 1)],
  eyesClosed: [P('eyeBlink', 1)],
  lookDown: [P('eyeLookDown', 1)],
  lookUp: [P('eyeLookUp', 1)],
  // Toward the character's left: eyeLookOut on the left eye, eyeLookIn on the right eye (same as the runtime gaze map).
  lookLeft: [S('eyeLookOutLeft', 1), S('eyeLookInRight', 1)],
  lookRight: [S('eyeLookInLeft', 1), S('eyeLookOutRight', 1)],
  tongue: [S('tongueOut', 1)],
  cheekPuff: [S('cheekPuff', 1)],
};

export const AU_NAMES = Object.keys(AU_DEFS);

// Units that may differ between the two sides when a clip is made asymmetric.
export const ASYMMETRIC = ['smile', 'dimple', 'cheekRaise', 'browOuter', 'browLower', 'lidTight', 'noseWrinkle', 'upperLipRaise', 'lipCornerDown', 'lipStretch', 'lowerLipDown'];

// Which part of the face a unit belongs to. Brows lead, the mouth follows a little later, like a real onset.
export const AU_GROUP = {
  browInner: 'brow', browOuter: 'brow', browLower: 'brow',
  lidRaise: 'eye', lidTight: 'eye', eyesClosed: 'eye', lookDown: 'eye', lookUp: 'eye', lookLeft: 'eye', lookRight: 'eye',
  cheekRaise: 'cheek', noseWrinkle: 'cheek', upperLipRaise: 'cheek',
  jawDrop: 'jaw', lowerLipDown: 'jaw', jawForward: 'jaw', jawLeft: 'jaw', jawRight: 'jaw', tongue: 'jaw', cheekPuff: 'jaw',
};
export const groupOf = (au) => AU_GROUP[au] ?? 'mouth';

// This head's morph targets are shallow: smile, jaw and squint at weight 1 move the face only a little. Recipes are written
// as apparent strength, and these gains stretch them to the shapes the mesh can make. Lids and eye direction are already full range.
const GAIN = {
  eyesClosed: 1, lookDown: 1, lookUp: 1, lookLeft: 1, lookRight: 1, tongue: 1, mouthClose: 1,
  browInner: 1.2, browOuter: 1.7, browLower: 1.9, lidRaise: 1.3, lidTight: 1.6,
  lipCornerDown: 2.6, chinRaise: 2.4, lipPress: 2.4, lipStretch: 1.6, jawDrop: 1.55,
  mouthLeft: 2, mouthRight: 2, jawLeft: 1.8, jawRight: 1.8, pucker: 1.6, funnel: 1.4, dimple: 1.6, upperLipRaise: 1.7,
};
const DEFAULT_GAIN = 1.5;

export const sides = (v) => (Array.isArray(v) ? v : [v, v]);

/** Mirror a unit set left to right: pairs swap, side-specific single channels swap names. */
export function mirrorAUs(aus) {
  const swap = { mouthLeft: 'mouthRight', mouthRight: 'mouthLeft', jawLeft: 'jawRight', jawRight: 'jawLeft', lookLeft: 'lookRight', lookRight: 'lookLeft' };
  const out = {};
  for (const [k, v] of Object.entries(aus)) {
    const [l, r] = sides(v);
    out[swap[k] ?? k] = Array.isArray(v) ? [r, l] : v;
  }
  return out;
}

/** Unit values to blendshape weights. Values add up across units and clamp at 1. */
export function poseFromAUs(aus) {
  const w = {};
  for (const [au, v] of Object.entries(aus)) {
    const def = AU_DEFS[au];
    if (!def) throw new Error(`unknown action unit ${au}`);
    const gain = GAIN[au] ?? DEFAULT_GAIN;
    const [l, r] = sides(v).map((x) => x * gain);
    if (!l && !r) continue;
    for (const c of def) {
      if (c.pair) {
        w[`${c.name}Left`] = (w[`${c.name}Left`] ?? 0) + l * c.gain;
        w[`${c.name}Right`] = (w[`${c.name}Right`] ?? 0) + r * c.gain;
      } else {
        w[c.name] = (w[c.name] ?? 0) + ((l + r) / 2) * c.gain;
      }
    }
  }
  return w;
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));

/**
 * Resolve combinations a face cannot make. Applied after the unit sum, before the clamp, so
 * a wide jaw does not keep the lips pressed and a blink does not leave the lids wide.
 */
export function reconcile(w) {
  const g = (k) => w[k] ?? 0;
  const set = (k, v) => { if (v > 1e-6 || k in w) w[k] = v; };
  const jaw = clamp01(g('jawOpen'));
  const open = clamp01(jaw * 2.5);
  for (const s of ['Left', 'Right']) {
    set(`mouthPress${s}`, g(`mouthPress${s}`) * (1 - open));
    // Lip corners cannot go up and down at once, the stronger one wins most of the way.
    const sm = clamp01(g(`mouthSmile${s}`));
    set(`mouthFrown${s}`, g(`mouthFrown${s}`) * (1 - 0.65 * sm));
    const blink = clamp01(g(`eyeBlink${s}`));
    set(`eyeWide${s}`, g(`eyeWide${s}`) * (1 - blink));
    // Lids that are shut cannot also be tight, keep the sum near 1.
    set(`eyeSquint${s}`, Math.min(g(`eyeSquint${s}`), Math.max(0, 1.05 - blink * 0.6)));
    const lookDown = g(`eyeLookDown${s}`);
    set(`eyeLookUp${s}`, g(`eyeLookUp${s}`) * (1 - clamp01(lookDown * 2)));
  }
  const round = clamp01(Math.max(g('mouthFunnel'), g('mouthPucker')));
  for (const s of ['Left', 'Right']) {
    set(`mouthSmile${s}`, g(`mouthSmile${s}`) * (1 - 0.55 * round));
    set(`mouthStretch${s}`, g(`mouthStretch${s}`) * (1 - 0.7 * clamp01(g('mouthFunnel'))));
  }
  set('mouthClose', g('mouthClose') * (1 - clamp01(jaw * 3)));
  set('mouthRollLower', g('mouthRollLower') * (1 - open));
  set('mouthRollUpper', g('mouthRollUpper') * (1 - open));
  for (const k of Object.keys(w)) w[k] = clamp01(w[k]);
  return w;
}
