import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { startPose, startPoseSchema } from '../anim/start-pose.mjs';
import { readSkeleton, sampleAnimation, worldPose } from '../anim/skeleton.mjs';
import { createIO } from '../lib/gltf-io.mjs';
import { animOut, modelsOut } from '../lib/paths.mjs';

const posePath = join(animOut, 'start_pose.json');
const manifestPath = join(animOut, 'body_manifest.json');
const teacherGlb = join(modelsOut, 'teacher', 'teacher.glb');

describe('startPose', () => {
  it('takes the first frame of every track and rounds to 5 decimals', () => {
    const clip = { rot: new Map([['head', new Float32Array([0.123456789, 0, 0, 0.9, 1, 1, 1, 1])]]), pos: new Float32Array([0.1234567, 1, 2, 9, 9, 9]) };
    expect(startPose(clip, 'idle')).toEqual({ source: 'idle frame 0', bones: { head: [0.12346, 0, 0, 0.9] }, pelvis: [0.12346, 1, 2] });
  });
});

describe.skipIf(!existsSync(posePath) || !existsSync(manifestPath) || !existsSync(teacherGlb))('shipped start_pose.json', () => {
  const io = createIO();
  const pose = () => startPoseSchema.parse(JSON.parse(readFileSync(posePath, 'utf8')));
  const idle = async () => {
    const entry = JSON.parse(readFileSync(manifestPath, 'utf8')).find((c) => c.name === 'idle_relaxed');
    return (await io.read(join(animOut, entry.file))).getRoot().listAnimations().find((a) => a.getName() === 'idle_relaxed');
  };

  it('matches frame 0 of idle_relaxed in the core pack, so the first clip frame does not pop', async () => {
    const frame0 = sampleAnimation(await idle(), 0);
    for (const [bone, q] of Object.entries(pose().bones)) {
      const expected = frame0.get(bone)?.q;
      if (!expected) continue;
      const a = new THREE.Quaternion(...q);
      // q and -q are the same rotation.
      expect(1 - Math.abs(a.dot(expected)), bone).toBeLessThan(1e-4);
    }
  });

  it('hangs the upper arms within 20 degrees of straight down on the teacher skeleton', async () => {
    const skel = readSkeleton(await io.read(teacherGlb));
    const p = pose();
    const locals = new Map(Object.entries(p.bones).map(([bone, q]) => [bone, { q: new THREE.Quaternion(...q) }]));
    locals.set('pelvis', { ...locals.get('pelvis'), t: new THREE.Vector3(...p.pelvis) });
    const w = worldPose(skel, locals);
    const rest = worldPose(skel);
    const angle = (poses, side) => poses.get(`lowerarm_${side}`).p.clone().sub(poses.get(`upperarm_${side}`).p).normalize().angleTo(new THREE.Vector3(0, -1, 0)) * (180 / Math.PI);
    for (const side of ['l', 'r']) {
      expect(angle(rest, side)).toBeGreaterThan(30);
      expect(angle(w, side)).toBeLessThan(20);
    }
  });
});
