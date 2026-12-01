import { describe, expect, it } from 'vitest';
import {
  buildTimeline,
  createLipSync,
  createSmoother,
  poseFor,
  VISEMES,
  visemeAt,
  wordToVisemes,
} from './lipsync';

describe('wordToVisemes', () => {
  it('maps letters to mouth shapes', () => {
    expect(wordToVisemes('map')).toEqual(['PP', 'aa', 'PP']);
    expect(wordToVisemes('five')).toEqual(['FF', 'E', 'FF']);
    expect(wordToVisemes('moon')).toEqual(['PP', 'OU', 'DD']);
  });

  it('treats digraphs as one shape', () => {
    expect(wordToVisemes('thing')).toEqual(['TH', 'E', 'DD']);
    expect(wordToVisemes('ship')).toEqual(['SS', 'E', 'PP']);
  });

  it('always returns something and only known shapes', () => {
    for (const w of ['rhythm', 'h', 'x', '2024', "don't", 'Ünïcode']) {
      const v = wordToVisemes(w);
      expect(v.length).toBeGreaterThan(0);
      for (const s of v) expect(VISEMES).toContain(s);
    }
  });
});

describe('buildTimeline', () => {
  const text = 'Water evaporates from the ocean. Then it rises, and cools!';
  const t = buildTimeline(text);

  it('has ordered, non overlapping events that stay inside their word', () => {
    let prevEnd = 0;
    for (const e of t.events) {
      expect(e.startMs).toBeGreaterThanOrEqual(prevEnd - 1e-6);
      expect(e.endMs).toBeGreaterThan(e.startMs);
      const w = t.words[e.wordIndex]!;
      expect(e.startMs).toBeGreaterThanOrEqual(w.startMs - 1e-6);
      expect(e.endMs).toBeLessThanOrEqual(w.endMs + 1e-6);
      prevEnd = e.endMs;
    }
  });

  it('closes the mouth between sentences and after the end', () => {
    const afterOcean = t.words.find((w) => w.text === 'ocean')!;
    expect(visemeAt(t, afterOcean.endMs + afterOcean.pauseMs / 2)).toBe('sil');
    expect(visemeAt(t, t.totalMs + 500)).toBe('sil');
  });

  it('speaks slower at a lower rate', () => {
    expect(buildTimeline(text, 0.7).totalMs).toBeGreaterThan(buildTimeline(text, 1.3).totalMs * 1.5);
  });

  it('flags long content words and question ends as stress', () => {
    const tl = buildTimeline('Photosynthesis happens in leaves. Why do plants need light?');
    const stressed = tl.stress.map((s) => tl.words[s.wordIndex]!.text);
    expect(stressed).toContain('Photosynthesis');
    expect(stressed).toContain('light');
    expect(tl.stress.find((s) => tl.words[s.wordIndex]!.text === 'light')?.kind).toBe('inner');
  });

  it('keeps stress events apart', () => {
    const tl = buildTimeline('Gravity, magnetism, electricity, friction, pressure, momentum, acceleration.');
    for (let i = 1; i < tl.stress.length; i++) {
      const a = tl.words[tl.stress[i - 1]!.wordIndex]!.startMs;
      const b = tl.words[tl.stress[i]!.wordIndex]!.startMs;
      expect(b - a).toBeGreaterThanOrEqual(1500);
    }
  });

  it('handles empty text', () => {
    const tl = buildTimeline('');
    expect(tl.events).toEqual([]);
    expect(tl.totalMs).toBe(0);
  });
});

describe('poses', () => {
  it('only drive channels the face manifest hands to lip sync', () => {
    const owned = new Set([
      'jawOpen', 'jawForward', 'jawLeft', 'jawRight', 'mouthClose', 'mouthFunnel', 'mouthPucker', 'mouthLeft', 'mouthRight',
      'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper', 'mouthLowerDownLeft', 'mouthLowerDownRight',
      'mouthUpperUpLeft', 'mouthUpperUpRight', 'mouthStretchLeft', 'mouthStretchRight', 'tongueOut',
    ]);
    for (const v of VISEMES) for (const k of Object.keys(poseFor(v))) expect(owned.has(k), `${v}.${k}`).toBe(true);
  });
});

