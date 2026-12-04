// Camera presets as pure functions of the scene state, plus the eased director that drives the real camera.
import { Box3, MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { CameraApi, CameraPreset, SceneAnchors } from './api';
import { ORBIT_PER_PX, clampZoom, createGestureTracker } from './camera-input';

export interface Pose {
  position: Vector3;
  target: Vector3;
  fov: number;
}

export interface PoseContext {
  anchors: SceneAnchors;
  /** Where the teacher stands right now, so close-ups follow her. */
  teacher: Vector3;
  /** Seconds on the director's clock, only the orbit shot reads it. */
  time?: number;
}

export const PRESETS: readonly CameraPreset[] = ['wide', 'board', 'table', 'teacher_close', 'student_pov'];
/** The shot menu of the stage card. These are also the camera values the chat route may return. */
export const SHOTS: readonly CameraPreset[] = [
  'overview', 'two_shot', 'hero_angle', 'face_closeup', 'board_focus', 'ots_board', 'ots_tool', 'lab_bench',
];

/** Radians per second of the 360 tab. */
export const ORBIT_SPEED = 0.28;
const ORBIT_RADIUS = 1.9;
// Keeps the orbit inside the room, so it rides along the wall instead of showing the outside of it.
const ROOM_MARGIN = { x: 3.6, zMin: -4.2, zMax: 4.2 };

export function presetPose(preset: CameraPreset, ctx: PoseContext): Pose {
  const { anchors, teacher } = ctx;
  const board = anchors.smartboard.position;
  const table = anchors.demoTable;
  switch (preset) {
    case 'wide':
      // High back corner on the window side, sees the whole front of the room.
      return { position: new Vector3(2.6, 2.3, 3.4), target: new Vector3(0, 1.1, -2.6), fov: 55 };
    case 'board':
      return { position: new Vector3(board.x * 0.5, 1.7, -0.9), target: new Vector3(board.x, board.y - 0.1, board.z), fov: 45 };
    case 'table':
      return {
        position: new Vector3(table.x - 0.4, 1.9, table.z + 2.15),
        target: new Vector3(table.x, table.y + 0.25, table.z),
        fov: 36,
      };
    case 'teacher_close':
      return {
        position: new Vector3(teacher.x + 0.5, 1.6, teacher.z + 1.9),
        target: new Vector3(teacher.x, 1.5, teacher.z),
        fov: 35,
      };
    case 'student_pov':
      return { position: anchors.student.clone(), target: new Vector3(0, 1.45, -3.2), fov: 50 };
    case 'front':
      // Waist-up, straight on, the framing of a video call.
      return { position: new Vector3(teacher.x, 1.55, teacher.z + 2.6), target: new Vector3(teacher.x, 1.3, teacher.z), fov: 36 };
    case 'object_closeup':
      // The item in the primary slot fills the frame.
      return { position: new Vector3(anchors.slots.primary.x, anchors.slots.primary.y + 0.6, anchors.slots.primary.z + 1.05), target: new Vector3(anchors.slots.primary.x, anchors.slots.primary.y + 0.3, anchors.slots.primary.z), fov: 36 };
    case 'overview':
      // The other back corner from `wide` and higher, so the whole front of the room is in frame.
      return { position: new Vector3(-2.7, 2.65, 3.9), target: new Vector3(0, 0.9, -2.7), fov: 60 };
    case 'two_shot':
      // Teacher and board side by side, seen from the room's middle-right.
      return { position: new Vector3(teacher.x + 2.3, 1.6, teacher.z + 2.9), target: new Vector3(teacher.x - 0.5, 1.4, teacher.z - 0.5), fov: 42 };
    case 'hero_angle':
      // Low three-quarter view from the window side.
      return { position: new Vector3(teacher.x - 1.2, 0.85, teacher.z + 2.1), target: new Vector3(teacher.x, 1.45, teacher.z), fov: 38 };
    case 'face_closeup':
      return { position: new Vector3(teacher.x + 0.12, 1.6, teacher.z + 1.15), target: new Vector3(teacher.x, 1.57, teacher.z), fov: 28 };
    case 'board_focus':
      // Wide enough that the whole board fits a square stage card, the narrowest the layout gives.
      return { position: new Vector3(board.x, board.y - 0.1, board.z + 3.9), target: new Vector3(board.x, board.y, board.z), fov: 48 };
    case 'ots_board': {
      // Behind her, far enough back for her whole body to fit, a little to the side of the middle of the board, aimed past her
      // at the board a short way toward its middle. Aimed at the board's centre she would be out of frame whenever she stands at either end.
      const side = board.x >= teacher.x ? 1 : -1;
      const half = anchors.smartboard.size[0] / 2;
      const aimX = Math.min(board.x + half, Math.max(board.x - half, teacher.x + side * 0.5));
      return { position: new Vector3(teacher.x + side * 0.2, 1.7, teacher.z + 2.6), target: new Vector3(aimX, board.y - 0.1, board.z), fov: 46 };
    }
    case 'ots_tool': {
      // Behind her and well to the room side of the line from her to the item, so the item sits clear of her body beside her
      // and both are in frame. Aimed between the two. Kept inside the room.
      const slot = anchors.slots.primary;
      const dx = slot.x - teacher.x;
      const dz = slot.z - teacher.z;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      // Halfway between the two, but never far from her, so she stays in frame when the item is still across the room.
      const mid = Math.min(len / 2, 0.9);
      // The side of the line that faces the class.
      const flip = ux > 0 ? 1 : -1;
      const px = -uz * flip;
      const pz = ux * flip;
      const x = Math.min(3.4, Math.max(-3.4, teacher.x - ux * 1.2 + px * 1.3));
      const z = Math.min(4.2, Math.max(-4.2, teacher.z - uz * 1.2 + pz * 1.3));
      return { position: new Vector3(x, 1.6, z), target: new Vector3(teacher.x + ux * mid, slot.y + 0.4, teacher.z + uz * mid), fov: 38 };
    }
    case 'lab_bench':
      // Centred on the primary slot, where the lesson puts the main item.
      return { position: new Vector3(anchors.slots.primary.x - 0.05, 1.3, anchors.slots.primary.z + 1.4), target: new Vector3(anchors.slots.primary.x, anchors.slots.primary.y + 0.2, anchors.slots.primary.z), fov: 38 };
    case 'orbit_360': {
      const a = (ctx.time ?? 0) * ORBIT_SPEED;
      const x = Math.min(ROOM_MARGIN.x, Math.max(-ROOM_MARGIN.x, teacher.x + Math.sin(a) * ORBIT_RADIUS));
      const z = Math.min(ROOM_MARGIN.zMax, Math.max(ROOM_MARGIN.zMin, teacher.z + Math.cos(a) * ORBIT_RADIUS));
      return { position: new Vector3(x, 1.65, z), target: new Vector3(teacher.x, 1.25, teacher.z), fov: 56 };
    }
  }
}

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const ORBIT_LIMITS = { yaw: MathUtils.degToRad(18), pitch: MathUtils.degToRad(9) };

export interface Orbit {
  yaw: number;
  pitch: number;
}

export function clampOrbit(o: Orbit): Orbit {
  return {
    yaw: MathUtils.clamp(o.yaw, -ORBIT_LIMITS.yaw, ORBIT_LIMITS.yaw),
    pitch: MathUtils.clamp(o.pitch, -ORBIT_LIMITS.pitch, ORBIT_LIMITS.pitch),
  };
}

const UP = new Vector3(0, 1, 0);
const tmp = new Vector3();
const right = new Vector3();

/** Rotate the camera position around the target by the orbit offsets. */
export function applyOrbit(position: Vector3, target: Vector3, o: Orbit, out = new Vector3(), zoom = 1): Vector3 {
  tmp.copy(position).sub(target).multiplyScalar(zoom);
  right.crossVectors(UP, tmp).normalize();
  tmp.applyAxisAngle(UP, o.yaw);
  right.applyAxisAngle(UP, o.yaw);
  tmp.applyAxisAngle(right, o.pitch);
  return out.copy(target).add(tmp);
}

export interface CameraDirector extends CameraApi {
  update(dt: number): void;
  dispose(): void;
}

interface Move {
  from: Pose;
  elapsed: number;
  duration: number;
  resolve: () => void;
}

export function createCameraDirector(camera: PerspectiveCamera, dom: HTMLElement, ctx: PoseContext, initial: CameraPreset): CameraDirector {
  let preset = initial;
  let clock = 0;
  let move: Move | null = null;
  let orbitOn = false;
  let orbit: Orbit = { yaw: 0, pitch: 0 };
  // Pinch zoom as a multiplier of the distance to the target, 1 is the shot as framed.
  let zoom = 1;
  // Set by a double tap: the view eases back to the shot even while orbiting is on.
  let homing = false;
  // RS-14: no handheld drift and no long moves for a visitor who asked for less motion.
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Handheld drift: slow sums of sines in metres, faded in and out so a cut to a close shot does not jump.
  let handheldOn = false;
  let handheld = 0;
  const shake = new Vector3();
  const aim = new Vector3();

  const poseOf = (p: CameraPreset) => presetPose(p, { ...ctx, time: clock });
  const current: Pose = poseOf(initial);
  const dest: Pose = poseOf(initial);

  function apply(pose: Pose) {
    applyOrbit(pose.position, pose.target, orbit, camera.position, zoom);
    if (handheld > 0.001) {
      camera.position.add(shake.set(Math.sin(clock * 1.3) * 0.007 + Math.sin(clock * 2.9) * 0.003, Math.sin(clock * 1.7 + 1) * 0.006, Math.sin(clock * 1.1 + 2) * 0.006).multiplyScalar(handheld));
      aim.copy(pose.target).add(shake.set(Math.sin(clock * 0.9 + 3) * 0.006, Math.sin(clock * 1.9) * 0.004, 0).multiplyScalar(handheld));
      camera.lookAt(aim);
    } else {
      camera.lookAt(pose.target);
    }
    if (Math.abs(camera.fov - pose.fov) > 0.01) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  }
  apply(current);

  // A finger always moves the camera (RS-7). A mouse only does while the lesson is paused, as before.
  const gestures = createGestureTracker({
    accepts: (kind) => kind === 'touch' || kind === 'pen' || orbitOn,
    orbit: (dx, dy) => {
      homing = false;
      orbit = clampOrbit({ yaw: orbit.yaw - dx * ORBIT_PER_PX.yaw, pitch: orbit.pitch + dy * ORBIT_PER_PX.pitch });
    },
    zoom: (z) => {
      homing = false;
      zoom = clampZoom(z);
    },
    currentZoom: () => zoom,
    reset: () => { homing = true; },
  });
  const sample = (type: 'down' | 'move' | 'up' | 'cancel') => (e: PointerEvent) => {
    if (type === 'down' && e.button !== 0) return;
    gestures.feed({ type, id: e.pointerId, kind: e.pointerType || 'mouse', x: e.clientX, y: e.clientY, t: e.timeStamp });
  };
  const onDown = sample('down');
  const onMove = sample('move');
  const onUp = sample('up');
  const onCancel = sample('cancel');
  // The page must not scroll or zoom under a finger that is moving the camera.
  dom.style.touchAction = 'none';
  dom.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);

  return {
    get preset() { return preset; },
    go(next, opts) {
      move?.resolve();
      preset = next;
      orbit = { yaw: 0, pitch: 0 };
      zoom = 1;
      const duration = reduceMotion ? 0.12 : (opts?.durationMs ?? 1300) / 1000;
      const from: Pose = { position: current.position.clone(), target: current.target.clone(), fov: current.fov };
      return new Promise<void>((resolve) => {
        move = { from, elapsed: 0, duration: Math.max(duration, 0.001), resolve };
      });
    },
    setHandheld(on) {
      handheldOn = on && !reduceMotion;
    },
    setOrbit(enabled) {
      orbitOn = enabled;
    },
    update(dt) {
      // Recomputed each frame so teacher_close keeps up with a walking teacher.
      clock += dt;
      const live = poseOf(preset);
      dest.position.copy(live.position);
      dest.target.copy(live.target);
      dest.fov = live.fov;
      if (move) {
        move.elapsed += dt;
        const k = easeInOutCubic(Math.min(1, move.elapsed / move.duration));
        current.position.lerpVectors(move.from.position, dest.position, k);
        current.target.lerpVectors(move.from.target, dest.target, k);
        current.fov = MathUtils.lerp(move.from.fov, dest.fov, k);
        if (k >= 1) { const m = move; move = null; m.resolve(); }
      } else {
        current.position.copy(dest.position);
        current.target.copy(dest.target);
        current.fov = dest.fov;
      }
      handheld += ((handheldOn ? 1 : 0) - handheld) * (1 - Math.exp(-2 * dt));
      // Orbit eases back to centre when it is switched off, so playback always starts from the preset.
      if ((!orbitOn || homing) && !gestures.active() && (orbit.yaw !== 0 || orbit.pitch !== 0 || zoom !== 1)) {
        const f = 1 - Math.exp(-6 * dt);
        orbit = { yaw: orbit.yaw * (1 - f), pitch: orbit.pitch * (1 - f) };
        zoom += (1 - zoom) * f;
        if (Math.abs(orbit.yaw) < 1e-4 && Math.abs(orbit.pitch) < 1e-4) orbit = { yaw: 0, pitch: 0 };
        if (Math.abs(zoom - 1) < 1e-3) zoom = 1;
        if (orbit.yaw === 0 && orbit.pitch === 0 && zoom === 1) homing = false;
      }
      apply(current);
    },
    dispose() {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      move?.resolve();
    },
  };
}

