import { describe, expect, it } from 'vitest';
import type { Line } from '../lib/direction';
import { buildLine, cueWordIndex, sentenceStartsMs, stressWordIndex } from './timeline';

const base: Line = { text: 'Watch the nozzle push hot gas downward, and the rocket rises.', emotion: 'curious', gesture: 'explain', equipment: [] };

describe('timeline', () => {
  it('puts the gesture and the board highlight on the first word', () => {
    const t = buildLine({ ...base, highlight: 2 }, 0);
    expect(t.cues.map((c) => [c.atMs, c.action.kind])).toEqual([[0, 'gesture'], [0, 'highlight']]);
  });

  it('puts an equipment cue on the word that names its part', () => {
    const t = buildLine({ ...base, equipment: [{ action: 'highlight', part: 'nozzle' }] }, 0);
    const cue = t.cues.find((c) => c.action.kind === 'equipment')!;
    const nozzle = t.lip.words.find((w) => w.text === 'nozzle')!;
    expect(cue.atMs).toBe(nozzle.startMs);
  });

  it('puts an equipment cue on the word that names its action', () => {
    const line: Line = { ...base, text: 'Now we explode the rocket to see inside it.', equipment: [{ action: 'explode' }] };
    const t = buildLine(line, 0);
    const word = t.lip.words.find((w) => w.text === 'explode')!;
    expect(t.cues.find((c) => c.action.kind === 'equipment')!.atMs).toBe(word.startMs);
  });

  it('puts a cutaway on the word "cut", not on the valve named later in the line', () => {
    const line: Line = { ...base, text: "I'll cut the heart open so we can watch the tricuspid valve close.", equipment: [{ action: 'cutaway', part: 'part_tricuspid_valve' }] };
    const t = buildLine(line, 0);
    const cut = t.lip.words.find((w) => w.text === 'cut')!;
    expect(t.cues.find((c) => c.action.kind === 'equipment')!.atMs).toBe(cut.startMs);
  });

  it('falls back to the part word when the line does not name the action', () => {
    const line: Line = { ...base, text: 'Look at the nozzle for a moment.', equipment: [{ action: 'highlight', part: 'nozzle' }] };
    const t = buildLine(line, 0);
    const nozzle = t.lip.words.find((w) => w.text === 'nozzle')!;
    expect(t.cues.find((c) => c.action.kind === 'equipment')!.atMs).toBe(nozzle.startMs);
  });

  it('spreads cues that match no word through the line, in order, inside the line', () => {
    const line: Line = { ...base, equipment: [{ action: 'ignite' }, { action: 'liftoff' }, { action: 'cutaway' }] };
    const t = buildLine(line, 0);
    const times = t.cues.filter((c) => c.action.kind === 'equipment').map((c) => c.atMs);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(times).size).toBeGreaterThan(1);
    for (const ms of times) {
      expect(ms).toBeGreaterThanOrEqual(0);
      expect(ms).toBeLessThanOrEqual(t.lip.totalMs);
    }
  });

  it('keeps the order of the model when two cues land on the same word', () => {
    const line: Line = { ...base, text: 'Boom.', equipment: [{ action: 'ignite' }, { action: 'liftoff' }] };
    const t = buildLine(line, 0);
    const names = t.cues.flatMap((c) => (c.action.kind === 'equipment' ? [c.action.cue.action] : []));
    expect(names).toEqual(['ignite', 'liftoff']);
  });

  it('snaps an unmatched cue to a nearby stressed word', () => {
    const line: Line = { ...base, text: 'First we look at it. Then comes the spectacular transformation of everything.', equipment: [{ action: 'x_cue' }] };
    const t = buildLine(line, 0);
    const i = cueWordIndex({ action: 'x_cue' }, 0, 1, t.lip);
    const stressed = t.lip.stress.map((s) => s.wordIndex);
    expect(stressed.length).toBeGreaterThan(0);
    expect(stressed).toContain(i);
  });

  it('carries the onset values the performer applies at the line start', () => {
    const t = buildLine({ ...base, emotion: 'amazed', look: 'board', zone: 'board_left', shot: 'ots_board' }, 3);
    expect(t.index).toBe(3);
    expect(t.onset).toEqual({ emotion: 'amazed', look: 'board', zone: 'board_left', shot: 'ots_board' });
  });

  it('finds a stressed word, or the longest early word when nothing is stressed', () => {
    const t = buildLine({ ...base, text: 'it is a big red cat on the mat' }, 0);
    expect(t.lip.stress).toHaveLength(0);
    expect(stressWordIndex(t.lip)).toBeDefined();
  });

  it('handles an empty-word line without throwing', () => {
    const t = buildLine({ ...base, text: '...', equipment: [{ action: 'highlight' }] }, 0);
    expect(t.cues.find((c) => c.action.kind === 'equipment')!.atMs).toBe(0);
  });
});

describe('sentence starts (DS-19)', () => {
  it('marks the first word of every sentence', () => {
    const t = buildLine({ ...base, text: 'Water rises. It cools in the sky! Then it falls as rain.' }, 0);
    const starts = sentenceStartsMs(t.text, t.lip);
    expect(starts).toHaveLength(3);
    expect(starts[0]).toBe(0);
    expect(starts[1]).toBe(t.lip.words.find((w) => w.text === 'It')!.startMs);
    expect(starts[2]).toBe(t.lip.words.find((w) => w.text === 'Then')!.startMs);
  });

  it('does not split inside a number or after an abbreviation without a space', () => {
    const t = buildLine({ ...base, text: 'Pi is about 3.14 and e is 2.71, so both are small.' }, 0);
    expect(sentenceStartsMs(t.text, t.lip)).toEqual([0]);
  });
});
