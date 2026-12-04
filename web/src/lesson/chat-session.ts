// The conversation behind the chat pane: what the student and the teacher said, where each message goes
// (lesson doubt, lesson topic or /api/chat), and the numbers the UI shows. It reads the director's view and never
// touches the scene, so it can be tested with a fake director.
import type { AiClient } from '../ai/client';
import { cleanTitle, newSessionId, type ThreadMeta, type ThreadStore } from '../ai/sessions';
import { LESSON_MIN_BEATS, type ChatReply, type Lesson, type SessionBody, type Slide } from '../lib/schema';
import type { Director, DirectorView } from './director';
import { friendlyMessage } from './friendly';
import { isLessonRequest, lessonTopic } from './request-kind';
import { CHAT_OFFLINE_REPLY, localStarterReply } from './starters';
import { statusFromFailure, statusFromLocal, statusFromMeta, type StatusInfo } from './status';
import { afterAnswer, afterBeat, afterLesson, starterChips } from './suggestions';
import { openerBeat } from './templates';
import { correctTopic, type WordSource } from './topic-spell';

export interface ChatMessage {
  id: number;
  role: 'student' | 'teacher';
  /** Teacher lesson messages grow one paragraph per beat. */
  paragraphs: string[];
  at: number;
  kind: 'say' | 'lesson' | 'answer' | 'notice';
  /** A chat reply that is still on its way. */
  pending?: boolean;
}

export interface ChatView {
  threadId: string;
  messages: readonly ChatMessage[];
  chips: readonly string[];
  telemetry: StatusInfo;
  /** True while a reply is being fetched. */
  thinking: boolean;
  slide?: Slide;
  /** "Beat 2/5", "Ready" and so on. */
  beatLabel: string;
  /** A lesson exists (planning, playing, paused, answering, answered or finished), so the transport row shows. */
  lessonActive: boolean;
  /** The lesson is paused or waiting after an answer, so the banner and the resume button apply. */
  canResume: boolean;
  showResumeBanner: boolean;
  /** Lesson running, so Pause means something. */
  canPause: boolean;
  canNext: boolean;
  /** Clicked 3D part, shown as a chip in the composer. */
  target?: string;
  /** This chat has a change the server does not have yet (AC-14). */
  unsynced: boolean;
  /** A call failed and can be tried again. The chat shows the button on the message with this id, the stage shows it as a banner. */
  problem?: { message: string; messageId: number };
}

export type ChatDirector = Pick<
  Director,
  'get' | 'subscribe' | 'start' | 'ask' | 'pause' | 'resume' | 'stop' | 'next' | 'startShowcase' | 'playReply' | 'clearTarget' | 'dismissProblem'
>;

export interface ChatSessionDeps {
  director: ChatDirector;
  ai: Pick<AiClient, 'chat'>;
  threads: Pick<ThreadStore, 'save' | 'load' | 'unsynced' | 'subscribe'>;
  /** Extra words a misspelled topic can be fixed to, such as the names of the 3D objects. */
  words?: WordSource;
  now?: () => number;
}

export interface ChatSession {
  get(): ChatView;
  subscribe(fn: (v: ChatView) => void): () => void;
  /** Text from the composer, a starter card or a chip. */
  submit(text: string): void;
  pauseOrResume(): void;
  resume(): void;
  /** Tries the failed call again: the chat message, the lesson topic or the doubt. */
  retry(): void;
  /** Hides the retry offer without trying again. */
  dismissProblem(): void;
  newChat(): void;
  /** False when the thread could not be read (offline and not on this device) or the student moved on meanwhile. */
  openThread(id: string): Promise<boolean>;
  /** The thread list changed elsewhere (rename or delete). Keeps the title of the open thread in step. */
  threadRenamed(id: string, title: string): void;
  threadRemoved(id: string): void;
  /** The director's save hook, at the end of a beat, an answer and a lesson. Sends to the server now. */
  persist(): void;
  dispose(): void;
}

const HISTORY = 6;
const MAX_MESSAGES = 200;

export function slideFor(view: DirectorView): Slide | undefined {
  const s = view.state;
  switch (s.phase) {
    case 'planning':
      // The opener is on the board while the plan loads. A showcase lesson has no opener and no caption.
      return view.caption ? openerBeat(s.topic).slide : undefined;
    case 'playing':
    case 'paused':
    case 'answering':
      return s.lesson.beats[s.beat]?.slide;
    case 'answered':
      return s.answer.followUpSlide ?? s.lesson.beats[s.beat]?.slide;
    default:
      return undefined;
  }
}