describe('smoother at 60 fps', () => {
  const dt = 1 / 60;

  it('rises toward the target without overshoot', () => {
    const s = createSmoother();
    let prev = 0;
    for (let i = 0; i < 30; i++) {
      const v = s.step({ jawOpen: 0.6 }, dt).jawOpen ?? 0;
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeLessThanOrEqual(0.6);
      prev = v;
    }
    expect(prev).toBeGreaterThan(0.58);
  });

  it('releases slower than it attacks', () => {
    const up = createSmoother();
    const down = createSmoother();
    let a = 0;
    for (let i = 0; i < 4; i++) a = up.step({ jawOpen: 1 }, dt).jawOpen ?? 0;
    for (let i = 0; i < 60; i++) down.step({ jawOpen: 1 }, dt);
    let b = 1;
    for (let i = 0; i < 4; i++) b = down.step({}, dt).jawOpen ?? 0;
    expect(a).toBeGreaterThan(1 - b);
  });

  it('drops channels that have decayed to nothing', () => {
    const s = createSmoother();
    s.step({ mouthFunnel: 1 }, dt);
    let out = {};
    for (let i = 0; i < 120; i++) out = s.step({}, dt);
    expect(out).toEqual({});
  });
});

describe('lip sync session', () => {
  const text = 'The water cycle moves water around the planet.';

  it('stays on the estimate when no boundaries arrive', () => {
    const s = createLipSync(text, 1, 1000);
    expect(s.estimatedMs(1000 + 500)).toBeCloseTo(500);
  });

  it('re-anchors to the engine word times and rescales what follows', () => {
    const s = createLipSync(text, 1, 0);
    const words = s.timeline.words;
    // The engine speaks 1.5x slower than the estimate.
    s.onBoundary(words[0]!.start, 0);
    s.onBoundary(words[3]!.start, words[3]!.startMs * 1.5);
    const est = s.estimatedMs(words[3]!.startMs * 1.5 + 300);
    expect(est).toBeGreaterThan(words[3]!.startMs);
    expect(est).toBeLessThan(words[3]!.startMs + 300);
  });

  it('is monotonic even when boundaries jitter', () => {
    const s = createLipSync(text, 1, 0);
    const words = s.timeline.words;
    let last = -Infinity;
    words.forEach((w, i) => {
      const at = w.startMs * 1.2 + (i % 2 ? 30 : -30);
      s.onBoundary(w.start, at);
      const est = s.estimatedMs(at + 1);
      expect(est).toBeGreaterThan(last - 40);
      last = est;
    });
  });

  it('opens the mouth while a vowel is being spoken and closes after', () => {
    const s = createLipSync(text, 1, 0);
    let peak = 0;
    for (let t = 0; t < s.timeline.totalMs; t += 1000 / 60) {
      peak = Math.max(peak, s.update(t, 1 / 60).weights.jawOpen ?? 0);
    }
    expect(peak).toBeGreaterThan(0.3);
    let end = {} as Record<string, number>;
    for (let i = 0; i < 90; i++) end = s.update(s.timeline.totalMs + 500 + i * 16, 1 / 60).weights;
    expect(end.jawOpen ?? 0).toBeLessThan(0.01);
  });

  it('reports each stressed word once and the spoken position', () => {
    const s = createLipSync('Photosynthesis needs sunlight, carbon dioxide, and water.', 1, 0);
    const seen: number[] = [];
    let chars = 0;
    for (let t = 0; t < s.timeline.totalMs + 200; t += 1000 / 60) {
      const f = s.update(t, 1 / 60);
      seen.push(...f.stress.map((x) => x.wordIndex));
      chars = f.charIndex;
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBe(s.timeline.stress.length);
    expect(chars).toBeGreaterThan(30);
  });

  it('goes quiet after stop', () => {
    const s = createLipSync(text);
    for (let t = 0; t < 600; t += 16) s.update(t, 1 / 60);
    s.stop();
    let w = {} as Record<string, number>;
    for (let i = 0; i < 90; i++) w = s.update(700 + i * 16, 1 / 60).weights;
    expect(w.jawOpen ?? 0).toBeLessThan(0.01);
  });
});

describe('lip sync start', () => {
  it('restarts the clock and forgets old boundaries', () => {
    const s = createLipSync('The water cycle moves water around.', 1, 0);
    s.onBoundary(s.timeline.words[2]!.start, 900);
    s.start(5000);
    expect(s.estimatedMs(5400)).toBeCloseTo(400);
  });
});
