import { describe, expect, it, vi } from 'vitest';
import type { AiFailure } from '../ai/client';
import type { ThreadMeta } from '../ai/sessions';
import type { DoubtAnswer, ResponseMeta, SessionBody } from '../lib/schema';
import { createChatSession, type ChatDirector } from './chat-session';
import type { DirectorView } from './director';
import { initialState, reduce, type LessonEvent, type LessonState } from './machine';
import { templateById } from './templates';

const lesson = templateById('gravity')!;
const meta: ResponseMeta = { provider: 'groq', model: 'm', latencyMs: 2334, totalMs: 2400, usage: { totalTokens: 1953 }, fallbackFrom: [] };
const answer: DoubtAnswer = { answer: 'Because of mass.', emotion: 'happy', gesture: 'explain' };

function states(...events: LessonEvent[]): LessonState {
  return events.reduce(reduce, initialState);
}
const planning = () => states({ type: 'start', topic: 'gravity' });
const playing = () => reduce(planning(), { type: 'planReady', seq: 1, lesson, source: 'ai' });

function setup(words?: (word: string) => readonly string[]) {
  let view: DirectorView = { state: initialState, status: { kind: 'none' }, caption: '', captionSentence: '', turns: [] };
  const subs = new Set<(v: DirectorView) => void>();
  const set = (patch: Partial<DirectorView>) => {
    view = { ...view, ...patch };
    for (const fn of subs) fn(view);
  };
  const director = {
    get: () => view,
    subscribe: (fn: (v: DirectorView) => void) => { subs.add(fn); fn(view); return () => subs.delete(fn); },
    start: vi.fn((topic: string) => set({ state: reduce(view.state, { type: 'start', topic }), caption: 'Good choice.' })),
    ask: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(() => set({ state: initialState, caption: '' })),
    next: vi.fn(),
    startShowcase: vi.fn(),
    playReply: vi.fn(),
    clearTarget: vi.fn(() => set({ target: undefined })),
  } satisfies ChatDirector;
  const chat = vi.fn();
  const saved: Array<{ id: string; body: SessionBody; title?: string }> = [];
  const threads = {
    save: vi.fn(async (id: string, body: SessionBody, title?: string) => { saved.push({ id, body, title }); return 'remote' as const; }),
    load: vi.fn(async (): Promise<SessionBody | undefined> => undefined),
    list: vi.fn((): ThreadMeta[] => []),
  };
  let t = 0;
  const session = createChatSession({ director, ai: { chat }, threads, ...(words ? { words } : {}), now: () => ++t });
  return { session, director, chat, threads, saved, set, view: () => view };
}

const ok = (text: string, extra: Record<string, unknown> = {}) => ({ ok: true, reply: { text, suggestions: [], ...extra }, meta });
const fail = (kind: AiFailure['kind'] = 'network', status?: number) => ({ ok: false, error: { kind, message: 'x', status } });
const flush = () => new Promise<void>((r) => setTimeout(r, 0));

