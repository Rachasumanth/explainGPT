import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  LoopOnce,
  LoopRepeat,
  Quaternion,
  Vector3,
  type Object3D,
  type SkinnedMesh,
} from 'three';
import type { FrameInfo, LoadedBodyClip, StageSpot, TeacherHandle } from '../scene/api';
import type { Emotion, Gesture, Zone } from '../lib/schema';
import type { Intent } from './intents';
import { loadFaceLibrary, splitClip, upperBodyBones, type FaceLibrary, type JsonFetcher, type SplitClip } from './clips';
import {
  composeFace,
  createBlinker,
  createExpressionLayer,
  createGaze,
  createOneShots,
  eyeWeights,
  type Weights,
} from './face';
import { createPicker, EMOTION_REACTIONS, pickExpression, planGesture, type ClipMeta, type Rng } from './intents';
import { pickBodyClip } from './perform';
import { createBoneFrames } from './bone-frame';
import { latchSide, planGaze, splitWithClip, type GazeMode } from './gaze-turn';
import { createRelaxedHands } from './relaxed-hands';
import type { LipSyncSession, LipTimeline } from './lipsync';

/** `camera` is the lens of the current shot, for talking to the student in a close-up. */
export type LookTarget = 'board' | 'equipment' | 'student' | 'camera';

export interface TeacherControllerOptions {
  teacher: TeacherHandle;
  zones: Readonly<Record<Zone, StageSpot>>;
  /** World position of a look-at target, or null when it does not exist right now (no equipment on the table). */
  targets: (t: LookTarget) => Vector3 | null;
  animUrl?: string;
  rng?: Rng;
  fetchJson?: JsonFetcher;
  /** Clock the lip sync session runs on. Defaults to performance.now. */
  now?: () => number;
}

export interface GestureOptions {
  intensity?: number;
  /** Narration the gesture belongs to, so its stroke can land on a stressed word. */
  timeline?: LipTimeline;
}

/**
 * One request for a body and/or face performance. `bodyQuery` and `faceQuery` are free text matched
 * against clip keywords (for chat requests like "dance" or "wave"). `intent` and `emotion` are the
 * structured fallbacks used by lesson beats. Fields are all optional, an empty request does nothing.
 */
export interface PerformRequest {
  bodyQuery?: string;
  intent?: Intent;
  gesture?: Gesture;
  emotion?: Emotion;
  faceQuery?: string;
  intensity?: number;
  /** Loop the body clip until the next request (dance, sit), instead of playing it once. */
  hold?: boolean;
  /** Narration of the line. The clip then starts so that its stroke lands on a stressed word, like a lesson gesture. */
  timeline?: LipTimeline;
}

export interface TeacherController {
  /** Resolves when the face clips are loaded. The body works before that. */
  readonly ready: Promise<void>;
  setEmotion(emotion: Emotion): void;
  gesture(gesture: Gesture, opts?: GestureOptions): void;
  /** Resolves true on arrival, false if another walk replaced this one. */
  walkTo(zone: Zone): Promise<boolean>;
  /** A held look. A board look turns her body into an open stance, every other look turns the head, neck and spine only. */
  lookAt(target: LookTarget | null): void;
  /** A short look at `target` (0.8 to 1.5 s), then back to the held look. The next `lookAt` ends it early. */
  glance(target: LookTarget, ms?: number): void;
  attachLip(session: LipSyncSession | null): void;
  /** Drop queued gestures and return to idle, for when the line is cancelled. */
  settle(): void;
  /** Headless check: what the body mixer is playing. `gesture` is true while anything but the idle loop is on screen. */
  debugState(): { kind: string; gesture: boolean; actions: Array<{ clip: string; weight: number }> };
  /** Plays the best matching clips. Resolves with the body clip name that played, or null if none matched. */
  perform(req: PerformRequest): Promise<string | null>;
  update(frame: Pick<FrameInfo, 'dt'>): void;
  dispose(): void;
}

