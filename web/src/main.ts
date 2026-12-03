import './capture';
import { startApp } from './app';
import { createClassroomScene } from './scene';
import { mountDemoPanel } from './scene/demo';
import { watchGraphicsContext } from './ui/context-guard';
import { mountUi } from './ui/mount';

const app = document.getElementById('app');
if (!app) throw new Error('missing #app');

// The shell shows at once. The scene loads into the stage card and the app starts when it is ready.
const ui = mountUi(app);

try {
  const scene = await createClassroomScene({ container: ui.stage.canvasHost });
  (window as unknown as { __explain: unknown }).__explain = scene;
  ui.stage.setReady();
  watchGraphicsContext(scene.renderer.domElement, ui.stage);
  // `?demo` swaps the lesson app for a bare panel that pokes the scene directly.
  if (new URLSearchParams(location.search).has('demo')) mountDemoPanel(scene);
  else startApp(scene, ui);
} catch (err) {
  // CS-11: say what went wrong in the stage and keep the page alive.
  console.error('scene failed', err instanceof Error ? err.name : 'error');
  ui.stage.setError('The 3D classroom could not load. Reload the page to try again.');
}
