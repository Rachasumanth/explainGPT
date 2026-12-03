import { AnimationAction, AnimationClip, AnimationMixer, LoopRepeat, Object3D, SkinnedMesh } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BodyClipMeta, LoadedBodyClip, StageSpot, TeacherHandle } from './api';
import { applyStartPose, loadStartPose } from './start-pose';

export interface TeacherRuntime extends TeacherHandle {
  update(dt: number): void;
}

// A failed manifest or pack is asked for again after this long, so a dropped connection costs a few seconds of gestures and
// not the rest of the visit. Asking on every request would hammer a server that is down.
export const CLIP_RETRY_MS = 8000;
// Waits before the eager packs are tried again after a failed first load. Each is longer than CLIP_RETRY_MS, so the retry is allowed.
const EAGER_RETRY_DELAYS_MS = [CLIP_RETRY_MS + 500, 3 * CLIP_RETRY_MS];

/** Packs the first lesson needs at once. Every other pack is fetched when a clip from it is asked for. */
export const EAGER_PACKS = ['core', 'lesson_gestures', 'lesson_walk'] as const;

export async function loadTeacher(loader: GLTFLoader, modelsUrl: string, animUrl: string, spot: StageSpot, now: () => number = () => Date.now()): Promise<TeacherRuntime> {
  // The pose file is a few KB and loads next to the model, so the character is never shown in the model's own A-pose.
  const [gltf, startPose] = await Promise.all([loader.loadAsync(`${modelsUrl}/teacher/teacher.glb`), loadStartPose(`${animUrl}/start_pose.json`)]);
  const root: Object3D = gltf.scene;
  root.name = 'teacher';
  if (startPose) applyStartPose(root, startPose);
  root.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) {
      const m = o as SkinnedMesh;
      // Bounding spheres are computed from the bind pose, so arms raised by a clip would get culled.
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  const clips = new Map<string, LoadedBodyClip>();
  const failed: string[] = startPose ? [] : ['start_pose.json'];
  const library: BodyClipMeta[] = [];
  const byName = new Map<string, BodyClipMeta>();
  const mixer = new AnimationMixer(root);
  let idle: AnimationAction | null = null;
  let released = false;

  const place = (s: StageSpot) => {
    root.position.copy(s.position);
    root.rotation.set(0, s.yaw, 0);
  };
  place(spot);

  let manifestPromise: Promise<boolean> | null = null;
  let manifestFailedAt = -Infinity;
  const noteFailure = (file: string) => {
    if (!failed.includes(file)) failed.push(file);
  };
  function loadManifest(): Promise<boolean> {
    if (manifestPromise && manifestFailedAt > -Infinity && now() - manifestFailedAt >= CLIP_RETRY_MS) manifestPromise = null;
    manifestPromise ??= (async () => {
      try {
        const res = await fetch(`${animUrl}/body_manifest.json`);
        if (!res.ok) throw new Error(String(res.status));
        const rows = (await res.json()) as BodyClipMeta[];
        // The library is only filled by a whole manifest, so a retry never doubles the entries.
        for (const m of rows) {
          library.push(m);
          byName.set(m.name, m);
        }
        manifestFailedAt = -Infinity;
        const at = failed.indexOf('body_manifest.json');
        if (at >= 0) failed.splice(at, 1);
        return true;
      } catch {
        // Recorded in `failed`, the teacher plays on with the clips that did load. Asked for again after CLIP_RETRY_MS.
        noteFailure('body_manifest.json');
        manifestFailedAt = now();
        return false;
      }
    })();
    return manifestPromise;
  }

  // One request per pack, shared by everyone who asks for a clip in it. A failed pack is asked for again after CLIP_RETRY_MS.
  const packs = new Map<string, Promise<boolean>>();
  const packFailedAt = new Map<string, number>();
  function loadPack(file: string): Promise<boolean> {
    let p = packs.get(file);
    const failedAt = packFailedAt.get(file);
    if (p && failedAt !== undefined && now() - failedAt >= CLIP_RETRY_MS) {
      packs.delete(file);
      p = undefined;
    }
    if (!p) {
      p = (async () => {
        try {
          const g = await loader.loadAsync(`${animUrl}/${file}`);
          for (const clip of g.animations) {
            const meta = byName.get(clip.name);
            if (meta) clips.set(meta.name, { meta, clip });
          }
          if (!idle && !released) {
            const base = clips.get('idle_relaxed');
            if (base) {
              idle = mixer.clipAction(base.clip);
              idle.setLoop(LoopRepeat, Infinity).play();
            }
          }
          packFailedAt.delete(file);
          const at = failed.indexOf(file);
          if (at >= 0) failed.splice(at, 1);
          return true;
        } catch {
          // Recorded in `failed`, the pack is skipped until it is asked for again after CLIP_RETRY_MS.
          noteFailure(file);
          packFailedAt.set(file, now());
          return false;
        }
      })();
      packs.set(file, p);
    }
    return p;
  }

  /** True when the manifest and every eager pack are in. */
  async function loadEager(): Promise<boolean> {
    if (!(await loadManifest())) return false;
    const file = (id: string) => library.find((m) => m.pack === id)?.file;
    // The core pack alone makes the teacher move, so it goes first and alone.
    const core = file('core');
    let ok = core ? await loadPack(core) : true;
    const rest = await Promise.all(EAGER_PACKS.slice(1).map((id) => file(id)).filter((f): f is string => !!f).map(loadPack));
    ok = ok && rest.every(Boolean);
    return ok;
  }

  // Starts after the first frames so the room appears before the clips compete for the connection. `clipsReady` is the first
  // try only. The lesson gestures come from the eager packs, so a failed first load is tried again a little later instead of
  // leaving her without gestures for the whole visit.
  const clipsReady = new Promise<void>((resolve) => {
    setTimeout(() => {
      void loadEager().then(
        (ok) => {
          resolve();
          if (!ok) void retryEager();
        },
        // `loadEager` reports failures through its result and does not reject. This is only a guard for `clipsReady`.
        () => resolve(),
      );
    }, 300);
  });
  async function retryEager() {
    for (const delay of EAGER_RETRY_DELAYS_MS) {
      await new Promise<void>((r) => setTimeout(r, delay));
      try {
        if (await loadEager()) return;
      } catch (e) {
        console.warn('clip packs could not be loaded:', e instanceof Error ? e.name : 'error');
        return;
      }
    }
  }

  return {
    root,
    clips,
    clipsReady,
    failedClips: failed,
    library,
    async ensureClip(name) {
      const have = clips.get(name);
      if (have) return have;
      if (!(await loadManifest())) return undefined;
      const meta = byName.get(name);
      if (!meta || !(await loadPack(meta.file))) return undefined;
      return clips.get(name);
    },
    place,
    releaseDefaultIdle() {
      released = true;
      idle?.stop();
      idle = null;
    },
    update(dt) {
      if (!released) mixer.update(dt);
    },
  };
}

export type { AnimationClip };
