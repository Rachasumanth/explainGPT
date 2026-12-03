import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BeatResponseSchema, DoubtDirectionResponseSchema, OutlineResponseSchema } from '../../backend/src/director/api.ts';
import { buildFilter } from '../video/lib/assemble.mjs';
import { LESSONS, answerFor, lessonFor } from '../video/fixtures/lessons.mjs';
import { scriptSchema, wordCount } from '../video/lib/script.mjs';
import { captionChunks, cuesFor, srtTime, toSrt } from '../video/lib/srt.mjs';
import { check, layout } from '../video/lib/timeline.mjs';
import { judge } from '../video/lib/verify.mjs';
import { narrationHash, pickVoice, readKey } from '../video/lib/tts.mjs';

const script = scriptSchema.parse(JSON.parse(readFileSync(new URL('../video/script.json', import.meta.url), 'utf8')));

describe('script', () => {
  it('keeps the narration under 300 words', () => {
    expect(wordCount(script)).toBeLessThan(300);
  });

  it('tells the story in the order of the brief: problem first, then the app, then the close', () => {
    const ids = script.scenes.map((s) => s.id);
    expect(ids.indexOf('night')).toBeLessThan(ids.indexOf('lesson'));
    expect(ids.at(-1)).toBe('end');
  });
});

describe('fixtures', () => {
  for (const [name, lesson] of Object.entries(LESSONS)) {
    it(`${name}: outline, every beat and the doubt answer pass the backend contract`, () => {
      const meta = answerFor('/api/lesson/outline', { topic: lesson.outline.title }).meta;
      expect(OutlineResponseSchema.safeParse({ outline: lesson.outline, meta }).success).toBe(true);
      lesson.beats.forEach((_, i) => {
        const wire = answerFor('/api/lesson/beat', { topic: lesson.outline.title, index: i });
        expect(BeatResponseSchema.safeParse(wire).success, `beat ${i}`).toBe(true);
      });
      expect(lesson.outline.beats.length).toBe(lesson.beats.length);
      if (lesson.doubt) expect(DoubtDirectionResponseSchema.safeParse(answerFor('/api/doubt', { topic: lesson.outline.title })).success).toBe(true);
    });
  }

  it('finds the lesson from the words a student types', () => {
    expect(lessonFor('how a rocket reaches space')).toBe(LESSONS.rocket);
    expect(lessonFor('the water cycle')).toBe(LESSONS.water);
    expect(lessonFor('something else')).toBeUndefined();
  });

  it('only names objects and actions the catalog has', () => {
    const catalog = JSON.parse(readFileSync(new URL('../../web/public/models/equipment/catalog.json', import.meta.url), 'utf8'));
    const byId = new Map(catalog.map((e) => [e.id, e]));
    const common = new Set(['highlight', 'isolate', 'explode', 'assemble', 'rotate', 'reset', 'label']);
    for (const lesson of Object.values(LESSONS)) {
      for (const beat of [...lesson.beats, ...(lesson.doubt ? [lesson.doubt] : [])]) {
        const entry = beat.objectId ? byId.get(beat.objectId) : undefined;
        if (beat.objectId) expect(entry, `object ${beat.objectId}`).toBeDefined();
        for (const line of beat.lines) {
          for (const cue of line.equipment) {
            const known = common.has(cue.action) || (entry ?? byId.get('rocket')).actions.some((a) => a.id === cue.action);
            expect(known, `${cue.action}`).toBe(true);
          }
        }
      }
    }
  });
});

describe('narration cache', () => {
  it('keys the cache on text, voice and settings', () => {
    const a = narrationHash('hello there', 'voiceA');
    expect(narrationHash('hello there', 'voiceA')).toBe(a);
    expect(narrationHash(' hello there ', 'voiceA')).toBe(a);
    expect(narrationHash('hello there!', 'voiceA')).not.toBe(a);
    expect(narrationHash('hello there', 'voiceB')).not.toBe(a);
  });

  it('prefers Sarah, then Alice, then Matilda', () => {
    const voices = [{ name: 'Matilda - Knowledgable', voice_id: 'm' }, { name: 'Alice - Clear', voice_id: 'a' }, { name: 'Sarah - Mature', voice_id: 's' }];
    expect(pickVoice(voices)).toEqual({ id: 's', name: 'Sarah - Mature' });
    expect(pickVoice(voices.slice(0, 2))?.id).toBe('a');
    expect(pickVoice([{ name: 'Roger', voice_id: 'r' }])).toBeUndefined();
  });

  it('reads the key from the environment first and never needs the file', () => {
    expect(readKey({ ELEVENLABS_API_KEY: ' abc ' }, '/nonexistent')).toBe('abc');
    expect(readKey({}, '/nonexistent')).toBeUndefined();
  });
});

