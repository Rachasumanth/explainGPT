import { Box3, PerspectiveCamera, Scene, WebGLRenderer, type Mesh } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Lru } from './lru';
import { frameBox, lightStudio, loadGlb } from './studio';

export const THUMB_W = 320;
export const THUMB_H = 240;
export const THUMB_CACHE = 300;

export interface Thumbs {
  /** Bitmap for an id if it is already rendered. */
  peek(id: string): ImageBitmap | undefined;
  /** Error text for an id whose glb could not be loaded or drawn. */
  error(id: string): string | undefined;
  /** Replaces the wish list. Ids are rendered in the order given, nothing else is rendered. */
  want(ids: readonly string[]): void;
  dispose(): void;
}

/**
 * One WebGL context for every card. A single pass renders one item at a time into an OffscreenCanvas,
 * copies it to an ImageBitmap and moves on, so scrolling fast drops the ids that left the screen.
 */
export function createThumbs(o: { modelsUrl: string; loader: GLTFLoader; onReady(id: string): void }): Thumbs {
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(THUMB_W, THUMB_H) : Object.assign(document.createElement('canvas'), { width: THUMB_W, height: THUMB_H });
  const renderer = new WebGLRenderer({ canvas: canvas as HTMLCanvasElement, antialias: true });
  renderer.setPixelRatio(1);
  renderer.setSize(THUMB_W, THUMB_H, false);
  const scene = new Scene();
  const freeEnv = lightStudio(scene, renderer);
  const camera = new PerspectiveCamera(32, THUMB_W / THUMB_H);

  const cache = new Lru<ImageBitmap>(THUMB_CACHE, (_id, bmp) => bmp.close());
  const errors = new Map<string, string>();
  let wanted: string[] = [];
  let running = false;
  let disposed = false;

  async function render(id: string) {
    const { scene: model } = await loadGlb(`${o.modelsUrl}/equipment/${encodeURIComponent(id)}.glb`, o.loader);
    try {
      scene.add(model);
      model.updateMatrixWorld(true);
      const box = new Box3().setFromObject(model);
      if (box.isEmpty()) throw new Error('empty geometry');
      frameBox(camera, box);
      renderer.render(scene, camera);
      cache.set(id, await createImageBitmap(canvas));
    } finally {
      scene.remove(model);
      model.traverse((n) => {
        const m = n as Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose();
      });
    }
  }

  async function pump() {
    if (running) return;
    running = true;
    try {
      for (;;) {
        if (disposed) return;
        const id = wanted.find((x) => !cache.has(x) && !errors.has(x));
        if (!id) return;
        try {
          await render(id);
        } catch (e) {
          errors.set(id, e instanceof Error ? e.message : String(e));
        }
        if (!disposed) o.onReady(id);
      }
    } finally {
      running = false;
    }
  }

  return {
    peek: (id) => cache.get(id),
    error: (id) => errors.get(id),
    want(ids) {
      wanted = [...ids];
      void pump();
    },
    dispose() {
      disposed = true;
      cache.clear();
      freeEnv();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
