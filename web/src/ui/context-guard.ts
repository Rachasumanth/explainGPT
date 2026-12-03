import type { StageUi } from './stage';

/**
 * A graphics driver reset takes the WebGL context away. Three.js asks the browser to restore it and redraws by itself, but until
 * then the canvas is blank. The stage says so instead of showing an empty card (PR-7).
 */
export function watchGraphicsContext(canvas: EventTarget, stage: Pick<StageUi, 'setError' | 'setReady'>): () => void {
  const lost = () => stage.setError('The 3D view paused because the graphics driver reset. It comes back on its own in a moment.');
  const restored = () => stage.setReady();
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  return () => {
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
  };
}
