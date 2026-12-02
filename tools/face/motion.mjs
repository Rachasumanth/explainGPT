// Time shapes shared by the clip author: envelopes, loop-safe noise and a small speech mouth model.

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;

/** 0 to 1 onset: quick start, soft landing, optional overshoot of `back` near the end. */
export function rise(x, back = 0) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const eased = 0.5 * smooth(x) + 0.5 * (1 - (1 - x) ** 3);
  return eased + back * Math.sin(Math.PI * x) * x * (1 - x) * 4 * 0.5;
}

/** Soft bump centred on `c` with half width `w`. */
export const bump = (t, c, w) => { const x = (t - c) / w; return Math.exp(-x * x * 2); };

/**
 * Sum of sines with whole cycles per clip, so a clip that loops has no seam. Returns values in about [-1, 1].
 * Frequencies are in Hz and rounded to a whole number of cycles over the duration.
 */
export function periodic(rand, duration, { count = 3, fmin = 0.4, fmax = 1.6 } = {}) {
  const parts = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    const cycles = Math.max(1, Math.round((fmin + (fmax - fmin) * rand()) * duration));
    const amp = 1 / (i + 1);
    parts.push({ cycles, phase: rand() * Math.PI * 2, amp });
    total += amp;
  }
  return (t) => parts.reduce((s, p) => s + p.amp * Math.sin((2 * Math.PI * p.cycles * t) / duration + p.phase), 0) / total;
}

// Mouth shapes of speech, as action unit deltas at full strength.
export const VISEMES = {
  aa: { jawDrop: 0.5, lowerLipDown: 0.25 },
  ee: { lipStretch: 0.3, jawDrop: 0.16 },
  oh: { funnel: 0.5, jawDrop: 0.3 },
  oo: { pucker: 0.5, funnel: 0.25, jawDrop: 0.1 },
  mm: { mouthClose: 0.5, lipPress: 0.3 },
  ff: { upperLipRaise: 0.22, lipRoll: 0.5, jawDrop: 0.08 },
  ih: { jawDrop: 0.2, lipStretch: 0.12 },
};
const VISEME_ORDER = ['aa', 'ih', 'oh', 'ee', 'mm', 'aa', 'oo', 'ff', 'ih', 'ee'];

/** Syllables between `from` and `to`, with short pauses between words. */
export function syllables(rand, from, to) {
  const out = [];
  let t = from;
  let inWord = 0;
  while (t < to - 0.08) {
    const len = 0.1 + rand() * 0.12;
    const viseme = VISEME_ORDER[Math.floor(rand() * VISEME_ORDER.length)];
    out.push({ t0: t, t1: Math.min(to, t + len), viseme, amp: 0.55 + rand() * 0.45 });
    t += len * (0.85 + rand() * 0.2);
    if (++inWord >= 2 + Math.floor(rand() * 3)) { inWord = 0; t += 0.07 + rand() * 0.2; }
  }
  return out;
}

/** Mouth deltas of a syllable list at time t. Neighbouring syllables overlap a little, as real articulation does. */
export function speechDeltas(list, t) {
  const out = {};
  for (const s of list) {
    const pad = 0.025;
    if (t < s.t0 - pad || t > s.t1 + pad) continue;
    const x = (t - s.t0) / Math.max(1e-3, s.t1 - s.t0);
    const env = Math.sin(Math.PI * clamp01(x)) ** 0.7 * s.amp;
    for (const [au, v] of Object.entries(VISEMES[s.viseme])) out[au] = Math.max(out[au] ?? 0, v * env);
  }
  return out;
}
