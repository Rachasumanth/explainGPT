import { createCognitoAuth, createLocalAuth } from './ai/auth';
import { createAiClient } from './ai/client';
import { readConfig } from './ai/config';
import { createSessionSync } from './ai/sessions';
import { createSpeech } from './audio/speech';
import { createDirector, type Director } from './lesson/director';
import type { ClassroomScene } from './scene/api';
import { createTeacherController, type LookTarget } from './teacher/controller';
import { createHud } from './ui/hud';
import { Vector3 } from 'three';

export interface App {
  director: Director;
  dispose(): void;
}

// Eye height of a seated student, for the teacher's look-at. The anchor itself is on the floor.
const STUDENT_EYE_HEIGHT = 1.1;

export function startApp(scene: ClassroomScene, parent: HTMLElement = document.body): App {
  const config = readConfig(import.meta.env as Record<string, string | undefined>);
  const auth = config.cognito ? createCognitoAuth(config.cognito) : createLocalAuth();
  const ai = createAiClient({ apiBase: config.apiBase, auth });
  const sessions = createSessionSync(ai);
  const speech = createSpeech();

  const targets = (t: LookTarget): Vector3 | null => {
    if (t === 'board') return scene.board.center;
    if (t === 'equipment') return scene.equipment.worldPosition({ slot: 'primary' });
    const s = scene.anchors.student;
    return new Vector3(s.x, Math.max(s.y, STUDENT_EYE_HEIGHT), s.z);
  };
  const teacher = createTeacherController({ teacher: scene.teacher, zones: scene.zones, targets });
  const offFrame = scene.onFrame((f) => teacher.update(f));

  const director = createDirector({ scene, teacher, speech, ai, sessions });

  const hud = createHud(parent, {
    onStart: (topic) => director.start(topic),
    onPause: () => director.pause(),
    onContinue: () => director.resume(),
    onStop: () => director.stop(),
    onAsk: (q) => director.ask(q),
    onClearTarget: () => director.clearTarget(),
    onCamera: (preset) => {
      void scene.cameraDirector.go(preset).then(render);
      render();
    },
    auth: config.cognito
      ? {
          signIn: async (email, password) => {
            await auth.signIn(email, password);
            render();
          },
          signUp: (email, password) => auth.signUp(email, password),
          confirm: (email, code) => auth.confirmSignUp(email, code),
          signOut: () => {
            auth.signOut();
            render();
          },
        }
      : undefined,
  });

  function render() {
    hud.render(director.get(), auth.info(), scene.cameraDirector.preset);
  }
  const offView = director.subscribe(render);

  const offPick = scene.onPick((e) => {
    director.pick(e.nodeName);
    hud.focusDoubt();
  });

  return {
    director,
    dispose() {
      offFrame();
      offPick();
      offView();
      director.dispose();
      teacher.dispose();
      hud.dispose();
    },
  };
}
