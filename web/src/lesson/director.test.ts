import { describe, expect, it, vi } from 'vitest';
import type { AiFailure } from '../ai/client';
import type { Speaking, SpeakOptions } from '../audio/speech';
import { beatResponse, CLOUD_IMAGE, FIXTURE_META, outlineResponse, WATER_BEATS, WATER_OUTLINE } from '../director/fixtures';
import type { BeatRequest } from '../ai/direction-api';
import type { DoubtAnswer, DoubtRequest, ResponseMeta } from '../lib/schema';
import { createDirector, type DirectorScene, type DirectorTeacher } from './director';
import { templateById } from './templates';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
async function settle() {
  for (let i = 0; i < 6; i++) await tick();
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const meta: ResponseMeta = { provider: 'groq', model: 'm1', latencyMs: 700, totalMs: 700, usage: { totalTokens: 900 }, fallbackFrom: [] };
const lesson = templateById('gravity')!;
const answer: DoubtAnswer = { answer: 'Because of mass.', emotion: 'happy', gesture: 'explain' };

interface Line {
  text: string;
  opts: SpeakOptions;
  end(): void;
  /** The voice began: the speech clock starts. */
  start(): void;
  cancelled: boolean;
  spoken: number;
  /** Someone other than the director cancels the line. */
  cancelFromOutside(): void;
}

function setup(extra: Partial<Parameters<typeof createDirector>[0]> = {}) {
  const lines: Line[] = [];
  const clock = { ms: 0 };
  const speech = {
    available: true,
    cancel: () => lines.at(-1)?.end(),
    speak(text: string, opts: SpeakOptions = {}): Speaking {
      const d = deferred<'ended' | 'cancelled'>();
      const line: Line = { text, opts, cancelled: false, spoken: 0, end: () => d.resolve('ended'), cancelFromOutside: () => d.resolve('cancelled'), start: () => opts.onStart?.(clock.ms) };
      lines.push(line);
      return {
        done: d.promise,
        mode: () => 'engine',
        spokenChars: () => line.spoken,
        cancel: () => {
          line.cancelled = true;
          d.resolve('cancelled');
        },
      };
    },
  };

  const outlineCalls: Array<ReturnType<typeof deferred<unknown>>> = [];
  const beatCalls: Array<{ req: BeatRequest; d: ReturnType<typeof deferred<unknown>> }> = [];
  const doubtCalls: Array<{ req: DoubtRequest & { objectId?: string }; d: ReturnType<typeof deferred<unknown>> }> = [];
  const ai = {
    outline: vi.fn(() => {
      const d = deferred<unknown>();
      outlineCalls.push(d);
      return d.promise as never;
    }),
    beat: vi.fn((req: BeatRequest) => {
      const d = deferred<unknown>();
      beatCalls.push({ req, d });
      return d.promise as never;
    }),
    doubt: vi.fn((req: DoubtRequest & { objectId?: string }) => {
      const d = deferred<unknown>();
      doubtCalls.push({ req, d });
      return d.promise as never;
    }),
  };

  const scene = {
    board: { show: vi.fn(async () => undefined), highlight: vi.fn(), clear: vi.fn(), setImage: vi.fn() },
    equipment: {
      // Lessons pick objects by id only. This spy stays uncalled in every test that checks it.
      show: vi.fn(async () => null),
      showById: vi.fn(async (id: string) => ({ slot: 'primary', entry: { id, name: id, nodes: ['part_a'], effects: [] } })),
      highlight: vi.fn(),
      rotate: vi.fn(),
      explode: vi.fn(),
      effect: vi.fn(() => true),
      act: vi.fn(async () => true),
      actions: vi.fn(() => [{ id: 'swing' }]),
      reset: vi.fn(),
      current: vi.fn((): unknown => null),
    },
    cameraDirector: { go: vi.fn(async () => undefined), setOrbit: vi.fn(), setHandheld: vi.fn(), preset: 'wide' },
    setMood: vi.fn(),
    setLighting: vi.fn(),
  } as unknown as DirectorScene & {
    board: { show: ReturnType<typeof vi.fn>; setImage: ReturnType<typeof vi.fn> };
    equipment: { show: ReturnType<typeof vi.fn>; highlight: ReturnType<typeof vi.fn>; act: ReturnType<typeof vi.fn>; showById: ReturnType<typeof vi.fn>; effect: ReturnType<typeof vi.fn>; reset: ReturnType<typeof vi.fn>; current: ReturnType<typeof vi.fn> };
    cameraDirector: { go: ReturnType<typeof vi.fn>; setOrbit: ReturnType<typeof vi.fn>; setHandheld: ReturnType<typeof vi.fn> };
    setLighting: ReturnType<typeof vi.fn>;
    setMood: ReturnType<typeof vi.fn>;
  };

  const teacher = {
    setEmotion: vi.fn(),
    gesture: vi.fn(),
    walkTo: vi.fn(async () => true),
    lookAt: vi.fn(),
    glance: vi.fn(),
    attachLip: vi.fn(),
    settle: vi.fn(),
    perform: vi.fn(async () => null),
  } as unknown as DirectorTeacher & { gesture: ReturnType<typeof vi.fn>; walkTo: ReturnType<typeof vi.fn>; lookAt: ReturnType<typeof vi.fn>; setEmotion: ReturnType<typeof vi.fn> };
  const sessions = { save: vi.fn(async () => 'remote' as const) };
  const director = createDirector({ scene, teacher, speech, ai, sessions, now: () => 1000, clock: () => clock.ms, ...extra });

  const okOutline = () => outlineCalls[0]!.resolve({ ok: true, outline: WATER_OUTLINE, meta: { ...FIXTURE_META, latencyMs: 600 } });
  const okBeat = (i: number) => {
    const r = beatResponse(i);
    const call = beatCalls.find((c) => c.req.index === i)!;
    call.d.resolve({ ok: true, direction: r.direction, image: r.image ?? undefined, meta: FIXTURE_META });
  };
  return { director, lines, ai, outlineCalls, beatCalls, doubtCalls, scene, teacher, sessions, clock, okOutline, okBeat };
}
type Setup = ReturnType<typeof setup>;

const fail = (kind: AiFailure['kind'] = 'timeout', fallbackFrom: AiFailure['fallbackFrom'] = []) => ({ ok: false, error: { kind, message: 'x', fallbackFrom } });

/** The first opener sentence is always spoken. The others only fill the wait for beat 1. */
async function endOpener(t: Setup) {
  t.lines[0]!.end();
  await settle();
}

/** Opener spoken, outline and beat 1 in, beat 1 line 1 speaking. */
async function playing(t: Setup) {
  t.director.start('water cycle');
  t.okOutline();
  await settle();
  t.okBeat(0);
  await endOpener(t);
}

const beatText = (i: number) => WATER_BEATS[i]!.lines.map((l) => l.text);

describe('director: directed lesson', () => {
  it('speaks the opener at once, asks for the outline, and starts beat 1 when its direction is in', async () => {
    const t = setup();
    t.director.start('water cycle');
    expect(t.lines).toHaveLength(1);
    expect(t.lines[0]!.text).toBe('Good choice.');
    expect(t.ai.outline).toHaveBeenCalledTimes(1);
    expect(t.ai.outline).toHaveBeenCalledWith('water cycle');
    expect(t.director.get().status).toEqual({ kind: 'pending', what: 'lesson' });

    t.okOutline();
    await settle();
    // The outline alone does not start a beat: the beats are asked for, three at a time.
    expect(t.director.get().state.phase).toBe('planning');
    expect(t.beatCalls.map((c) => c.req.index)).toEqual([0, 1, 2]);
    expect(t.beatCalls[0]!.req).toMatchObject({ topic: 'water cycle', outline: WATER_OUTLINE, index: 0 });

    t.okBeat(0);
    await settle();
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 0, source: 'ai' });
    // The opener is still talking, so beat 1 waits for its sentence to end. The sentence that only fills the wait is dropped.
    expect(t.lines).toHaveLength(1);
    t.lines[0]!.end();
    await settle();
    expect(t.lines).toHaveLength(2);
    expect(t.lines[1]!.text).toBe(beatText(0)[0]);
  });

  it('plays beat 1 without waiting for the other beats', async () => {
    const t = setup();
    await playing(t);
    // Beat 1 is done, so its slot went to beat 4.
    expect(t.beatCalls.map((c) => c.req.index)).toEqual([0, 1, 2, 3]);
    expect(t.director.get().state.phase).toBe('playing');
    const lesson = (t.director.get().state as { lesson: { beats: Array<{ narration: string }> } }).lesson;
    expect(lesson.beats).toHaveLength(WATER_OUTLINE.beats.length);
    expect(lesson.beats[0]!.narration).toBe(beatText(0).join(' '));
    // The others are placeholders until their direction lands.
    expect(lesson.beats[3]!.narration).not.toBe(beatText(3).join(' '));
  });

  it('asks for at most three beats at a time and the next one when one is done', async () => {
    const t = setup();
    await playing(t);
    // Beats 2 to 4 are in flight, beat 5 waits for a free slot.
    expect(t.beatCalls.map((c) => c.req.index)).toEqual([0, 1, 2, 3]);
    t.okBeat(1);
    await settle();
    expect(t.beatCalls.map((c) => c.req.index)).toEqual([0, 1, 2, 3, 4]);
  });

  it('puts a beat that arrives later into the running lesson', async () => {
    const t = setup();
    await playing(t);
    t.okBeat(1);
    await settle();
    const s = t.director.get().state as { lesson: { beats: Array<{ narration: string }> } };
    expect(s.lesson.beats[1]!.narration).toBe(beatText(1).join(' '));
  });

  it('speaks the lines of a beat one after the other, then moves to the next beat', async () => {
    const t = setup();
    await playing(t);
    t.okBeat(1);
    await settle();
    const first = beatText(0);
    for (let i = 0; i < first.length; i++) {
      expect(t.lines.at(-1)!.text).toBe(first[i]);
      t.lines.at(-1)!.end();
      await settle();
    }
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 1 });
    expect(t.lines.at(-1)!.text).toBe(beatText(1)[0]);
  });

  it('keeps the teacher talking with a filler line when the next beat is late, then plays it', async () => {
    const t = setup();
    await playing(t);
    for (const text of beatText(0)) {
      expect(t.lines.at(-1)!.text).toBe(text);
      t.lines.at(-1)!.end();
      await settle();
    }
    // Beat 2 is not in: a short filler line, never a frozen pose.
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 1 });
    expect(t.lines.at(-1)!.text).toMatch(/moment|second/i);
    // She looks at the student, or into the lens in a close shot. Never at the empty board.
    expect(['student', 'camera']).toContain(t.teacher.lookAt.mock.calls.at(-1)![0]);
    t.okBeat(1);
    t.lines.at(-1)!.end();
    await settle();
    expect(t.lines.at(-1)!.text).toBe(beatText(1)[0]);
  });

  it('speaks one filler line if beat 1 is still being directed when the opener ends (DS-16)', async () => {
    const t = setup();
    t.director.start('water cycle');
    t.okOutline();
    await settle();
    await endOpener(t);
    // Beat 1 is still out: the other opener sentences fill the wait, then one filler line.
    expect(t.lines[1]!.text).toContain('water cycle');
    t.lines[1]!.end();
    await settle();
    expect(t.lines[2]!.text).toMatch(/moment/);
    t.lines[2]!.end();
    await settle();
    expect(t.lines[3]!.text).toMatch(/moment|second/i);
    t.okBeat(0);
    t.lines[3]!.end();
    await settle();
    expect(t.lines[4]!.text).toBe(beatText(0)[0]);
  });

  it('plays a beat directed by rules when its call fails, and says so in the status', async () => {
    const t = setup();
    t.director.start('water cycle');
    t.okOutline();
    await settle();
    t.beatCalls.find((c) => c.req.index === 0)!.d.resolve(fail('timeout'));
    await settle();
    await endOpener(t);
    expect(t.director.get().state).toMatchObject({ phase: 'playing', source: 'ai' });
    expect(t.lines[1]!.text).toContain(WATER_OUTLINE.beats[0]!.title);
    const status = t.director.get().status;
    expect(status).toMatchObject({ kind: 'ai' });
    expect((status as { fallbackFrom: unknown[] }).fallbackFrom).toEqual([{ provider: 'beat 1', reason: expect.stringContaining('timed out') }]);
  });

  it('falls back to the offline template and says so when the outline call fails', async () => {
    const t = setup();
    t.director.start('how does photosynthesis work');
    t.outlineCalls[0]!.resolve(fail('all_providers_failed', [{ provider: 'groq', reason: 'timeout' }]));
    await settle();
    await endOpener(t);
    const v = t.director.get();
    expect(v.state).toMatchObject({ phase: 'playing', source: 'template' });
    expect(v.status).toMatchObject({ kind: 'offline', label: 'offline template', fallbackFrom: [{ provider: 'groq', reason: 'timeout' }] });
    expect(t.lines[1]!.text).toContain('make their own food');
    expect(t.ai.beat).not.toHaveBeenCalled();
  });

  it('offers a retry with a calm message while the built-in lesson plays when the outline fails (PR-7)', async () => {
    const t = setup();
    t.director.start('how does photosynthesis work');
    t.outlineCalls[0]!.resolve({ ok: false, error: { kind: 'rate_limited', message: 'x', retryAfterSec: 20 } });
    await settle();
    const v = t.director.get();
    expect(v.state).toMatchObject({ phase: 'playing', source: 'template' });
    expect(v.problem).toMatchObject({ doing: 'lesson', topic: 'how does photosynthesis work' });
    expect(v.problem!.message).toBe("I'm a bit busy right now, give me 20 seconds. A built-in lesson is playing in the meantime.");
    // Stopping or starting again ends the offer.
    t.director.stop();
    expect(t.director.get().problem).toBeUndefined();
  });

  it('has no problem when the outline call works', async () => {
    const t = setup();
    await playing(t);
    expect(t.director.get().problem).toBeUndefined();
  });

  it('shows the object the backend chose by id, and nothing for a board-only beat (DS-4)', async () => {
    const t = setup();
    await playing(t);
    expect(t.scene.equipment.showById).not.toHaveBeenCalled();
    expect(t.scene.equipment.show).not.toHaveBeenCalled();
    t.okBeat(1);
    await settle();
    for (const _ of beatText(0)) {
      t.lines.at(-1)!.end();
      await settle();
    }
    expect(t.scene.equipment.showById).toHaveBeenCalledWith('water_cycle-showcase', 'primary');
    expect(t.scene.equipment.show).not.toHaveBeenCalled();
  });

  it('applies the lighting preset at the beat start, the camera on every line, and a photo with its credit', async () => {
    const t = setup();
    await playing(t);
    expect(t.scene.setLighting).toHaveBeenLastCalledWith('warm_welcome');
    expect(t.scene.cameraDirector.go).toHaveBeenCalled();
    t.okBeat(1);
    t.okBeat(2);
    await settle();
    for (const _ of beatText(0)) { t.lines.at(-1)!.end(); await settle(); }
    expect(t.scene.setLighting).toHaveBeenLastCalledWith('lab_cool');
    for (const _ of beatText(1)) { t.lines.at(-1)!.end(); await settle(); }
    expect(t.scene.setLighting).toHaveBeenLastCalledWith('presentation');
    expect(t.scene.board.setImage).toHaveBeenLastCalledWith(CLOUD_IMAGE.url, { caption: 'Clouds are billions of tiny drops', credit: 'Photo by Ada Lovelace on Unsplash' });
  });

  it('performs the cues of a line when the voice starts, with the face emotion first', async () => {
    const t = setup();
    await playing(t);
    expect(t.teacher.setEmotion).toHaveBeenLastCalledWith('curious');
    expect(t.teacher.gesture).not.toHaveBeenCalled();
    t.lines.at(-1)!.start();
    expect(t.teacher.gesture).toHaveBeenCalledWith('open_welcome', expect.objectContaining({ timeline: expect.anything() }));
  });

  it('measures the time to the first word of beat 1 from the request and puts it on the status', async () => {
    const t = setup();
    t.director.start('water cycle');
    t.clock.ms = 400;
    t.lines[0]!.start();
    // The opener's first word is not the lesson's first word.
    expect(t.director.get().status).not.toHaveProperty('firstWordMs');
    t.okOutline();
    await settle();
    t.okBeat(0);
    await endOpener(t);
    t.clock.ms = 2600;
    t.lines.at(-1)!.start();
    expect(t.director.get().status).toMatchObject({ kind: 'ai', firstWordMs: 2600 });
    // Later beats do not move it.
    t.clock.ms = 9000;
    t.lines.at(-1)!.start();
    expect(t.director.get().status).toMatchObject({ firstWordMs: 2600 });
  });

  it('adds up the providers and tokens of every call in the status', async () => {
    const t = setup();
    t.director.start('water cycle');
    t.okOutline();
    await settle();
    t.beatCalls[0]!.d.resolve({ ok: true, direction: WATER_BEATS[0], meta: { ...FIXTURE_META, provider: 'google', latencyMs: 1500, usage: { totalTokens: 300 } } });
    await settle();
    expect(t.director.get().status).toMatchObject({ provider: 'groq+google', latencyMs: 2100, totalTokens: 1000, fallbackFrom: [] });
  });

  it('ignores answers of a lesson that was replaced or stopped', async () => {
    const t = setup();
    t.director.start('water cycle');
    t.okOutline();
    await settle();
    t.director.start('sound');
    t.okBeat(0);
    await settle();
    expect(t.director.get().state).toMatchObject({ phase: 'planning', topic: 'sound' });
    t.director.stop();
    t.okBeat(1);
    await settle();
    expect(t.director.get().state.phase).toBe('idle');
    expect(t.beatCalls).toHaveLength(3);
  });

  it('still speaks the beat when the board throws', async () => {
    const t = setup();
    t.scene.board.show.mockImplementation(() => { throw new Error('boom'); });
    await playing(t);
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 0 });
    expect(t.lines.at(-1)!.text).toBe(beatText(0)[0]);
  });

  it('moves on when staging a beat throws', async () => {
    const t = setup();
    // Calls: the opener sentence, then one per line of beat 1, then the first line of beat 2, which fails.
    let n = 0;
    t.teacher.setEmotion.mockImplementation(() => { if (++n === 1 + beatText(0).length + 1) throw new Error('boom'); });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    t.director.start('water cycle');
    t.okOutline();
    await settle();
    t.okBeat(0);
    t.okBeat(1);
    await endOpener(t);
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 0 });
    for (const _ of beatText(0)) { t.lines.at(-1)!.end(); await settle(); }
    // Setting up the face of the first line of beat 2 threw, so the lesson went on to beat 3 instead of freezing.
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 2 });
    warn.mockRestore();
  });

  it('saves the session as the lesson progresses, without a lesson the sessions API would refuse', async () => {
    const t = setup();
    await playing(t);
    expect(t.sessions.save).toHaveBeenCalled();
    const body = (t.sessions.save.mock.calls[0] as unknown as [{ topic: string; beatIndex: number; lesson: unknown }])[0];
    expect(body).toMatchObject({ topic: 'water cycle', beatIndex: 0 });
    expect(body.lesson).toBeDefined();
  });
});