export function beatLabelFor(view: DirectorView): string {
  const s = view.state;
  switch (s.phase) {
    case 'idle':
      return 'Ready';
    case 'planning':
      return 'Planning';
    case 'finished':
      return `Beat ${s.lesson.beats.length}/${s.lesson.beats.length}`;
    default:
      return `Beat ${s.beat + 1}/${s.lesson.beats.length}`;
  }
}

function lessonOf(view: DirectorView): Lesson | undefined {
  const s = view.state;
  return 'lesson' in s ? s.lesson : undefined;
}

export function chipsFor(view: DirectorView, chatChips: readonly string[], hasMessages: boolean): string[] {
  const s = view.state;
  switch (s.phase) {
    case 'playing':
    case 'paused':
      return afterBeat(s.lesson, s.beat);
    case 'answered':
      return afterAnswer();
    case 'finished':
      return afterLesson(s.lesson);
    case 'idle':
      return hasMessages ? (chatChips.length ? [...chatChips] : starterChips()) : [];
    default:
      return [];
  }
}

export function createChatSession(deps: ChatSessionDeps): ChatSession {
  const { director, ai, threads } = deps;
  const now = deps.now ?? (() => Date.now());

  let threadId = newSessionId();
  let title: string | undefined;
  let messages: ChatMessage[] = [];
  let nextId = 1;
  let telemetry: StatusInfo = { kind: 'none' };
  let seenStatus: StatusInfo = director.get().status;
  let chatChips: string[] = [];
  let chatPending = 0;
  let chatSeq = 0;
  let localCount = 0;
  const queue: string[] = [];
  const listeners = new Set<(v: ChatView) => void>();
  let view: ChatView;

  // What the transcript has already taken from the director, so repeated views do not repeat paragraphs.
  let lessonMsgId: number | undefined;
  let lastBeatKey = '';
  let lastAnswerSeq = -1;
  let lastNoticeKey = '';
  let lastFinishedSeq = -1;
  let lastPlanSeq = -1;
  let wasActive = false;
  // A failed chat call, with what it takes to send the same message again.
  let chatProblem: { messageId: number; message: string; run: () => void } | undefined;
  // The message that shows a lesson or doubt problem of the director, by the problem's id.
  let directorProblem: { id: number; messageId: number } | undefined;
  // The lesson saved with an opened thread. Offered as a chip, and played from the beat where the student left off.
  let savedLesson: { lesson: Lesson; beat: number; title: string; chip: string } | undefined;

  function compute(): ChatView {
    const d = director.get();
    const phase = d.state.phase;
    const lessonActive = phase !== 'idle';
    const waiting = phase === 'paused' || phase === 'answered';
    return {
      threadId,
      messages,
      chips: chipsFor(d, chatChips, messages.length > 0),
      telemetry,
      thinking: chatPending > 0 || phase === 'answering',
      slide: slideFor(d),
      beatLabel: beatLabelFor(d),
      lessonActive,
      canResume: waiting,
      showResumeBanner: phase === 'answered' || (phase === 'paused' && !!d.state.notice),
      canPause: phase === 'playing',
      canNext: phase === 'playing' || waiting,
      target: d.target,
      unsynced: threads.unsynced(threadId),
      problem: problemView(d),
    };
  }

  function problemView(d: DirectorView): ChatView['problem'] {
    if (chatProblem) return { message: chatProblem.message, messageId: chatProblem.messageId };
    if (d.problem && directorProblem?.id === d.problem.id) return { message: d.problem.message, messageId: directorProblem.messageId };
    return undefined;
  }

  function emit() {
    view = compute();
    for (const fn of listeners) fn(view);
  }

  function addMessage(m: Omit<ChatMessage, 'id' | 'at'> & { at?: number }): ChatMessage {
    const msg: ChatMessage = { ...m, id: nextId++, at: m.at ?? now() };
    messages = [...messages, msg].slice(-MAX_MESSAGES);
    return msg;
  }

  function patch(id: number, fn: (m: ChatMessage) => ChatMessage) {
    messages = messages.map((m) => (m.id === id ? fn(m) : m));
  }

  function addStudent(text: string) {
    addMessage({ role: 'student', paragraphs: [text], kind: 'say' });
    title ??= cleanTitle(text);
  }

  // `flush` sends to the server now. Without it the save waits for the 2 second debounce (AC-7).
  function persist(flush = false) {
    const saved = messages.filter((m) => !m.pending && m.paragraphs.length > 0);
    if (saved.length === 0) return;
    const d = director.get();
    const s = d.state;
    const body: SessionBody = {
      topic: title ?? cleanTitle('lesson' in s ? s.lesson.title : 'New chat'),
      // A directed lesson can have 3 beats, which the sessions API (4 beat minimum) would refuse as a whole.
      lesson: 'lesson' in s && s.lesson.beats.length >= LESSON_MIN_BEATS ? s.lesson : undefined,
      beatIndex: s.phase === 'finished' || !('beat' in s) ? undefined : s.beat,
      turns: saved.map((m) => ({ role: m.role, text: m.paragraphs.join('\n\n').slice(0, 4000), at: Math.max(0, Math.floor(m.at)) })).slice(-200),
    };
    // The local copy is written before the remote one, so a failed save loses nothing the student can see.
    threads.save(threadId, body, { title, flush });
  }

  function history() {
    return messages
      .filter((m) => !m.pending && m.kind !== 'notice')
      .slice(-HISTORY)
      .map((m) => ({ role: m.role, text: m.paragraphs.join(' ').slice(0, 1000) }));
  }

  // ---- reading the director -------------------------------------------------------------------------------

  function appendLessonParagraph(text: string) {
    if (!text) return;
    if (lessonMsgId === undefined) {
      lessonMsgId = addMessage({ role: 'teacher', paragraphs: [text], kind: 'lesson' }).id;
    } else {
      patch(lessonMsgId, (m) => ({ ...m, paragraphs: [...m.paragraphs, text] }));
    }
  }

  function onDirector(d: DirectorView) {
    const s = d.state;
    if (d.status !== seenStatus) {
      seenStatus = d.status;
      // Chat results set the telemetry themselves, so only lesson and doubt calls come through here.
      if (d.status.kind !== 'none') telemetry = d.status;
    }

    if (s.phase === 'planning' && s.seq !== lastPlanSeq) {
      lastPlanSeq = s.seq;
      // Doubts typed for the lesson before this one are not questions about this topic.
      queue.length = 0;
      lessonMsgId = undefined;
      lastBeatKey = '';
      if (d.caption) {
        appendLessonParagraph(d.caption);
      }
    }

    if (s.phase === 'playing' || s.phase === 'paused' || s.phase === 'answering' || s.phase === 'answered') {
      const key = `${s.topic}|${'lesson' in s ? s.lesson.title : ''}|${s.beat}`;
      if (s.phase === 'playing' && key !== lastBeatKey) {
        lastBeatKey = key;
        const beat = s.lesson.beats[s.beat];
        if (beat) {
          appendLessonParagraph(beat.narration);
        }
        persist(true);
      }
    }

    if (s.phase === 'answered' && s.seq !== lastAnswerSeq) {
      lastAnswerSeq = s.seq;
      addMessage({ role: 'teacher', paragraphs: [s.answer.answer], kind: 'answer' });
      persist(true);
    }

    if (s.phase === 'finished' && s.seq !== lastFinishedSeq) {
      lastFinishedSeq = s.seq;
      if (d.caption) appendLessonParagraph(d.caption);
      lessonMsgId = undefined;
      persist(true);
    }

    const problem = d.problem;
    if (problem && directorProblem?.id !== problem.id) {
      const msg = addMessage({ role: 'teacher', paragraphs: [problem.message], kind: 'notice' });
      directorProblem = { id: problem.id, messageId: msg.id };
    }

    // A doubt that failed sets the notice and the problem to the same words, and one message says it.
    const notice = d.notice && d.notice !== problem?.message ? d.notice : undefined;
    if (notice) {
      const key = `${'seq' in s ? s.seq : 0}|${notice}`;
      if (key !== lastNoticeKey) {
        lastNoticeKey = key;
        addMessage({ role: 'teacher', paragraphs: [notice], kind: 'notice' });
      }
    }

    if (s.phase === 'idle') {
      lessonMsgId = undefined;
      lastBeatKey = '';
      // A stop ends the lesson the waiting doubts were meant for. They would otherwise go out as chat messages.
      if (wasActive) queue.length = 0;
    }
    wasActive = s.phase !== 'idle';

    flushQueue(d);
    emit();
  }

  // ---- sending ----------------------------------------------------------------------------------------------

  function flushQueue(d: DirectorView) {
    const phase = d.state.phase;
    if (queue.length === 0 || phase === 'planning' || phase === 'answering') return;
    const next = queue.shift()!;
    // Re-enters through the director's own subscription, so one message goes out per view.
    route(next, false);
  }

  function route(text: string, record: boolean) {
    if (record) chatProblem = undefined;
    if (savedLesson && text === savedLesson.chip) {
      const { lesson, beat, title } = savedLesson;
      savedLesson = undefined;
      chatChips = [];
      lessonMsgId = undefined;
      lastBeatKey = '';
      director.startShowcase(lesson, title, beat);
      emit();
      return;
    }
    const d = director.get();
    const phase = d.state.phase;
    if (phase === 'playing' || phase === 'paused' || phase === 'answered') {
      if (record) addStudent(text);
      director.ask(text);
      persist();
      emit();
      return;
    }
    if (phase === 'answering') {
      if (record) addStudent(text);
      queue.push(text);
      emit();
      return;
    }
    const request = isLessonRequest(text);
    // A clear fix starts the lesson on the corrected word. Only a word with two equally close fixes is asked about.
    const fix = correctTopic(request ? lessonTopic(text) : text, deps.words);
    if (request && fix.ambiguous) {
      if (record) addStudent(text);
      const { word, options } = fix.ambiguous;
      addMessage({ role: 'teacher', paragraphs: [`Did you mean ${options.join(' or ')} when you wrote ${word}?`], kind: 'say' });
      chatChips = options.map((o) => `Explain ${o}`);
      persist();
      emit();
      return;
    }
    if (request || (fix.changed && /^[A-Za-z]+$/.test(text))) {
      if (record) addStudent(text);
      chatChips = [];
      director.start(fix.topic);
      persist();
      return;
    }
    if (phase === 'planning') {
      // Plain chat while a plan loads would talk over the opener. It goes out once the lesson is running.
      if (record) addStudent(text);
      queue.push(text);
      emit();
      return;
    }
    if (record) addStudent(text);
    void chat(text);
  }

  function applyReply(reply: Pick<ChatReply, 'text' | 'action' | 'suggestions'>, id: number, performs: boolean) {
    patch(id, (m) => ({ ...m, paragraphs: [reply.text], pending: false }));
    chatChips = reply.suggestions?.length ? [...reply.suggestions] : starterChips();
    const topic = reply.action?.startLesson;
    if (!performs) {
      persist();
      return;
    }
    if (topic) {
      // The opener speaks. Talking over it with the reply would only cut it off.
      chatChips = [];
      director.start(topic);
    } else {
      director.playReply({ text: reply.text, action: reply.action });
    }
    persist();
  }

  async function chat(text: string) {
    const seq = ++chatSeq;
    chatProblem = undefined;
    const d = director.get();
    const target = d.target;
    const pending = addMessage({ role: 'teacher', paragraphs: [], kind: 'say', pending: true });
    chatPending++;
    telemetry = { kind: 'pending', what: 'chat' };
    const turns = history().slice(0, -1);
    emit();

    const result = await ai.chat({ message: text.slice(0, 4000), ...(target ? { target } : {}), ...(turns.length ? { history: turns } : {}) });
    // New chat and open thread reset the counter while a call is out, so the late answer must not take it below zero.
    chatPending = Math.max(0, chatPending - 1);
    if (target) director.clearTarget();

    if (seq !== chatSeq) {
      // A newer message replaced this one while it was out. Keep the words, skip the performance.
      if (result.ok) patch(pending.id, (m) => ({ ...m, paragraphs: [result.reply.text], pending: false }));
      else patch(pending.id, (m) => ({ ...m, paragraphs: [friendlyMessage(result.error, 'chat')], kind: 'notice', pending: false }));
      emit();
      return;
    }

    // A lesson may have started while the reply was out (a topic typed next, a library card). Performing the reply now
    // would cut the lesson's line and leave the lesson waiting for a line that never ends, so only the words are kept.
    const phase = director.get().state.phase;
    const performs = phase === 'idle' || phase === 'finished';
    if (result.ok) {
      telemetry = statusFromMeta(result.meta);
      applyReply(result.reply, pending.id, performs);
    } else {
      // Every failure, a missing route included, ends in a reply. The starters have local ones (UI-27), anything else
      // gets a calm line with a retry. The telemetry line says what really happened.
      const local = localStarterReply(text, localCount++);
      telemetry = local ? statusFromLocal(result.error) : statusFromFailure(result.error);
      if (local) {
        applyReply(local, pending.id, performs);
      } else {
        const message = friendlyMessage(result.error, 'chat');
        applyReply({ ...CHAT_OFFLINE_REPLY, text: message }, pending.id, performs);
        patch(pending.id, (m) => ({ ...m, kind: 'notice' }));
        chatProblem = { messageId: pending.id, message, run: () => route(text, false) };
      }
    }
    emit();
  }

  function startNewChat() {
    chatSeq++;
    queue.length = 0;
    director.stop();
    threadId = newSessionId();
    title = undefined;
    savedLesson = undefined;
    messages = [];
    chatChips = [];
    chatPending = 0;
    chatProblem = undefined;
    lessonMsgId = undefined;
    lastBeatKey = '';
    telemetry = director.get().status.kind === 'none' ? { kind: 'none' } : telemetry;
    emit();
  }

  director.subscribe(onDirector);
  // A save that reached the server, or one that did not, changes the "not saved yet" mark.
  const offThreads = threads.subscribe(() => {
    if (view.unsynced !== threads.unsynced(threadId)) emit();
  });

  view = compute();

  return {
    get: () => view,
    subscribe(fn) {
      listeners.add(fn);
      fn(view);
      return () => listeners.delete(fn);
    },

    submit(raw) {
      const text = raw.trim().slice(0, 4000);
      if (!text) return;
      route(text, true);
    },

    pauseOrResume() {
      const phase = director.get().state.phase;
      if (phase === 'playing') director.pause();
      else if (phase === 'paused' || phase === 'answered') director.resume();
    },

    resume() {
      director.resume();
    },

    retry() {
      const own = chatProblem;
      if (own) {
        chatProblem = undefined;
        // The new attempt writes its own answer or notice, so the old failure line would only repeat it.
        messages = messages.filter((m) => m.id !== own.messageId);
        own.run();
        return;
      }
      const problem = director.get().problem;
      if (!problem) return;
      chatChips = [];
      // Both clear the problem themselves: a new lesson starts clean and a doubt in flight is not a failed one.
      if (problem.doing === 'lesson') director.start(problem.topic);
      else director.ask(problem.question);
    },

    dismissProblem() {
      chatProblem = undefined;
      director.dismissProblem();
      emit();
    },

    newChat: startNewChat,

    async openThread(id) {
      const mine = chatSeq;
      const body = await threads.load(id);
      // The student moved on (a new chat, another thread, a new message) while the thread was being read.
      if (!body) return false;
      if (mine !== chatSeq) return true;
      chatSeq++;
      queue.length = 0;
      director.stop();
      threadId = id;
      title = body.topic || undefined;
      messages = [];
      for (const t of body.turns) {
        addMessage({ role: t.role, paragraphs: t.text.split('\n\n').filter(Boolean), kind: 'say', at: t.at });
      }
      chatChips = [];
      savedLesson = undefined;
      const saved = body.lesson;
      if (saved && saved.beats.length >= LESSON_MIN_BEATS) {
        // No beat index means the lesson had finished, so it is offered again from the start.
        const beat = body.beatIndex === undefined ? 0 : Math.min(body.beatIndex, saved.beats.length - 1);
        const chip = body.beatIndex === undefined ? `Play the lesson on ${saved.title} again` : `Continue the lesson from beat ${beat + 1}`;
        savedLesson = { lesson: saved, beat, title: saved.title, chip };
        chatChips = [chip];
      }
      chatPending = 0;
      chatProblem = undefined;
      lessonMsgId = undefined;
      emit();
      return true;
    },

    threadRenamed(id, next) {
      if (id === threadId) title = next;
    },

    threadRemoved(id) {
      if (id === threadId) startNewChat();
    },

    persist: () => persist(true),

    dispose() {
      offThreads();
      listeners.clear();
    },
  };
}

export type { ThreadMeta };
