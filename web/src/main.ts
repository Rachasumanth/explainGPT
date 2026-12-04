import './capture';
import { mountUi } from './ui/mount';
import { watchGraphicsContext } from './ui/context-guard';

const app = document.getElementById('app');
if (!app) throw new Error('missing #app');

// The shell and the chat show at once, from a small first bundle. The 3D scene (three.js, the classroom, the teacher) is
// a separate chunk that loads after the first paint, with progress in the stage card (RS-10).
const ui = mountUi(app);

try {
  const [{ createClassroomScene }, { startApp }] = await Promise.all([import('./scene'), import('./app')]);
  const scene = await createClassroomScene({
    container: ui.stage.canvasHost,
    onProgress: (f) => {
      ui.stage.setProgress(f);
      ui.boot.setProgress(f);
    },
  });
  (window as unknown as { __explain: unknown }).__explain = scene;
  ui.stage.setReady();
  watchGraphicsContext(scene.renderer.domElement, ui.stage);
  // `?demo` swaps the lesson app for a bare panel that pokes the scene directly.
  if (new URLSearchParams(location.search).has('demo')) {
    const { mountDemoPanel } = await import('./scene/demo');
    mountDemoPanel(scene);
  } else {
    startApp(scene, ui);
  }
} catch (err) {
  // CS-11: say what went wrong in the stage and keep the page alive.
  console.error('scene failed', err instanceof Error ? err.name : 'error');
  ui.stage.setError('The 3D classroom could not load. Reload the page to try again.');
}