describe('routing a message', () => {
  it('sends plain text to /api/chat, shows it, and plays the reply with its action', async () => {
    const t = setup();
    t.chat.mockResolvedValue(ok('Watch this!', { action: { bodyQuery: 'dance', hold: true }, suggestions: ['Another one'] }));
    t.session.submit('  dance for me ');
    expect(t.chat).toHaveBeenCalledWith({ message: 'dance for me' });
    expect(t.session.get().thinking).toBe(true);
    expect(t.session.get().telemetry).toEqual({ kind: 'pending', what: 'chat' });
    await flush();
    const v = t.session.get();
    expect(v.messages.map((m) => [m.role, m.paragraphs.join(' ')])).toEqual([['student', 'dance for me'], ['teacher', 'Watch this!']]);
    expect(v.thinking).toBe(false);
    expect(t.director.playReply).toHaveBeenCalledWith({ text: 'Watch this!', action: { bodyQuery: 'dance', hold: true } });
    expect(v.chips).toEqual(['Another one']);
    expect(v.telemetry).toMatchObject({ kind: 'ai', provider: 'groq', latencyMs: 2334 });
  });

  it('starts a lesson straight away for lesson requests, without calling chat', () => {
    const t = setup();
    t.session.submit('Explain the water cycle');
    expect(t.director.start).toHaveBeenCalledWith('the water cycle');
    expect(t.chat).not.toHaveBeenCalled();
    expect(t.session.get().messages[0]).toMatchObject({ role: 'student' });
    // The opener shows as the first paragraph of the teacher message.
    expect(t.session.get().messages[1]).toMatchObject({ role: 'teacher', kind: 'lesson', paragraphs: ['Good choice.'] });
  });

  it('starts the lesson the chat reply asks for and does not talk over the opener', async () => {
    const t = setup();
    t.chat.mockResolvedValue(ok('Sure, let us look at volcanoes.', { action: { startLesson: 'volcanoes' } }));
    t.session.submit('I want to learn about volcanoes');
    await flush();
    expect(t.director.start).toHaveBeenCalledWith('volcanoes');
    expect(t.director.playReply).not.toHaveBeenCalled();
  });

  it('treats text typed during a lesson as a doubt and keeps it out of /api/chat', () => {
    const t = setup();
    t.set({ state: playing() });
    t.session.submit('why does it fall?');
    expect(t.director.ask).toHaveBeenCalledWith('why does it fall?');
    expect(t.chat).not.toHaveBeenCalled();
    expect(t.session.get().messages.find((m) => m.role === 'student')?.paragraphs).toEqual(['why does it fall?']);
  });

  it('queues a doubt asked while another is being answered and sends it afterwards, in order', () => {
    const t = setup();
    const answering = states({ type: 'start', topic: 'g' }, { type: 'planReady', seq: 1, lesson, source: 'ai' }, { type: 'pause', spokenChars: 0 }, { type: 'ask', question: 'one' });
    t.set({ state: answering });
    t.session.submit('two');
    t.session.submit('three');
    expect(t.director.ask).not.toHaveBeenCalled();
    t.set({ state: reduce(answering, { type: 'answerReady', seq: answering.seq, answer }) });
    expect(t.director.ask).toHaveBeenCalledTimes(1);
    expect(t.director.ask).toHaveBeenLastCalledWith('two');
  });

  it('holds plain chat until the plan has loaded, then treats it as a doubt', () => {
    const t = setup();
    t.set({ state: planning(), caption: 'Good choice.' });
    t.session.submit('thanks');
    expect(t.chat).not.toHaveBeenCalled();
    t.set({ state: playing() });
    expect(t.director.ask).toHaveBeenCalledWith('thanks');
  });

  it('ignores blank text', () => {
    const t = setup();
    t.session.submit('   ');
    expect(t.session.get().messages).toHaveLength(0);
    expect(t.chat).not.toHaveBeenCalled();
  });

  it('sends the clicked object and recent turns as data, then clears the target', async () => {
    const t = setup();
    t.set({ target: 'part_lens' });
    t.chat.mockResolvedValueOnce(ok('First.'));
    t.session.submit('hello');
    await flush();
    t.chat.mockResolvedValueOnce(ok('Second.'));
    t.session.submit('what is this part?');
    expect(t.chat.mock.calls[0]![0]).toEqual({ message: 'hello', target: 'part_lens' });
    expect(t.chat.mock.calls[1]![0]).toEqual({ message: 'what is this part?', history: [{ role: 'student', text: 'hello' }, { role: 'teacher', text: 'First.' }] });
    expect(t.director.clearTarget).toHaveBeenCalledTimes(1);
  });
});

