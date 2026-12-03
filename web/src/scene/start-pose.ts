import { Object3D } from 'three';
import { z } from 'zod';

// anim/start_pose.json: frame 0 of idle_relaxed, written by tools/retarget-anim.mjs. It is applied as soon as the character is parsed,
// because the model rests in an A-pose (upper arms about 40 degrees from straight down) and the idle clip arrives with the core pack.
const quat = z.tuple([z.number(), z.number(), z.number(), z.number()]);
export const startPoseSchema = z.object({
  source: z.string(),
  bones: z.record(z.string(), quat),
  pelvis: z.tuple([z.number(), z.number(), z.number()]),
}).strict();
export type StartPose = z.infer<typeof startPoseSchema>;

export async function loadStartPose(url: string, fetchImpl: typeof fetch = fetch): Promise<StartPose | null> {
  try {
    const res = await fetchImpl(url);
    if (!res.ok) return null;
    const parsed = startPoseSchema.safeParse(await res.json());
    return parsed.success ? parsed.data : null;
  } catch {
    // The caller keeps the model's own pose and lists the file in `failedClips` (TA-23).
    return null;
  }
}

/** Sets each named bone's local rotation and the pelvis position. Bones the model does not have are skipped. Returns how many were set. */
export function applyStartPose(root: Object3D, pose: StartPose): number {
  let set = 0;
  for (const [name, q] of Object.entries(pose.bones)) {
    const bone = root.getObjectByName(name);
    if (!bone) continue;
    bone.quaternion.set(q[0], q[1], q[2], q[3]).normalize();
    set++;
  }
  root.getObjectByName('pelvis')?.position.set(pose.pelvis[0], pose.pelvis[1], pose.pelvis[2]);
  root.updateMatrixWorld(true);
  return set;
}