describe('director: doubts', () => {
  it('answers a doubt in context, with the object on the table, and replays the interrupted beat', async () => {
    const t = setup();
    await playing(t);
    t.scene.equipment.current.mockReturnValue({ slot: 'primary', entry: { id: 'water_cycle-showcase', nodes: [] } });
    const first = t.lines.at(-1)!;
    first.spoken = 31;

    t.director.pause();
    expect(first.cancelled).toBe(true);
    expect(t.director.get().state).toMatchObject({ phase: 'paused', spokenChars: 31 });
    expect(t.scene.cameraDirector.setOrbit).toHaveBeenLastCalledWith(true);

    t.director.ask('  why does it rise? ');
    expect(t.doubtCalls[0]!.req).toMatchObject({
      question: 'why does it rise?',
      topic: 'water cycle',
      beat: { index: 0, title: WATER_BEATS[0]!.title },
      spokenChars: 31,
      objectId: 'water_cycle-showcase',
    });
    expect(t.director.get().status).toEqual({ kind: 'pending', what: 'doubt' });

    t.doubtCalls[0]!.d.resolve({
      ok: true,
      answer,
      direction: { lines: [{ text: 'Warm air is lighter.', emotion: 'happy', gesture: 'explain', equipment: [] }, { text: 'So it floats up.', emotion: 'curious', gesture: 'explain', equipment: [] }] },
      meta: { ...meta, provider: 'google' },
    });
    await settle();
    expect(t.director.get().state.phase).toBe('answered');
    expect(t.lines.at(-1)!.text).toBe('Warm air is lighter.');
    t.lines.at(-1)!.end();
    await settle();
    expect(t.lines.at(-1)!.text).toBe('So it floats up.');
    expect(t.director.get().status).toMatchObject({ provider: 'google' });
    // The answer did not touch the table or the lighting of the beat.
    expect(t.scene.equipment.reset).not.toHaveBeenCalled();
    // Only the opener and beat 1 set a preset.
    expect(t.scene.setLighting).toHaveBeenCalledTimes(2);

    const before = t.lines.length;
    t.director.resume();
    await settle();
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 0 });
    expect(t.lines).toHaveLength(before + 1);
    expect(t.lines.at(-1)!.text).toBe(beatText(0)[0]);
  });

  it('counts the characters of earlier lines when a later line is interrupted', async () => {
    const t = setup();
    await playing(t);
    t.lines.at(-1)!.end();
    await settle();
    t.lines.at(-1)!.spoken = 10;
    t.director.pause();
    expect(t.director.get().state).toMatchObject({ phase: 'paused', spokenChars: beatText(0)[0]!.length + 1 + 10 });
  });

  it('still plays the old plain answer of an older backend', async () => {
    const t = setup();
    await playing(t);
    t.director.pause();
    t.director.ask('q');
    t.doubtCalls[0]!.d.resolve({ ok: true, answer, meta });
    await settle();
    expect(t.lines.at(-1)!.text).toBe('Because of mass.');
    expect(t.teacher.setEmotion).toHaveBeenCalledWith('happy');
  });

  it('shows the follow-up slide and sends recent turns as history', async () => {
    const t = setup();
    await playing(t);
    t.director.pause();
    t.director.ask('first question');
    t.doubtCalls[0]!.d.resolve({ ok: true, answer: { ...answer, followUpSlide: lesson.beats[1]!.slide }, meta });
    await settle();
    expect(t.scene.board.show).toHaveBeenLastCalledWith(lesson.beats[1]!.slide);
    t.director.ask('second question');
    expect(t.doubtCalls[1]!.req.history).toEqual([
      { role: 'student', text: 'first question' },
      { role: 'teacher', text: 'Because of mass.' },
    ]);
    expect(t.doubtCalls[1]!.req.beat.index).toBe(0);
  });

  it('keeps going when the doubt call fails', async () => {
    const t = setup();
    await playing(t);
    t.director.pause();
    t.director.ask('q');
    t.doubtCalls[0]!.d.resolve(fail('network'));
    await settle();
    const v = t.director.get();
    expect(v.state.phase).toBe('paused');
    expect(v.notice).toMatch(/couldn't reach my AI helpers/);
    expect(v.problem).toMatchObject({ doing: 'doubt', question: 'q', message: v.notice });
    expect(v.status).toMatchObject({ kind: 'offline' });
    expect(v.problem).toBeDefined();
    t.director.resume();
    await settle();
    expect(t.director.get().state.phase).toBe('playing');
    expect(t.director.get().notice).toBeUndefined();
    // Carrying on with the lesson is the student's answer to the offer.
    expect(t.director.get().problem).toBeUndefined();
  });

  it('asks for the wait when the doubt call is rate limited (PR-7)', async () => {
    const t = setup();
    await playing(t);
    t.director.pause();
    t.director.ask('q');
    t.doubtCalls[0]!.d.resolve({ ok: false, error: { kind: 'rate_limited', message: 'x', retryAfterSec: 20 } });
    await settle();
    expect(t.director.get().problem?.message).toBe("I'm a bit busy right now, give me 20 seconds.");
    expect(t.director.get().notice).toBe("I'm a bit busy right now, give me 20 seconds.");
  });

  it('clears the problem when the question is asked again and answered', async () => {
    const t = setup();
    await playing(t);
    t.director.pause();
    t.director.ask('q');
    t.doubtCalls[0]!.d.resolve(fail('network'));
    await settle();
    t.director.ask('q');
    expect(t.director.get().problem).toBeUndefined();
  });

  it('lets the student dismiss a problem, and does nothing when there is none', async () => {
    const t = setup();
    const seen: unknown[] = [];
    t.director.subscribe((v) => seen.push(v.problem));
    t.director.dismissProblem();
    expect(seen).toHaveLength(1);
    await playing(t);
    t.director.pause();
    t.director.ask('q');
    t.doubtCalls[0]!.d.resolve(fail('network'));
    await settle();
    expect(t.director.get().problem).toBeDefined();
    t.director.dismissProblem();
    expect(t.director.get().problem).toBeUndefined();
  });

  it('ignores a second doubt while one is in flight', async () => {
    const t = setup();
    await playing(t);
    t.director.pause();
    t.director.ask('one');
    t.director.ask('two');
    expect(t.doubtCalls).toHaveLength(1);
    expect(t.director.get().turns.filter((x) => x.role === 'student')).toHaveLength(1);
  });

  it('sends the clicked node as the doubt target and pauses the lesson', async () => {
    const t = setup();
    await playing(t);
    t.director.pick('part_sun');
    expect(t.director.get().state.phase).toBe('paused');
    expect(t.director.get().target).toBe('part_sun');
    t.director.ask('what is this part?');
    expect(t.doubtCalls[0]!.req.target).toBe('part_sun');
    expect(t.director.get().target).toBeUndefined();
  });
});

