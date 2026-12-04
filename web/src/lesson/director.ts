import type { AiClient } from '../ai/client';
import type { SessionSync } from '../ai/sessions';
import type { Speech, Speaking } from '../audio/speech';
import { createCameraOperator, type CameraOperator } from '../director/camera-operator';
import {
  beatFromDirection,
  directionFromOutline,
  FILLER_LINES,
  OPENER_CORE_LINES,
  openerPlan,
  placeholderBeat,
  planFromAnswer,
  planFromBeat,
  type PlannedBeat,
} from '../director/plan';
import { createPerformer, speaksWhileWalking, WALK_WAIT_MAX_MS, type Performer, type PerformerScene } from '../director/performer';
import { buildLine, type TimedLine } from '../director/timeline';
import type { DirectorMeta, DoubtDirection } from '../ai/direction-api';
import type { Line, Outline, Shot } from '../lib/direction';
import { LESSON_MIN_BEATS, type Beat, type ChatReply, type DoubtAnswer, type DoubtRequest, type Emotion, type Lesson, type LightingMood, type SessionBody } from '../lib/schema';
import type { CameraPreset, ClassroomScene } from '../scene/api';
import type { LookTarget, TeacherController } from '../teacher/controller';
import { createLipSync, type LipSyncSession } from '../teacher/lipsync';
import { sentenceAt, splitSentences } from './captions';
import { initialState, reduce, type LessonEvent, type LessonState } from './machine';
import { friendlyMessage } from './friendly';
import { SAVED_LABEL, SHOWCASE_LABEL, statusFromFailure, statusFromMeta, statusFromMetas, type StatusInfo } from './status';
import { matchTemplate, openerBeat } from './templates';

/** The parts of the scene the director drives. Tests pass fakes. `setLighting` arrives with the cinematic lighting work. */
export type DirectorScene = Pick<ClassroomScene, 'board' | 'equipment' | 'cameraDirector' | 'setMood'> & Pick<PerformerScene, 'setLighting'>;

export type DirectorTeacher = Pick<TeacherController, 'setEmotion' | 'gesture' | 'walkTo' | 'lookAt' | 'glance' | 'attachLip' | 'settle' | 'perform'>;

export interface Turn {
  role: 'student' | 'teacher';
  text: string;
  at: number;
}

/** A failed call the student can retry. `message` is already in the words the student reads. */
export type Problem =
  | { id: number; doing: 'lesson'; message: string; topic: string }
  | { id: number; doing: 'doubt'; message: string; question: string };

export interface DirectorView {
  state: LessonState;
  status: StatusInfo;
  /** Text being spoken now, for captions. */
  caption: string;
  /** The sentence of `caption` being spoken at this moment, for the subtitle pill. */
  captionSentence: string;
  /** Equipment node the student clicked, used as the target of the next doubt. */
  target?: string;
  /** One line for the student when something went wrong but the lesson goes on. */
  notice?: string;
  /** The last lesson or doubt call that failed, until the student retries, dismisses it or starts something else. */
  problem?: Problem;
  turns: readonly Turn[];
}

export interface DirectorDeps {
  scene: DirectorScene;
  teacher: DirectorTeacher;
  speech: Speech;
  ai: Pick<AiClient, 'outline' | 'beat' | 'doubt'>;
  sessions: Pick<SessionSync, 'save'>;
  now?: () => number;
  /** False while the student holds the camera on a tab. The director then keeps its hands off the camera. Default: always auto. */
  cameraAuto?: () => boolean;
  /** Applies a lighting mood from a chat action. The app owns how it looks. */
  setLighting?: (mood: LightingMood) => void;
  /** The student's speaking-rate setting, multiplied into every line. Default 1. */
  speechRate?: () => number;
  /** A chat reply moved the camera to a shot, so the stage can show it as held. */
  onCameraShot?: (shot: CameraPreset) => void;
  /** Monotonic milliseconds. Times the camera holds and the first word. Must be the clock the speech engine reports in. Default performance.now. */
  clock?: () => number;
}

