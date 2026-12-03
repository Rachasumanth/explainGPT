import { describe, expect, it } from 'vitest';
import { BeatDirectionSchema } from '../lib/direction';
import { DirectionError, needsRetry, speakableText, validateDirection, validateDoubtDirection } from './validate';
import { ROCKET } from './testing';

const base = (lines: unknown[], over: Record<string, unknown> = {}) => ({
  title: 'T', lighting: 'presentation', slide: { layout: 'bullets', title: 'S', bullets: ['a', 'b'] }, lines, ...over,
});
const line = (over: Record<string, unknown> = {}) => ({ text: 'Hello there, friend.', emotion: 'happy', gesture: 'explain', ...over });

describe('validateDirection', () => {
  it('accepts a clean direction and counts nothing dropped', () => {
    const { value, stats } = validateDirection(base([line({ shot: 'front', equipment: [{ action: 'ignite', part: 'Engine bell' }] })], { objectId: 'rocket' }), { object: ROCKET });
    expect(value.lines[0]!.equipment).toEqual([{ action: 'ignite', part: 'part_engine' }]);
    expect(value.objectId).toBe('rocket');
    expect(stats.dropped).toBe(0);
    expect(stats.cues).toBe(4);
  });

  it('resolves parts by id, id without prefix, or label, and nothing else', () => {
    const cue = (part: string) => validateDirection(base([line({ equipment: [{ action: 'highlight', part }] })]), { object: ROCKET }).value.lines[0]!.equipment;
    expect(cue('part_fairing')).toEqual([{ action: 'highlight', part: 'part_fairing' }]);
    expect(cue('FAIRING')).toEqual([{ action: 'highlight', part: 'part_fairing' }]);
    expect(cue('payload fairing')).toEqual([{ action: 'highlight', part: 'part_fairing' }]);
    expect(cue('cockpit')).toEqual([]);
  });

  it('drops actions that need a part when none is given, and unknown actions', () => {
    const { value, stats } = validateDirection(base([line({ equipment: [{ action: 'label' }, { action: 'explode' }, { action: 'open_hatch' }] })]), { object: ROCKET });
    expect(value.lines[0]!.equipment).toEqual([{ action: 'explode' }]);
    expect(stats.dropped).toBe(2);
    expect(stats.problems.join(' ')).toContain('needs a part');
  });

  it('replaces a wrong object id with the real one and counts it', () => {
    const { value, stats } = validateDirection(base([line()], { objectId: 'moon' }), { object: ROCKET });
    expect(value.objectId).toBe('rocket');
    expect(stats.dropped).toBe(1);
  });

  it('removes everything about an object when none was chosen', () => {
    const { value, stats } = validateDirection(
      base([line({ shot: 'lab_bench', look: 'equipment', equipment: [{ action: 'rotate' }] })], { objectId: 'rocket' }),
      {},
    );
    expect(value.objectId).toBeUndefined();
    expect(value.lines[0]).toMatchObject({ equipment: [], look: 'board' });
    expect(value.lines[0]!.shot).toBeUndefined();
    expect(needsRetry(stats)).toBe(true);
  });

  it('turns an unknown shot into no shot, not into "front"', () => {
    const { value } = validateDirection(base([line({ shot: 'crane over the roof' })]));
    expect(value.lines[0]!.shot).toBeUndefined();
  });

  it('accepts enum values in loose spelling, like the schema does', () => {
    const { value } = validateDirection(base([line({ shot: 'Board Focus', emotion: 'Warm-Welcome', zone: 'table center' })], { lighting: 'Warm Welcome' }));
    expect(value.lighting).toBe('warm_welcome');
    expect(value.lines[0]).toMatchObject({ shot: 'board_focus', emotion: 'warm_welcome', zone: 'table_center' });
  });

  it('keeps greetings to the first line of the first beat', () => {
    const lines = [line({ emotion: 'warm_welcome', gesture: 'wave_greet' }), line({ emotion: 'warm_welcome', gesture: 'open_welcome' })];
    const first = validateDirection(base(lines, { lighting: 'warm_welcome' }), { position: { index: 0, total: 5 } }).value;
    expect(first.lighting).toBe('warm_welcome');
    expect(first.lines.map((l) => [l.emotion, l.gesture])).toEqual([['warm_welcome', 'wave_greet'], ['happy', 'explain']]);
    const later = validateDirection(base(lines, { lighting: 'warm_welcome' }), { position: { index: 2, total: 5 } }).value;
    expect(later.lighting).toBe('presentation');
    expect(later.lines.map((l) => [l.emotion, l.gesture])).toEqual([['happy', 'explain'], ['happy', 'explain']]);
    // Without a position nothing is touched, for callers that validate a single line out of context.
    expect(validateDirection(base(lines)).value.lines[1]!.emotion).toBe('warm_welcome');
  });

  it('drops a zone that repeats the one before it, since staying put is the default', () => {
    const { value } = validateDirection(base([line({ zone: 'board_center' }), line({ zone: 'board_center' }), line({ zone: 'table_left' }), line({ zone: 'board_center' })]));
    expect(value.lines.map((l) => l.zone)).toEqual(['board_center', undefined, 'table_left', 'board_center']);
  });

  it('keeps at most 3 cues per line instead of losing all of them', () => {
    const cues = Array.from({ length: 5 }, () => ({ action: 'rotate' }));
    expect(validateDirection(base([line({ equipment: cues })]), { object: ROCKET }).value.lines[0]!.equipment).toHaveLength(3);
  });

  it('cleans text to something speakable', () => {
    expect(speakableText('**Look** at <b>this</b> 🚀 http://x.test/a_b `now`')).toBe('Look at this now');
    const { value } = validateDirection(base([line({ text: '<script>alert(1)</script>Hi there!', bodyQuery: 'wave <hello>; rm -rf' })]));
    // Tags go (the board and the HUD use textContent anyway), the text between them is only text.
    expect(value.lines[0]!.text).not.toMatch(/[<>]/);
    expect(value.lines[0]!.text).toContain('Hi there!');
    expect(value.lines[0]!.bodyQuery).toBe('wave hello rm rf');
  });

  it('removes an opening that praises an answer nobody gave', async () => {
    const { withoutPretendedListening: f } = await import('./validate');
    expect(f('Great choice! Let us picture that food as a pizza.')).toBe('Let us picture that food as a pizza.');
    expect(f('Exactly! The engine pushes gas down.')).toBe('The engine pushes gas down.');
    expect(f("That's right, the heart is a pump.")).toBe('The heart is a pump.');
    // Plain uses of the same words stay.
    expect(f('Good heart health starts with sleep.')).toBe('Good heart health starts with sleep.');
    expect(f('Exactly')).toBe('Exactly');
  });

  it('drops highlights that point past the slide', () => {
    const { value } = validateDirection(base([line({ highlight: 1 }), line({ highlight: 5 })]));
    expect(value.lines.map((l) => l.highlight)).toEqual([1, undefined]);
  });

  it('builds a slide from the outline when the model left it out, and a title', () => {
    const { value, stats } = validateDirection({ lines: [line()] }, { outlineBeat: { title: 'Gravity', goal: '', keyPoints: ['Pulls down'], visual: 'none' } });
    expect(value.slide).toMatchObject({ layout: 'bullets', title: 'Gravity', bullets: ['Pulls down'] });
    expect(value.title).toBe('Gravity');
    expect(stats.problems.join(' ')).toContain('slide');
  });

  it('throws DirectionError for answers it cannot use', () => {
    for (const bad of [null, 'text', 42, [], {}, { lines: [] }, { lines: 'no' }, { lines: [{}] }, { lines: [{ text: '' }] }]) {
      expect(() => validateDirection(bad)).toThrow(DirectionError);
    }
  });

  it('keeps at most 8 lines', () => {
    const { value } = validateDirection(base(Array.from({ length: 12 }, () => line())));
    expect(value.lines).toHaveLength(8);
  });

  it('output always passes the contract schema', () => {
    const { value } = validateDirection(base([line({ shot: 'face_closeup', look: 'student', zone: 'home' })], { image: { query: 'rocket launch', caption: 'Up' } }));
    expect(BeatDirectionSchema.safeParse(value).success).toBe(true);
    expect(value.image).toEqual({ query: 'rocket launch', caption: 'Up' });
  });
});

