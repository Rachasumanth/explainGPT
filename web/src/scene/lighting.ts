import { AmbientLight, Color, DirectionalLight, HemisphereLight, PointLight, Scene } from 'three';
import type { Emotion, SceneAnchors } from './api';

export interface Mood {
  /** Multiplies the key light colour. */
  tint: string;
  intensity: number;
}

// Kept small: the shift should be felt, not noticed.
export const MOODS: Record<Emotion, Mood> = {
  neutral: { tint: '#ffffff', intensity: 1 },
  happy: { tint: '#fff1d6', intensity: 1.05 },
  curious: { tint: '#f4f6ff', intensity: 1 },
  focused: { tint: '#eef2ff', intensity: 0.98 },
  amazed: { tint: '#fff6e6', intensity: 1.08 },
  empathetic: { tint: '#ffeedd', intensity: 0.98 },
  enthusiastic: { tint: '#fff0d0', intensity: 1.08 },
  skeptical: { tint: '#e8eeff', intensity: 0.95 },
  pondering: { tint: '#e9efff', intensity: 0.93 },
  reassuring: { tint: '#fff0dc', intensity: 1 },
  warm_welcome: { tint: '#ffe6c2', intensity: 1.08 },
  serious: { tint: '#d9e4ff', intensity: 0.9 },
};

export interface LightRig {
  setMood(emotion: Emotion): void;
  update(dt: number): void;
}

export function createLighting(scene: Scene, anchors: SceneAnchors, windowDir: readonly [number, number, number]): LightRig {
  const ambient = new AmbientLight('#ffffff', 0.35);
  const hemi = new HemisphereLight('#f2f6ff', '#b7a58f', 0.9);
  scene.add(ambient, hemi);

  // Sun through the window wall. Warm, casts the only real shadows.
  const sun = new DirectionalLight('#fff3dd', 1.6);
  sun.position.copy(anchors.window);
  sun.target.position.set(anchors.window.x + windowDir[0] * 5, anchors.window.y + windowDir[1] * 5, anchors.window.z + windowDir[2] * 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = 6;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 20 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // Pool of light on the front stage so the teacher and the table read well from the back row.
  const stage = new PointLight('#fff6ea', 9, 9, 1.6);
  stage.position.set(0.2, 2.7, -2.6);
  scene.add(stage);

  const base = { sun: sun.color.clone(), stage: stage.color.clone(), sunI: sun.intensity, stageI: stage.intensity, hemiI: hemi.intensity };
  const targetTint = new Color('#ffffff');
  let targetK = 1;
  let k = 1;
  const tint = new Color('#ffffff');
  const tmp = new Color();

  return {
    setMood(emotion) {
      const m = MOODS[emotion];
      targetTint.set(m.tint);
      targetK = m.intensity;
    },
    update(dt) {
      const f = 1 - Math.exp(-1.5 * dt);
      tint.lerp(targetTint, f);
      k += (targetK - k) * f;
      sun.color.copy(base.sun).multiply(tint);
      stage.color.copy(base.stage).multiply(tmp.copy(tint));
      sun.intensity = base.sunI * k;
      stage.intensity = base.stageI * k;
      hemi.intensity = base.hemiI * (0.9 + 0.1 * k);
    },
  };
}