const FADE = 0.2;
const WALK_SPEED = 1.1;
const TURN_RATE = 5;
const SETTLE_TURN_RATE = 4;
const OVERLAY_RATE = 1 / FADE;
const HEAD_PITCH_SHARE = 0.5;
const HEAD_MAX_PITCH = (20 * Math.PI) / 180;
const HEAD_FOLLOW_RATE = 7;
const GLANCE_FOLLOW_RATE = 12;
const BODY_TURN_RATE = 3;
const GLANCE_MIN_MS = 800;
const GLANCE_MAX_MS = 1500;
const GLANCE_DEFAULT_MS = 1100;
const MIN_GESTURE_GAP_SEC = 0.4;
const DEG = 180 / Math.PI;

const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const turnToward = (from: number, to: number, maxStep: number) => {
  const d = wrapPi(to - from);
  return Math.abs(d) <= maxStep ? to : from + Math.sign(d) * maxStep;
};

interface Walk {
  target: StageSpot;
  speed: number;
  resolve: (arrived: boolean) => void;
  phase: 'moving' | 'settling';
}

export function createTeacherController(opts: TeacherControllerOptions): TeacherController {
  const { teacher, zones, targets } = opts;
  const rng = opts.rng ?? Math.random;
  const now = opts.now ?? (() => performance.now());
  const animUrl = opts.animUrl ?? '/anim';
  const root = teacher.root;

  const mixer = new AnimationMixer(root);
  const picker = createPicker(() => Array.from(teacher.clips.values(), (c) => c.meta as ClipMeta), rng);
  const upper = upperBodyBones(root);
  const head = root.getObjectByName('head') ?? null;
  const turnBones = (['spine_03', 'spine_05', 'neck_01', 'head'] as const).map((name) => ({ name, bone: root.getObjectByName(name) ?? null }));
  const hands = createRelaxedHands(root);
  const frames = createBoneFrames(root, ['spine_05', 'head']);

  const meshes: SkinnedMesh[] = [];
  root.traverse((o) => {
    const m = o as SkinnedMesh;
    if (m.isMesh && m.morphTargetDictionary && m.morphTargetInfluences) meshes.push(m);
  });

  // Body state
  let started = false;
  let clock = 0;
  let base: AnimationAction[] = [];
  let baseKind: 'idle' | 'gesture' | 'walk' | 'stop' | 'hold' = 'idle';
  let lastQueryClip: string | undefined;
  // Bumped by `settle`, so a clip whose pack was still loading when the line was cancelled does not start afterwards.
  let settleEpoch = 0;
  let idleUntil = 0;
  let walkUpper: AnimationAction | null = null;
  let overlay: { action: AnimationAction; duration: number; weight: number; releasing: boolean } | null = null;
  let walk: Walk | null = null;
  let lastGestureAt = -Infinity;
  const queue: Array<{ at: number; run: () => void }> = [];
  const splits = new Map<string, SplitClip>();

  // Face state
  let face: FaceLibrary | null = null;
  let emotion: Emotion = 'neutral';
  let lastExpression: string | undefined;
  const expression = createExpressionLayer();
  const shots = createOneShots();
  let blinker: ReturnType<typeof createBlinker> | null = null;
  let gaze: ReturnType<typeof createGaze> | null = null;
  let lookTarget: LookTarget | null = 'student';
  let lip: LipSyncSession | null = null;
  let lipStopping = false;
  // Held look, and the short look that replaces it for a moment. `until` is on the controller's own clock, in seconds.
  let glance: { target: LookTarget; until: number } | null = null;
  // Yaw each part has taken of the turn toward the look target, eased. The eyes get what is left.
  const turn = { spine_03: 0, spine_05: 0, neck_01: 0, head: 0 };
  let headPitch = 0;
  // How far the body is turned off the way she was standing (zone yaw), for a held look at the board.
  let bodyOffset = 0;
  // Which way she turns for a target that is almost straight behind her, kept so she does not flip sides.
  let turnSide = 0;
  // Local rotation of each turned bone before and after the layer, so a bone the clip does not key is put back before the next frame.
  const layered: Array<{ bone: Object3D; pre: Quaternion; post: Quaternion }> = [];
  let applied = new Set<string>();

  const ready = loadFaceLibrary(animUrl, opts.fetchJson)
    .then((lib) => {
      face = lib;
      blinker = createBlinker(lib.runtime.blink, rng);
      gaze = createGaze(lib.runtime.saccade, rng);
      applyEmotion(emotion);
    })
    .catch(() => {
      // No face data: the teacher still moves and talks, the face stays as modelled.
    });

  function applyEmotion(e: Emotion) {
    if (!face) return;
    const pick = pickExpression(face.expressions, e, rng, lastExpression);
    const clip = pick && face.clips.get(pick.name);
    if (!clip) return;
    lastExpression = pick.name;
    expression.set(clip);
  }

  const splitOf = (clip: AnimationClip): SplitClip => {
    let s = splits.get(clip.name);
    if (!s) {
      s = splitClip(clip, upper);
      splits.set(clip.name, s);
    }
    return s;
  };

  const clipFor = (meta: ClipMeta | undefined) => (meta ? teacher.clips.get(meta.name) : undefined);

  // A clip that is still on screen (playing, or fading out) cannot be started again: reset() drops its weight to 0 and the
  // fade-in then has nothing under it, so the skeleton falls back to the bind pose, the A-pose with flat hands. A twin
  // with the same tracks takes over instead.
  const twins = new Map<AnimationClip, AnimationClip>();
  const fading: Array<{ clip: AnimationClip; until: number }> = [];
  function playable(clip: AnimationClip): AnimationClip {
    const live = (c: AnimationClip) => base.some((a) => a.getClip() === c) || fading.some((f) => f.clip === c && f.until > clock);
    if (!live(clip)) return clip;
    let twin = twins.get(clip);
    if (!twin) {
      twin = new AnimationClip(clip.name, clip.duration, clip.tracks);
      twins.set(clip, twin);
    }
    return twin;
  }

  function playFull(clip: AnimationClip, loop: boolean, kind: typeof baseKind) {
    // With nothing playing (the first idle) the new clip starts at full weight, there is nothing to fade from.
    const fromNothing = base.length === 0 && !walkUpper && !overlay;
    const next = mixer.clipAction(playable(clip));
    next.reset();
    next.setLoop(loop ? LoopRepeat : LoopOnce, Infinity);
    // Hold the last pose until the crossfade out, otherwise a finished clip snaps to the bind pose.
    next.clampWhenFinished = !loop;
    next.timeScale = 1;
    if (!fromNothing) next.fadeIn(FADE);
    next.play();
    fadeOutBase(next);
    base = [next];
    baseKind = kind;
  }

  function fadeOutBase(except?: AnimationAction) {
    for (const a of base) {
      if (a === except) continue;
      a.fadeOut(FADE);
      fading.push({ clip: a.getClip(), until: clock + FADE });
    }
    if (walkUpper && walkUpper !== except) walkUpper.fadeOut(FADE);
    walkUpper = null;
    if (overlay) {
      overlay.action.fadeOut(FADE);
      overlay = null;
    }
    for (let i = fading.length - 1; i >= 0; i--) if (fading[i]!.until <= clock) fading.splice(i, 1);
  }

  function goIdle() {
    const clip = clipFor(picker.forIntent('idle'));
    if (!clip) return;
    playFull(clip.clip, true, 'idle');
    // Change variant between lines of delivery, not every few seconds, so it reads as weight shifts.
    idleUntil = clock + 6 + rng() * 6;
  }

  /** Starts the walk cycle and returns the ground speed that matches its stride. */
  function startWalk(): number {
    const meta = picker.forIntent('walk', /^walk_(formal|casual|a|b|c)$/);
    const loaded = clipFor(meta);
    // No walk clip loaded yet: still move, the body just slides. Better than not arriving.
    if (!loaded) return WALK_SPEED;
    const split = splitOf(loaded.clip);
    const lower = mixer.clipAction(split.lower);
    const up = mixer.clipAction(split.upper);
    for (const a of [lower, up]) {
      a.reset();
      a.setLoop(LoopRepeat, Infinity);
      a.fadeIn(FADE).play();
    }
    fadeOutBase(lower);
    base = [lower];
    walkUpper = up;
    baseKind = 'walk';
    return meta?.speed ?? WALK_SPEED;
  }

  function playGestureNow(meta: ClipMeta) {
    const loaded = clipFor(meta);
    if (!loaded) return;
    lastGestureAt = clock;
    if (baseKind === 'walk' && walkUpper) {
      const split = splitOf(loaded.clip);
      if (overlay) overlay.action.stop();
      const action = mixer.clipAction(split.upper);
      action.reset();
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
      action.weight = overlay?.weight ?? 0;
      overlay = { action, duration: split.upper.duration, weight: overlay?.weight ?? 0, releasing: false };
      return;
    }
    if (baseKind === 'stop') return;
    playFull(loaded.clip, meta.loop, meta.loop ? 'idle' : 'gesture');
  }

  function headWorldPosition(): Vector3 | null {
    if (!head) return null;
    return head.getWorldPosition(new Vector3());
  }

  const tmpWorld = new Quaternion();
  const tmpParent = new Quaternion();
  const tmpYaw = new Quaternion();
  const tmpPitch = new Quaternion();
  const up3 = new Vector3(0, 1, 0);
  const axis = new Vector3();

  // The look is shared out by `planGaze`: a held board look turns the body, the turn that is left goes over spine, neck and head
  // up to their limits, and the eyes get only what no bone can take.
  function updateGaze(dt: number): { yaw: number; pitch: number } {
    if (glance && clock >= glance.until) glance = null;
    const kind = glance ? glance.target : lookTarget;
    const mode: GazeMode = glance ? 'glance' : kind === 'board' ? 'board' : 'face';
    const target = kind ? targets(kind) : null;
    const headPos = headWorldPosition();
    // Against the way she stands, with the body turn taken out, so the split does not shift while the body eases round.
    let wanted = 0;
    let pitch = 0;
    if (target && headPos) {
      const d = target.clone().sub(headPos);
      wanted = wrapPi(Math.atan2(d.x, d.z) - (root.rotation.y - bodyOffset));
      pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    }
    const latched = latchSide(wanted, turnSide);
    wanted = latched.wanted;
    turnSide = latched.side;
    // A walk turns her itself and ends with her at the zone's yaw, so the stance is dropped and the walk unwinds it.
    const bodyGoal = walk ? 0 : planGaze(wanted, mode).body;
    const nextOffset = bodyOffset + (bodyGoal - bodyOffset) * (1 - Math.exp(-dt * BODY_TURN_RATE));
    root.rotation.y += nextOffset - bodyOffset;
    bodyOffset = nextOffset;

    // The animation has its own turn of chest and head (a gesture, an idle shift). Aim from where the head really points, and keep
    // the head's turn against the chest, animation included, inside the limit.
    const base = root.rotation.y - bodyOffset;
    const headNow = frames.yaw('head');
    const clipHead = headNow === null ? bodyOffset : wrapPi(headNow - base);
    const clipTwist = frames.twist('spine_05', 'head') ?? 0;
    const rest = wanted - clipHead;
    const split = splitWithClip(rest, mode, clipTwist);
    const k = 1 - Math.exp(-dt * (glance ? GLANCE_FOLLOW_RATE : HEAD_FOLLOW_RATE));
    turn.spine_03 += (split.spine03 - turn.spine_03) * k;
    turn.spine_05 += (split.spine05 - turn.spine_05) * k;
    turn.neck_01 += (split.neck - turn.neck_01) * k;
    turn.head += (split.head - turn.head) * k;
    // A bone this skeleton does not have turns nothing, and the eyes cover its share.
    for (const { name, bone } of turnBones) if (!bone) turn[name] = 0;
    const wantPitch = Math.max(-HEAD_MAX_PITCH, Math.min(HEAD_MAX_PITCH, pitch * HEAD_PITCH_SHARE));
    headPitch += (wantPitch - headPitch) * k;

    const lim = face?.runtime.lookAt.maxDegrees;
    const clampDeg = (v: number, max: number) => Math.max(-max, Math.min(max, v));
    const boneSum = turn.spine_03 + turn.spine_05 + turn.neck_01 + turn.head;
    return {
      yaw: clampDeg(wrapPi(rest - boneSum) * DEG, lim?.yaw ?? 30),
      pitch: clampDeg((pitch - headPitch) * DEG, pitch > 0 ? (lim?.up ?? 25) : (lim?.down ?? 28)),
    };
  }

  /** Puts back the bones the layer turned, unless the animation has already written them this frame. */
  function releaseTurns() {
    for (const l of layered) if (l.bone.quaternion.equals(l.post)) l.bone.quaternion.copy(l.pre);
    layered.length = 0;
  }

  // Each bone turns about the world up axis by its share, from the spine up, so the upper bodies' turns add.
  function applyTurns() {
    for (const { name, bone } of turnBones) {
      if (!bone?.parent) continue;
      const yaw = turn[name];
      const pitch = name === 'head' ? headPitch : 0;
      if (Math.abs(yaw) < 1e-4 && Math.abs(pitch) < 1e-4) continue;
      const pre = bone.quaternion.clone();
      bone.parent.updateWorldMatrix(true, false);
      bone.updateWorldMatrix(false, false);
      const world = bone.getWorldQuaternion(tmpWorld);
      tmpYaw.setFromAxisAngle(up3, yaw);
      if (pitch) {
        // Pitch about the character's own left-right axis.
        axis.set(Math.cos(root.rotation.y), 0, -Math.sin(root.rotation.y));
        tmpPitch.setFromAxisAngle(axis, -pitch);
        world.premultiply(tmpPitch);
      }
      world.premultiply(tmpYaw);
      const parentInv = bone.parent.getWorldQuaternion(tmpParent).invert();
      bone.quaternion.copy(parentInv.multiply(world));
      layered.push({ bone, pre, post: bone.quaternion.clone() });
    }
  }

  function applyMorphs(w: Weights) {
    const keys = new Set([...Object.keys(w), ...applied]);
    for (const m of meshes) {
      const dict = m.morphTargetDictionary!;
      const infl = m.morphTargetInfluences!;
      for (const k of keys) {
        const i = dict[k];
        if (i !== undefined) infl[i] = w[k] ?? 0;
      }
    }
    applied = new Set(Object.keys(w));
  }

  function updateWalk(dt: number) {
    if (!walk) return;
    const { target } = walk;
    const pos = root.position;
    if (walk.phase === 'moving') {
      const dx = target.position.x - pos.x;
      const dz = target.position.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const heading = Math.atan2(dx, dz);
      const off = Math.abs(wrapPi(heading - root.rotation.y));
      root.rotation.y = turnToward(root.rotation.y, heading, TURN_RATE * dt);
      // Mostly turn first when facing away, so the character does not moonwalk.
      const step = walk.speed * dt * (off > Math.PI / 4 ? 0.3 : 1);
      if (dist <= step) {
        pos.x = target.position.x;
        pos.z = target.position.z;
        walk.phase = 'settling';
        const stop = clipFor(picker.forIntent('walk', /walk_stop/));
        if (stop) playFull(stop.clip, false, 'stop');
        else goIdle();
      } else {
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
      }
    } else {
      root.rotation.y = turnToward(root.rotation.y, target.yaw, SETTLE_TURN_RATE * dt);
      if (Math.abs(wrapPi(target.yaw - root.rotation.y)) < 0.01) {
        const done = walk;
        walk = null;
        // The stop pose, if playing, hands over to idle by itself when it finishes.
        done.resolve(true);
      }
    }
  }

  mixer.addEventListener('finished', (e) => {
    const action = (e as unknown as { action: AnimationAction }).action;
    if (overlay && action === overlay.action) {
      overlay.releasing = true;
      return;
    }
    if (base.includes(action) && (baseKind === 'gesture' || baseKind === 'stop')) goIdle();
  });

  function updateOverlay(dt: number) {
    if (!overlay) return;
    const o = overlay;
    // Start fading out a little before the clip ends so it does not snap off.
    if (!o.releasing && o.action.time >= o.duration - FADE) o.releasing = true;
    const goal = o.releasing ? 0 : 1;
    o.weight += Math.sign(goal - o.weight) * Math.min(Math.abs(goal - o.weight), OVERLAY_RATE * dt);
    o.action.weight = o.weight;
    if (walkUpper) walkUpper.weight = 1 - o.weight;
    if (o.releasing && o.weight <= 0) {
      o.action.stop();
      overlay = null;
      if (walkUpper) walkUpper.weight = 1;
    }
  }

  function updateFace(dt: number) {
    if (!face || !blinker || !gaze) return;
    const rt = face.runtime;
    const expr = expression.step(dt);

    let lipWeights: Weights | undefined;
    if (lip) {
      const frame = lip.update(now(), dt);
      lipWeights = frame.weights;
      for (const s of frame.stress) {
        const clip = face.clips.get(s.kind === 'inner' ? 'brow_flash_inner' : 'brow_flash_both');
        if (clip) shots.play(clip);
      }
      if (lipStopping && Object.keys(frame.weights).length === 0) {
        lip = null;
        lipStopping = false;
      }
    }

    for (let i = blinker.step(dt); i > 0; i--) {
      const clip = face.clips.get('blink');
      if (clip) shots.play(clip);
    }

    const offset = updateGaze(dt);
    gaze.setTarget(offset.yaw, offset.pitch);
    const eyes = eyeWeights(gaze.step(dt), rt.lookAt);
    applyMorphs(composeFace({ expression: expr, lip: lipWeights, eyes, additive: shots.step(dt), runtime: rt }));
  }

  function runQueue() {
    for (let i = queue.length - 1; i >= 0; i--) {
      if (queue[i]!.at <= clock) {
        const [job] = queue.splice(i, 1);
        job!.run();
      }
    }
  }

  /** Queues the clip for a lesson gesture, timed so its stroke lands on a stressed word. Returns the clip, if there is one. */
  function scheduleGesture(g: Gesture, o: GestureOptions = {}): ClipMeta | undefined {
    const meta = g === 'idle' ? picker.forIntent(EMOTION_REACTIONS[emotion] ?? 'idle') : picker.forGesture(g, o.intensity);
    if (!meta || meta.intent === 'idle') return undefined;
    const minAt = Math.max(0, (lastGestureAt + MIN_GESTURE_GAP_SEC - clock) * 1000);
    const plan = o.timeline ? planGesture(o.timeline, meta.strokeTime, minAt) : { delayMs: minAt };
    const at = clock + plan.delayMs / 1000;
    queue.push({ at, run: () => playGestureNow(meta) });
    return meta;
  }

  /** Plays a clip now. With `hold` it loops until the next request (dance, sit), otherwise it plays once and the teacher goes back to idle. */
  function playRequested(loaded: LoadedBodyClip, hold: boolean) {
    queue.length = 0;
    lastGestureAt = clock;
    if (baseKind === 'walk' && walkUpper) {
      // Legs are busy walking, so only the upper body can do it, and only once.
      playGestureNow(loaded.meta as ClipMeta);
      return;
    }
    if (baseKind === 'stop') return;
    if (hold) {
      playFull(loaded.clip, true, 'hold');
      return;
    }
    playFull(loaded.clip, false, 'gesture');
  }

  const setEmotion = (e: Emotion) => {
    emotion = e;
    applyEmotion(e);
  };

  function start() {
    // Until an idle clip has loaded the scene keeps its own idle running, so there is no T-pose gap.
    if (!clipFor(picker.forIntent('idle'))) return;
    teacher.releaseDefaultIdle();
    goIdle();
    started = true;
  }

  return {
    ready,

    setEmotion,

    gesture(g, o = {}) {
      scheduleGesture(g, o);
    },

    walkTo(zone) {
      const target = zones[zone];
      walk?.resolve(false);
      // The walk turns her to its heading from wherever she faces, which unwinds a board stance.
      bodyOffset = 0;
      return new Promise<boolean>((resolve) => {
        const dist = Math.hypot(target.position.x - root.position.x, target.position.z - root.position.z);
        walk = { target, speed: WALK_SPEED, resolve, phase: dist < 0.08 ? 'settling' : 'moving' };
        if (walk.phase === 'moving') walk.speed = startWalk();
      });
    },

    lookAt(t) {
      lookTarget = t;
      glance = null;
    },

    glance(t, ms = GLANCE_DEFAULT_MS) {
      // A glance at what she is already looking at is no glance.
      if (t === lookTarget) return;
      glance = { target: t, until: clock + Math.min(GLANCE_MAX_MS, Math.max(GLANCE_MIN_MS, ms)) / 1000 };
    },

    attachLip(session) {
      if (session) {
        lip?.stop();
        lip = session;
        lipStopping = false;
      } else if (lip) {
        // Let the mouth close over a few frames instead of snapping shut.
        lip.stop();
        lipStopping = true;
      }
    },

    async perform(req) {
      if (req.emotion) setEmotion(req.emotion);
      const epoch = settleEpoch;
      let meta: ClipMeta | undefined;
      if (req.bodyQuery?.trim()) {
        const library: readonly ClipMeta[] = teacher.library?.length ? teacher.library : Array.from(teacher.clips.values(), (c) => c.meta);
        meta = pickBodyClip(req.bodyQuery, library, rng, lastQueryClip, { hold: !!req.hold });
        if (meta) lastQueryClip = meta.name;
      }
      if (!meta && req.gesture) return scheduleGesture(req.gesture, { intensity: req.intensity, timeline: req.timeline })?.name ?? null;
      if (!meta && req.intent) meta = picker.forIntent(req.intent);
      if (!meta) return null;
      // A clip from a pack that has not been fetched yet is loaded first, the lesson goes on meanwhile.
      const loaded = teacher.clips.get(meta.name) ?? (await teacher.ensureClip?.(meta.name));
      if (!loaded) return null;
      // The line was cancelled or replaced while the pack came in.
      if (epoch !== settleEpoch) return null;
      if (req.timeline && !req.hold) {
        const minAt = Math.max(0, (lastGestureAt + MIN_GESTURE_GAP_SEC - clock) * 1000);
        const plan = planGesture(req.timeline, meta.strokeTime, minAt);
        queue.length = 0;
        queue.push({ at: clock + plan.delayMs / 1000, run: () => playGestureNow(meta) });
        return meta.name;
      }
      playRequested(loaded, !!req.hold);
      return meta.name;
    },
    debugState() {
      const actions = [...base, ...(walkUpper ? [walkUpper] : []), ...(overlay ? [overlay.action] : [])].map((a) => ({ clip: a.getClip().name, weight: +a.getEffectiveWeight().toFixed(3) }));
      return { kind: baseKind, gesture: baseKind !== 'idle' || !!overlay || queue.length > 0, actions };
    },
    settle() {
      settleEpoch++;
      queue.length = 0;
      if (baseKind === 'gesture') goIdle();
      if (overlay) overlay.releasing = true;
    },

    update({ dt }) {
      clock += dt;
      releaseTurns();
      if (!started) {
        start();
      } else {
        runQueue();
        if (baseKind === 'idle' && !walk && clock >= idleUntil) goIdle();
        updateWalk(dt);
        mixer.update(dt);
        updateOverlay(dt);
        hands.apply();
      }
      updateFace(dt);
      applyTurns();
    },

    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root as Object3D);
      walk?.resolve(false);
      walk = null;
    },
  };
}
