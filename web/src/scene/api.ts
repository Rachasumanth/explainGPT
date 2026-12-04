// Contract between the 3D scene (web/src/scene) and the rest of the app
// (lesson director, teacher controller, ui). Types only, so importing it is free.
import type { AnimationClip, Camera, Object3D, Scene, Vector3, WebGLRenderer } from 'three';
import type { LightingPreset } from '../lib/direction';
import type { EffectId, Emotion, Slide, Zone } from '../lib/schema';

export type { EffectId, Emotion, LightingPreset, Slide, Zone };

/** The classic five plus the shots of the stage shot menu and the slow 360 orbit. Pose definitions are in camera.ts. */
export type CameraPreset =
  | 'wide' | 'board' | 'table' | 'teacher_close' | 'student_pov'
  | 'front' | 'object_closeup'
  | 'overview' | 'two_shot' | 'hero_angle' | 'face_closeup' | 'board_focus' | 'ots_board' | 'ots_tool' | 'lab_bench'
  | 'orbit_360';
export type SlotName = 'primary' | 'secondary';

/** Where the teacher stands for a schema zone. `yaw` is the heading (radians, about +Y) that faces the class. */
export interface StageSpot {
  position: Vector3;
  yaw: number;
}

/** Named positions from classroom.layout.json, in world space (metres, Y up). */
export interface SceneAnchors {
  smartboard: { position: Vector3; size: [number, number] };
  demoTable: Vector3;
  slots: Record<SlotName, Vector3>;
  teacher: Vector3;
  student: Vector3;
  window: Vector3;
}

export interface BodyClipMeta {
  name: string;
  intent: string;
  duration: number;
  strokeTime: number;
  loop: boolean;
  source: string;
  license: string;
  file: string;
  /** Ground speed in m/s, walk clips only. */
  speed?: number;
  /** Library fields, see tools/anim/manifest-schema.mjs. Optional so a test double can leave them out. */
  pack?: string;
  category?: string;
  description?: string;
  keywords?: string;
  /** How close the motion is to its description: `weak` clips are kept but never picked for a lesson. */
  fit?: 'good' | 'approx' | 'weak';
  /** May be picked for lesson gestures and idle (stays on its feet, fits its description, is not locomotion). */
  lesson?: boolean;
  upright?: boolean;
  armsDown?: boolean;
}

export interface LoadedBodyClip {
  meta: BodyClipMeta;
  clip: AnimationClip;
}

export interface TeacherHandle {
  /** The skinned character. Add mixers and look-at logic against this. Its position is set through `moveTo` or directly. */
  root: Object3D;
  /** Body clips that are loaded so far, by manifest name. The core pack (idle clips) arrives first, then the lesson packs. */
  clips: ReadonlyMap<string, LoadedBodyClip>;
  /** Resolves when the packs a lesson needs at once (core, lesson gestures, lesson walk) are loaded. Never rejects, failed packs are skipped and listed in `failedClips`. */
  clipsReady: Promise<void>;
  failedClips: readonly string[];
  /** Every clip of body_manifest.json, loaded or not, for searching the whole library. Empty until the manifest is in. */
  library?: readonly BodyClipMeta[];
  /** Loads the pack that holds the clip if it is not loaded yet. Resolves undefined for an unknown name or a pack that failed to load. */
  ensureClip?(name: string): Promise<LoadedBodyClip | undefined>;
  /** Until the teacher controller calls this, the scene plays a plain idle loop so the character does not stand in a T-pose. */
  releaseDefaultIdle(): void;
  /** Snap to a spot (no animation). The controller owns walking. */
  place(spot: StageSpot): void;
}

export interface BoardShowOptions {
  /** `wipe` slides the new slide over the old one, `fade` cross-fades, `none` swaps instantly. Default `wipe`. */
  transition?: 'wipe' | 'fade' | 'none';
  durationMs?: number;
}

export interface BoardApi {
  /** Resolves when the transition has finished. A newer call cancels the one in flight and resolves the old promise. */
  show(slide: Slide, opts?: BoardShowOptions): Promise<void>;
  /** Highlight one row/node/column/bar (Slide.highlightIndex semantics), animated. `undefined` clears it. */
  highlight(index: number | undefined): void;
  clear(): void;
  /**
   * Image slides need a url. Only https URLs on the allowed image hosts load. `caption` and `credit` (for example
   * "Photo by Ada on Unsplash") are drawn with the photo.
   */
  setImage(url: string | undefined, info?: { caption?: string; credit?: string }): void;
  /** World position of the board centre, for look-at and pointing. */
  readonly center: Vector3;
}

export interface CatalogEntry {
  id: string;
  name: string;
  /** Catalog v1 fields. For v2 entries the loader derives them (`nodes` from the parts, `effects` from the actions), so existing readers keep working. */
  family: string;
  tags: string[];
  subjects: string[];
  gradeBand: string;
  nodes: string[];
  effects: EffectId[];
  /** Catalog v2 fields (EC2-12). v1 entries get empty actions and parts derived from `nodes`. */
  aliases?: string[];
  description?: string;
  category?: string;
  tier?: 1 | 2;
  /** Scale that shows the real-size glb at a readable size on the table. */
  displayScale?: number;
  parts?: ObjectPart[];
  actions?: ObjectAction[];
  file?: string;
  bytes?: number;
}