describe('director: built-in lessons and shell', () => {
  async function showcase(t: Setup) {
    t.director.startShowcase(lesson, 'Gravity');
    await settle();
  }

  it('plays a showcase lesson without calling the AI, labels it and shows its object by catalog id', async () => {
    const t = setup();
    await showcase(t);
    expect(t.ai.outline).not.toHaveBeenCalled();
    expect(t.director.get().state).toMatchObject({ phase: 'playing', source: 'template', topic: 'Gravity' });
    expect(t.director.get().status).toMatchObject({ kind: 'local', label: 'showcase lesson' });
    expect(t.lines[0]!.text).toBe(lesson.beats[0]!.narration);
    t.lines[0]!.end();
    await settle();
    expect(t.scene.equipment.showById).toHaveBeenCalledWith('pendulum', 'primary');
    expect(t.scene.equipment.show).not.toHaveBeenCalled();
  });

  it('plays a saved lesson from the beat where it stopped and labels it as saved', async () => {
    const t = setup();
    t.director.startShowcase(lesson, 'Gravity', 2);
    await settle();
    expect(t.ai.outline).not.toHaveBeenCalled();
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 2 });
    expect(t.director.get().status).toMatchObject({ kind: 'local', label: 'saved lesson' });
    expect(t.lines[0]!.text).toBe(lesson.beats[2]!.narration);
  });

  it('shows the board only when the object id is not in the catalog, and the lesson goes on', async () => {
    const t = setup();
    t.scene.equipment.showById.mockResolvedValue(null);
    const unknown = { ...lesson, beats: lesson.beats.map((b) => ({ ...b, equipment: b.equipment && { ...b.equipment, query: 'no such object' } })) };
    t.director.startShowcase(unknown, 'Gravity');
    await settle();
    expect(t.scene.equipment.showById).toHaveBeenCalledWith('no_such_object', 'primary');
    expect(t.scene.equipment.show).not.toHaveBeenCalled();
    expect(t.scene.board.show).toHaveBeenCalled();
    expect(t.director.get().state).toMatchObject({ phase: 'playing' });
    expect(t.lines[0]!.text).toBe(lesson.beats[0]!.narration);
  });

  it('goes through every beat of a built-in lesson and finishes with a closing line', async () => {
    const t = setup();
    await showcase(t);
    for (let i = 0; i < lesson.beats.length; i++) {
      expect(t.lines.at(-1)!.text).toBe(lesson.beats[i]!.narration);
      t.lines.at(-1)!.end();
      await settle();
    }
    expect(t.director.get().state.phase).toBe('finished');
    expect(t.lines.at(-1)!.text).toContain(lesson.title);
    expect(t.scene.equipment.showById.mock.calls.map((c) => c[0])).toEqual(['pendulum', 'pendulum']);
    expect(t.scene.equipment.show).not.toHaveBeenCalled();
  });

  it('skips to the next beat and then to the end', async () => {
    const t = setup();
    await showcase(t);
    t.director.next();
    await settle();
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 1 });
    expect(t.lines.at(-1)!.text).toBe(lesson.beats[1]!.narration);
    for (let i = 1; i < lesson.beats.length; i++) t.director.next();
    expect(t.director.get().state.phase).toBe('finished');
  });

  it('keeps its hands off the camera while a tab holds it, and takes over again on auto', async () => {
    let auto = false;
    const t = setup({ cameraAuto: () => auto });
    await showcase(t);
    expect(t.scene.cameraDirector.go).not.toHaveBeenCalled();
    auto = true;
    t.director.next();
    await settle();
    expect(t.scene.cameraDirector.go).toHaveBeenCalled();
  });

  it('reframes with the camera operator and reports a shot from a chat reply', async () => {
    const onCameraShot = vi.fn();
    const t = setup({ onCameraShot });
    await showcase(t);
    t.scene.cameraDirector.go.mockClear();
    t.director.reframe();
    expect(t.scene.cameraDirector.go).toHaveBeenCalledTimes(1);
    t.director.playReply({ text: 'Closer.', action: { camera: 'hero_angle' } });
    expect(onCameraShot).toHaveBeenCalledWith('hero_angle');
  });

  it('shows the sentence being spoken and clears it when the line ends', async () => {
    const t = setup();
    await showcase(t);
    const text = lesson.beats[0]!.narration;
    const view = () => t.director.get().captionSentence;
    expect(text.startsWith(view())).toBe(true);
    const second = text.indexOf('. ') + 2;
    t.lines.at(-1)!.opts.onWord?.(second, 0);
    expect(text.slice(second).startsWith(view())).toBe(true);
    t.director.playReply({ text: 'One. Two.' });
    await tick();
    expect(view()).toBe('One.');
    t.lines.at(-1)!.end();
    await tick();
    expect(view()).toBe('');
  });

  it('plays a chat reply: perform, camera, lighting, mood, then speech', async () => {
    const setLighting = vi.fn();
    const t = setup({ setLighting });
    t.director.playReply({ text: 'Watch this!', action: { bodyQuery: 'dance', faceQuery: 'smile', emotion: 'enthusiastic', camera: 'face_closeup', lighting: 'cozy', hold: true } });
    await tick();
    expect(t.teacher.perform).toHaveBeenCalledWith({ bodyQuery: 'dance', faceQuery: 'smile', emotion: 'enthusiastic', hold: true });
    expect(t.scene.cameraDirector.go).toHaveBeenCalledWith('face_closeup');
    expect(setLighting).toHaveBeenCalledWith('cozy');
    expect(t.lines.at(-1)!.text).toBe('Watch this!');
    expect(t.director.get().caption).toBe('Watch this!');
  });

  it('still speaks the reply when perform rejects, and when there is no action', async () => {
    const t = setup();
    (t.teacher.perform as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('no clip'));
    t.director.playReply({ text: 'Hello there.', action: { bodyQuery: 'wave' } });
    await tick();
    expect(t.lines.at(-1)!.text).toBe('Hello there.');
    t.director.playReply({ text: 'Plain reply.' });
    await tick();
    expect(t.lines.at(-1)!.text).toBe('Plain reply.');
    expect(t.scene.cameraDirector.go).not.toHaveBeenCalled();
  });

  it('hands the teacher emotion to the voice so the local engine can pick a style', async () => {
    const t = setup();
    await showcase(t);
    expect(t.lines[0]!.opts.emotion).toBe(lesson.beats[0]!.teacher.emotion);
  });

  it('notifies subscribers and stops after unsubscribe', async () => {
    const t = setup();
    const seen: string[] = [];
    const off = t.director.subscribe((v) => seen.push(v.state.phase));
    t.director.start('gravity');
    expect(seen).toContain('planning');
    off();
    const n = seen.length;
    t.director.stop();
    expect(seen).toHaveLength(n);
  });

  it('stops everything on stop and ignores late answers', async () => {
    const t = setup();
    t.director.start('gravity');
    t.director.stop();
    expect(t.lines[0]!.cancelled).toBe(true);
    t.okOutline();
    await settle();
    expect(t.director.get().state.phase).toBe('idle');
    expect(t.lines).toHaveLength(1);
    expect(t.ai.beat).not.toHaveBeenCalled();
  });
});