export interface ObjectFrame {
  /** Share of the object's bounding box that is inside the camera frustum, 0 to 1. */
  inFrame: number;
  /** She stands between the lens and the middle of the object, with her body covering it on screen. */
  occluded: boolean;
}

// Her body as a box around her feet, for the occlusion test only.
const BODY = { half: 0.3, height: 1.75 };
const SAMPLES = 6;
const p = new Vector3();

/** Reusable check for headless runs and tests: is the object on screen, and does the teacher hide its centre. */
export function objectFrame(camera: PerspectiveCamera, box: Box3, teacher: Vector3): ObjectFrame {
  camera.updateMatrixWorld();
  let inside = 0;
  for (let i = 0; i < SAMPLES; i++) {
    for (let j = 0; j < SAMPLES; j++) {
      for (let k = 0; k < SAMPLES; k++) {
        p.set(
          MathUtils.lerp(box.min.x, box.max.x, i / (SAMPLES - 1)),
          MathUtils.lerp(box.min.y, box.max.y, j / (SAMPLES - 1)),
          MathUtils.lerp(box.min.z, box.max.z, k / (SAMPLES - 1)),
        ).project(camera);
        if (Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z >= -1 && p.z <= 1) inside++;
      }
    }
  }
  const centre = box.getCenter(new Vector3());
  const distance = centre.distanceTo(camera.position);
  const mid = centre.clone().project(camera);
  const body = new Box3(
    new Vector3(teacher.x - BODY.half, teacher.y, teacher.z - BODY.half),
    new Vector3(teacher.x + BODY.half, teacher.y + BODY.height, teacher.z + BODY.half),
  );
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const x of [body.min.x, body.max.x]) {
    for (const y of [body.min.y, body.max.y]) {
      for (const z of [body.min.z, body.max.z]) {
        p.set(x, y, z).project(camera);
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  const nearer = teacher.distanceTo(camera.position) < distance;
  const covers = mid.z <= 1 && mid.x >= minX && mid.x <= maxX && mid.y >= minY && mid.y <= maxY;
  return { inFrame: inside / SAMPLES ** 3, occluded: nearer && covers };
}