describe('captions', () => {
  it('formats SRT times', () => {
    expect(srtTime(0)).toBe('00:00:00,000');
    expect(srtTime(61.5)).toBe('00:01:01,500');
    expect(srtTime(3723.004)).toBe('01:02:03,004');
  });

  it('splits at sentence ends and keeps every character', () => {
    const text = 'Type any topic. Ms. Nova says hello, and gets started. The board fills in while she talks.';
    const chunks = captionChunks(text);
    expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(text);
  });

  it('keeps a title with its name and joins very short sentences', () => {
    expect(captionChunks('Type any topic, and Ms. Nova says hello and gets started.')).toEqual(['Type any topic, and Ms. Nova says hello and gets started.']);
    expect(captionChunks('So you ask a chatbot. You get a wall of text. No board. No pictures. Nothing to look at.')).toEqual([
      'So you ask a chatbot. You get a wall of text.',
      'No board. No pictures. Nothing to look at.',
    ]);
    expect(captionChunks('Lost? Interrupt her. She stops, answers, and then carries on with the lesson.')).toHaveLength(1);
  });

  it('spreads the cues over the audio without gaps', () => {
    const cues = cuesFor('One. Two two. Three three three.', 10, 6);
    expect(cues[0].start).toBe(10);
    expect(cues.at(-1).end).toBeCloseTo(16, 6);
    for (let i = 1; i < cues.length; i++) expect(cues[i].start).toBeCloseTo(cues[i - 1].end, 9);
    expect(toSrt(cues).trim().split('\n\n').length).toBe(cues.length);
  });
});

describe('timeline', () => {
  const scenes = [
    { id: 'a', seconds: 10, narration: [{ text: 'first', offset: 1, seconds: 4 }] },
    { id: 'b', seconds: 40, narration: [{ text: 'second', mark: 'go', offset: -1, seconds: 5 }] },
    { id: 'c', seconds: 50, narration: [] },
  ];

  it('overlaps scenes by the crossfade and places marks relative to the scene start', () => {
    const lay = layout(scenes, { b: { go: 8 } }, 0.5);
    expect(lay.placed.map((p) => p.start)).toEqual([0, 9.5, 49]);
    expect(lay.total).toBe(99);
    expect(lay.lines.map((l) => l.start)).toEqual([1, 9.5 + 7]);
  });

  it('fails loudly on a mark the recording did not set', () => {
    expect(() => layout(scenes, {}, 0.5)).toThrow(/mark "go"/);
  });

  it('reports overlap, overrun and a video outside 90 to 120 seconds', () => {
    const lay = layout(scenes, { b: { go: 8 } }, 0.5);
    expect(check(lay)).toEqual([]);
    const tight = layout([{ id: 'x', seconds: 100, narration: [{ text: 'one', offset: 0, seconds: 5 }, { text: 'two', offset: 4.9, seconds: 3 }] }], {}, 0.5);
    expect(check(tight).some((p) => p.includes('previous line ends'))).toBe(true);
    expect(check(layout([{ id: 'x', seconds: 50, narration: [] }], {}, 0.5)).some((p) => p.includes('90 to 120'))).toBe(true);
  });
});

describe('mix', () => {
  it('delays each narration line to its place and ducks the music with the narration', () => {
    const f = buildFilter({
      clips: [{ seconds: 10 }, { seconds: 10 }],
      narration: [{ start: 1.25 }, { start: 12 }],
      total: 19.5,
      crossfade: 0.5,
    });
    expect(f).toContain('xfade=transition=fade:duration=0.5:offset=9.500');
    expect(f).toContain('adelay=1250|1250');
    expect(f).toContain('adelay=12000|12000');
    expect(f).toContain('sidechaincompress');
    expect(f).toContain('loudnorm=I=-14');
  });
});

describe('output check', () => {
  const good = { streams: [{ codec_type: 'video', codec_name: 'h264', width: 1920, height: 1080, avg_frame_rate: '30/1' }, { codec_type: 'audio', codec_name: 'aac' }], format: { duration: '100.2' } };

  it('accepts a 1080p30 h264 and aac file of the right length and size', () => {
    expect(judge(good, 20e6)).toEqual([]);
  });

  it('names each way the file can miss PV-1', () => {
    const bad = { streams: [{ codec_type: 'video', codec_name: 'vp9', width: 1280, height: 720, avg_frame_rate: '25/1' }], format: { duration: '130' } };
    expect(judge(bad, 50e6)).toHaveLength(6);
  });
});
