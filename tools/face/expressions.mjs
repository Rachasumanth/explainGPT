// Face expression definitions. Weights are ARKit blendshape names, 0 to 1. Only the shape of the face is described here;
// the generator adds the micro-motion. Left/Right pairs are written once as `X` and expanded.

export const PAIRS = ['browDown', 'browOuterUp', 'eyeSquint', 'eyeWide', 'cheekSquint', 'mouthSmile', 'mouthFrown', 'mouthDimple', 'mouthPress', 'mouthStretch', 'mouthLowerDown', 'mouthUpperUp', 'noseSneer', 'eyeBlink', 'eyeLookUp', 'eyeLookDown'];

// Channels that get a gentle drift so a held expression never looks frozen.
export const MICRO = { browInnerUp: 0.035, browOuterUpLeft: 0.03, browOuterUpRight: 0.03, eyeSquintLeft: 0.03, eyeSquintRight: 0.03, mouthSmileLeft: 0.025, mouthSmileRight: 0.025, cheekSquintLeft: 0.02, cheekSquintRight: 0.02, mouthPressLeft: 0.015, mouthPressRight: 0.015, noseSneerLeft: 0.01, noseSneerRight: 0.01 };

export const EXPRESSIONS = {
  neutral: {
    base: { mouthClose: 0.04, browInnerUp: 0.04 },
    variants: [{ id: 'calm', duration: 3, scale: 1 }, { id: 'attentive', duration: 2.5, scale: 1, add: { browInnerUp: 0.1, eyeWide: 0.05 } }],
  },
  happy: {
    base: { mouthSmile: 0.55, cheekSquint: 0.28, eyeSquint: 0.14, mouthDimple: 0.18, browInnerUp: 0.08 },
    variants: [{ id: 'soft', duration: 2.5, scale: 0.65 }, { id: 'bright', duration: 3, scale: 1 }, { id: 'amused', duration: 3.5, scale: 0.85, add: { mouthSmileLeft: 0.15, browOuterUpRight: 0.15 } }],
  },
  curious: {
    base: { browInnerUp: 0.5, browOuterUpLeft: 0.32, browOuterUpRight: 0.1, eyeWide: 0.18, mouthPucker: 0.08, mouthRight: 0.08 },
    variants: [{ id: 'light', duration: 2.5, scale: 0.7 }, { id: 'keen', duration: 3, scale: 1 }, { id: 'tilted', duration: 3.5, scale: 0.9, add: { browOuterUpLeft: 0.2, mouthLeft: 0.1, eyeLookUpRight: 0.12 } }],
  },
  focused: {
    base: { browDown: 0.38, eyeSquint: 0.24, mouthPress: 0.18, noseSneer: 0.05, browInnerUp: 0.05 },
    variants: [{ id: 'steady', duration: 3, scale: 0.8 }, { id: 'intense', duration: 3.5, scale: 1.1 }],
  },
  amazed: {
    base: { browInnerUp: 0.75, browOuterUp: 0.7, eyeWide: 0.75, jawOpen: 0.28, mouthFunnel: 0.15, mouthUpperUp: 0.08 },
    variants: [{ id: 'impressed', duration: 2.5, scale: 0.6 }, { id: 'wow', duration: 3, scale: 1 }, { id: 'gasp', duration: 2, scale: 1.1, add: { jawOpen: 0.1, mouthFunnel: 0.15 } }],
  },
  empathetic: {
    base: { browInnerUp: 0.55, browDown: 0.1, mouthFrown: 0.2, mouthSmile: 0.1, eyeSquint: 0.12, mouthPress: 0.06 },
    variants: [{ id: 'gentle', duration: 3, scale: 0.8 }, { id: 'concerned', duration: 3.5, scale: 1.05, add: { browInnerUp: 0.12 } }, { id: 'warm', duration: 3, scale: 0.9, add: { mouthSmile: 0.12 } }],
  },
  enthusiastic: {
    base: { mouthSmile: 0.8, cheekSquint: 0.5, browOuterUp: 0.5, eyeWide: 0.28, jawOpen: 0.14, mouthStretch: 0.1, browInnerUp: 0.2 },
    variants: [{ id: 'upbeat', duration: 2.5, scale: 0.75 }, { id: 'excited', duration: 3, scale: 1 }, { id: 'beaming', duration: 3.5, scale: 0.9, add: { mouthDimple: 0.3, eyeSquint: 0.2 } }],
  },
  skeptical: {
    base: { browDownLeft: 0.5, browOuterUpRight: 0.6, browInnerUp: 0.12, mouthLeft: 0.3, mouthFrownLeft: 0.28, eyeSquintLeft: 0.3, mouthPressRight: 0.1 },
    variants: [{ id: 'doubtful', duration: 3, scale: 0.75 }, { id: 'unconvinced', duration: 3.5, scale: 1 }],
  },
  pondering: {
    base: { eyeLookUp: 0.4, eyeLookOutLeft: 0.12, eyeLookInRight: 0.12, browInnerUp: 0.25, mouthPucker: 0.25, mouthRight: 0.3, browDownLeft: 0.1 },
    variants: [{ id: 'light', duration: 3, scale: 0.7 }, { id: 'deep', duration: 4, scale: 1 }, { id: 'recalling', duration: 3.5, scale: 0.9, add: { eyeLookUp: 0.15, mouthPress: 0.1 } }],
  },
  reassuring: {
    base: { mouthSmile: 0.35, browInnerUp: 0.3, eyeSquint: 0.16, cheekSquint: 0.16, mouthPress: 0.04 },
    variants: [{ id: 'calm', duration: 3, scale: 0.85 }, { id: 'kind', duration: 3.5, scale: 1.05 }],
  },
  warm_welcome: {
    base: { mouthSmile: 0.7, cheekSquint: 0.44, browInnerUp: 0.2, browOuterUp: 0.25, eyeSquint: 0.2, mouthDimple: 0.15 },
    variants: [{ id: 'friendly', duration: 3, scale: 0.8 }, { id: 'glad', duration: 3.5, scale: 1 }, { id: 'radiant', duration: 4, scale: 1.1, add: { eyeWide: 0.08 } }],
  },
  serious: {
    base: { browDown: 0.3, mouthPress: 0.3, mouthFrown: 0.1, eyeSquint: 0.06, jawForward: 0.04 },
    variants: [{ id: 'firm', duration: 3, scale: 0.85 }, { id: 'grave', duration: 3.5, scale: 1.1, add: { browInnerUp: 0.08 } }],
  },
};

