import { z } from 'zod';

const round = (v) => Math.round(v * 1e5) / 1e5;

// The first frame of a built clip as a pose: local rotation per bone and the pelvis position. The web app puts the teacher in this
// pose as soon as teacher.glb is parsed, so the character never shows the rest pose (the A-pose of the model) while the clip packs load.
export function startPose(clip, name) {
  const bones = {};
  for (const [bone, arr] of clip.rot) bones[bone] = Array.from(arr.slice(0, 4), round);
  return { source: `${name} frame 0`, bones, pelvis: Array.from(clip.pos.slice(0, 3), round) };
}

export const startPoseSchema = z.object({
  source: z.string(),
  bones: z.record(z.string(), z.tuple([z.number(), z.number(), z.number(), z.number()])),
  pelvis: z.tuple([z.number(), z.number(), z.number()]),
}).strict();
