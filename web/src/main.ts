import { startApp } from './app';
import { createClassroomScene } from './scene';
import { mountDemoPanel } from './scene/demo';

const app = document.getElementById('app');
if (!app) throw new Error('missing #app');

const scene = await createClassroomScene({ container: app });
(window as unknown as { __explain: unknown }).__explain = scene;

// `?demo` swaps the lesson app for a bare panel that pokes the scene directly.
if (new URLSearchParams(location.search).has('demo')) mountDemoPanel(scene);
else startApp(scene);
