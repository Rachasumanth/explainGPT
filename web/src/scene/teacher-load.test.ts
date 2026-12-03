import { AnimationClip, Object3D, Vector3, VectorKeyframeTrack } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CLIP_RETRY_MS, loadTeacher } from './teacher';

const meta = (name: string, pack: string, file: string) => ({ name, pack, file, intent: 'idle', duration: 1, strokeTime: 0, loop: true, source: 't', license: 't' });
const MANIFEST = [meta('idle_relaxed', 'core', 'pack_core.glb'), meta('open_arms', 'lesson_gestures', 'pack_lesson_gestures.glb'), meta('wave', 'greeting', 'pack_greeting.glb')];

function setup(opts: { manifestFails?: number; packFails?: Record<string, number> } = {}) {
  const loads: string[] = [];
  const fails = { ...opts.packFails };
  let manifestFails = opts.manifestFails ?? 0;
  let manifestCalls = 0;
  const loader = {
    async loadAsync(url: string) {
      loads.push(url);
      if (url.endsWith('teacher.glb')) {
        const scene = new Object3D();
        const node = new Object3D();
        node.name = 'x';
        scene.add(node);
        return { scene, animations: [] };
      }
      const file = url.split('/').pop()!;
      if ((fails[file] ?? 0) > 0) {
        fails[file]!--;
        throw new Error('offline');
      }
      const names = MANIFEST.filter((m) => m.file === file).map((m) => m.name);
      return { scene: new Object3D(), animations: names.map((n) => new AnimationClip(n, 1, [new VectorKeyframeTrack('x.position', [0, 1], [0, 0, 0, 1, 1, 1])])) };
    },
  } as unknown as GLTFLoader;
  vi.stubGlobal('fetch', async (url: string) => {
    if (String(url).endsWith('body_manifest.json')) {
      manifestCalls++;
      if (manifestFails-- > 0) throw new TypeError('offline');
      return new Response(JSON.stringify(MANIFEST));
    }
    return new Response('', { status: 404 });
  });
  return { loader, loads, manifestCalls: () => manifestCalls };
}

const spot = { position: new Vector3(), yaw: 0 } as never;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('clip loading on a bad connection', () => {
  it('tries the clip packs again when the manifest could not be fetched at first', async () => {
    const t = setup({ manifestFails: 1 });
    const teacher = await loadTeacher(t.loader, '/models', '/anim', spot);
    await vi.advanceTimersByTimeAsync(400);
    expect(teacher.clips.size).toBe(0);
    expect(teacher.failedClips).toContain('body_manifest.json');
    await vi.advanceTimersByTimeAsync(CLIP_RETRY_MS + 1000);
    expect(teacher.clips.has('idle_relaxed')).toBe(true);
    expect(teacher.clips.has('open_arms')).toBe(true);
    expect(teacher.failedClips).not.toContain('body_manifest.json');
    // The manifest was read twice and its entries were not added twice.
    expect(t.manifestCalls()).toBe(2);
    expect(teacher.library).toHaveLength(MANIFEST.length);
  });

  it('asks for a pack that failed again, but not before the wait is over', async () => {
    const t = setup({ packFails: { 'pack_greeting.glb': 1 } });
    const teacher = await loadTeacher(t.loader, '/models', '/anim', spot);
    await vi.advanceTimersByTimeAsync(400);
    expect(await teacher.ensureClip?.('wave')).toBeUndefined();
    const tries = t.loads.filter((u) => u.endsWith('pack_greeting.glb')).length;
    expect(await teacher.ensureClip?.('wave')).toBeUndefined();
    expect(t.loads.filter((u) => u.endsWith('pack_greeting.glb'))).toHaveLength(tries);
    await vi.advanceTimersByTimeAsync(CLIP_RETRY_MS + 10);
    expect((await teacher.ensureClip?.('wave'))?.meta.name).toBe('wave');
    expect(teacher.failedClips).not.toContain('pack_greeting.glb');
  });

  it('gives up after a few tries when the server stays down', async () => {
    const t = setup({ manifestFails: 1000 });
    const teacher = await loadTeacher(t.loader, '/models', '/anim', spot);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(teacher.clips.size).toBe(0);
    expect(t.manifestCalls()).toBe(3);
    expect(vi.getTimerCount()).toBe(0);
  });
});
