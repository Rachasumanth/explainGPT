import { Color } from 'three';
import { LIGHTING_PRESETS, type LightingPreset } from '../lib/direction';

export { LIGHTING_PRESETS };
export type { LightingPreset };

/** One lamp of the three-point rig. Angles are relative to the camera's view direction, so the rig turns with every shot. */
export interface LampData {
  color: string;
  /** Directional light intensity in lux-like units, before tone mapping. */
  intensity: number;
  /** Degrees around the subject. 0 is the camera position, negative is the camera's left, 180 is straight behind the subject. */
  azimuth: number;
  /** Degrees above the horizon. */
  elevation: number;
}

export interface PresetData {
  key: LampData;
  fill: LampData;
  rim: LampData;
  /** Tone mapping exposure. */
  exposure: number;
  /** Scale of the HDRI lighting (`scene.environmentIntensity`). */
  env: number;
  /** Flat hemisphere fill that stops the shadow side from going black when the HDRI is low. */
  ambient: number;
  /** Multiplies the window glass glow. */
  window: number;
}

// Key to fill ratios sit between 2:1 and 4:1 for the friendly looks and go up to 8:1 for the dramatic one.
export const PRESETS: Record<LightingPreset, PresetData> = {
  classroom_day: {
    key: { color: '#fff3e0', intensity: 2.2, azimuth: -38, elevation: 38 },
    fill: { color: '#e6eeff', intensity: 0.6, azimuth: 52, elevation: 14 },
    rim: { color: '#fff8ee', intensity: 1.5, azimuth: 158, elevation: 34 },
    exposure: 0.95, env: 0.6, ambient: 0.08, window: 1,
  },
  warm_welcome: {
    key: { color: '#ffd8a6', intensity: 3.0, azimuth: -32, elevation: 30 },
    fill: { color: '#ffe2c2', intensity: 1.1, azimuth: 55, elevation: 10 },
    rim: { color: '#ffc78f', intensity: 2.4, azimuth: 150, elevation: 30 },
    exposure: 1.05, env: 0.8, ambient: 0.12, window: 0.9,
  },
  presentation: {
    key: { color: '#ffffff', intensity: 3.0, azimuth: -30, elevation: 42 },
    fill: { color: '#eef3ff', intensity: 0.7, azimuth: 48, elevation: 12 },
    rim: { color: '#f4f7ff', intensity: 2.2, azimuth: 160, elevation: 38 },
    exposure: 1.0, env: 0.7, ambient: 0.1, window: 0.8,
  },
  focus_spot: {
    key: { color: '#fff0d8', intensity: 5.2, azimuth: -18, elevation: 56 },
    fill: { color: '#cfdcff', intensity: 0.3, azimuth: 60, elevation: 8 },
    rim: { color: '#fff5e6', intensity: 2.8, azimuth: 165, elevation: 40 },
    exposure: 1.0, env: 0.28, ambient: 0.04, window: 0.35,
  },
  dramatic_reveal: {
    key: { color: '#ffdcb0', intensity: 4.8, azimuth: -78, elevation: 24 },
    fill: { color: '#5a78c8', intensity: 0.35, azimuth: 70, elevation: 6 },
    rim: { color: '#9bbcff', intensity: 4.0, azimuth: 148, elevation: 28 },
    exposure: 0.95, env: 0.22, ambient: 0.03, window: 0.25,
  },
  lab_cool: {
    key: { color: '#e4f0ff', intensity: 2.8, azimuth: -34, elevation: 40 },
    fill: { color: '#c8e0ff', intensity: 1.0, azimuth: 50, elevation: 14 },
    rim: { color: '#b8dcff', intensity: 2.3, azimuth: 156, elevation: 34 },
    exposure: 1.0, env: 0.75, ambient: 0.1, window: 0.8,
  },
  cozy_evening: {
    key: { color: '#ffb36b', intensity: 2.8, azimuth: -45, elevation: 24 },
    fill: { color: '#8c78b8', intensity: 0.55, azimuth: 55, elevation: 10 },
    rim: { color: '#ff9f5a', intensity: 2.5, azimuth: 150, elevation: 30 },
    exposure: 1.0, env: 0.4, ambient: 0.08, window: 0.3,
  },
};

export const DEFAULT_PRESET: LightingPreset = 'classroom_day';

export function isLightingPreset(v: unknown): v is LightingPreset {
  return typeof v === 'string' && (LIGHTING_PRESETS as readonly string[]).includes(v);
}

export interface LampState {
  color: Color;
  intensity: number;
  azimuth: number;
  elevation: number;
}

export interface RigState {
  key: LampState;
  fill: LampState;
  rim: LampState;
  exposure: number;
  env: number;
  ambient: number;
  window: number;
}

const lamp = (d: LampData): LampState => ({ color: new Color(d.color), intensity: d.intensity, azimuth: d.azimuth, elevation: d.elevation });

export function stateOf(preset: LightingPreset): RigState {
  const p = PRESETS[preset];
  return { key: lamp(p.key), fill: lamp(p.fill), rim: lamp(p.rim), exposure: p.exposure, env: p.env, ambient: p.ambient, window: p.window };
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function blendLamp(a: LampState, b: LampState, k: number, out: LampState): LampState {
  out.color.copy(a.color).lerp(b.color, k);
  out.intensity = mix(a.intensity, b.intensity, k);
  out.azimuth = mix(a.azimuth, b.azimuth, k);
  out.elevation = mix(a.elevation, b.elevation, k);
  return out;
}

/** Writes the state `k` of the way from `a` to `b` (0..1) into `out`. Colours, intensities, angles and exposure all move together. */
export function blendState(a: RigState, b: RigState, k: number, out: RigState = stateOf(DEFAULT_PRESET)): RigState {
  blendLamp(a.key, b.key, k, out.key);
  blendLamp(a.fill, b.fill, k, out.fill);
  blendLamp(a.rim, b.rim, k, out.rim);
  out.exposure = mix(a.exposure, b.exposure, k);
  out.env = mix(a.env, b.env, k);
  out.ambient = mix(a.ambient, b.ambient, k);
  out.window = mix(a.window, b.window, k);
  return out;
}

export const BLEND_SECONDS = 1;

export const smoothstep = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/**
 * Unit vector from the subject toward a lamp. `view` is the camera's horizontal view direction (any length, x and z only).
 * Azimuth 0 puts the lamp at the camera, positive turns it to the camera's right.
 */
export function lampDirection(view: { x: number; z: number }, azimuthDeg: number, elevationDeg: number): { x: number; y: number; z: number } {
  const len = Math.hypot(view.x, view.z) || 1;
  const vx = view.x / len;
  const vz = view.z / len;
  // From the subject back toward the camera, and the camera's right (view x up).
  const bx = -vx;
  const bz = -vz;
  const rx = -vz;
  const rz = vx;
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  const hx = bx * Math.cos(az) + rx * Math.sin(az);
  const hz = bz * Math.cos(az) + rz * Math.sin(az);
  return { x: hx * Math.cos(el), y: Math.sin(el), z: hz * Math.cos(el) };
}