describe('director: calls that reject must not end as unhandled rejections (PR-9)', () => {
  // Vitest fails the run on an unhandled rejection, so these tests also pass only when nothing escapes.
  it('plays the built-in lesson when the outline call rejects', async () => {
    const t = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    t.ai.outline.mockImplementationOnce(() => Promise.reject(new Error('boom')) as never);
    t.director.start('gravity');
    await settle();
    expect(t.director.get().state).toMatchObject({ phase: 'playing', source: 'template' });
    expect(warn).toHaveBeenCalledWith('plan failed', 'Error');
    expect(t.director.get().problem).toMatchObject({ doing: 'lesson', topic: 'gravity' });
    warn.mockRestore();
  });

  it('goes back to paused with a notice when the doubt call rejects', async () => {
    const t = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await playing(t);
    t.director.pause();
    t.ai.doubt.mockImplementationOnce(() => Promise.reject(new Error('boom')) as never);
    t.director.ask('why?');
    await settle();
    expect(t.director.get().state.phase).toBe('paused');
    expect(t.director.get().notice).toMatch(/Something went wrong/);
    expect(t.director.get().problem).toMatchObject({ doing: 'doubt', question: 'why?' });
    warn.mockRestore();
  });

  it('does not freeze the answer when speaking it throws', async () => {
    const t = setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await playing(t);
    t.director.pause();
    t.director.ask('why?');
    t.scene.board.show.mockImplementation(() => { throw new Error('boom'); });
    t.teacher.setEmotion.mockImplementation(() => { throw new Error('face'); });
    t.doubtCalls[0]!.d.resolve({ ok: true, answer, meta });
    await settle();
    // The answer failed to start, but the student can still resume the lesson.
    expect(t.director.get().state.phase).toBe('answered');
    t.director.resume();
    await settle();
    // Staging keeps throwing, so beats are reported done one after the other and the lesson ends instead of hanging.
    expect(['playing', 'finished']).toContain(t.director.get().state.phase);
    warn.mockRestore();
  });
});