export interface Director {
  get(): DirectorView;
  subscribe(fn: (view: DirectorView) => void): () => void;
  start(topic: string): void;
  pause(): void;
  resume(): void;
  ask(question: string): void;
  /** The student clicked a part of the equipment. Pauses the lesson and remembers the node for the next doubt. */
  pick(nodeName: string): void;
  clearTarget(): void;
  stop(): void;
  /** Skip to the next beat, or to the end after the last one. */
  next(): void;
  /** Play a lesson that is already built (the showcase library) without calling the AI. */
  startShowcase(lesson: Lesson, title: string, fromBeat?: number): void;
  /** Move the camera to the shot the lesson would use now. For going back to Auto and for Reframe. */
  reframe(): void;
  /** Speak a chat reply and carry out its action. Not part of the lesson state machine. */
  playReply(reply: Pick<ChatReply, 'text' | 'action'>): void;
  dismissProblem(): void;
  dispose(): void;
}

const MAX_TURNS = 200;
const HISTORY_TURNS = 6;
const MAX_PARALLEL_BEATS = 3;


/** A directed lesson in flight: the outline, and one promise per beat that resolves when its direction is known. */
interface Session {
  key: number;
  topic: string;
  outline: Outline;
  outlineMeta: DirectorMeta;
  beatMetas: Map<number, DirectorMeta>;
  /** Beats whose call failed and were directed by rules instead. */
  fallbacks: Array<{ provider: string; reason: string }>;
  ready: Map<number, Promise<PlannedBeat>>;
  resolve: Map<number, (p: PlannedBeat) => void>;
}

