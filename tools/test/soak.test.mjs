import { describe, expect, it } from 'vitest';
import { BeatResponseSchema, DoubtDirectionResponseSchema, OutlineResponseSchema } from '../../backend/src/director/api';
import { ChatResponseSchema } from '../../backend/src/lib/schema';
import { beatFor, chatFor, doubtFor, outlineFor, route, wav, wordTimes } from '../lib/soak-mock.mjs';
import { growth, summarizeTimers } from '../lib/soak-probe.mjs';

// If the app cannot read the canned answers it plays a template lesson, and the soak would test the wrong thing.
describe('soak canned backend', () => {
  const meta = { provider: 'soak-mock', model: 'canned', latencyMs: 12, totalMs: 12, usage: {}, fallbackFrom: [], agents: [], usedRules: false };

  it('gives an outline the web app accepts', () => {
    const outline = outlineFor('how rockets work');
    expect(OutlineResponseSchema.parse({ outline, meta }).outline.beats).toHaveLength(4);
  });

  it('gives every beat a direction the web app accepts, with an allowed photo on the image beat', () => {
    for (let i = 0; i < 4; i++) {
      const parsed = BeatResponseSchema.parse(beatFor('how the heart works', i));
      expect(parsed.direction.lines.length).toBeGreaterThan(0);
      expect(parsed.image === null).toBe(i !== 2);
      if (parsed.image) expect(new URL(parsed.image.url).hostname).toBe('images.unsplash.com');
    }
  });

  it('names the topic in the narration, so a late answer of another lesson can be told apart', () => {
    expect(beatFor('how volcano erupt', 1).direction.lines[0].text).toMatch(/volcano/);
    expect(beatFor('how the heart works', 1).direction.lines[0].text).toMatch(/heart/);
  });

  it('gives a doubt answer and a chat reply the web app accepts', () => {
    expect(DoubtDirectionResponseSchema.parse(doubtFor()).direction.lines).toHaveLength(1);
    expect(ChatResponseSchema.parse(chatFor()).reply.text.length).toBeGreaterThan(0);
  });

  it('holds back the later beats longer than the first, and logs what it served', () => {
    const log = [];
    const ctx = { delays: { outline: 1, firstBeat: 2, laterBeat: 3, doubt: 4, chat: 5 }, log, now: () => 10 };
    const call = (path, body) => route({ url: `http://x${path}`, method: 'POST', body: JSON.stringify(body) }, ctx);
    expect(call('/api/lesson/beat', { topic: 't', index: 0 }).delayMs).toBe(2);
    expect(call('/api/lesson/beat', { topic: 't', index: 2 }).delayMs).toBe(3);
    expect(log.map((l) => l.what)).toEqual(['beat', 'beat']);
    expect(call('/api/unknown', {})).toBeNull();
  });

  it('writes a wav of the asked length and word times inside it', () => {
    const w = wav(1);
    expect(w.toString('ascii', 0, 4)).toBe('RIFF');
    expect(w.readUInt32LE(24)).toBe(22050);
    expect(w.length).toBe(44 + 22050 * 2);
    const times = wordTimes('one two three', 3);
    expect(times).toEqual([[0, 0], [4, 1000], [8, 2000]]);
  });
});

describe('soak probe summaries', () => {
  it('lists only what grew', () => {
    expect(growth({ a: 1, b: 2 }, { a: 1, b: 3, c: 1 })).toEqual({ b: 1, c: 1 });
    expect(growth({ a: 2 }, { a: 1 })).toEqual({});
  });

  it('keeps long timers and groups them by where they were made', () => {
    const probe = { timeouts: [{ site: 'x', remaining: 5000 }, { site: 'x', remaining: 2000 }, { site: 'y', remaining: 300 }] };
    expect(summarizeTimers(probe, 1000)).toEqual({ x: 2 });
  });
});