describe('needsRetry (DS-6)', () => {
  it('is true only when more than half of the cues were dropped', () => {
    expect(needsRetry({ cues: 4, dropped: 2, problems: [] })).toBe(false);
    expect(needsRetry({ cues: 4, dropped: 3, problems: [] })).toBe(true);
    expect(needsRetry({ cues: 0, dropped: 0, problems: [] })).toBe(false);
  });
});

describe('validateDoubtDirection', () => {
  it('takes at most 3 lines and 120 words and leaves the slide out when there is none', () => {
    const long = Array.from({ length: 50 }, () => 'word').join(' ');
    const { value } = validateDoubtDirection({ lines: [line({ text: `${long}.` }), line({ text: `${long}.` }), line({ text: `${long}.` }), line()] });
    expect(value.lines).toHaveLength(2);
    expect(value.slide).toBeUndefined();
    expect(value.lines.map((l) => l.text).join(' ').split(' ').length).toBeLessThanOrEqual(120);
  });

  it('cuts a long last line at a sentence end', () => {
    const first = Array.from({ length: 100 }, () => 'a').join(' ');
    const second = `${Array.from({ length: 10 }, () => 'b').join(' ')}. ${Array.from({ length: 30 }, () => 'c').join(' ')}.`;
    const { value } = validateDoubtDirection({ lines: [line({ text: `${first}.` }), line({ text: second })] });
    expect(value.lines[1]!.text.endsWith('b.')).toBe(true);
  });

  it('applies the same object rules as a beat', () => {
    const { value } = validateDoubtDirection({ lines: [line({ equipment: [{ action: 'ignite' }, { action: 'bogus' }] })] }, { object: ROCKET });
    expect(value.lines[0]!.equipment).toEqual([{ action: 'ignite' }]);
    expect(value.objectId).toBe('rocket');
  });

  it('throws DirectionError for an empty answer', () => {
    expect(() => validateDoubtDirection({ lines: [] })).toThrow(DirectionError);
    expect(() => validateDoubtDirection('x')).toThrow(DirectionError);
  });
});

describe('speakableText with emoji and cut characters', () => {
  it('removes every part of an emoji sequence, not only the pictograph', () => {
    expect(speakableText('Nice work \u{1F44D}\u{1F3FD} team \u{1F468}\u200D\u{1F469}\u200D\u{1F467} go \u{1F1FA}\u{1F1F8} now 1\uFE0F\u20E3 done')).toBe('Nice work team go now 1 done');
  });

  it('never ends in half of a surrogate pair when it cuts at the limit', () => {
    const out = speakableText(`${'a'.repeat(399)}\u{1F600}`);
    expect(out).toBe('a'.repeat(399));
    // The first cut is at 1000 units, in the middle of the emoji.
    const early = speakableText('b '.repeat(498) + 'x\u{1F600}y');
    expect(early).not.toMatch(/[\ud800-\udfff]/);
  });
});
