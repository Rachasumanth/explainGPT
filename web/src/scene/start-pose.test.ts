import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Object3D, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { applyStartPose, loadStartPose, startPoseSchema, type StartPose } from './start-pose';
import { loadTeacher } from './teacher';

const publicDir = join(__dirname, '../../public');
const poseJson = readFileSync(join(publicDir, 'anim/start_pose.json'), 'utf8');
const pose = startPoseSchema.parse(JSON.parse(poseJson));

interface GlbNode { name?: string; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }

// The node tree of teacher.glb as plain Object3Ds. The glb has textures that GLTFLoader cannot decode in node, and the bones are all this test needs.
function teacherFromGlb(): Object3D {
  const buf = readFileSync(join(publicDir, 'models/teacher/teacher.glb'));
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')) as { nodes: GlbNode[]; scenes: Array<{ nodes: number[] }>; scene?: number };
  const build = (i: number): Object3D => {
    const n = json.nodes[i]!;
    const o = new Object3D();
    o.name = n.name ?? '';
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    for (const c of n.children ?? []) o.add(build(c));
    return o;
  };
  const root = new Object3D();
  for (const i of json.scenes[json.scene ?? 0]!.nodes) root.add(build(i));
  root.updateMatrixWorld(true);
  return root;
}

const world = (root: Object3D, name: string) => root.getObjectByName(name)!.getWorldPosition(new Vector3());
/** Angle in degrees between an upper arm (shoulder to elbow) and straight down. */
function armAngle(root: Object3D, side: 'l' | 'r'): number {
  const dir = world(root, `lowerarm_${side}`).sub(world(root, `upperarm_${side}`)).normalize();
  return (dir.angleTo(new Vector3(0, -1, 0)) * 180) / Math.PI;
}

describe('start pose', () => {
  it('starts from a model whose rest pose is an A-pose, so the check below means something', () => {
    const root = teacherFromGlb();
    expect(armAngle(root, 'l')).toBeGreaterThan(30);
    expect(armAngle(root, 'r')).toBeGreaterThan(30);
  });

  it('puts both upper arms close to straight down and the hands below the pelvis', () => {
    const root = teacherFromGlb();
    applyStartPose(root, pose);
    expect(armAngle(root, 'l')).toBeLessThan(15);
    expect(armAngle(root, 'r')).toBeLessThan(15);
    for (const side of ['l', 'r']) expect(world(root, `hand_${side}`).y).toBeLessThan(world(root, 'pelvis').y);
  });

  it('names only bones the model has, so no part of the pose is silently dropped', () => {
    const root = teacherFromGlb();
    expect(applyStartPose(root, pose)).toBe(Object.keys(pose.bones).length);
  });

  it('skips a bone the model does not have', () => {
    const root = new Object3D();
    const bone = new Object3D();
    bone.name = 'pelvis';
    root.add(bone);
    const set = applyStartPose(root, { source: 't', bones: { pelvis: [0, 0, 0, 1], tail_01: [0, 0, 0, 1] }, pelvis: [0, 1, 0] });
    expect(set).toBe(1);
    expect(bone.position.y).toBe(1);
  });

  it('is in place when loadTeacher returns, before any clip pack has loaded', async () => {
    const scene = teacherFromGlb();
    const loader = { loadAsync: async () => ({ scene, animations: [] }) } as unknown as GLTFLoader;
    vi.stubGlobal('fetch', async (url: string) => (String(url).endsWith('start_pose.json') ? new Response(poseJson) : new Response('', { status: 404 })));
    const teacher = await loadTeacher(loader, '/models', '/anim', { position: new Vector3(), yaw: 0.7 } as never);
    expect(teacher.clips.size).toBe(0);
    expect(armAngle(teacher.root, 'l')).toBeLessThan(15);
    expect(armAngle(teacher.root, 'r')).toBeLessThan(15);
    expect(teacher.failedClips).not.toContain('start_pose.json');
  });

  it('leaves the model alone and reports it when the pose file is missing', async () => {
    const scene = teacherFromGlb();
    const loader = { loadAsync: async () => ({ scene, animations: [] }) } as unknown as GLTFLoader;
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
    const teacher = await loadTeacher(loader, '/models', '/anim', { position: new Vector3(), yaw: 0 } as never);
    expect(armAngle(teacher.root, 'l')).toBeGreaterThan(30);
    expect(teacher.failedClips).toContain('start_pose.json');
  });
});

describe('loadStartPose', () => {
  afterEach(() => vi.unstubAllGlobals());
  const reply = (body: string, status = 200) => async () => new Response(body, { status });

  it('accepts the shipped file', async () => {
    expect(await loadStartPose('/anim/start_pose.json', reply(poseJson))).toEqual(pose);
  });

  it('returns null for a failed request, a bad status, invalid JSON and a wrong shape', async () => {
    expect(await loadStartPose('/x', async () => { throw new Error('offline'); })).toBeNull();
    expect(await loadStartPose('/x', reply(poseJson, 404))).toBeNull();
    expect(await loadStartPose('/x', reply('not json'))).toBeNull();
    const bad: StartPose = JSON.parse(poseJson);
    expect(await loadStartPose('/x', reply(JSON.stringify({ ...bad, extra: 1 })))).toBeNull();
    expect(await loadStartPose('/x', reply(JSON.stringify({ ...bad, bones: { head: [0, 0, 1] } })))).toBeNull();
  });
});
