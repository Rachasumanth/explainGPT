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

const FaceManifestSchema = z.object({
  expressions: z.array(z.string()),
  clips: z.array(z.object({ name: z.string(), expression: z.string(), file: z.string(), duration: z.number(), loop: z.boolean(), additive: z.boolean() })),
  runtime: z.object({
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
  }),
});

export interface FaceLibrary {
  runtime: FaceRuntime;
  clips: Map<string, FaceClip>;
  /** Expression clips (non additive) with the emotion they belong to. */
  expressions: Array<{ name: string; expression: string }>;
}

export type JsonFetcher = (url: string) => Promise<unknown>;

const defaultFetch: JsonFetcher = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
};

export async function loadFaceLibrary(animUrl: string, fetchJson: JsonFetcher = defaultFetch): Promise<FaceLibrary> {
  const manifest = FaceManifestSchema.parse(await fetchJson(`${animUrl}/face_manifest.json`));
  const clips = new Map<string, FaceClip>();
  // A missing clip file should cost one expression, not the whole face.
  await Promise.all(
    manifest.clips.map(async (m) => {
      try {
        clips.set(m.name, FaceClipSchema.parse(await fetchJson(`${animUrl}/${m.file}`)));
      } catch {
        /* skipped */
      }
    }),
  );
  return {
    runtime: manifest.runtime,
    clips,
    expressions: manifest.clips.filter((c) => !c.additive && clips.has(c.name)).map((c) => ({ name: c.name, expression: c.expression })),
  };
}