export interface ShownEquipment {
  slot: SlotName;
  entry: CatalogEntry;
}

/** One action from an object's action manifest (catalog v2). */
export interface ObjectAction {
  id: string;
  label: string;
  description: string;
  parts: string[];
  params: Record<string, unknown>;
  durationSec: number;
  loop: boolean;
  reversible: boolean;
  /** Parametric effects from the effect registry that start with the action. */
  effects?: { id: EffectId; part?: string; params?: Record<string, unknown> }[];
}

export interface ObjectPart {
  id: string;
  label: string;
  description: string;
}

export interface EquipmentApi {
  /** Catalog matches for a keyword query, best first, without loading anything. Empty until catalog.json has loaded (`show` waits for it). */
  search(query: string, limit?: number): CatalogEntry[];
  /** Resolve the query, load the glb, put it in the slot (replacing what is there). `null` if no match or the load failed. */
  show(query: string, slot?: SlotName): Promise<ShownEquipment | null>;
  showById(id: string, slot?: SlotName): Promise<ShownEquipment | null>;
  /** `node` is a `part_*` name from the entry, or omitted for the whole item. */
  highlight(on: boolean, opts?: { slot?: SlotName; node?: string }): void;
  rotate(on: boolean, opts?: { slot?: SlotName; speed?: number }): void;
  /** 0 = assembled, 1 = fully exploded. Animated. */
  explode(amount: number, opts?: { slot?: SlotName }): void;
  /** Start or stop an effect. Without `node` it picks the part the effect suits, or the whole item. Returns false when nothing is shown, the named node does not exist, or the id is unknown. */
  effect(id: EffectId, opts?: { slot?: SlotName; node?: string; on?: boolean }): boolean;
  /** Remove the item in the slot (or both) and stop all its effects. */
  reset(slot?: SlotName): void;
  current(slot?: SlotName): ShownEquipment | null;
  /** World position of an item or one of its nodes, for pointing and camera targets. */
  worldPosition(opts?: { slot?: SlotName; node?: string }): Vector3 | null;
  /** The water cycle diorama buttons (Sun / Rain / All / Reset) from water_cycle.controls.json. */
  waterCycle(mode: 'sun' | 'rain' | 'all' | 'reset'): void;
  /** Catalog v2: parts and actions of the object in a slot, empty when the slot is empty. */
  parts?(slot?: SlotName): ObjectPart[];
  actions?(slot?: SlotName): ObjectAction[];
  /** Catalog v2: runs an action. Unknown actions or parts resolve false instead of throwing. */
  act?(slot: SlotName, actionId: string, opts?: { part?: string; params?: Record<string, unknown> }): Promise<boolean>;
}

export interface CameraApi {
  readonly preset: CameraPreset;
  /** Eased move. Resolves when it arrives. A new call replaces the one in flight. */
  go(preset: CameraPreset, opts?: { durationMs?: number }): Promise<void>;
  /** Allow a small clamped orbit around the current preset. The lesson turns this on while paused. */
  setOrbit(enabled: boolean): void;
  /** Slight handheld drift for close shots. Optional so a test double can leave it out. */
  setHandheld?(on: boolean): void;
}

export interface PickEvent {
  /** Node the student clicked: the nearest `part_*` ancestor, else the item name. */
  nodeName: string;
  equipmentId: string;
  slot: SlotName;
  point: Vector3;
}

export interface FrameInfo {
  /** Seconds since last frame. Wall-clock, only a stall of several seconds is cut short (see frame-time.ts). */
  dt: number;
  /** Seconds since the scene started. */
  time: number;
}

export interface ClassroomScene {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: Camera;
  teacher: TeacherHandle;
  anchors: SceneAnchors;
  /** Schema zone name to stage spot, from classroom.layout.json. */
  zones: Readonly<Record<Zone, StageSpot>>;
  board: BoardApi;
  equipment: EquipmentApi;
  cameraDirector: CameraApi;
  /** Headless check: how much of the object on the table is in the current frame and whether the teacher hides its centre. Null with nothing on the table. */
  objectFrame(): { inFrame: number; occluded: boolean } | null;
  /** Subtle light colour/intensity shift for the teacher's emotion. */
  setMood(emotion: Emotion): void;
  /** Switches the lighting rig to a preset from `LIGHTING_PRESETS` and blends over one second. Unknown names are ignored. */
  setLighting(preset: LightingPreset): void;
  /** Called every frame before render. Returns an unsubscribe function. */
  onFrame(cb: (f: FrameInfo) => void): () => void;
  /** Called when the student clicks equipment. Returns an unsubscribe function. */
  onPick(cb: (e: PickEvent) => void): () => void;
  /** Current quality scale (renderer pixel ratio) and tier name, for the status strip and the settings status block. */
  readonly stats: { fps: number; pixelRatio: number; tier: string };
  dispose(): void;
}

export interface CreateSceneOptions {
  /** Element that receives the canvas. The canvas fills it and follows its size. */
  container: HTMLElement;
  /** Base URL of the model folder, default `/models`. */
  modelsUrl?: string;
  /** Base URL of the animation folder, default `/anim`. */
  animUrl?: string;
  /** Share of the start-up download that is done, 0 to 1, while the scene loads. Not called again once it resolves. */
  onProgress?(fraction: number): void;
}
