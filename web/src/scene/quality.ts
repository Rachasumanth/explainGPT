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
