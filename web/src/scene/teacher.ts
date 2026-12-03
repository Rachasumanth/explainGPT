import { AnimationAction, AnimationClip, AnimationMixer, LoopRepeat, Object3D, SkinnedMesh } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BodyClipMeta, LoadedBodyClip, StageSpot, TeacherHandle } from './api';
import { applyStartPose, loadStartPose } from './start-pose';

export interface TeacherRuntime extends TeacherHandle {
  update(dt: number): void;
}

/** Packs the first lesson needs at once. Every other pack is fetched when a clip from it is asked for. */
export const EAGER_PACKS = ['core', 'lesson_gestures', 'lesson_walk'] as const;

export async function loadTeacher(loader: GLTFLoader, modelsUrl: string, animUrl: string, spot: StageSpot): Promise<TeacherRuntime> {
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
  function loadManifest(): Promise<boolean> {
    manifestPromise ??= (async () => {
      try {
        const res = await fetch(`${animUrl}/body_manifest.json`);
        if (!res.ok) throw new Error(String(res.status));
        for (const m of (await res.json()) as BodyClipMeta[]) {
          library.push(m);
          byName.set(m.name, m);
        }
        return true;
      } catch {
        // Recorded in `failed`, the teacher plays on with the clips that did load.
        failed.push('body_manifest.json');
        return false;
      }
    })();
    return manifestPromise;
  }

  // One request per pack, shared by everyone who asks for a clip in it. A failed pack is not retried.
  const packs = new Map<string, Promise<boolean>>();
  function loadPack(file: string): Promise<boolean> {
    let p = packs.get(file);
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
          return true;
        } catch {
          // Recorded in `failed`, the pack is skipped.
          failed.push(file);
          return false;
        }
      })();
      packs.set(file, p);
    }
    return p;
  }

  async function loadEager(): Promise<void> {
    if (!(await loadManifest())) return;
    const file = (id: string) => library.find((m) => m.pack === id)?.file;
    // The core pack alone makes the teacher move, so it goes first and alone.
    const core = file('core');
    if (core) await loadPack(core);
    await Promise.all(EAGER_PACKS.slice(1).map((id) => file(id)).filter((f): f is string => !!f).map(loadPack));
  }

  // Starts after the first frames so the room appears before the clips compete for the connection.
  const clipsReady = new Promise<void>((resolve) => setTimeout(() => { void loadEager().then(resolve, resolve); }, 300));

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
