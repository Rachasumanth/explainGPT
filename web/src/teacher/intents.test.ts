import { describe, expect, it } from 'vitest';
import { GESTURES } from '../lib/schema';
import { INTENTS, createPicker, GESTURE_RULES, pickExpression, planGesture, type ClipMeta } from './intents';
import { buildTimeline } from './lipsync';
import manifest from '../../public/anim/body_manifest.json';
import faceManifest from '../../public/anim/face_manifest.json';
import { EMOTIONS } from '../lib/schema';

const clips = manifest as ClipMeta[];
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

describe('gesture rules against the real manifest', () => {
  it('every schema gesture has a rule and the clips to back it', () => {
    const picker = createPicker(() => clips, seeded(1));
    for (const g of GESTURES) {
      expect(GESTURE_RULES[g]).toBeDefined();
      expect(INTENTS).toContain(GESTURE_RULES[g].intent);
      expect(picker.forGesture(g), g).toBeDefined();
    }
  });

  it('prefers the named clips for a gesture', () => {
    const picker = createPicker(() => clips, seeded(2));
    // A preference matches the name or the library keywords, the library clips are named after their source ("gesture_open_welcome").
    const says = (c: ClipMeta, re: RegExp) => re.test(`${c.name} ${c.keywords ?? ''}`);
    for (let i = 0; i < 20; i++) expect(says(picker.forGesture('wave_greet')!, /wave/)).toBe(true);
    for (let i = 0; i < 20; i++) expect(says(picker.forGesture('point_equipment')!, /point|guide/)).toBe(true);
  });

  it('does not repeat the same clip twice in a row', () => {
    const picker = createPicker(() => clips, seeded(3));
    let prev = '';
    for (let i = 0; i < 50; i++) {
      const c = picker.forGesture('explain')!;
      expect(c.name).not.toBe(prev);
      prev = c.name;
    }
  });

  it('varies idles and keeps calm delivery away from big chops', () => {
    const picker = createPicker(() => clips, seeded(4));
    const idles = new Set(Array.from({ length: 30 }, () => picker.forIntent('idle')!.name));
    expect(idles.size).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < 40; i++) expect(picker.forGesture('count_steps', 0.2)!.name).not.toMatch(/chop|both/);
  });

  it('picks lesson gestures from the whole library, and only from clips marked for the lesson', () => {
    const picker = createPicker(() => clips, seeded(9));
    const seen = new Set<string>();
    for (const g of GESTURES) for (let i = 0; i < 60; i++) { const c = picker.forGesture(g)!; if (c) seen.add(c.name); }
    for (const n of seen) { const c = clips.find((x) => x.name === n)!; expect(c.lesson, n).not.toBe(false); expect(c.fit, n).not.toBe('weak'); }
    // The older lesson clips and the library clips both take part.
    expect([...seen].some((n) => clips.find((c) => c.name === n)!.category === 'lesson_core')).toBe(true);
    expect([...seen].some((n) => clips.find((c) => c.name === n)!.category !== 'lesson_core')).toBe(true);
  });

  it('only idles on clips that stand, hang the arms and loop', () => {
    const picker = createPicker(() => clips, seeded(10));
    for (let i = 0; i < 80; i++) {
      const c = picker.forIntent('idle')!;
      expect(c.upright, c.name).not.toBe(false);
      expect(c.armsDown, c.name).not.toBe(false);
      expect(c.loop, c.name).toBe(true);
    }
  });

  it('returns undefined when the intent has no loaded clips yet', () => {
    expect(createPicker(() => [], seeded(1)).forGesture('explain')).toBeUndefined();
  });

  it('keeps a single clip when there is no alternative', () => {
    const one = clips.filter((c) => c.name === 'reassure_nod');
    const picker = createPicker(() => one, seeded(1));
    expect(picker.forIntent('reassure')!.name).toBe('reassure_nod');
    expect(picker.forIntent('reassure')!.name).toBe('reassure_nod');
  });
});

describe('expressions', () => {
  const face = (faceManifest.clips as Array<{ name: string; expression: string }>).filter((c) => c.expression !== 'blink' && !c.name.startsWith('brow'));

  it('has variants for every emotion in the schema', () => {
    for (const e of EMOTIONS) expect(pickExpression(face, e, seeded(1)), e).toBeDefined();
  });

  it('avoids the previous variant', () => {
    for (let i = 0; i < 20; i++) expect(pickExpression(face, 'happy', seeded(i + 5), 'happy_soft')!.name).not.toBe('happy_soft');
  });
});

describe('planGesture', () => {
  const tl = buildTimeline('Photosynthesis happens inside the leaves of every green plant. Chlorophyll absorbs sunlight.');

  it('lands the stroke on a stressed word', () => {
    const plan = planGesture(tl, 0.8);
    expect(plan.wordIndex).toBeDefined();
    const w = tl.words[plan.wordIndex!]!;
    expect(plan.delayMs + 800).toBeCloseTo(w.startMs);
    expect(plan.delayMs).toBeGreaterThanOrEqual(0);
  });

  it('skips stressed words that come too early for the clip', () => {
    const first = tl.words[tl.stress[0]!.wordIndex]!;
    expect(first.startMs).toBe(0);
    // A 0.8 s stroke cannot land on a word that starts at 0, so it takes the next one.
    expect(planGesture(tl, 0.8).wordIndex).toBe(tl.stress[1]!.wordIndex);
  });

  it('gives up when the clip is longer than the line', () => {
    expect(planGesture(tl, 100).wordIndex).toBeUndefined();
  });

  it('falls back to a short offset with no stressed word', () => {
    const plan = planGesture(buildTimeline('ok so it is a go'), 1);
    expect(plan.wordIndex).toBeUndefined();
    expect(plan.delayMs).toBeGreaterThanOrEqual(250);
  });

  it('respects a minimum start time for a follow-up gesture', () => {
    const plan = planGesture(tl, 0.5, 4000);
    expect(plan.delayMs).toBeGreaterThanOrEqual(4000);
  });
});

describe('expression choice for a lesson emotion', () => {
  it('never shows a sleepy or bored face for focused when an engaged clip exists', () => {
    const face = [
      { name: 'sleepy_full', expression: 'focused', emotion: 'sleepy' },
      { name: 'bored_big', expression: 'focused', emotion: 'bored' },
      { name: 'calm_k2', expression: 'focused', emotion: 'calm' },
    ];
    for (let i = 0; i < 40; i++) expect(pickExpression(face, 'focused', seeded(i + 3))!.name).toBe('calm_k2');
  });
  it('still plays a disengaged clip when it is the only one', () => {
    expect(pickExpression([{ name: 'sleepy_full', expression: 'focused', emotion: 'sleepy' }], 'focused', seeded(2))!.name).toBe('sleepy_full');
  });
});
