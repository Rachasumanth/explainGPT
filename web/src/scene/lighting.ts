import {
  Camera, Color, DirectionalLight, HemisphereLight, MathUtils, PCFShadowMap, Scene, Vector3, type MeshStandardMaterial, type WebGLRenderer,
} from 'three';
import type { Emotion } from './api';
import {
  BLEND_SECONDS, blendState, DEFAULT_PRESET, lampDirection, smoothstep, stateOf, type LightingPreset, type RigState,
} from './lighting-presets';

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

/** Something the camera can be looking at. `radius` is how much of it the shadow map has to cover. */
export interface FocusTarget {
  point: Vector3;
  radius: number;
}

/** The target closest to the middle of the view, so the rig lights what the shot is about. */
export function pickFocus(camPos: Vector3, camDir: Vector3, targets: readonly FocusTarget[]): FocusTarget | undefined {
  let best: FocusTarget | undefined;
  let bestCos = -2;
  const to = new Vector3();
  for (const t of targets) {
    to.copy(t.point).sub(camPos);
    const d = to.length();
    if (d < 1e-4) continue;
    // Bigger things are easier to be "in the middle of", so measure the angle to the near edge.
    const cos = to.dot(camDir) / d + (t.radius / d) * 0.5;
    if (cos > bestCos) { bestCos = cos; best = t; }
  }
  return best;
}

export interface LightRig {
  readonly preset: LightingPreset;
  setPreset(preset: LightingPreset): void;
  setMood(emotion: Emotion): void;
  /** Window glass materials whose glow follows the preset. */
  setWindowMaterials(list: MeshStandardMaterial[]): void;
  /** Flat light for when the HDRI could not load. 0 turns it off. */
  setFallbackAmbient(intensity: number): void;
  /** Key light shadow map edge in pixels. */
  setShadowSize(px: number): void;
  update(dt: number, camera: Camera): void;
  dispose(): void;
}

const LAMP_DISTANCE = 9;

export function createLighting(scene: Scene, renderer: WebGLRenderer, targets: () => readonly FocusTarget[]): LightRig {
  renderer.shadowMap.enabled = true;
  // r187 dropped PCFSoftShadowMap. PCFShadowMap now filters with a Vogel disk, so `shadow.radius` softens the edge.
  renderer.shadowMap.type = PCFShadowMap;

  const hemi = new HemisphereLight('#f2f6ff', '#b7a58f', 0.1);
  scene.add(hemi);

  const key = new DirectionalLight('#ffffff', 1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3.5;
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { near: 0.5, far: LAMP_DISTANCE * 2 + 4 });
  const fill = new DirectionalLight('#ffffff', 0.5);
  const rim = new DirectionalLight('#ffffff', 1);
  scene.add(key, key.target, fill, fill.target, rim, rim.target);

  let preset: LightingPreset = DEFAULT_PRESET;
  let from: RigState = stateOf(preset);
  let to: RigState = stateOf(preset);
  const shown: RigState = stateOf(preset);
  let blendT = 1;
  let fallbackAmbient = 0;

  const mood = { tint: new Color('#ffffff'), k: 1, targetTint: new Color('#ffffff'), targetK: 1 };
  const focus = new Vector3(0, 1.2, -3);
  let focusReady = false;
  let half = 2;
  let viewAz = 0;
  let windows: { material: MeshStandardMaterial; base: number }[] = [];
  const dir = new Vector3();
  const camDir = new Vector3();

  function place(light: DirectionalLight, lamp: RigState['key'], viewX: number, viewZ: number, intensity: number, tint?: Color) {
    const d = lampDirection({ x: viewX, z: viewZ }, lamp.azimuth, lamp.elevation);
    dir.set(d.x, d.y, d.z);
    light.position.copy(focus).addScaledVector(dir, LAMP_DISTANCE);
    light.target.position.copy(focus);
    light.color.copy(lamp.color);
    if (tint) light.color.multiply(tint);
    light.intensity = intensity;
  }

  return {
    get preset() { return preset; },
    setPreset(next) {
      if (next === preset && blendT >= 1) return;
      // Start from what is on screen now so a change in the middle of a blend does not jump.
      from = blendT >= 1 ? to : blendState(from, to, smoothstep(blendT));
      to = stateOf(next);
      preset = next;
      blendT = 0;
    },
    setMood(emotion) {
      const m = MOODS[emotion];
      mood.targetTint.set(m.tint);
      mood.targetK = m.intensity;
    },
    setWindowMaterials(list) {
      windows = list.map((material) => ({ material, base: material.emissiveIntensity }));
    },
    setFallbackAmbient(intensity) {
      fallbackAmbient = intensity;
    },
    setShadowSize(px) {
      if (key.shadow.mapSize.x === px) return;
      key.shadow.mapSize.set(px, px);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    },
    update(dt, camera) {
      if (blendT < 1) blendT = Math.min(1, blendT + dt / BLEND_SECONDS);
      const s = blendT >= 1 ? to : blendState(from, to, smoothstep(blendT), shown);

      const f = 1 - Math.exp(-1.5 * dt);
      mood.tint.lerp(mood.targetTint, f);
      mood.k += (mood.targetK - mood.k) * f;

      camera.getWorldDirection(camDir);
      const t = pickFocus(camera.position, camDir, targets());
      if (t) {
        if (!focusReady) { focus.copy(t.point); focusReady = true; }
        else focus.lerp(t.point, 1 - Math.exp(-6 * dt));
        const want = MathUtils.clamp(Math.max(t.radius, camera.position.distanceTo(t.point) * 0.45), 1.1, 4.5);
        if (Math.abs(want - half) / half > 0.02) half = want;
      }
      // Smoothed heading: a slow handheld drift on the camera should not make the shadows crawl.
      const az = Math.atan2(camDir.x, -camDir.z);
      let delta = az - viewAz;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      viewAz += delta * (1 - Math.exp(-3 * dt));
      const vx = Math.sin(viewAz);
      const vz = -Math.cos(viewAz);

      place(key, s.key, vx, vz, s.key.intensity * mood.k, mood.tint);
      place(fill, s.fill, vx, vz, s.fill.intensity);
      place(rim, s.rim, vx, vz, s.rim.intensity);
      const sc = key.shadow.camera;
      if (Math.abs(sc.right - half) > 1e-3) {
        Object.assign(sc, { left: -half, right: half, top: half, bottom: -half });
        sc.updateProjectionMatrix();
      }

      hemi.intensity = s.ambient + fallbackAmbient;
      renderer.toneMappingExposure = s.exposure;
      scene.environmentIntensity = s.env;
      for (const w of windows) w.material.emissiveIntensity = w.base * s.window;
    },
    dispose() {
      scene.remove(hemi, key, key.target, fill, fill.target, rim, rim.target);
      key.shadow.map?.dispose();
    },
  };
}
