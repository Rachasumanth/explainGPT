import { AnimationAction, AnimationClip, AnimationMixer, LoopRepeat, Object3D, SkinnedMesh } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BodyClipMeta, LoadedBodyClip, StageSpot, TeacherHandle } from './api';

export interface TeacherRuntime extends TeacherHandle {
  update(dt: number): void;
}

export async function loadTeacher(loader: GLTFLoader, modelsUrl: string, animUrl: string, spot: StageSpot): Promise<TeacherRuntime> {
  const gltf = await loader.loadAsync(`${modelsUrl}/teacher/teacher.glb`);
  const root: Object3D = gltf.scene;
  root.name = 'teacher';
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
  const failed: string[] = [];
  const mixer = new AnimationMixer(root);
  let idle: AnimationAction | null = null;
  let released = false;

  const place = (s: StageSpot) => {
    root.position.copy(s.position);
    root.rotation.set(0, s.yaw, 0);
  };
  place(spot);

  async function loadClip(meta: BodyClipMeta): Promise<void> {
    try {
      const g = await loader.loadAsync(`${animUrl}/${meta.file}`);
      const clip = g.animations[0];
      if (!clip) throw new Error('no animation in file');
      clip.name = meta.name;
      clips.set(meta.name, { meta, clip });
      if (!idle && !released && meta.name === 'idle_relaxed') {
        idle = mixer.clipAction(clip);
        idle.setLoop(LoopRepeat, Infinity).play();
      }
    } catch {
      failed.push(meta.name);
    }
  }

  async function loadAll(): Promise<void> {
    let manifest: BodyClipMeta[];
    try {
      const res = await fetch(`${animUrl}/body_manifest.json`);
      if (!res.ok) throw new Error(String(res.status));
      manifest = (await res.json()) as BodyClipMeta[];
    } catch {
      failed.push('body_manifest.json');
      return;
    }
    // idle_relaxed first so the character is alive as soon as possible, then the rest of the idles, then everything else.
    const rank = (m: BodyClipMeta) => (m.name === 'idle_relaxed' ? 0 : m.intent === 'idle' ? 1 : 2);
    const queue = [...manifest].sort((a, b) => rank(a) - rank(b));
    const worker = async () => {
      for (let m = queue.shift(); m; m = queue.shift()) await loadClip(m);
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  // Starts after the first frames so the room appears before 5 MB of clips compete for the connection.
  const clipsReady = new Promise<void>((resolve) => setTimeout(() => { void loadAll().then(resolve, resolve); }, 300));

  return {
    root,
    clips,
    clipsReady,
    failedClips: failed,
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
