// Camera presets as pure functions of the scene state, plus the eased director that drives the real camera.
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { CameraApi, CameraPreset, SceneAnchors } from './api';

export interface Pose {
  position: Vector3;
  target: Vector3;
  fov: number;
}

export interface PoseContext {
  anchors: SceneAnchors;
  /** Where the teacher stands right now, so close-ups follow her. */
  teacher: Vector3;
}

export const PRESETS: readonly CameraPreset[] = ['wide', 'board', 'table', 'teacher_close', 'student_pov'];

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
export function applyOrbit(position: Vector3, target: Vector3, o: Orbit, out = new Vector3()): Vector3 {
  tmp.copy(position).sub(target);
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
  let move: Move | null = null;
  let orbitOn = false;
  let orbit: Orbit = { yaw: 0, pitch: 0 };
  let dragging: { x: number; y: number; moved: boolean } | null = null;

  const current: Pose = presetPose(initial, ctx);
  const dest: Pose = presetPose(initial, ctx);

  function apply(pose: Pose) {
    applyOrbit(pose.position, pose.target, orbit, camera.position);
    camera.lookAt(pose.target);
    if (Math.abs(camera.fov - pose.fov) > 0.01) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  }
  apply(current);

  const onDown = (e: PointerEvent) => {
    if (!orbitOn || e.button !== 0) return;
    dragging = { x: e.clientX, y: e.clientY, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragging.x;
    const dy = e.clientY - dragging.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) dragging.moved = true;
    dragging.x = e.clientX;
    dragging.y = e.clientY;
    orbit = clampOrbit({ yaw: orbit.yaw - dx * 0.004, pitch: orbit.pitch + dy * 0.003 });
  };
  const onUp = () => { dragging = null; };
  dom.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  return {
    get preset() { return preset; },
    go(next, opts) {
      move?.resolve();
      preset = next;
      orbit = { yaw: 0, pitch: 0 };
      const duration = (opts?.durationMs ?? 1300) / 1000;
      const from: Pose = { position: current.position.clone(), target: current.target.clone(), fov: current.fov };
      return new Promise<void>((resolve) => {
        move = { from, elapsed: 0, duration: Math.max(duration, 0.001), resolve };
      });
    },
    setOrbit(enabled) {
      orbitOn = enabled;
      if (!enabled) dragging = null;
    },
    update(dt) {
      // Recomputed each frame so teacher_close keeps up with a walking teacher.
      const live = presetPose(preset, ctx);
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
      // Orbit eases back to centre when it is switched off, so playback always starts from the preset.
      if (!orbitOn && (orbit.yaw !== 0 || orbit.pitch !== 0)) {
        const f = 1 - Math.exp(-6 * dt);
        orbit = { yaw: orbit.yaw * (1 - f), pitch: orbit.pitch * (1 - f) };
        if (Math.abs(orbit.yaw) < 1e-4 && Math.abs(orbit.pitch) < 1e-4) orbit = { yaw: 0, pitch: 0 };
      }
      apply(current);
    },
    dispose() {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      move?.resolve();
    },
  };
}
