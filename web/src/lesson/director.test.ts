import { describe, expect, it, vi } from 'vitest';
import type { AiFailure } from '../ai/client';
import type { Speaking, SpeakOptions } from '../audio/speech';
import type { DoubtAnswer, DoubtRequest, ResponseMeta } from '../lib/schema';
import { createDirector, type DirectorScene, type DirectorTeacher } from './director';
import { templateById } from './templates';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
async function settle() {
  for (let i = 0; i < 5; i++) await tick();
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
  cancelled: boolean;
  spoken: number;
}

function setup(extra: Partial<Parameters<typeof createDirector>[0]> = {}) {
  const lines: Line[] = [];
  const speech = {
    available: true,
    cancel: () => lines.at(-1)?.end(),
    speak(text: string, opts: SpeakOptions = {}): Speaking {
      const d = deferred<'ended' | 'cancelled'>();
      const line: Line = { text, opts, cancelled: false, spoken: 0, end: () => d.resolve('ended') };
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

  const lessonCalls: Array<ReturnType<typeof deferred<unknown>>> = [];
  const doubtCalls: Array<{ req: DoubtRequest; d: ReturnType<typeof deferred<unknown>> }> = [];
  const ai = {
    lesson: vi.fn(() => {
      const d = deferred<unknown>();
      lessonCalls.push(d);
      return d.promise as never;
    }),
    doubt: vi.fn((req: DoubtRequest) => {
      const d = deferred<unknown>();
      doubtCalls.push({ req, d });
      return d.promise as never;
    }),
  };

  const scene = {
    board: { show: vi.fn(async () => undefined), highlight: vi.fn(), clear: vi.fn(), setImage: vi.fn() },
    equipment: {
      show: vi.fn(async (_q: string) => ({ slot: 'primary', entry: { id: 'x', name: 'x', nodes: ['part_a'], effects: [] } })),
      highlight: vi.fn(),
      rotate: vi.fn(),
      explode: vi.fn(),
      effect: vi.fn(() => true),
      reset: vi.fn(),
      current: vi.fn(() => ({ slot: 'primary' })),
    },
    cameraDirector: { go: vi.fn(async () => undefined), setOrbit: vi.fn(), preset: 'wide' },
    setMood: vi.fn(),
  } as unknown as DirectorScene & {
    board: { show: ReturnType<typeof vi.fn> };
    equipment: { show: ReturnType<typeof vi.fn>; effect: ReturnType<typeof vi.fn> };
    cameraDirector: { go: ReturnType<typeof vi.fn>; setOrbit: ReturnType<typeof vi.fn> };
  };

  const teacher: DirectorTeacher = {
    setEmotion: vi.fn(),
    gesture: vi.fn(),
    walkTo: vi.fn(async () => true),
    lookAt: vi.fn(),
    attachLip: vi.fn(),
    settle: vi.fn(),
    perform: vi.fn(async () => null),
  };
  const sessions = { save: vi.fn(async () => 'remote' as const) };
  const director = createDirector({ scene, teacher, speech, ai, sessions, now: () => 1000, ...extra });
  return { director, lines, ai, lessonCalls, doubtCalls, scene, teacher, sessions };
}

const okLesson = { ok: true, lesson, meta };
const fail = (kind: AiFailure['kind'] = 'timeout', fallbackFrom: AiFailure['fallbackFrom'] = []) => ({ ok: false, error: { kind, message: 'x', fallbackFrom } });

describe('director', () => {
  it('speaks a canned opener right away and starts beat 1 once the plan arrives', async () => {
    const t = setup();
    t.director.start('gravity');
    // Nothing has resolved yet: the first thing on screen and in the air is the opener.
    expect(t.lines).toHaveLength(1);
    expect(t.lines[0]!.text).toContain('gravity');
    expect(t.scene.board.show).toHaveBeenCalledTimes(1);
    expect(t.director.get().status).toEqual({ kind: 'pending', what: 'lesson' });

    t.lessonCalls[0]!.resolve(okLesson);
    await settle();
    // The opener is still talking, so beat 1 waits for it.
    expect(t.lines).toHaveLength(1);
    expect(t.director.get().state.phase).toBe('playing');

    t.lines[0]!.end();
    await settle();
    expect(t.lines[1]!.text).toBe(lesson.beats[0]!.narration);
    expect(t.scene.board.show).toHaveBeenLastCalledWith(lesson.beats[0]!.slide);
    expect(t.scene.cameraDirector.go).toHaveBeenLastCalledWith('wide');
    expect(t.teacher.walkTo).toHaveBeenLastCalledWith(lesson.beats[0]!.teacher.zone);
    expect(t.director.get().status).toMatchObject({ kind: 'ai', provider: 'groq', model: 'm1', latencyMs: 700, totalTokens: 900 });
    expect(t.director.get().caption).toBe(lesson.beats[0]!.narration);
  });

  it('does not wait for a slow plan: the opener finishes and the teacher stays quiet', async () => {
    const t = setup();
    t.director.start('gravity');
    t.lines[0]!.end();
    await settle();
    expect(t.lines).toHaveLength(1);
    expect(t.director.get().state.phase).toBe('planning');
  });

  it('goes through every beat, loads equipment, then finishes with a closing line', async () => {
    const t = setup();
    t.director.start('gravity');
    t.lessonCalls[0]!.resolve(okLesson);
    t.lines[0]!.end();
    await settle();
    for (let i = 0; i < lesson.beats.length; i++) {
      expect(t.lines.at(-1)!.text).toBe(lesson.beats[i]!.narration);
      t.lines.at(-1)!.end();
      await settle();
    }
    expect(t.director.get().state.phase).toBe('finished');
    expect(t.lines.at(-1)!.text).toContain(lesson.title);
    expect(t.scene.equipment.show).toHaveBeenCalledWith('pendulum', 'primary');
    expect(t.scene.equipment.effect).toHaveBeenCalledWith('rotate_orbit', { on: true });
  });

  it('falls back to the offline template and says so when the AI call fails', async () => {
    const t = setup();
    t.director.start('how does photosynthesis work');
    t.lessonCalls[0]!.resolve(fail('all_providers_failed', [{ provider: 'groq', reason: 'timeout' }]));
    t.lines[0]!.end();
    await settle();
    const v = t.director.get();
    expect(v.state).toMatchObject({ phase: 'playing', source: 'template' });
    expect(v.status).toMatchObject({ kind: 'offline', label: 'offline template', fallbackFrom: [{ provider: 'groq', reason: 'timeout' }] });
    expect(t.lines[1]!.text).toContain('make their own food');
  });

  it('answers a doubt in context and replays the interrupted beat from its start', async () => {
    const t = setup();
    t.director.start('gravity');
    t.lessonCalls[0]!.resolve(okLesson);
    t.lines[0]!.end();
    await settle();
    const first = t.lines.at(-1)!;
    first.spoken = 31;

    t.director.pause();
    expect(first.cancelled).toBe(true);
    expect(t.director.get().state).toMatchObject({ phase: 'paused', spokenChars: 31 });
    expect(t.scene.cameraDirector.setOrbit).toHaveBeenLastCalledWith(true);

    t.director.ask('  why does it fall? ');
    expect(t.doubtCalls).toHaveLength(1);
    expect(t.doubtCalls[0]!.req).toMatchObject({
      question: 'why does it fall?',
      topic: 'gravity',
      beat: { index: 0, title: lesson.beats[0]!.title, narration: lesson.beats[0]!.narration },
      spokenChars: 31,
    });
    expect(t.director.get().status).toEqual({ kind: 'pending', what: 'doubt' });

    t.doubtCalls[0]!.d.resolve({ ok: true, answer, meta: { ...meta, provider: 'google', fallbackFrom: [{ provider: 'groq', reason: 'http 429' }] } });
    await settle();
    expect(t.director.get().state.phase).toBe('answered');
    expect(t.lines.at(-1)!.text).toBe('Because of mass.');
    expect(t.director.get().status).toMatchObject({ provider: 'google', fallbackFrom: [{ provider: 'groq', reason: 'http 429' }] });
    expect(t.teacher.setEmotion).toHaveBeenCalledWith('happy');

    const linesBefore = t.lines.length;
    t.director.resume();
    await settle();
    expect(t.director.get().state).toMatchObject({ phase: 'playing', beat: 0 });
    expect(t.lines).toHaveLength(linesBefore + 1);
    expect(t.lines.at(-1)!.text).toBe(lesson.beats[0]!.narration);
    expect(t.scene.cameraDirector.setOrbit).toHaveBeenLastCalledWith(false);

    // The beat after the replay is beat 2, not a repeat.
    t.lines.at(-1)!.end();
    await settle();
    expect(t.lines.at(-1)!.text).toBe(lesson.beats[1]!.narration);
  });

  it('shows the follow-up slide and sends recent turns as history', async () => {
    const t = setup();
    t.director.start('gravity');
    t.lessonCalls[0]!.resolve(okLesson);
    t.lines[0]!.end();
    await settle();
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
    // Follow-ups keep the position of the first interruption.
    expect(t.doubtCalls[1]!.req.beat.index).toBe(0);
  });

  it('keeps going when the doubt call fails', async () => {
    const t = setup();
    t.director.start('gravity');
    t.lessonCalls[0]!.resolve(okLesson);
    t.lines[0]!.end();
    await settle();
    t.director.pause();
    t.director.ask('q');
    t.doubtCalls[0]!.d.resolve(fail('network'));
    await settle();
    const v = t.director.get();
    expect(v.state.phase).toBe('paused');
    expect(v.notice).toMatch(/could not reach/);
    expect(v.status).toMatchObject({ kind: 'offline' });
    t.director.resume();
    await settle();
    expect(t.director.get().state.phase).toBe('playing');
    expect(t.director.get().notice).toBeUndefined();
  });

  it('ignores a second doubt while one is in flight', async () => {
    const t = setup();
    t.director.start('gravity');
    t.lessonCalls[0]!.resolve(okLesson);
    t.lines[0]!.end();
    await settle();
    t.director.pause();
    t.director.ask('one');
    t.director.ask('two');
    expect(t.doubtCalls).toHaveLength(1);
    expect(t.director.get().turns.filter((x) => x.role === 'student')).toHaveLength(1);
  });

  it('sends the clicked node as the doubt target and pauses the lesson', async () => {
    const t = setup();
    t.director.start('gravity');
    t.lessonCalls[0]!.resolve(okLesson);
    t.lines[0]!.end();
    await settle();
    t.director.pick('part_bob');
    expect(t.director.get().state.phase).toBe('paused');
    expect(t.director.get().target).toBe('part_bob');
    t.director.ask('what is this part?');
    expect(t.doubtCalls[0]!.req.target).toBe('part_bob');
    expect(t.director.get().target).toBeUndefined();
  });

  it('ignores a plan that arrives after the student started another topic', async () => {
    const t = setup();
    t.director.start('gravity');
    t.director.start('sound');
    expect(t.lines.filter((l) => !l.cancelled)).toHaveLength(1);
    t.lessonCalls[0]!.resolve(okLesson);
    await settle();
    expect(t.director.get().state).toMatchObject({ phase: 'planning', topic: 'sound' });
    expect(t.director.get().status).toEqual({ kind: 'pending', what: 'lesson' });
  });

  it('stops everything on stop and ignores late answers', async () => {
    const t = setup();
    t.director.start('gravity');
    t.director.stop();
    expect(t.lines[0]!.cancelled).toBe(true);
    t.lessonCalls[0]!.resolve(okLesson);
    await settle();
    expect(t.director.get().state.phase).toBe('idle');
    expect(t.lines).toHaveLength(1);
  });

  it('saves the session as the lesson progresses', async () => {
    const t = setup();
    t.director.start('gravity');
    t.lessonCalls[0]!.resolve(okLesson);
    t.lines[0]!.end();
    await settle();
    expect(t.sessions.save).toHaveBeenCalled();
    const body = (t.sessions.save.mock.calls[0] as unknown as [{ topic: string; beatIndex: number; lesson: unknown }])[0];
    expect(body).toMatchObject({ topic: 'gravity', beatIndex: 0 });
    expect(body.lesson).toBeDefined();
  });

  it('moves on when staging throws', async () => {
    const t = setup();
    (t.teacher.walkTo as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('boom'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    t.director.start('gravity');
    t.lessonCalls[0]!.resolve(okLesson);
    t.lines[0]!.end();
    await settle();
    // Beat 1 failed to stage, beat 2 is the one being spoken.
    expect(t.lines.at(-1)!.text).toBe(lesson.beats[1]!.narration);
    warn.mockRestore();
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
});

describe('director: shell features', () => {
  async function playing(t: ReturnType<typeof setup>) {
    t.director.start('gravity');
    t.lessonCalls[0]!.resolve(okLesson);
    t.lines[0]!.end();
    await settle();
  }

  it('skips to the next beat and then to the end', async () => {
    const t = setup();
    await playing(t);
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
    await playing(t);
    expect(t.scene.cameraDirector.go).not.toHaveBeenCalled();
    auto = true;
    t.director.next();
    await settle();
    expect(t.scene.cameraDirector.go).toHaveBeenCalled();
  });

  it('shows the sentence being spoken and clears it when the line ends', async () => {
    const t = setup();
    await playing(t);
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

  it('plays a showcase lesson without calling the AI and labels it', async () => {
    const t = setup();
    t.director.startShowcase(lesson, 'Gravity');
    await settle();
    expect(t.ai.lesson).not.toHaveBeenCalled();
    expect(t.director.get().state).toMatchObject({ phase: 'playing', source: 'template', topic: 'Gravity' });
    expect(t.director.get().status).toMatchObject({ kind: 'local', label: 'showcase lesson' });
    expect(t.lines[0]!.text).toBe(lesson.beats[0]!.narration);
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
    await playing(t);
    expect(t.lines[0]!.opts.emotion).toBe('warm_welcome');
    expect(t.lines[1]!.opts.emotion).toBe(lesson.beats[0]!.teacher.emotion);
  });

  it('reframes to the camera of the current beat and reports a shot from a chat reply', async () => {
    const onCameraShot = vi.fn();
    const t = setup({ onCameraShot });
    t.director.reframe();
    expect(t.scene.cameraDirector.go).toHaveBeenLastCalledWith('wide');
    await playing(t);
    t.scene.cameraDirector.go.mockClear();
    t.director.reframe();
    expect(t.scene.cameraDirector.go).toHaveBeenCalledTimes(1);
    t.director.playReply({ text: 'Closer.', action: { camera: 'hero_angle' } });
    expect(onCameraShot).toHaveBeenCalledWith('hero_angle');
  });
});
