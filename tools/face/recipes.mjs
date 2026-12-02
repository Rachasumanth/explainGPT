// Apex poses per library emotion, in action units (see au.mjs). Pairs are [character's left, right].
// `attack` is the time a full-strength onset takes, `back` an overshoot at the apex, `lopsided` makes the
// pair values mean something: the clip's side flag decides which side gets the first number.

export const RECIPES = {
  calm: {
    attack: 0.9,
    aus: { browInner: 0.05, smile: 0.1, cheekRaise: 0.05, eyesClosed: 0.07, lipPress: 0.04, jawDrop: 0.03 },
  },
  smile: {
    attack: 0.55,
    back: 0.04,
    aus: { smile: 0.6, cheekRaise: 0.42, browOuter: 0.08, dimple: 0.14, lowerLipDown: 0.1, jawDrop: 0.05 },
  },
  laugh: {
    attack: 0.3,
    back: 0.08,
    aus: { smile: 0.85, cheekRaise: 0.78, jawDrop: 0.3, lowerLipDown: 0.25, upperLipRaise: 0.2, browOuter: 0.22, lidTight: 0.25, dimple: 0.1 },
  },
  surprised: {
    attack: 0.22,
    back: 0.1,
    aus: { browInner: 0.8, browOuter: 0.78, lidRaise: 0.8, jawDrop: 0.42, funnel: 0.14, upperLipRaise: 0.06 },
  },
  flirt: {
    attack: 0.7,
    lopsided: true,
    aus: { smile: [0.42, 0.2], cheekRaise: 0.25, dimple: [0.25, 0.05], browOuter: [0.4, 0.06], eyesClosed: 0.16, lookDown: 0.12, lookLeft: 0.14, chinRaise: 0.08, lipPress: 0.05 },
  },
  sad: {
    attack: 1.1,
    aus: { browInner: 0.85, browLower: 0.12, lipCornerDown: 0.8, chinRaise: 0.6, eyesClosed: 0.2, lookDown: 0.3, lidTight: 0.12, lipPress: 0.08 },
  },
  crying: {
    attack: 0.8,
    aus: { browInner: 1, browLower: 0.28, lipCornerDown: 0.8, chinRaise: 0.55, jawDrop: 0.5, lipStretch: 0.35, lidTight: 0.7, eyesClosed: 0.4, noseWrinkle: 0.3 },
  },
  worry: {
    attack: 0.6,
    aus: { browInner: 0.72, browLower: 0.2, lidRaise: 0.18, lipCornerDown: 0.22, lipPress: 0.2, lipStretch: 0.22, lookLeft: 0.12, chinRaise: 0.15 },
  },
  shy: {
    attack: 0.8,
    lopsided: true,
    aus: { smile: [0.34, 0.22], cheekRaise: 0.25, lookDown: 0.45, browInner: 0.22, eyesClosed: 0.12, lipPress: 0.16, lookLeft: 0.18, mouthLeft: 0.1 },
  },
  angry: {
    attack: 0.4,
    aus: { browLower: 0.95, lidTight: 0.55, lidRaise: 0.3, noseWrinkle: 0.32, upperLipRaise: 0.28, lipPress: 0.6, chinRaise: 0.4, lipCornerDown: 0.3, jawForward: 0.2, lipStretch: 0.1 },
  },
  skeptical: {
    attack: 0.55,
    lopsided: true,
    aus: { browOuter: [0.85, 0], browLower: [0, 0.6], browInner: 0.08, lidTight: [0, 0.45], lipPress: 0.2, mouthRight: 0.4, lipCornerDown: [0, 0.4], chinRaise: 0.35, lookLeft: 0.12, smile: [0.05, 0] },
  },
  disgust: {
    attack: 0.35,
    lopsided: true,
    aus: { noseWrinkle: [0.85, 0.7], upperLipRaise: [0.7, 0.5], browLower: 0.45, lidTight: 0.35, lipCornerDown: 0.4, chinRaise: 0.3, jawDrop: 0.1, mouthLeft: 0.2 },
  },
  fear: {
    attack: 0.3,
    back: 0.08,
    aus: { browInner: 0.9, browOuter: 0.45, lidRaise: 0.85, lipStretch: 0.62, jawDrop: 0.3, lipCornerDown: 0.15, upperLipRaise: 0.1, lowerLipDown: 0.15 },
  },
  terrified: {
    attack: 0.25,
    back: 0.06,
    aus: { browInner: 1, browOuter: 0.8, lidRaise: 1, jawDrop: 0.95, lipStretch: 0.6, lowerLipDown: 0.55, upperLipRaise: 0.4 },
  },
  confused: {
    attack: 0.55,
    lopsided: true,
    aus: { browInner: 0.4, browOuter: [0.8, 0], browLower: [0, 0.6], lidTight: [0, 0.4], pucker: 0.12, mouthRight: 0.5, lookUp: 0.12, lipCornerDown: [0, 0.25] },
  },
  sleepy: {
    attack: 1.2,
    aus: { eyesClosed: 0.52, browInner: 0.1, jawDrop: 0.13, lookDown: 0.3, lipCornerDown: 0.08 },
  },
  bored: {
    attack: 0.9,
    aus: { eyesClosed: 0.33, lipCornerDown: 0.14, lipPress: 0.08, lookDown: 0.12, browInner: 0.04, mouthRight: 0.1 },
  },
  pain: {
    attack: 0.35,
    aus: { lidTight: 0.9, eyesClosed: 0.6, browLower: 0.72, browInner: 0.4, noseWrinkle: 0.5, upperLipRaise: 0.4, lipStretch: 0.55, lipCornerDown: 0.3, jawDrop: 0.15 },
  },
};

// Lead time of each part of the face relative to the brows, as a share of the attack time.
export const GROUP_LAG = { brow: 0, eye: 0.05, cheek: 0.1, mouth: 0.14, jaw: 0.1 };
// Share of the attack each part takes to arrive, eyes are quick and the mouth is slower.
export const GROUP_SPEED = { brow: 0.85, eye: 0.7, cheek: 1, mouth: 1.15, jaw: 1 };
