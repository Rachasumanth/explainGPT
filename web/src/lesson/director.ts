import type { AiClient } from '../ai/client';
import type { SessionSync } from '../ai/sessions';
import type { Speech, Speaking } from '../audio/speech';
import type { Beat, ChatReply, DoubtAnswer, DoubtRequest, Emotion, Gesture, Lesson, LightingMood, SessionBody, Slide, Zone } from '../lib/schema';
import type { CameraPreset, ClassroomScene } from '../scene/api';
import type { LookTarget, TeacherController } from '../teacher/controller';
import { createLipSync, type LipSyncSession } from '../teacher/lipsync';
import { sentenceAt, splitSentences } from './captions';
import { initialState, reduce, type LessonEvent, type LessonState } from './machine';
import { SHOWCASE_LABEL, statusFromFailure, statusFromMeta, type StatusInfo } from './status';
import { matchTemplate, openerBeat } from './templates';

/** The parts of the scene the director drives. Tests pass fakes. */
export type DirectorScene = Pick<ClassroomScene, 'board' | 'equipment' | 'cameraDirector' | 'setMood'>;

export type DirectorTeacher = Pick<TeacherController, 'setEmotion' | 'gesture' | 'walkTo' | 'lookAt' | 'attachLip' | 'settle' | 'perform'>;

export interface Turn {
  role: 'student' | 'teacher';
  text: string;
  at: number;
}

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
  turns: readonly Turn[];
}

export interface DirectorDeps {
  scene: DirectorScene;
  teacher: DirectorTeacher;
  speech: Speech;
  ai: Pick<AiClient, 'lesson' | 'doubt'>;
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
  startShowcase(lesson: Lesson, title: string): void;
  /** Move the camera to the shot the lesson would use now. For going back to Auto and for Reframe. */
  reframe(): void;
  /** Speak a chat reply and carry out its action. Not part of the lesson state machine. */
  playReply(reply: Pick<ChatReply, 'text' | 'action'>): void;
  dispose(): void;
}

const CAMERA_FOR_ZONE: Record<Zone, CameraPreset> = {
  home: 'wide',
  board_left: 'board',
  board_center: 'board',
  board_right: 'board',
  table_left: 'table',
  table_center: 'table',
  table_right: 'table',
  present_close: 'teacher_close',
};

const MAX_TURNS = 200;
const HISTORY_TURNS = 6;

const failureNotice = 'I could not reach my AI helpers for that one. You can ask again or continue the lesson.';

