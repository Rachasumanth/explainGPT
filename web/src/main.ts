import { mountDemoPanel } from './scene/demo';
import { createClassroomScene } from './scene';

const app = document.getElementById('app');
if (!app) throw new Error('missing #app');

const scene = await createClassroomScene({ container: app });
(window as unknown as { __explain: unknown }).__explain = scene;

// Until the lesson ui takes over, a small panel drives the scene. `?nodemo` hides it.
if (!new URLSearchParams(location.search).has('nodemo')) mountDemoPanel(scene);
