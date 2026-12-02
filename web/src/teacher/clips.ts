import { AnimationClip, type Object3D } from 'three';
import { z } from 'zod';
import type { FaceClip, FaceRuntime } from './face';

/** Names of the bones from `rootBone` down, the part of the body a gesture may take over while the legs keep walking. */
export function upperBodyBones(root: Object3D, rootBone = 'spine_02'): Set<string> {
  const names = new Set<string>();
  const start = root.getObjectByName(rootBone);
  start?.traverse((o) => names.add(o.name));
  return names;
}

function trackNode(trackName: string): string {
  // Track names are `<node>.<property>`. Node names here never contain dots.
  return trackName.slice(0, trackName.indexOf('.'));
}

export interface SplitClip {
  upper: AnimationClip;
  lower: AnimationClip;
}

/**
 * Split a body clip so a gesture can play on the upper body while a walk plays on the legs.
 * three.js has no bone masks, so each clip is cut into two clips with disjoint tracks.
 */
export function splitClip(clip: AnimationClip, upper: ReadonlySet<string>): SplitClip {
  const up = clip.tracks.filter((t) => upper.has(trackNode(t.name)));
  const low = clip.tracks.filter((t) => !upper.has(trackNode(t.name)));
  return {
    upper: new AnimationClip(`${clip.name}:upper`, clip.duration, up.map((t) => t.clone())),
    lower: new AnimationClip(`${clip.name}:lower`, clip.duration, low.map((t) => t.clone())),
  };
}

const TrackSchema = z.object({ times: z.array(z.number()), values: z.array(z.number()) });
const FaceClipSchema = z.object({
  name: z.string(),
  duration: z.number().positive(),
  loop: z.boolean(),
  additive: z.boolean(),
  tracks: z.record(z.string(), TrackSchema),
});
const BaseFileSchema = z.object({ clips: z.array(FaceClipSchema) });

const RuntimeSchema = z.object({
  blink: z.object({ intervalSeconds: z.tuple([z.number(), z.number()]), durationSeconds: z.number(), doubleBlinkChance: z.number(), channels: z.array(z.string()) }),
  saccade: z.object({
    intervalSeconds: z.tuple([z.number(), z.number()]),
    amplitudeDegrees: z.tuple([z.number(), z.number()]),
    durationSeconds: z.number(),
    returnBias: z.number(),
  }),
  lookAt: z.object({
    maxDegrees: z.object({ yaw: z.number(), up: z.number(), down: z.number() }),
    channels: z.object({ yawLeft: z.array(z.string()), yawRight: z.array(z.string()), up: z.array(z.string()), down: z.array(z.string()) }),
  }),
  browFlash: z.object({ durationSeconds: z.number() }),
  lipSyncChannels: z.array(z.string()),
  lipSyncAttenuation: z.number(),
});

const LibraryClipSchema = z.object({
  name: z.string(),
  emotion: z.string(),
  teacherEmotion: z.string(),
  kind: z.string(),
  phase: z.string(),
  description: z.string(),
  keywords: z.string(),
  duration: z.number().positive(),
  apex: z.number().min(0),
  loop: z.boolean(),
  pack: z.string(),
});

const FaceManifestSchema = z.object({
  expressions: z.array(z.string()),
  base: z.object({
    file: z.string(),
    clips: z.array(z.object({ name: z.string(), expression: z.string(), duration: z.number(), loop: z.boolean(), additive: z.boolean() })),
  }),
  packs: z.array(z.object({ id: z.string(), file: z.string(), core: z.boolean(), bytes: z.number(), clips: z.number(), teacherEmotions: z.array(z.string()) })),
  clips: z.array(LibraryClipSchema),
  runtime: RuntimeSchema,
});

/** What the controller needs to pick an expression: `expression` is the teacher emotion the clip plays for. */
export interface FaceExpressionMeta {
  name: string;
  expression: string;
  /** The finer label of the source library (`smile`, `worry`, `pain`), absent on the base clips. */
  emotion?: string;
  phase?: string;
  description?: string;
  keywords?: string;
}

export interface FaceLibrary {
  runtime: FaceRuntime;
  clips: Map<string, FaceClip>;
  /**
   * Expression clips that can be played now, with the teacher emotion each one belongs to. The array grows as packs
   * arrive, so read it again at each pick instead of holding a copy.
   */
  expressions: FaceExpressionMeta[];
  /** Every expression clip in the manifest, loaded or not. */
  catalog: FaceExpressionMeta[];
  /** Load the packs that hold clips for a teacher emotion. Never rejects, a failed pack costs only its clips. */
  ensure(teacherEmotion: string): Promise<void>;
  /** Resolves when every pack has been tried. The library starts this itself after the core pack. */
  readonly settled: Promise<void>;
}

export type JsonFetcher = (url: string) => Promise<unknown>;
export type BinaryFetcher = (url: string) => Promise<ArrayBuffer>;

const defaultFetch: JsonFetcher = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
};

const defaultBinary: BinaryFetcher = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.arrayBuffer();
};

const GLB_MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;
const FLOAT = 5126;
const USHORT = 5123;

const GltfSchema = z.object({
  accessors: z.array(z.object({ bufferView: z.number(), byteOffset: z.number().optional(), componentType: z.number(), count: z.number(), normalized: z.boolean().optional() })),
  bufferViews: z.array(z.object({ byteOffset: z.number().optional(), byteLength: z.number() })),
  meshes: z.array(z.object({ extras: z.object({ targetNames: z.array(z.string()) }) })).min(1),
  animations: z.array(z.object({ name: z.string(), samplers: z.array(z.object({ input: z.number(), output: z.number() })).min(1) })),
});

