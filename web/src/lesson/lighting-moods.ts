import type { Emotion, LightingMood } from '../lib/schema';

export interface LightingSetting {
  /** Which of the scene's emotion tints to borrow for the colour of the key light. */
  tintFrom: Emotion;
  /** Renderer exposure. 1 is the scene default. */
  exposure: number;
}

// The scene's light rig only knows emotion tints, which are deliberately subtle. Exposure makes the mood readable.
export const LIGHTING: Record<LightingMood, LightingSetting> = {
  neutral: { tintFrom: 'neutral', exposure: 1 },
  cozy: { tintFrom: 'warm_welcome', exposure: 0.78 },
  bright: { tintFrom: 'amazed', exposure: 1.18 },
  cool: { tintFrom: 'serious', exposure: 0.92 },
  dramatic: { tintFrom: 'pondering', exposure: 0.66 },
};

/** One step of an exponential ease toward `target`, independent of frame rate. */
export function easeExposure(current: number, target: number, dt: number, rate = 3): number {
  const f = 1 - Math.exp(-rate * dt);
  const next = current + (target - current) * f;
  return Math.abs(next - target) < 0.002 ? target : next;
}
