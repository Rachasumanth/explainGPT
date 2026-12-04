import { Vector3 } from 'three';
import { createCognitoAuth, createLocalAuth } from './ai/auth';
import { createByokStore } from './ai/byok-store';
import { runKeyTest } from './ai/byok-test';
import { createAiClient } from './ai/client';
import { createAuthedFetch } from './ai/authed-fetch';
import { readConfig } from './ai/config';
import { createThreadStore } from './ai/sessions';
import { createSpeech } from './audio/speech';
import { createChatSession } from './lesson/chat-session';
import { createDirector, type Director } from './lesson/director';
import { MOOD_PRESET } from './lesson/lighting-moods';
import type { ClassroomScene } from './scene/api';
import { createTeacherController, type LookTarget } from './teacher/controller';
import { measurePose, type PoseMetrics } from './teacher/pose-metrics';
import { modeForShot, modeForTab, presetFor, type CameraMode } from './ui/camera-mode';
import { createChatUi } from './ui/chat';
import { openChats } from './ui/drawers/chats';
import { openEquipment } from './ui/drawers/equipment';
import { initialsOf } from './ui/layout';
import type { Ui } from './ui/mount';
import { openAccount } from './ui/modals/account';
import { openLibrary } from './ui/modals/library';
import { createByokNotice } from './ui/byok-notice';
import { openSettings } from './ui/modals/settings';
import { openSlide } from './ui/modals/slide';
import { createListener } from './ui/recognition';
import { voiceHookFor } from './ui/voice-hook';

export interface App {
  director: Director;
  dispose(): void;
}

// Eye height of a seated student, for the teacher's look-at. The anchor itself is on the floor.
const STUDENT_EYE_HEIGHT = 1.1;
const HEALTH_TIMEOUT_MS = 4000;
// A cold voice Lambda needs a moment to answer its first health check.
const CLOUD_PING_TIMEOUT_MS = 5000;

function safeSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    // Blocked storage: a key can then only be saved by turning on "Remember on this device", which fails the same way.
    return null;
  }
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    // Reading localStorage throws when the browser blocks it. Threads are then kept in memory for this visit.
    return null;
  }
}