export function createDirector(deps: DirectorDeps): Director {
  const { scene, teacher, speech, ai } = deps;
  const now = deps.now ?? (() => Date.now());

  let state: LessonState = initialState;
  let status: StatusInfo = { kind: 'none' };
  let caption = '';
  let captionSentence = '';
  let target: string | undefined;
  let notice: string | undefined;
  let turns: Turn[] = [];
  let view: DirectorView = snapshot();
  const listeners = new Set<(v: DirectorView) => void>();

  // Bumped whenever the running line (opener, beat, answer) is replaced, so stale awaits stop acting.
  let run = 0;
  let speaking: Speaking | null = null;
  let opener: Promise<void> | null = null;
  let disposed = false;
  // A lesson handed in by the library, picked up when its planning phase starts.
  let prefilled: { seq: number; lesson: Lesson } | undefined;

  function snapshot(): DirectorView {
    return { state, status, caption, captionSentence, target, notice, turns };
  }

  function publish() {
    view = snapshot();
    for (const fn of listeners) fn(view);
  }

  function pushTurn(role: Turn['role'], text: string) {
    turns = [...turns, { role, text: text.slice(0, 1000), at: now() }].slice(-MAX_TURNS);
  }

  function save() {
    if (state.phase === 'idle' || state.phase === 'planning') return;
    const body: SessionBody = {
      topic: state.topic.slice(0, 500),
      lesson: state.lesson,
      beatIndex: state.phase === 'finished' ? undefined : state.beat,
      turns: turns.map((t) => ({ ...t, text: t.text.slice(0, 4000) })),
    };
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
    teacher.attachLip(null);
    teacher.settle();
  }

  /** Speak one line with lip sync. Resolves 'ended' or 'cancelled'. */
  function say(text: string, rate: number, gesture: { gesture: Gesture; intensity: number } | null, emotion?: Emotion): Promise<'ended' | 'cancelled'> {
    caption = text;
    const sentences = splitSentences(text);
    captionSentence = sentences[0]?.text ?? text;
    publish();
    // The lip sync estimate and the voice both run at the rate the student sees in Settings.
    const effective = rate * (deps.speechRate?.() ?? 1);
    const lip: LipSyncSession = createLipSync(text, effective);
    const line = speech.speak(text, {
      rate: effective,
      // The local voice maps the teacher's emotion to a speaking style, browser speech ignores it.
      emotion,
      onStart: (t) => lip.start(t),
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
    if (gesture) teacher.gesture(gesture.gesture, { intensity: gesture.intensity, timeline: lip.timeline });
    return line.done.then((r) => {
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

  function showSlide(slide: Slide) {
    void Promise.resolve(scene.board.show(slide)).catch(() => undefined);
  }

  function stage(zone: Zone, emotion: Emotion) {
    teacher.setEmotion(emotion);
    scene.setMood(emotion);
    if (deps.cameraAuto?.() === false) return;
    void Promise.resolve(scene.cameraDirector.go(CAMERA_FOR_ZONE[zone])).catch(() => undefined);
  }

  function lookFor(facing: string): LookTarget {
    if (facing === 'equipment' && scene.equipment.current()) return 'equipment';
    return facing === 'board' || facing === 'equipment' ? 'board' : 'student';
  }

  async function setUpEquipment(beat: Beat, id: number) {
    const plan = beat.equipment;
    if (!plan) return;
    try {
      const shown = await scene.equipment.show(plan.query, 'primary');
      if (!shown || id !== run) return;
      for (const a of plan.actions) {
        switch (a.action) {
          case 'show':
            break;
          case 'highlight':
            scene.equipment.highlight(true, { node: typeof a.params?.node === 'string' ? a.params.node : undefined });
            break;
          case 'rotate':
            scene.equipment.rotate(true, { speed: typeof a.params?.speed === 'number' ? a.params.speed : undefined });
            break;
          case 'explode':
            scene.equipment.explode(typeof a.params?.amount === 'number' ? a.params.amount : 1);
            break;
          case 'effect':
            if (a.effectId) scene.equipment.effect(a.effectId, { on: true });
            break;
          case 'reset':
            scene.equipment.reset();
            break;
        }
      }
      const point = beat.teacher.pointTarget;
      if (point && shown.entry.nodes.includes(point)) scene.equipment.highlight(true, { node: point });
      if (beat.teacher.facing === 'equipment') teacher.lookAt('equipment');
    } catch {
      // A missing model must not stop the lesson. The slide and narration carry on.
    }
  }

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
      notice = undefined;
      const t = beat.teacher;
      stage(t.zone, t.emotion);
      showSlide(beat.slide);
      void setUpEquipment(beat, id);
      const walked = teacher.walkTo(t.zone);
      publish();
      if (!(await walked) || id !== run) {
        // Walk replaced by a newer one only when this beat was cancelled.
        if (id !== run) return;
      }
      teacher.lookAt(lookFor(t.facing));
      const result = await say(beat.narration, beat.audio?.speakingRate ?? 1, { gesture: t.gesture, intensity: t.intensity }, t.emotion);
      if (result === 'ended' && id === run) dispatch({ type: 'beatEnded', playKey });
    } catch (err) {
      // A bug in staging must not freeze the lesson. Report the beat as done and move on.
      console.warn('beat failed', err instanceof Error ? err.name : 'error');
      if (id === run) dispatch({ type: 'beatEnded', playKey });
    }
  }

  async function planLesson(topic: string, seq: number) {
    cancelRun();
    const id = run;
    const ready = prefilled?.seq === seq ? prefilled.lesson : undefined;
    prefilled = undefined;
    if (ready) {
      status = { kind: 'local', label: SHOWCASE_LABEL, reason: 'built-in lesson, no AI call' };
      notice = undefined;
      caption = '';
      captionSentence = '';
      await Promise.resolve();
      if (disposed || state.phase !== 'planning' || state.seq !== seq) return;
      dispatch({ type: 'planReady', seq, lesson: ready, source: 'template' });
      return;
    }
    status = { kind: 'pending', what: 'lesson' };
    notice = undefined;
    const opening = openerBeat(topic);
    stage('home', 'warm_welcome');
    showSlide(opening.slide);
    teacher.lookAt('student');
    // Starts talking in the first frame, the plan call runs next to it.
    const talk = say(opening.narration, 1, { gesture: 'open_welcome', intensity: 0.6 }, 'warm_welcome');
    opener = talk.then(() => undefined).finally(() => {
      if (id === run) opener = null;
    });
    publish();

    const result = await ai.lesson(topic);
    // A newer topic or a stop while the call was in flight makes this answer stale.
    if (disposed || state.phase !== 'planning' || state.seq !== seq) return;
    if (result.ok) {
      status = statusFromMeta(result.meta);
      dispatch({ type: 'planReady', seq, lesson: result.lesson, source: 'ai' });
    } else {
      // Never freeze on a failed AI call: fall back to the built-in lesson and say so.
      status = statusFromFailure(result.error);
      dispatch({ type: 'planReady', seq, lesson: matchTemplate(topic).lesson, source: 'template' });
    }
    publish();
  }

  async function answerDoubt(s: Extract<LessonState, { phase: 'answering' }>) {
    const beat = s.lesson.beats[s.beat]!;
    status = { kind: 'pending', what: 'doubt' };
    teacher.setEmotion('pondering');
    publish();
    const req: DoubtRequest = {
      question: s.question.slice(0, 4000),
      topic: s.topic.slice(0, 500),
      lessonTitle: s.lesson.title.slice(0, 100),
      beat: { index: s.beat, title: beat.title.slice(0, 100), narration: beat.narration.slice(0, 1500) },
      spokenChars: Math.min(s.spokenChars, beat.narration.length),
      target: s.target,
      // The question just asked is sent separately, so the history stops before it.
      history: turns.slice(0, -1).slice(-HISTORY_TURNS).map((t) => ({ role: t.role, text: t.text.slice(0, 1000) })),
    };
    const result = await ai.doubt(req);
    if (disposed || state.phase !== 'answering' || state.seq !== s.seq) return;
    if (result.ok) {
      status = statusFromMeta(result.meta);
      dispatch({ type: 'answerReady', seq: s.seq, answer: result.answer });
    } else {
      status = statusFromFailure(result.error);
      notice = failureNotice;
      dispatch({ type: 'answerFailed', seq: s.seq, message: failureNotice });
    }
    publish();
  }

  async function playAnswer(answer: DoubtAnswer) {
    const id = ++run;
    pushTurn('teacher', answer.answer);
    save();
    stage('present_close', answer.emotion);
    teacher.lookAt('student');
    if (answer.followUpSlide) showSlide(answer.followUpSlide);
    publish();
    await say(answer.answer, 1, { gesture: answer.gesture, intensity: 0.6 }, answer.emotion);
    // Nothing to dispatch: the student decides when to continue.
    if (id === run) publish();
  }

  async function finish(s: Extract<LessonState, { phase: 'finished' }>) {
    const id = ++run;
    teacher.setEmotion('happy');
    teacher.lookAt('student');
    save();
    await say(`That is everything for ${s.lesson.title}. Type a new topic whenever you are ready.`, 1, { gesture: 'reassure', intensity: 0.5 }, 'happy');
    if (id === run) publish();
  }

  function onTransition(prev: LessonState, next: LessonState) {
    const enteringBeat = next.phase === 'playing' && (prev.phase !== 'playing' || prev.playKey !== next.playKey);
    const leavingOpener = prev.phase === 'planning' && next.phase === 'playing';
    // The opener keeps talking into the first beat, everything else stops the current line.
    if (!leavingOpener && (next.phase !== 'playing' || enteringBeat)) cancelRun();
    if (next.phase !== 'planning' && !leavingOpener) opener = null;

    switch (next.phase) {
      case 'idle':
        status = { kind: 'none' };
        notice = next.error;
        caption = '';
        captionSentence = '';
        scene.cameraDirector.setOrbit(false);
        return;
      case 'planning':
        void planLesson(next.topic, next.seq);
        return;
      case 'playing':
        scene.cameraDirector.setOrbit(false);
        if (enteringBeat) {
          notice = undefined;
          if (prev.phase === 'planning' || prev.phase === 'playing') save();
          void playBeat(next.lesson, next.beat, next.playKey);
        }
        return;
      case 'paused':
        scene.cameraDirector.setOrbit(true);
        return;
      case 'answering':
        scene.cameraDirector.setOrbit(true);
        void answerDoubt(next);
        return;
      case 'answered':
        void playAnswer(next.answer);
        return;
      case 'finished':
        void finish(next);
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
      void Promise.resolve(scene.cameraDirector.go(a.camera)).catch(() => undefined);
    }
    await say(reply.text, 1, null, a.emotion);
    if (id === run) publish();
  }

  function pause() {
    if (state.phase !== 'playing') return;
    dispatch({ type: 'pause', spokenChars: speaking?.spokenChars() ?? 0 });
  }

  function ask(question: string) {
    const q = question.trim();
    if (!q) return;
    const event: LessonEvent = { type: 'ask', question: q, target, spokenChars: speaking?.spokenChars() ?? 0 };
    // Record the turn first so the request built by the transition sees it as the latest message.
    if (reduce(state, event) === state) return;
    pushTurn('student', q);
    // The target belongs to this question only.
    target = undefined;
    dispatch(event);
  }

  function pick(nodeName: string) {
    target = nodeName.slice(0, 100);
    scene.equipment.highlight(true, { node: nodeName });
    if (state.phase === 'playing') pause();
    else publish();
  }

  return {
    get: () => view,

    subscribe(fn) {
      listeners.add(fn);
      fn(view);
      return () => listeners.delete(fn);
    },

    start(topic) {
      target = undefined;
      turns = [];
      dispatch({ type: 'start', topic });
    },

    pause,

    resume() {
      dispatch({ type: 'resume' });
    },

    ask,

    pick,

    clearTarget() {
      target = undefined;
      publish();
    },

    stop() {
      dispatch({ type: 'reset' });
    },

    next() {
      dispatch({ type: 'next' });
    },

    startShowcase(lesson, title) {
      target = undefined;
      turns = [];
      const seq = state.seq + 1;
      prefilled = { seq, lesson };
      dispatch({ type: 'start', topic: title });
    },

    playReply(reply) {
      void playReply(reply);
    },

    reframe() {
      const s = state;
      let zone: Zone = 'home';
      if ('lesson' in s && 'beat' in s) zone = s.phase === 'answered' ? 'present_close' : (s.lesson.beats[s.beat]?.teacher.zone ?? 'home');
      void Promise.resolve(scene.cameraDirector.go(CAMERA_FOR_ZONE[zone])).catch(() => undefined);
    },

    dispose() {
      disposed = true;
      cancelRun();
      listeners.clear();
    },
  };
}