// Short additive clips triggered at runtime.
export const BLINK = { id: 'blink', duration: 0.12, closeAt: 0.05, openAt: 0.065 };
export const BROW_FLASHES = {
  both: { browInnerUp: 0.55, browOuterUpLeft: 0.5, browOuterUpRight: 0.5 },
  inner: { browInnerUp: 0.75 },
  left: { browOuterUpLeft: 0.7, browInnerUp: 0.2 },
  right: { browOuterUpRight: 0.7, browInnerUp: 0.2 },
  down: { browDownLeft: 0.5, browDownRight: 0.5, eyeSquintLeft: 0.12, eyeSquintRight: 0.12 },
};

// Runtime parameters the web controller reads together with the clips.
export const RUNTIME = {
  blink: { intervalSeconds: [2, 6], durationSeconds: 0.12, doubleBlinkChance: 0.1, channels: ['eyeBlinkLeft', 'eyeBlinkRight'] },
  saccade: { intervalSeconds: [0.4, 2.2], amplitudeDegrees: [0.6, 3], durationSeconds: 0.05, returnBias: 0.35 },
  lookAt: {
    targets: ['board', 'equipment', 'student'],
    // Eye direction to blendshapes: yaw towards the character's left lights eyeLookOut on the left eye and eyeLookIn on the right eye, and so on.
    maxDegrees: { yaw: 30, up: 25, down: 28 },
    channels: { yawLeft: ['eyeLookOutLeft', 'eyeLookInRight'], yawRight: ['eyeLookInLeft', 'eyeLookOutRight'], up: ['eyeLookUpLeft', 'eyeLookUpRight'], down: ['eyeLookDownLeft', 'eyeLookDownRight'] },
  },
  browFlash: { onStressedWord: 'both', secondaryOnQuestion: 'inner', durationSeconds: 0.35 },
  // While the teacher speaks, the lip sync owns these channels. Expression weights on them are scaled down by this factor.
  lipSyncChannels: ['jawOpen', 'jawForward', 'jawLeft', 'jawRight', 'mouthClose', 'mouthFunnel', 'mouthPucker', 'mouthLeft', 'mouthRight', 'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper', 'mouthLowerDownLeft', 'mouthLowerDownRight', 'mouthUpperUpLeft', 'mouthUpperUpRight', 'mouthStretchLeft', 'mouthStretchRight', 'tongueOut'],
  lipSyncAttenuation: 0.35,
};
