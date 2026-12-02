// Loudness of the audio that is playing right now, for lip sync. One teacher speaks at a time, so this is
// a single slot. The local engine fills it while it plays and clears it when the line ends.

type Source = () => number;

let source: Source | null = null;

/** Set by an engine that plays real audio. Pass null when it stops. */
export function setAmplitudeSource(fn: Source | null): void {
  source = fn;
}

/** 0..1 loudness of the playing audio, or null when nothing real is playing (timer and browser speech). */
export function readAmplitude(): number | null {
  if (!source) return null;
  const v = source();
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null;
}

/** Speech is about 0.2 RMS after Piper's peak normalisation, so this maps it to roughly 0..1. */
export function levelFromRms(rms: number): number {
  return Math.min(1, rms * 4.5);
}

/** RMS of a block of samples. */
export function rms(samples: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i]! * samples[i]!;
  return samples.length ? Math.sqrt(sum / samples.length) : 0;
}

/** Below this the speaker is between words, so the mouth closes whatever the text timeline says. */
export const SILENCE_LEVEL = 0.06;

/** How wide the visemes open for a given loudness: quiet speech opens less, but never to nothing. */
export function ampToIntensity(level: number): number {
  return Math.min(1, 0.45 + level * 0.7);
}