describe('when the chat route is unreachable (UI-27)', () => {
  it.each([['Dance & celebrate in 3D', 'dance'], ['Say hi & tell a fun joke', 'wave hello'], ['Zoom closeup & switch to cozy lights', undefined]])(
    'answers the starter "%s" locally with an action',
    async (label, body) => {
      const t = setup();
      t.chat.mockResolvedValue(fail('http', 404));
      t.session.submit(label);
      await flush();
      const played = t.director.playReply.mock.calls[0]![0];
      expect(played.action).toBeDefined();
      if (body) expect(played.action?.bodyQuery).toBe(body);
      else expect(played.action).toMatchObject({ camera: 'face_closeup', lighting: 'cozy' });
      expect(t.session.get().telemetry).toMatchObject({ kind: 'local', label: 'built-in reply' });
      expect(t.session.get().messages.at(-1)?.paragraphs[0]).toBe(played.text);
    },
  );

  it('says it cannot help for other text, and does not freeze', async () => {
    const t = setup();
    t.chat.mockResolvedValue(fail('timeout'));
    t.session.submit('what is the capital of peru');
    await flush();
    expect(t.session.get().thinking).toBe(false);
    expect(t.session.get().telemetry).toMatchObject({ kind: 'offline' });
    expect(t.session.get().messages.at(-1)?.paragraphs[0]).toContain('cannot reach');
    expect(t.director.playReply).toHaveBeenCalledTimes(1);
  });
});

describe('transcript from the lesson', () => {
  it('adds each beat narration once as its own paragraph and not again when a beat replays', () => {
    const t = setup();
    t.session.submit('Explain gravity');
    t.set({ state: playing() });
    const lessonMsg = () => t.session.get().messages.find((m) => m.kind === 'lesson')!;
    expect(lessonMsg().paragraphs).toEqual(['Good choice.', lesson.beats[0]!.narration]);
    const again = reduce(playing(), { type: 'pause', spokenChars: 3 });
    t.set({ state: again });
    t.set({ state: reduce(again, { type: 'resume' }) });
    expect(lessonMsg().paragraphs).toHaveLength(2);
    t.set({ state: reduce(playing(), { type: 'next' }) });
    expect(lessonMsg().paragraphs).toEqual(['Good choice.', lesson.beats[0]!.narration, lesson.beats[1]!.narration]);
  });

  it('shows the answer as a teacher message, with chips and the resume banner', () => {
    const t = setup();
    const answering = states({ type: 'start', topic: 'g' }, { type: 'planReady', seq: 1, lesson, source: 'ai' }, { type: 'pause', spokenChars: 0 }, { type: 'ask', question: 'why' });
    t.set({ state: answering });
    expect(t.session.get().thinking).toBe(true);
    t.set({ state: reduce(answering, { type: 'answerReady', seq: answering.seq, answer }) });
    const v = t.session.get();
    expect(v.messages.at(-1)).toMatchObject({ role: 'teacher', kind: 'answer', paragraphs: ['Because of mass.'] });
    expect(v.showResumeBanner).toBe(true);
    expect(v.chips.length).toBeGreaterThanOrEqual(2);
    expect(v.thinking).toBe(false);
  });

  it('reports the failed doubt once, as a notice', () => {
    const t = setup();
    const answering = states({ type: 'start', topic: 'g' }, { type: 'planReady', seq: 1, lesson, source: 'ai' }, { type: 'pause', spokenChars: 0 }, { type: 'ask', question: 'why' });
    const failed = reduce(answering, { type: 'answerFailed', seq: answering.seq, message: 'busy' });
    t.set({ state: failed, notice: 'busy' });
    t.set({ state: failed, notice: 'busy' });
    expect(t.session.get().messages.filter((m) => m.kind === 'notice')).toHaveLength(1);
    expect(t.session.get().showResumeBanner).toBe(true);
  });

  it('takes the lesson telemetry from the director and labels it', () => {
    const t = setup();
    t.set({ status: { kind: 'ai', provider: 'groq', model: 'm', latencyMs: 700, totalTokens: 900, fallbackFrom: [] } });
    expect(t.session.get().telemetry).toMatchObject({ kind: 'ai', provider: 'groq' });
  });
});