export function createDirector(deps: DirectorDeps): Director {
  const { scene, teacher, speech, ai } = deps;
  const now = deps.now ?? (() => Date.now());
  const clock = deps.clock ?? (() => performance.now());

  let state: LessonState = initialState;
  let status: StatusInfo = { kind: 'none' };
  let caption = '';
  let captionSentence = '';
  let target: string | undefined;
  // The part outlined on the table after a click. It lasts for the doubt, not for the rest of the lesson.
  let outlined: string | undefined;
  let notice: string | undefined;
  let problem: Problem | undefined;
  let problemId = 0;
  let turns: Turn[] = [];
  let view: DirectorView = snapshot();
  const listeners = new Set<(v: DirectorView) => void>();

  // Bumped whenever the running line (opener, beat, answer) is replaced, so stale awaits stop acting.
  let run = 0;
  let speaking: Speaking | null = null;
  // Characters of the current beat's narration that come before the line being spoken.
  let lineOffset = 0;
  let opener: Promise<void> | null = null;
  let disposed = false;
  // A lesson handed in by the library, picked up when its planning phase starts.
  let prefilled: { seq: number; lesson: Lesson; fromBeat?: number } | undefined;

  // Bumped for every new lesson and on stop, so beat calls of an old lesson drop their answers.
  let lessonKey = 0;
  let session: Session | null = null;
  const plans = new Map<number, PlannedBeat>();
  const answerDirections = new Map<number, DoubtDirection>();
  // The camera opens with a two-shot once per lesson.
  let shotOpened = false;
  let requestAt: number | undefined;
  let firstWordMs: number | undefined;
  let fillerCount = 0;

  const operator: CameraOperator = createCameraOperator({
    go(shot: Shot, o) {
      // A camera move that fails leaves the camera where it is. The next shot moves it again.
      void Promise.resolve(scene.cameraDirector.go(shot, { durationMs: o.durationMs })).catch(() => undefined);
      scene.cameraDirector.setHandheld?.(o.drift);
    },
    auto: () => deps.cameraAuto?.() !== false,
  });
  const performer: Performer = createPerformer({ scene, teacher, camera: operator, now: clock });

  function snapshot(): DirectorView {
    return { state, status, caption, captionSentence, target, notice, problem, turns };
  }

  function publish() {
    view = snapshot();
    for (const fn of listeners) fn(view);
  }

  /**
   * Work the lesson starts and does not wait for. A rejection is logged by name only (never the text of the student) and
   * handed to `recover`, so one failing call cannot leave the lesson waiting or end as an unhandled rejection (PR-9).
   */
  function background(work: Promise<unknown>, what: string, recover?: () => void) {
    work.catch((err: unknown) => {
      console.warn(`${what} failed`, err instanceof Error ? err.name : 'error');
      try {
        recover?.();
      } catch (again) {
        console.warn(`${what} recovery failed`, again instanceof Error ? again.name : 'error');
      }
    });
  }

  /** Every status goes through here so the time to first word stays on it when the numbers behind it change. */
  function setStatus(info: StatusInfo) {
    status = firstWordMs !== undefined && info.kind !== 'none' && info.kind !== 'pending' ? { ...info, firstWordMs } : info;
  }

  function markFirstWord() {
    if (requestAt === undefined || firstWordMs !== undefined) return;
    firstWordMs = Math.max(0, Math.round(clock() - requestAt));
    setStatus(status);
    publish();
  }

  function pushTurn(role: Turn['role'], text: string) {
    turns = [...turns, { role, text: text.slice(0, 1000), at: now() }].slice(-MAX_TURNS);
  }

  function save() {
    if (state.phase === 'idle' || state.phase === 'planning') return;
    const body: SessionBody = {
      topic: state.topic.slice(0, 500),
      // The sessions API validates against the 4 beat minimum of the old lesson schema, a short outline would be refused.
      lesson: state.lesson.beats.length >= LESSON_MIN_BEATS ? state.lesson : undefined,
      beatIndex: state.phase === 'finished' ? undefined : state.beat,
      turns: turns.map((t) => ({ ...t, text: t.text.slice(0, 4000) })),
    };
    // Saving is a convenience: the lesson plays on and the thread is saved again at the next turn.
    void deps.sessions.save(body).catch(() => undefined);
  }

  function dispatch(event: LessonEvent) {
    const prev = state;
    state = reduce(state, event);
    if (state === prev) return;
    onTransition(prev, state);
    publish();
  }

  function cancelRun() {
    run++;
    speaking?.cancel();
    speaking = null;
    performer.cancel();
    teacher.attachLip(null);
    teacher.settle();
  }

  /** The characters of the beat spoken so far, over all its lines. */
  const spokenNow = () => lineOffset + (speaking?.spokenChars() ?? 0);

  /** Speak text with lip sync. `handle` carries the cues of a directed line. Resolves 'ended' or 'cancelled'. */
  function speak(text: string, rate: number, emotion: Emotion | undefined, lip: LipSyncSession, handle?: { started(): void; stop(): void }, firstWord = false): Promise<'ended' | 'cancelled'> {
    caption = text;
    const sentences = splitSentences(text);
    captionSentence = sentences[0]?.text ?? text;
    publish();
    const line = speech.speak(text, {
      rate,
      // The local voice maps the teacher's emotion to a speaking style, browser speech ignores it.
      emotion,
      onStart: (t) => {
        lip.start(t);
        handle?.started();
        if (firstWord) markFirstWord();
      },
      onWord: (index, t) => {
        lip.onBoundary(index, t);
        const s = sentenceAt(sentences, index);
        // Publishes only when the sentence changes, not on every word.
        if (s && caption === text && s.text !== captionSentence) {
          captionSentence = s.text;
          publish();
        }
      },
    });
    speaking = line;
    teacher.attachLip(lip);
    const mine = run;
    return line.done.then((raw) => {
      // A line cancelled by someone else (a voice preview in Settings, `speech.cancel()`) while this run is still current is
      // over, not abandoned. Reporting it as cancelled would leave the lesson waiting for an end that never comes.
      const r = raw === 'cancelled' && mine === run && speaking === line ? 'ended' : raw;
      handle?.stop();
      if (speaking === line) {
        speaking = null;
        teacher.attachLip(null);
        if (captionSentence) {
          // The subtitle pill goes away when the line is over.
          captionSentence = '';
          publish();
        }
      }
      return r;
    });
  }

  /** A line without cues, for chat replies. */
  function say(text: string, emotion?: Emotion): Promise<'ended' | 'cancelled'> {
    const effective = deps.speechRate?.() ?? 1;
    return speak(text, effective, emotion, createLipSync(text, effective));
  }

  /** A directed line: the performer runs its cues on the speech clock while the voice speaks it. */
  async function sayLine(line: Line, index: number, rate: number, cut: boolean, firstWord = false): Promise<'ended' | 'cancelled'> {
    // The lip sync estimate and the voice both run at the rate the student sees in Settings.
    const effective = rate * (deps.speechRate?.() ?? 1);
    const timed: TimedLine = buildLine(line, index, effective);
    const lip = createLipSync(timed.text, effective);
    const handle = performer.beginLine(timed, { clock: () => lip.estimatedMs(clock()), cut, intensity: 0.6 });
    if (handle.walk && !speaksWhileWalking(timed.text)) {
      // She walks in a pause and explains standing still.
      const mine = run;
      let giveUp: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([handle.walk, new Promise((r) => (giveUp = setTimeout(r, WALK_WAIT_MAX_MS)))]);
      // The walk usually ends first, and a stopped lesson must not leave a six second timer behind.
      clearTimeout(giveUp);
      if (mine !== run) {
        handle.stop();
        return 'cancelled';
      }
    }
    return speak(timed.text, effective, line.emotion, lip, handle, firstWord);
  }

  function fillerLine(): Line {
    const text = FILLER_LINES[fillerCount++ % FILLER_LINES.length]!;
    return { text, emotion: 'reassuring', gesture: 'idle', look: 'student', equipment: [] };
  }

  // ---- directed lessons ---------------------------------------------------------------------------------------

  const planFor = (lesson: Lesson, index: number): PlannedBeat | undefined => {
    const known = plans.get(index);
    if (known || session) return known;
    const beat = lesson.beats[index];
    if (!beat) return undefined;
    const built = planFromBeat(beat);
    plans.set(index, built);
    return built;
  };

  function refreshStatus(s: Session) {
    const first = s.beatMetas.get(0);
    const all = [s.outlineMeta, ...[...s.beatMetas.values()]];
    const info = statusFromMetas(first ? [s.outlineMeta, first] : [s.outlineMeta], all);
    if (info.kind === 'ai' && s.fallbacks.length) info.fallbackFrom = [...info.fallbackFrom, ...s.fallbacks];
    setStatus(info);
  }

  async function loadBeat(s: Session, index: number) {
    const total = s.outline.beats.length;
    let plan: PlannedBeat;
    try {
      const result = await ai.beat({ topic: s.topic.slice(0, 500), outline: s.outline, index });
      if (s.key !== lessonKey || disposed) return;
      if (result.ok) {
        s.beatMetas.set(index, result.meta);
        plan = { direction: result.direction, image: result.image };
      } else {
        const failure = statusFromFailure(result.error);
        s.fallbacks.push({ provider: `beat ${index + 1}`, reason: failure.kind === 'offline' ? failure.reason : 'failed' });
        plan = { direction: directionFromOutline(s.outline.beats[index]!, index, total) };
      }
    } catch {
      // The call threw instead of returning a failure. The beat is directed by rules, same as for a failed answer.
      if (s.key !== lessonKey || disposed) return;
      s.fallbacks.push({ provider: `beat ${index + 1}`, reason: 'failed' });
      plan = { direction: directionFromOutline(s.outline.beats[index]!, index, total) };
    }
    plans.set(index, plan);
    s.resolve.get(index)?.(plan);
    refreshStatus(s);
    // A beat that arrives while the lesson runs replaces its placeholder. Before that, planReady picks it up.
    if (state.phase !== 'idle' && state.phase !== 'planning') dispatch({ type: 'beatReady', index, beat: beatFromDirection(plan.direction, `b${index + 1}`) });
    else publish();
  }

  /** Asks for the beats three at a time, beat 1 first (DS-2). Stops asking when the lesson is replaced or stopped. */
  function fetchBeats(s: Session) {
    const total = s.outline.beats.length;
    let next = 0;
    let active = 0;
    const pump = () => {
      while (active < MAX_PARALLEL_BEATS && next < total && s.key === lessonKey && !disposed) {
        const index = next++;
        active++;
        const call = loadBeat(s, index);
        background(call, `beat ${index + 1}`);
        // Settled either way: a failed beat still frees its place for the next one.
        void call.then(
          () => undefined,
          () => undefined,
        ).finally(() => {
          active--;
          pump();
        });
      }
    };
    pump();
  }

  function startSession(topic: string, outline: Outline, meta: DirectorMeta): Session {
    const s: Session = { key: lessonKey, topic, outline, outlineMeta: meta, beatMetas: new Map(), fallbacks: [], ready: new Map(), resolve: new Map() };
    outline.beats.forEach((_, i) => {
      s.ready.set(i, new Promise<PlannedBeat>((r) => s.resolve.set(i, r)));
    });
    return s;
  }

  function lessonOf(s: Session): Lesson {
    return {
      title: s.outline.title,
      summary: s.outline.summary,
      beats: s.outline.beats.map((ob, i) => {
        const p = plans.get(i);
        return p ? beatFromDirection(p.direction, `b${i + 1}`) : placeholderBeat(ob, `b${i + 1}`);
      }),
    };
  }

  /** Beat `index` has no direction yet. A short line keeps the teacher talking to the student until it lands (DS-16). */
  async function waitForPlan(index: number, id: number): Promise<PlannedBeat | undefined> {
    const s = session;
    if (!s) return undefined;
    teacher.lookAt('student');
    if (!plans.has(index)) {
      const spoke = await sayLine(fillerLine(), 0, 1, false);
      if (spoke !== 'ended' || id !== run) return undefined;
    }
    const plan = plans.get(index) ?? (await s.ready.get(index));
    return id === run ? plan : undefined;
  }

  // ---- playing --------------------------------------------------------------------------------------------------

  async function playBeat(lesson: Lesson, index: number, playKey: number) {
    const id = ++run;
    const beat = lesson.beats[index];
    if (!beat) return;
    try {
      // The canned opener may still be talking while the plan arrives.
      if (opener) {
        await opener;
        if (id !== run) return;
      }
      const plan = planFor(lesson, index) ?? (await waitForPlan(index, id));
      if (!plan || id !== run) return;
      notice = undefined;
      performer.beginBeat(plan, { first: !shotOpened });
      shotOpened = true;
      publish();
      const rate = plan.speakingRate ?? 1;
      lineOffset = 0;
      const lines = plan.direction.lines;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;
        const result = await sayLine(line, i, rate, i === 0, index === 0 && i === 0);
        if (result !== 'ended' || id !== run) return;
        lineOffset += line.text.length + 1;
      }
      if (id === run) dispatch({ type: 'beatEnded', playKey });
    } catch (err) {
      // A bug in staging must not freeze the lesson. Report the beat as done and move on.
      console.warn('beat failed', err instanceof Error ? err.name : 'error');
      if (id === run) dispatch({ type: 'beatEnded', playKey });
    }
  }

  function beginLesson() {
    problem = undefined;
    lessonKey++;
    session = null;
    plans.clear();
    answerDirections.clear();
    shotOpened = false;
    operator.reset();
  }

  async function planLesson(topic: string, seq: number) {
    cancelRun();
    const id = run;
    beginLesson();
    const key = lessonKey;
    const ready = prefilled?.seq === seq ? prefilled.lesson : undefined;
    const fromBeat = prefilled?.seq === seq ? prefilled.fromBeat : undefined;
    prefilled = undefined;
    // The opener goes on while the lesson waits for beat 1 and while beat 1 waits for the opener to finish its sentence.
    const openerOn = () => !disposed && key === lessonKey && (state.phase === 'planning' || (state.phase === 'playing' && state.beat === 0 && state.playKey === 1));
    const stale = () => disposed || state.phase !== 'planning' || state.seq !== seq || key !== lessonKey;
    if (ready) {
      // A lesson opened again from a saved chat is not a built-in one, and no AI call is made for it either.
      setStatus(fromBeat === undefined ? { kind: 'local', label: SHOWCASE_LABEL, reason: 'built-in lesson, no AI call' } : { kind: 'local', label: SAVED_LABEL, reason: 'lesson saved with this chat, no AI call' });
      notice = undefined;
      caption = '';
      captionSentence = '';
      await Promise.resolve();
      if (stale()) return;
      dispatch({ type: 'planReady', seq, lesson: ready, source: 'template', beat: fromBeat });
      return;
    }
    setStatus({ kind: 'pending', what: 'lesson' });
    notice = undefined;
    // Starts talking in the first frame, the outline call runs next to it.
    const opening = openerPlan(openerBeat(topic));
    try {
      performer.beginBeat(opening, { first: true });
    } catch {
      // The opener is spoken even if the board or the lighting fails.
    }
    shotOpened = true;
    const talk = (async () => {
      const spoken = opening.direction.lines;
      for (let i = 0; i < spoken.length; i++) {
        // Beat 1 is already in: skip the sentence that only fills the wait.
        if (i >= OPENER_CORE_LINES && state.phase !== 'planning') break;
        if (!openerOn()) return;
        const r = await sayLine(spoken[i]!, i, 1, i === 0);
        if (r !== 'ended' || !openerOn()) return;
      }
      // If beat 1 is still being directed when the opener ends, a short line keeps her talking (DS-16).
      if (state.phase === 'planning' && openerOn()) await sayLine(fillerLine(), 0, 1, false);
    })();
    opener = talk.finally(() => {
      if (id === run) opener = null;
    });
    publish();

    const result = await ai.outline(topic);
    // A newer topic or a stop while the call was in flight makes this answer stale.
    if (stale()) return;
    if (!result.ok) {
      // Never freeze on a failed AI call: fall back to the built-in lesson and say so.
      setStatus(statusFromFailure(result.error));
      problem = { id: ++problemId, doing: 'lesson', topic, message: friendlyMessage(result.error, 'lesson') };
      dispatch({ type: 'planReady', seq, lesson: matchTemplate(topic).lesson, source: 'template' });
      publish();
      return;
    }
    const s = startSession(topic, result.outline, result.meta);
    session = s;
    setStatus(statusFromMetas([result.meta], [result.meta]));
    publish();
    fetchBeats(s);
    // Beat 1 starts as soon as its own direction is here, the rest follow while it plays (DS-2).
    await s.ready.get(0);
    if (stale()) return;
    refreshStatus(s);
    dispatch({ type: 'planReady', seq, lesson: lessonOf(s), source: 'ai' });
    publish();
  }

  // The notice is what the paused state shows, the problem is what offers the retry.
  function failDoubt(seq: number, question: string, message: string) {
    notice = message;
    problem = { id: ++problemId, doing: 'doubt', question, message };
    dispatch({ type: 'answerFailed', seq, message });
  }

  async function answerDoubt(s: Extract<LessonState, { phase: 'answering' }>) {
    const beat = s.lesson.beats[s.beat]!;
    problem = undefined;
    setStatus({ kind: 'pending', what: 'doubt' });
    teacher.setEmotion('pondering');
    publish();
    const req: DoubtRequest & { objectId?: string } = {
      question: s.question.slice(0, 4000),
      topic: s.topic.slice(0, 500),
      lessonTitle: s.lesson.title.slice(0, 100),
      beat: { index: s.beat, title: beat.title.slice(0, 100), narration: beat.narration.slice(0, 1500) },
      spokenChars: Math.min(s.spokenChars, beat.narration.length),
      target: s.target,
      objectId: scene.equipment.current('primary')?.entry.id,
      // The question just asked is sent separately, so the history stops before it.
      history: turns.slice(0, -1).slice(-HISTORY_TURNS).map((t) => ({ role: t.role, text: t.text.slice(0, 1000) })),
    };
    const result = await ai.doubt(req);
    if (disposed || state.phase !== 'answering' || state.seq !== s.seq) return;
    if (result.ok) {
      setStatus(statusFromMeta(result.meta));
      if (result.direction) answerDirections.set(s.seq, result.direction);
      dispatch({ type: 'answerReady', seq: s.seq, answer: result.answer });
    } else {
      setStatus(statusFromFailure(result.error));
      failDoubt(s.seq, s.question, friendlyMessage(result.error, 'doubt'));
    }
    publish();
  }

  async function playAnswer(answer: DoubtAnswer, seq: number) {
    const id = ++run;
    pushTurn('teacher', answer.answer);
    save();
    const plan = planFromAnswer(answer, answerDirections.get(seq));
    answerDirections.delete(seq);
    performer.beginBeat(plan, { first: false });
    publish();
    lineOffset = 0;
    for (let i = 0; i < plan.direction.lines.length; i++) {
      const line = plan.direction.lines[i]!;
      const result = await sayLine(line, i, 1, false);
      if (result !== 'ended' || id !== run) return;
      lineOffset += line.text.length + 1;
    }
    // Nothing to dispatch: the student decides when to continue.
    if (id === run) publish();
  }

  async function finish(s: Extract<LessonState, { phase: 'finished' }>) {
    const id = ++run;
    save();
    const text = `That is everything for ${s.lesson.title}. Type a new topic whenever you are ready.`;
    lineOffset = 0;
    await sayLine({ text, emotion: 'happy', gesture: 'reassure', look: 'student', equipment: [] }, 0, 1, false);
    if (id === run) publish();
  }

  function clearOutline() {
    if (outlined === undefined) return;
    const node = outlined;
    outlined = undefined;
    try {
      scene.equipment.highlight(false, { node });
    } catch {
      // The object may be gone already (a new beat cleared the table). There is nothing left to outline.
    }
  }

  /** A stopped lesson leaves the room as it was: eyes on the student, neutral light and mood, no handheld drift from a close shot. */
  function settleRoom() {
    teacher.lookAt('student');
    operator.reset();
    scene.cameraDirector.setHandheld?.(false);
    try {
      scene.setMood('neutral');
      scene.setLighting?.('classroom_day');
    } catch {
      // Lighting is staging. A rig that refuses a preset must not break the stop.
    }
  }

  function onTransition(prev: LessonState, next: LessonState) {
    const enteringBeat = next.phase === 'playing' && (prev.phase !== 'playing' || prev.playKey !== next.playKey);
    const leavingOpener = prev.phase === 'planning' && next.phase === 'playing';
    // The opener keeps talking into the first beat, everything else stops the current line.
    if (!leavingOpener && (next.phase !== 'playing' || enteringBeat)) cancelRun();
    if (next.phase !== 'planning' && !leavingOpener) opener = null;

    switch (next.phase) {
      case 'idle':
        // Late beat answers of the stopped lesson are dropped.
        lessonKey++;
        session = null;
        problem = undefined;
        setStatus({ kind: 'none' });
        notice = next.error;
        caption = '';
        captionSentence = '';
        scene.cameraDirector.setOrbit(false);
        clearOutline();
        settleRoom();
        return;
      case 'planning':
        background(planLesson(next.topic, next.seq), 'plan', () => {
          // Never freeze on a failed plan: the built-in lesson plays instead.
          if (state.phase === 'planning' && state.seq === next.seq) {
            problem = { id: ++problemId, doing: 'lesson', topic: next.topic, message: friendlyMessage({ kind: 'http' }, 'lesson') };
            dispatch({ type: 'planReady', seq: next.seq, lesson: matchTemplate(next.topic).lesson, source: 'template' });
          }
        });
        return;
      case 'playing':
        scene.cameraDirector.setOrbit(false);
        if (enteringBeat) {
          notice = undefined;
          // Going on with the lesson answers the offer to ask again. A failed lesson plan stays offered while its built-in lesson plays.
          if (problem?.doing === 'doubt') problem = undefined;
          clearOutline();
          if (prev.phase === 'planning' || prev.phase === 'playing') save();
          background(playBeat(next.lesson, next.beat, next.playKey), 'beat');
        }
        return;
      case 'paused':
        scene.cameraDirector.setOrbit(true);
        return;
      case 'answering':
        scene.cameraDirector.setOrbit(true);
        background(answerDoubt(next), 'doubt', () => {
          if (state.phase === 'answering' && state.seq === next.seq) failDoubt(next.seq, next.question, friendlyMessage({ kind: 'http' }, 'doubt'));
        });
        return;
      case 'answered':
        background(playAnswer(next.answer, next.seq), 'answer');
        return;
      case 'finished':
        background(finish(next), 'finish');
        return;
    }
  }

  async function playReply(reply: Pick<ChatReply, 'text' | 'action'>) {
    cancelRun();
    const id = run;
    const a = reply.action ?? {};
    notice = undefined;
    teacher.lookAt('student');
    // The teacher controller owns matching the queries to clips. Failures there must not silence the reply.
    void Promise.resolve(teacher.perform({ bodyQuery: a.bodyQuery, faceQuery: a.faceQuery, emotion: a.emotion, hold: a.hold })).catch(() => undefined);
    if (a.emotion) scene.setMood(a.emotion);
    if (a.lighting) deps.setLighting?.(a.lighting);
    if (a.camera) {
      deps.onCameraShot?.(a.camera);
      // Same as the lesson camera: a move that fails leaves the camera where it is.
      void Promise.resolve(scene.cameraDirector.go(a.camera)).catch(() => undefined);
    }
    await say(reply.text, a.emotion);
    if (id === run) publish();
  }

  function pause() {
    if (state.phase !== 'playing') return;
    dispatch({ type: 'pause', spokenChars: spokenNow() });
  }

  function ask(question: string) {
    const q = question.trim();
    if (!q) return;
    const event: LessonEvent = { type: 'ask', question: q, target, spokenChars: spokenNow() };
    // Record the turn first so the request built by the transition sees it as the latest message.
    if (reduce(state, event) === state) return;
    pushTurn('student', q);
    // The target belongs to this question only.
    target = undefined;
    dispatch(event);
  }

  function pick(nodeName: string) {
    target = nodeName.slice(0, 100);
    clearOutline();
    scene.equipment.highlight(true, { node: nodeName });
    outlined = nodeName;
    if (state.phase === 'playing') pause();
    else publish();
  }

  function begin(topic: string) {
    target = undefined;
    clearOutline();
    turns = [];
    requestAt = clock();
    firstWordMs = undefined;
    dispatch({ type: 'start', topic });
  }

  return {
    get: () => view,

    subscribe(fn) {
      listeners.add(fn);
      fn(view);
      return () => listeners.delete(fn);
    },

    start(topic) {
      begin(topic);
    },

    pause,

    resume() {
      dispatch({ type: 'resume' });
    },

    ask,

    pick,

    clearTarget() {
      target = undefined;
      clearOutline();
      publish();
    },

    stop() {
      dispatch({ type: 'reset' });
    },

    next() {
      dispatch({ type: 'next' });
    },

    startShowcase(lesson, title, fromBeat) {
      const seq = state.seq + 1;
      prefilled = { seq, lesson, fromBeat };
      begin(title);
    },

    playReply(reply) {
      background(playReply(reply), 'reply');
    },

    dismissProblem() {
      if (!problem) return;
      problem = undefined;
      publish();
    },

    reframe() {
      operator.reframe(clock());
    },

    dispose() {
      disposed = true;
      lessonKey++;
      cancelRun();
      listeners.clear();
    },
  };
}