export function startApp(scene: ClassroomScene, ui: Ui): App {
  const { prefs, shell, stage, bridge } = ui;
  const config = readConfig(import.meta.env as Record<string, string | undefined>);
  const auth = config.cognito ? createCognitoAuth(config.cognito) : createLocalAuth();
  const byok = createByokStore(safeSessionStorage(), safeStorage());
  const ai = createAiClient({
    apiBase: config.apiBase,
    auth,
    // The student's own provider key, read for every AI request. It lives in this browser only (BY-4, BY-9).
    byok: { active: () => byok.active(), onKeyResult: (f) => (f ? byok.reportFailure(f) : byok.clearFailure()) },
  });
  const identityKey = () => {
    const info = auth.info();
    return info.kind === 'user' && info.email ? `u:${info.email}` : 'guest';
  };
  const threads = createThreadStore(ai, safeStorage(), identityKey());

  // Voice hook: the settings modal and the mute and voice prefs go through `speech` and `voiceHookFor` only.
  // The voice at /tts is an API route like the others, so its requests carry the token or guest signature too (PR-4).
  const speech = createSpeech({ localDeps: { fetch: createAuthedFetch(auth, config.apiBase), pingTimeoutMs: config.cognito ? CLOUD_PING_TIMEOUT_MS : undefined } });
  const voiceHook = voiceHookFor(speech);
  // A preview speaks through the same speech object as the lesson and replaces the line that is playing, so a lesson in
  // progress is paused first and the student resumes it when they are done listening.
  const voice: typeof voiceHook = {
    ...voiceHook,
    preview() {
      if (director.get().state.phase === 'playing') director.pause();
      voiceHook.preview();
    },
  };
  const applySpeechPrefs = () => {
    const p = prefs.get();
    speech.setMuted(p.muted);
    speech.setVoice(p.voice);
  };
  applySpeechPrefs();

  const targets = (t: LookTarget): Vector3 | null => {
    if (t === 'board') return scene.board.center;
    if (t === 'equipment') return scene.equipment.worldPosition({ slot: 'primary' });
    if (t === 'camera') return scene.camera.position.clone();
    const s = scene.anchors.student;
    return new Vector3(s.x, Math.max(s.y, STUDENT_EYE_HEIGHT), s.z);
  };
  const teacher = createTeacherController({ teacher: scene.teacher, zones: scene.zones, targets });
  const offFrame = scene.onFrame((f) => teacher.update(f));

  // Camera: Auto lets the director choose, every other mode holds one camera until Auto is picked again.
  let mode: CameraMode = { kind: 'auto' };
  const showMode = (next: CameraMode) => {
    mode = next;
    stage.setMode(next);
  };
  const holdCamera = (next: CameraMode) => {
    showMode(next);
    // Handheld drift belongs to the director's close shots, not to a camera the student chose.
    scene.cameraDirector.setHandheld?.(false);
    const preset = presetFor(next);
    if (preset) void scene.cameraDirector.go(preset);
    else director.reframe();
  };
  showMode(mode);

  let chat!: ReturnType<typeof createChatSession>;
  const director = createDirector({
    scene,
    teacher,
    speech,
    ai,
    // The chat session saves the whole thread, lesson included, so the director's own save just asks it to.
    sessions: { save: async () => { chat.persist(); return 'remote'; } },
    cameraAuto: () => mode.kind === 'auto',
    speechRate: () => prefs.get().rate,
    setLighting: (mood) => scene.setLighting(MOOD_PRESET[mood]),
    onCameraShot: (shot) => showMode(modeForShot(shot)),
  });
  chat = createChatSession({ director, ai, threads, words: (w) => scene.equipment.search(w, 5).flatMap((e) => [e.name, ...(e.aliases ?? [])]) });

  bridge.equipment = scene.equipment;
  bridge.onTab = (tab) => holdCamera(modeForTab(tab));
  bridge.onShot = (shot) => holdCamera(modeForShot(shot));
  bridge.onReframe = () => {
    const preset = presetFor(mode);
    if (preset) void scene.cameraDirector.go(preset);
    else director.reframe();
  };
  bridge.onRetry = () => chat.retry();
  bridge.onDismissProblem = () => chat.dismissProblem();
  bridge.onSlide = (opener) => {
    const slide = chat.get().slide;
    if (slide) openSlide(shell.layers, opener, slide);
  };

  const chatUi = createChatUi(shell.chatHost, {
    session: chat,
    prefs,
    listener: createListener(),
    onNext: () => director.next(),
    onStop: () => director.stop(),
    onClearTarget: () => director.clearTarget(),
  });

  function openSettingsModal(opener: HTMLElement | null, section?: 'byok') {
    openSettings(
      shell.layers,
      opener,
      {
        prefs,
        voice,
        checkBackend: async () => {
          try {
            const res = await fetch(`${config.apiBase}/health`, { cache: 'no-store', signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
            return res.ok;
          } catch {
            // Unreachable or too slow: that is the answer the settings status shows.
            return false;
          }
        },
        renderQuality: () => scene.stats.tier,
        lastProvider: () => {
          const t = chat.get().telemetry;
          return t.kind === 'ai' ? t.provider : undefined;
        },
        byok: { store: byok, test: (userLlm) => runKeyTest(ai, userLlm) },
      },
      { section },
    );
  }

  // BY-6: after a failed request with the student's key, offer to fix it or to use the shared service.
  const byokNotice = createByokNotice({
    store: byok,
    onFix: () => openSettingsModal(document.querySelector<HTMLElement>('.rail-btn[aria-label="Settings"]'), 'byok'),
    onSwitched: () => chat.retry(),
  });
  shell.chatHost.querySelector('.chat-foot')?.prepend(byokNotice.el);

  // Rail: a second press on the open item closes it.
  const toggle = (id: string, open: () => void) => (shell.layers.currentId() === id ? shell.layers.close() : open());
  shell.onBrand(() => chat.newChat());
  shell.onRail((id, button) => {
    switch (id) {
      case 'chats':
        return toggle(id, () => openChats(shell.layers, button, { threads, session: chat }));
      case 'library':
        return toggle(id, () => openLibrary(shell.layers, button, { start: (lesson, title) => director.startShowcase(lesson, title) }));
      case 'equipment':
        return toggle(id, () => openEquipment(shell.layers, button, scene.equipment));
      case 'settings':
        return toggle(id, () => openSettingsModal(button));
      case 'account':
        return toggle(id, () =>
          openAccount(
            shell.layers,
            button,
            auth.info(),
            config.cognito
              ? {
                  signIn: async (email, password) => { await auth.signIn(email, password); onAuth(); },
                  signUp: (email, password) => auth.signUp(email, password),
                  confirm: (email, code) => auth.confirmSignUp(email, code),
                  signOut: () => { auth.signOut(); onAuth(); },
                }
              : undefined,
          ),
        );
    }
  });

  let wasSignedIn = auth.info().kind === 'user';
  function onAuth() {
    const info = auth.info();
    // BY-8: signing out drops a key that was kept for this session only. One kept on the device stays.
    if (wasSignedIn && info.kind !== 'user') byok.clearSession();
    wasSignedIn = info.kind === 'user';
    shell.setAvatar(initialsOf(info.kind === 'user' ? info.email : undefined), info.kind === 'user' && info.email ? `Account, ${info.email}` : 'Account, guest');
    threads.setIdentity(identityKey());
  }
  onAuth();

  // Stage text: lesson title and the sentence being spoken.
  function renderStage() {
    const d = director.get();
    const s = d.state;
    const lessonTitle = 'lesson' in s ? s.lesson.title : s.phase === 'planning' ? s.topic : undefined;
    const view = chat.get();
    stage.setView({ lessonTitle, subtitle: d.captionSentence, captionsOn: prefs.get().captions, hasSlide: !!view.slide, problem: view.problem });
  }
  const offDirector = director.subscribe(renderStage);
  const offChat = chat.subscribe(renderStage);
  const offPrefs = prefs.subscribe(() => {
    applySpeechPrefs();
    renderStage();
  });

  const offPick = scene.onPick((e) => {
    director.pick(e.nodeName);
    chatUi.focusComposer();
  });

  // Dev builds only: lets headless checks drive the teacher directly.
  if (import.meta.env.DEV) {
    (window as unknown as { __teacher?: unknown }).__teacher = teacher;
    (scene as unknown as { poseMetrics: () => PoseMetrics }).poseMetrics = () => measurePose(scene.teacher.root);
  }

  return {
    director,
    dispose() {
      offFrame();
      offPick();
      offDirector();
      offChat();
      offPrefs();
      director.dispose();
      teacher.dispose();
      chatUi.dispose();
      byokNotice.destroy();
      chat.dispose();
      speech.dispose();
    },
  };
}