describe('transport view', () => {
  it('labels the beat and enables the right buttons per phase', () => {
    const t = setup();
    expect(t.session.get()).toMatchObject({ beatLabel: 'Ready', lessonActive: false, canPause: false, canNext: false });
    t.set({ state: playing() });
    expect(t.session.get()).toMatchObject({ beatLabel: `Beat 1/${lesson.beats.length}`, lessonActive: true, canPause: true, canNext: true, canResume: false });
    expect(t.session.get().slide).toEqual(lesson.beats[0]!.slide);
    t.set({ state: reduce(playing(), { type: 'pause', spokenChars: 0 }) });
    expect(t.session.get()).toMatchObject({ canPause: false, canResume: true });
  });

  it('pause and resume go to the director by phase', () => {
    const t = setup();
    t.set({ state: playing() });
    t.session.pauseOrResume();
    expect(t.director.pause).toHaveBeenCalledTimes(1);
    t.set({ state: reduce(playing(), { type: 'pause', spokenChars: 0 }) });
    t.session.pauseOrResume();
    expect(t.director.resume).toHaveBeenCalledTimes(1);
  });
});

describe('threads', () => {
  it('saves the transcript under the thread id with the first student message as title', async () => {
    const t = setup();
    t.chat.mockResolvedValue(ok('Hi there!'));
    t.session.submit('hello Ms. Nova');
    await flush();
    const last = t.saved.at(-1)!;
    expect(last.id).toBe(t.session.get().threadId);
    expect(last.title).toBe('hello Ms. Nova');
    expect(last.body.turns.map((x) => x.role)).toEqual(['student', 'teacher']);
  });

  it('starts a fresh thread on new chat and stops the lesson', async () => {
    const t = setup();
    t.chat.mockResolvedValue(ok('Hi!'));
    t.session.submit('hello');
    await flush();
    const first = t.session.get().threadId;
    t.session.newChat();
    expect(t.session.get().messages).toEqual([]);
    expect(t.session.get().threadId).not.toBe(first);
    expect(t.director.stop).toHaveBeenCalled();
  });

  it('reopens a saved thread as messages', async () => {
    const t = setup();
    t.threads.load.mockResolvedValueOnce({ topic: 'Old chat', turns: [{ role: 'student', text: 'hi', at: 5 }, { role: 'teacher', text: 'one\n\ntwo', at: 6 }] });
    await t.session.openThread('thread-0001');
    const v = t.session.get();
    expect(v.threadId).toBe('thread-0001');
    expect(v.messages.map((m) => m.paragraphs)).toEqual([['hi'], ['one', 'two']]);
  });

  it('keeps the thread when a missing one is opened', async () => {
    const t = setup();
    const id = t.session.get().threadId;
    await t.session.openThread('nope-nope-1');
    expect(t.session.get().threadId).toBe(id);
  });
});

describe('a misspelled topic', () => {
  const objects = (w: string) => (w.startsWith('r') ? ['rocket', 'racket', 'Space shuttle'] : []);

  it('starts the lesson on the corrected word without asking', () => {
    const t = setup(objects);
    t.session.submit('explain about roket');
    expect(t.director.start).toHaveBeenCalledWith('rocket');
    expect(t.chat).not.toHaveBeenCalled();
  });

  it('corrects a lone word and a word from the built-in lessons', () => {
    const t = setup(objects);
    t.session.submit('rocet');
    expect(t.director.start).toHaveBeenLastCalledWith('rocket');
    const u = setup();
    u.session.submit('Explain photosynthsis');
    expect(u.director.start).toHaveBeenCalledWith('photosynthesis');
  });

  it('asks only when two words are equally close, and does not start a lesson', () => {
    const t = setup(objects);
    t.session.submit('explain rucket');
    expect(t.director.start).not.toHaveBeenCalled();
    expect(t.chat).not.toHaveBeenCalled();
    expect(JSON.stringify(t.session.get().messages.at(-1))).toContain('Did you mean racket or rocket');
  });

  it('leaves a correctly spelled topic alone', () => {
    const t = setup(objects);
    t.session.submit('explain rocket');
    expect(t.director.start).toHaveBeenCalledWith('rocket');
    t.session.submit('explain the French Revolution');
    expect(t.director.start).toHaveBeenLastCalledWith('the French Revolution');
  });
});

