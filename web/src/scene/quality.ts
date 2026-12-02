// Adaptive pixel ratio. Integrated GPUs spend most of their time on fill rate, so lowering
// the render resolution is the cheapest way to hold 45 fps. Pure so it can be tested without WebGL.
export interface QualityState {
  pixelRatio: number;
  /** Consecutive one-second samples below / above the thresholds. */
  slow: number;
  fast: number;
  /** Fast seconds needed before raising the ratio. Doubles each time a raise is followed by a drop, so it settles instead of oscillating. */
  recoverAfter: number;
  raised: boolean;
}

export interface QualityLimits {
  min: number;
  max: number;
  /** Below this fps the ratio drops. */
  lowFps: number;
  /** Above this fps for a while the ratio climbs back. */
  highFps: number;
  step: number;
}

export function defaultLimits(devicePixelRatio: number): QualityLimits {
  return { min: 0.5, max: Math.min(devicePixelRatio, 2), lowFps: 40, highFps: 56, step: 0.15 };
}

export function initialQuality(limits: QualityLimits): QualityState {
  return { pixelRatio: limits.max, slow: 0, fast: 0, recoverAfter: 6, raised: false };
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Feed one fps sample per second. Drops after 2 slow samples, recovers after a run of fast ones. */
export function stepQuality(state: QualityState, fps: number, limits: QualityLimits): QualityState {
  if (fps < limits.lowFps) {
    const slow = state.slow + 1;
    if (slow >= 2 && state.pixelRatio > limits.min) {
      return { pixelRatio: round(Math.max(limits.min, state.pixelRatio - limits.step)), slow: 0, fast: 0, raised: false, recoverAfter: state.raised ? Math.min(state.recoverAfter * 2, 120) : state.recoverAfter };
    }
    return { ...state, slow, fast: 0 };
  }
  if (fps > limits.highFps) {
    const fast = state.fast + 1;
    if (fast >= state.recoverAfter && state.pixelRatio < limits.max) {
      return { ...state, pixelRatio: round(Math.min(limits.max, state.pixelRatio + limits.step)), slow: 0, fast: 0, raised: true };
    }
    return { ...state, fast, slow: 0 };
  }
  return { ...state, slow: 0, fast: 0 };
}

// ---- render feature tiers on top of the pixel ratio ----
// CL-7: a slow machine loses SSAO first, then bloom, then shadow resolution, and only then render resolution.
// Recovery runs the other way round, pixel ratio first.

export const TIER_NAMES = ['high', 'no ssao', 'no ssao or bloom', 'low shadows'] as const;
export const MAX_LEVEL = TIER_NAMES.length - 1;

export interface TierState extends QualityState {
  /** 0 is everything on, MAX_LEVEL has SSAO and bloom off and the small shadow map. */
  level: number;
}

export interface TierFeatures {
  ssao: boolean;
  bloom: boolean;
  shadowSize: number;
  contactSize: number;
}

export const featuresOf = (level: number): TierFeatures => ({
  ssao: level < 1,
  bloom: level < 2,
  shadowSize: level < 3 ? 2048 : 1024,
  contactSize: level < 3 ? 256 : 128,
});

export function initialTier(limits: QualityLimits, level = 0): TierState {
  return { ...initialQuality(limits), level: Math.min(MAX_LEVEL, Math.max(0, level)) };
}

/** Label for the settings status block, for example `high` or `low shadows, scaled 0.7x`. */
export function tierLabel(state: TierState, limits: QualityLimits): string {
  const name = TIER_NAMES[state.level] ?? TIER_NAMES[0];
  return state.pixelRatio < limits.max ? `${name}, scaled ${state.pixelRatio}x` : name;
}

/** Feed one fps sample per second, like `stepQuality`. A drop first walks down the feature levels, then lowers the pixel ratio. */
export function stepTier(state: TierState, fps: number, limits: QualityLimits): TierState {
  if (fps < limits.lowFps) {
    const slow = state.slow + 1;
    if (slow < 2) return { ...state, slow, fast: 0 };
    const recoverAfter = state.raised ? Math.min(state.recoverAfter * 2, 120) : state.recoverAfter;
    if (state.level < MAX_LEVEL) return { ...state, level: state.level + 1, slow: 0, fast: 0, raised: false, recoverAfter };
    if (state.pixelRatio > limits.min) {
      return { ...state, pixelRatio: round(Math.max(limits.min, state.pixelRatio - limits.step)), slow: 0, fast: 0, raised: false, recoverAfter };
    }
    return { ...state, slow };
  }
  if (fps > limits.highFps) {
    const fast = state.fast + 1;
    if (fast < state.recoverAfter) return { ...state, fast, slow: 0 };
    if (state.pixelRatio < limits.max) return { ...state, pixelRatio: round(Math.min(limits.max, state.pixelRatio + limits.step)), slow: 0, fast: 0, raised: true };
    if (state.level > 0) return { ...state, level: state.level - 1, slow: 0, fast: 0, raised: true };
    return { ...state, fast };
  }
  return { ...state, slow: 0, fast: 0 };
}