export interface PackClip {
  name: string;
  duration: number;
  tracks: FaceClip['tracks'];
}

// Channels that stay at zero for the whole clip are left out, so a clip carries only the shapes it uses.
const SILENT = 0.002;

/** Reads a face pack: a glTF binary whose animations drive the morph weights of one node. */
export function parseFacePack(buffer: ArrayBuffer): PackClip[] {
  const view = new DataView(buffer);
  if (buffer.byteLength < 20 || view.getUint32(0, true) !== GLB_MAGIC) throw new Error('not a glb file');
  let json: unknown;
  let binStart = -1;
  for (let at = 12; at + 8 <= buffer.byteLength; ) {
    const len = view.getUint32(at, true);
    const type = view.getUint32(at + 4, true);
    if (type === CHUNK_JSON) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, at + 8, len)));
    else if (type === CHUNK_BIN) binStart = at + 8;
    at += 8 + len;
  }
  if (!json || binStart < 0) throw new Error('glb has no json or binary chunk');
  const gltf = GltfSchema.parse(json);
  const targets = gltf.meshes[0]!.extras.targetNames;
  const read = (index: number): Float32Array => {
    const acc = gltf.accessors[index];
    const bv = acc && gltf.bufferViews[acc.bufferView];
    if (!acc || !bv) throw new Error(`accessor ${index} is missing`);
    const start = binStart + (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    const out = new Float32Array(acc.count);
    if (acc.componentType === FLOAT) for (let i = 0; i < acc.count; i++) out[i] = view.getFloat32(start + i * 4, true);
    else if (acc.componentType === USHORT && acc.normalized) for (let i = 0; i < acc.count; i++) out[i] = view.getUint16(start + i * 2, true) / 65535;
    else throw new Error(`accessor ${index}: unsupported component type ${acc.componentType}`);
    return out;
  };
  return gltf.animations.map((anim) => {
    const sampler = anim.samplers[0]!;
    const times = Array.from(read(sampler.input));
    const values = read(sampler.output);
    if (values.length !== times.length * targets.length) throw new Error(`${anim.name}: ${values.length} weights for ${times.length} keys of ${targets.length} shapes`);
    const tracks: FaceClip['tracks'] = {};
    targets.forEach((name, j) => {
      const column = times.map((_, i) => values[i * targets.length + j]!);
      if (Math.max(...column) > SILENT) tracks[name] = { times, values: column };
    });
    return { name: anim.name, duration: times[times.length - 1] ?? 0, tracks };
  });
}

export async function loadFaceLibrary(
  animUrl: string,
  fetchJson: JsonFetcher = defaultFetch,
  fetchBinary: BinaryFetcher = defaultBinary,
): Promise<FaceLibrary> {
  const manifest = FaceManifestSchema.parse(await fetchJson(`${animUrl}/face_manifest.json`));
  const clips = new Map<string, FaceClip>();
  const expressions: FaceExpressionMeta[] = [];
  const catalog: FaceExpressionMeta[] = manifest.clips.map((c) => ({ name: c.name, expression: c.teacherEmotion, emotion: c.emotion, phase: c.phase, description: c.description, keywords: c.keywords }));
  const libraryInfo = new Map(manifest.clips.map((c) => [c.name, c]));

  // The base file is one small request with the blink, the brow flashes and a fallback expression set.
  // A missing base file costs the fallback, not the face.
  try {
    const base = BaseFileSchema.parse(await fetchJson(`${animUrl}/${manifest.base.file}`));
    const meta = new Map(manifest.base.clips.map((c) => [c.name, c]));
    for (const clip of base.clips) {
      clips.set(clip.name, clip);
      const m = meta.get(clip.name);
      if (m && !clip.additive) expressions.push({ name: clip.name, expression: m.expression });
    }
  } catch {
    /* skipped */
  }

  const loading = new Map<string, Promise<void>>();
  const loadPack = (file: string): Promise<void> => {
    let p = loading.get(file);
    if (!p) {
      p = (async () => {
        try {
          const loaded = parseFacePack(await fetchBinary(`${animUrl}/${file}`));
          const added = new Set<string>();
          for (const c of loaded) {
            const info = libraryInfo.get(c.name);
            if (!info || clips.has(c.name)) continue;
            clips.set(c.name, { name: c.name, duration: info.duration, loop: info.loop, additive: false, apex: info.apex, tracks: c.tracks });
            added.add(info.teacherEmotion);
            expressions.push({ name: c.name, expression: info.teacherEmotion, emotion: info.emotion, phase: info.phase, description: info.description, keywords: info.keywords });
          }
          // The base expressions are a fallback. Once the library can play an emotion they stop being picked.
          for (let i = expressions.length - 1; i >= 0; i--) {
            const e = expressions[i]!;
            if (added.has(e.expression) && !libraryInfo.has(e.name)) expressions.splice(i, 1);
          }
        } catch {
          /* skipped */
        }
      })();
      loading.set(file, p);
    }
    return p;
  };

  const core = manifest.packs.filter((p) => p.core);
  await Promise.all(core.map((p) => loadPack(p.file)));
  const rest = manifest.packs.filter((p) => !p.core);
  // The others come one after the other in the background, so a lesson never waits for them and the network is not flooded.
  const settled = (async () => {
    for (const p of rest) await loadPack(p.file);
  })();

  return {
    runtime: manifest.runtime,
    clips,
    expressions,
    catalog,
    settled,
    async ensure(teacherEmotion) {
      await Promise.all(manifest.packs.filter((p) => p.teacherEmotions.includes(teacherEmotion)).map((p) => loadPack(p.file)));
    },
  };
}
