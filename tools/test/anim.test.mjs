import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BETWEEN, SOURCE_MAPS, checkMap, mirrorName } from '../anim/bone-map.mjs';
import { INTENTS, manifestSchema } from '../anim/manifest-schema.mjs';
import { closeLoop, prepareRetarget, simplifyTrack, solveLocals } from '../anim/retarget.mjs';
import { readSkeleton } from '../anim/skeleton.mjs';
import { animOut, modelsOut } from '../lib/paths.mjs';

describe('bone maps', () => {
  it('mirror left and right bone names and leave centre bones alone', () => {
    expect(mirrorName('upperarm_l')).toBe('upperarm_r');
    expect(mirrorName('index_02_r')).toBe('index_02_l');
    expect(mirrorName('spine_03')).toBe('spine_03');
  });

  it('reject a target that is driven twice or does not exist', () => {
    const targets = new Set(['pelvis', 'spine_01']);
    expect(checkMap({ a: 'pelvis', b: 'spine_01' }, targets)).toEqual([]);
    expect(checkMap({ a: 'pelvis', b: 'pelvis' }, targets)[0]).toMatch(/driven by both/);
    expect(checkMap({ a: 'nope' }, targets)[0]).toMatch(/not on the teacher/);
    expect(checkMap({ a: 'pelvis' }, targets, new Set(['x']))[0]).toMatch(/not on the source/);
  });

  it('maps every source arm and leg bone to a distinct teacher bone for both rigs', () => {
    for (const rig of Object.keys(SOURCE_MAPS)) {
      const tgts = Object.values(SOURCE_MAPS[rig]);
      expect(new Set(tgts).size).toBe(tgts.length);
      for (const side of ['l', 'r']) for (const b of ['upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot']) expect(tgts).toContain(`${b}_${side}`);
      for (const [name, a, c] of BETWEEN[rig]) { expect(tgts).not.toContain(name); expect([...tgts, ...BETWEEN[rig].map((x) => x[0])]).toEqual(expect.arrayContaining([a, c])); }
    }
  });
});

// A two-bone chain: source rest has the arm along +X (T pose), the target rest has it tilted down (A pose).
function chain(rotZ) {
  const doc = new Document();
  const scene = doc.createScene('s');
  const root = doc.createNode('root'); const hip = doc.createNode('pelvis').setTranslation([0, 1, 0]);
  const arm = doc.createNode('upperarm_l').setTranslation([0.1, 0.4, 0]).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rotZ).toArray());
  scene.addChild(root); root.addChild(hip); hip.addChild(arm);
  return readSkeleton(doc);
}

describe('retarget math', () => {
  const src = chain(0); const tgt = chain(-0.6);
  const map = { pelvis: 'pelvis', upperarm_l: 'upperarm_l' };
  const ctx = prepareRetarget({ srcSkel: src, tgtSkel: tgt, srcRefLocals: new Map(), map, between: [] });

  it('reproduces the teacher rest pose when the source is in its reference pose', () => {
    const desired = new Map([['pelvis', ctx.srcRef.get('pelvis').q.clone().multiply(ctx.offsets.get('pelvis'))], ['upperarm_l', ctx.srcRef.get('upperarm_l').q.clone().multiply(ctx.offsets.get('upperarm_l'))]]);
    const { locals } = solveLocals(ctx, desired, null);
    const rest = tgt.bones.get('upperarm_l').rest.q;
    expect(locals.get('upperarm_l').q.angleTo(rest)).toBeLessThan(1e-5);
  });

  it('carries a world-space rotation of the source arm onto the teacher arm', () => {
    const lift = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.5);
    const srcW = lift.clone().multiply(ctx.srcRef.get('upperarm_l').q);
    const wq = srcW.clone().multiply(ctx.offsets.get('upperarm_l'));
    const expected = lift.clone().multiply(ctx.tgtRest.get('upperarm_l').q);
    expect(wq.angleTo(expected)).toBeLessThan(1e-5);
  });
});

describe('track helpers', () => {
  it('simplifyTrack keeps a straight line to two keys and keeps a peak', () => {
    const times = Float32Array.from([0, 1, 2, 3, 4]);
    const line = simplifyTrack(times, Float32Array.from([0, 1, 2, 3, 4]), 1, 0.001, false);
    expect(line.times).toHaveLength(2);
    const peak = simplifyTrack(times, Float32Array.from([0, 0, 5, 0, 0]), 1, 0.001, false);
    expect(Array.from(peak.times)).toContain(2);
  });

  it('closeLoop ends exactly on the first frame', () => {
    const rot = new Map([['b', new Float32Array([0, 0, 0, 1, 0, 0.1, 0, 0.995, 0, 0.3, 0, 0.954, 0, 0.5, 0, 0.866])]]);
    const clip = { n: 4, rot, pos: new Float32Array(12) };
    closeLoop(clip, 0.5);
    const a = new THREE.Quaternion().fromArray(rot.get('b'), 0); const b = new THREE.Quaternion().fromArray(rot.get('b'), 12);
    expect(a.angleTo(b)).toBeLessThan(1e-4);
  });
});

const manifestPath = join(animOut, 'body_manifest.json');
describe.skipIf(!existsSync(manifestPath))('body_manifest.json', () => {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  it('matches the schema and has 60 to 80 clips with unique names', () => {
    expect(manifestSchema.parse(manifest).length).toBeGreaterThanOrEqual(60);
    expect(manifest.length).toBeLessThanOrEqual(80);
    expect(new Set(manifest.map((c) => c.name)).size).toBe(manifest.length);
  });
  it('covers every intent, with at least three idle variants', () => {
    for (const i of INTENTS) expect(manifest.some((c) => c.intent === i), i).toBe(true);
    expect(manifest.filter((c) => c.intent === 'idle').length).toBeGreaterThanOrEqual(3);
  });
  it('has a file for every clip and only CC0 or own-work licenses', () => {
    for (const c of manifest) { expect(existsSync(join(animOut, c.file)), c.file).toBe(true); expect(['CC0-1.0', 'own work (explainGPT)']).toContain(c.license); }
  });
  it('does not point at a teacher model that is missing', () => expect(existsSync(join(modelsOut, 'teacher', 'teacher.glb'))).toBe(true));
});