describe('director: what a stopped lesson leaves behind', () => {
  it('puts her eyes back on the student, the light back to neutral and the camera drift off', async () => {
    const t = setup();
    await playing(t);
    t.teacher.lookAt.mockClear();
    t.scene.setLighting.mockClear();
    t.scene.setMood.mockClear();
    t.scene.cameraDirector.setHandheld.mockClear();
    t.director.stop();
    expect(t.scene.setMood).toHaveBeenLastCalledWith('neutral');
    expect(t.teacher.lookAt).toHaveBeenLastCalledWith('student');
    expect(t.scene.setLighting).toHaveBeenLastCalledWith('classroom_day');
    expect(t.scene.cameraDirector.setHandheld).toHaveBeenLastCalledWith(false);
  });

  it('goes on to the next line when someone else cancels the line that is speaking, like a voice preview', async () => {
    const t = setup();
    await playing(t);
    const count = t.lines.length;
    t.lines.at(-1)!.cancelFromOutside();
    await settle();
    expect(t.lines.length).toBe(count + 1);
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 0 });
  });

  it('does not take its own cancel for an outside one when a doubt interrupts the line', async () => {
    const t = setup();
    await playing(t);
    const count = t.lines.length;
    t.director.pause();
    await settle();
    expect(t.lines.length).toBe(count);
    expect(t.director.get().state.phase).toBe('paused');
  });

  it('takes the outline off a clicked part when the lesson goes on, and when the question is dropped', async () => {
    const t = setup();
    await playing(t);
    t.director.pick('part_bob');
    expect(t.scene.equipment.highlight).toHaveBeenLastCalledWith(true, { node: 'part_bob' });
    t.director.resume();
    await settle();
    expect(t.scene.equipment.highlight).toHaveBeenLastCalledWith(false, { node: 'part_bob' });

    t.director.pick('part_rod');
    t.director.clearTarget();
    expect(t.scene.equipment.highlight).toHaveBeenLastCalledWith(false, { node: 'part_rod' });
  });

  it('outlines one clicked part at a time and clears it when the lesson stops', async () => {
    const t = setup();
    await playing(t);
    t.director.pick('part_a');
    t.director.pick('part_b');
    expect(t.scene.equipment.highlight.mock.calls.slice(-3)).toEqual([[true, { node: 'part_a' }], [false, { node: 'part_a' }], [true, { node: 'part_b' }]]);
    t.director.stop();
    expect(t.scene.equipment.highlight).toHaveBeenLastCalledWith(false, { node: 'part_b' });
  });
});