describe('answers that arrive after the student moved on (PR-9)', () => {
  function pendingChat(t: ReturnType<typeof setup>) {
    let resolve!: (v: unknown) => void;
    t.chat.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    return (v: unknown) => resolve(v);
  }

  it('keeps the words of a chat reply that lands during a lesson, but does not perform it over the lesson', async () => {
    const t = setup();
    const answerChat = pendingChat(t);
    t.session.submit('hello there');
    // A library card starts a lesson while the reply is out.
    t.set({ state: planning(), caption: 'Good choice.' });
    answerChat(ok('Hi!', { action: { bodyQuery: 'wave' } }));
    await flush();
    expect(t.director.playReply).not.toHaveBeenCalled();
    expect(t.session.get().messages.find((m) => m.kind === 'say' && m.role === 'teacher')?.paragraphs).toEqual(['Hi!']);
  });

  it('does not start a second lesson from a reply that lands during one', async () => {
    const t = setup();
    const answerChat = pendingChat(t);
    t.session.submit('I want to learn about volcanoes');
    t.set({ state: playing() });
    answerChat(ok('Sure.', { action: { startLesson: 'volcanoes' } }));
    await flush();
    expect(t.director.start).not.toHaveBeenCalled();
  });

  it('keeps the thinking indicator right after a new chat while an old reply was still out', async () => {
    const t = setup();
    const late = pendingChat(t);
    t.session.submit('first');
    t.session.newChat();
    late(ok('late'));
    await flush();
    pendingChat(t);
    t.session.submit('second');
    expect(t.session.get().thinking).toBe(true);
  });

  it('drops doubts that were waiting for a lesson that was stopped', () => {
    const t = setup();
    t.set({ state: planning(), caption: 'Good choice.' });
    t.session.submit('thanks');
    t.director.stop();
    t.set({ state: playing() });
    expect(t.director.ask).not.toHaveBeenCalled();
    expect(t.chat).not.toHaveBeenCalled();
  });

  it('drops doubts that were waiting for a lesson when a new topic starts', () => {
    const t = setup();
    t.set({ state: planning(), caption: 'Good choice.' });
    t.session.submit('thanks');
    t.session.submit('Explain sound');
    t.set({ state: reduce(reduce(initialState, { type: 'start', topic: 'sound' }), { type: 'planReady', seq: 1, lesson, source: 'ai' }) });
    expect(t.director.ask).not.toHaveBeenCalled();
  });

  it('ignores a thread that finished loading after the student started something else', async () => {
    const t = setup();
    let load!: (v: SessionBody) => void;
    t.threads.load.mockReturnValueOnce(new Promise<SessionBody | undefined>((r) => (load = r)));
    const opening = t.session.openThread('thread-0001');
    t.session.newChat();
    const fresh = t.session.get().threadId;
    load({ topic: 'Old chat', turns: [{ role: 'student', text: 'hi', at: 5 }] });
    await opening;
    expect(t.session.get().threadId).toBe(fresh);
    expect(t.session.get().messages).toEqual([]);
  });

  it('removes the open thread without losing `this` when the handler is passed around', () => {
    const t = setup();
    const id = t.session.get().threadId;
    const { threadRemoved } = t.session;
    threadRemoved(id);
    expect(t.session.get().threadId).not.toBe(id);
  });
});
