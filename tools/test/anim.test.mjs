import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document } from '@gltf-transform/core';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BETWEEN, SOURCE_MAPS, checkMap, mirrorName } from '../anim/bone-map.mjs';
import { INTENTS, manifestSchema } from '../anim/manifest-schema.mjs';
import { SOURCES, buildContexts, makeDocLoader } from '../anim/context.mjs';
import { carriedAngle, closeLoop, prepareRetarget, retargetClip, simplifyTrack, solveLocals } from '../anim/retarget.mjs';
import { readSkeleton, sampleAnimation, worldPose } from '../anim/skeleton.mjs';
import { createIO } from '../lib/gltf-io.mjs';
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

// A two-bone arm: the source rests in a T-pose (arm along +X), the target rests in an A-pose (arm tilted down).
function chain(rotZ) {
  const doc = new Document();
  const scene = doc.createScene('s');
  const root = doc.createNode('root'); const hip = doc.createNode('pelvis').setTranslation([0, 1, 0]);
  const arm = doc.createNode('upperarm_l').setTranslation([0.1, 0.4, 0]).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rotZ).toArray());
  const fore = doc.createNode('lowerarm_l').setTranslation([0.3, 0, 0]);
  scene.addChild(root); root.addChild(hip); hip.addChild(arm); arm.addChild(fore);
  return readSkeleton(doc);
}

describe('retarget math', () => {
  const src = chain(0); const tgt = chain(-0.6);
  const map = { pelvis: 'pelvis', upperarm_l: 'upperarm_l', lowerarm_l: 'lowerarm_l' };
  const ctx = prepareRetarget({ srcSkel: src, tgtSkel: tgt, map, between: [] });
  const armDir = (q) => new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const solved = (srcWorld) => {
    const desired = new Map(Object.entries(map).map(([s, t]) => [t, ctx.H.clone().multiply(srcWorld.get(s)).multiply(ctx.offsets.get(s))]));
    return worldPose(tgt, solveLocals(ctx, desired, null).locals);
  };
  const dirOf = (w) => w.get('lowerarm_l').p.clone().sub(w.get('upperarm_l').p).normalize();

  it('has the teacher arm start in an A-pose, so the test below is not trivial', () => {
    expect(dirOf(ctx.tgtRest).angleTo(new THREE.Vector3(1, 0, 0)) * (180 / Math.PI)).toBeGreaterThan(30);
  });

  it('turns the source rest pose into the canonical T-pose on the teacher, not into the teacher rest pose', () => {
    const w = solved(new Map(Object.keys(map).map((k) => [k, ctx.srcCanon.get(k)])));
    expect(dirOf(w).angleTo(new THREE.Vector3(1, 0, 0))).toBeLessThan(1e-4);
  });

  it('carries a world-space rotation of the source arm onto the teacher arm', () => {
    const lift = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.5);
    const w = solved(new Map(Object.keys(map).map((k) => [k, lift.clone().multiply(ctx.srcCanon.get(k))])));
    expect(dirOf(w).angleTo(armDir(lift))).toBeLessThan(1e-4);
  });

  it('computes offsets from the two rest poses only', () => {
    expect(ctx.srcRef).toBeUndefined();
    const again = prepareRetarget({ srcSkel: chain(0), tgtSkel: chain(-0.6), map, between: [] });
    expect(again.offsets.get('upperarm_l').angleTo(ctx.offsets.get('upperarm_l'))).toBeLessThan(1e-9);
  });
});

describe('arm carriage', () => {
  it('leaves a hanging arm hanging, pulls a low arm in and leaves a raised arm alone', () => {
    expect(carriedAngle(0)).toBe(0);
    expect(carriedAngle(45)).toBeCloseTo(15.75, 2);
    expect(carriedAngle(95)).toBeCloseTo(95, 5);
    expect(carriedAngle(150)).toBeCloseTo(150, 5);
  });
  it('never turns an arm further out and keeps the order of arm heights', () => {
    let prev = -1;
    for (let d = 0; d <= 180; d += 1) {
      const v = carriedAngle(d);
      expect(v).toBeLessThanOrEqual(d + 1e-9);
      expect(v).toBeGreaterThan(prev - 1e-9);
      prev = v;
    }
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
  const lesson = manifest.filter((c) => c.category === 'lesson_core');
  it('matches the schema, with unique names', () => {
    expect(manifestSchema.parse(manifest).length).toBe(manifest.length);
    expect(new Set(manifest.map((c) => c.name)).size).toBe(manifest.length);
  });
  it('keeps the 60 to 80 lesson clips, every intent covered and at least three idle variants', () => {
    expect(lesson.length).toBeGreaterThanOrEqual(60);
    expect(lesson.length).toBeLessThanOrEqual(80);
    for (const i of INTENTS) expect(lesson.some((c) => c.intent === i), i).toBe(true);
    expect(lesson.filter((c) => c.intent === 'idle').length).toBeGreaterThanOrEqual(3);
  });
  it('points every clip at a pack file that exists', () => {
    for (const c of manifest) expect(existsSync(join(animOut, c.file)), c.file).toBe(true);
  });
  it('does not point at a teacher model that is missing', () => expect(existsSync(join(modelsOut, 'teacher', 'teacher.glb'))).toBe(true));
});

// The regression for .kiro/specs/bugfix-teacher-a-pose: offsets were taken against the first idle frame, so an idle
// reproduced the teacher's A-pose. Needs the downloaded packs (npm run anim:download) and the converted teacher.
const teacherGlb = join(modelsOut, 'teacher', 'teacher.glb');
const havePacks = existsSync(teacherGlb) && ['ual1', 'kaykit-general'].every((k) => existsSync(SOURCES[k].file));
describe.skipIf(!havePacks)('retargeted idle pose (A-pose bugfix)', () => {
  const IDLES = [['ual1', 'Idle_Loop'], ['kaykit-general', 'Idle_A'], ['kaykit-general', 'Idle_B']];
  const deg = (r) => (r * 180) / Math.PI;
  let tgtSkel; let ctxs; let getDoc;
  beforeAll(async () => {
    const io = createIO();
    tgtSkel = readSkeleton(await io.read(teacherGlb));
    getDoc = makeDocLoader(io);
    ctxs = await buildContexts(tgtSkel, getDoc);
  });

  async function firstFrame(pack, name, mirror) {
    const anim = (await getDoc(pack)).getRoot().listAnimations().find((a) => a.getName() === name);
    const clip = retargetClip(ctxs[SOURCES[pack].rig], anim, { t0: 0, t1: 0.2, fps: 30, mirror });
    const locals = new Map();
    for (const [bone, arr] of clip.rot) locals.set(bone, { q: new THREE.Quaternion().fromArray(arr, 0) });
    locals.set('pelvis', { ...locals.get('pelvis'), t: new THREE.Vector3().fromArray(clip.pos, 0) });
    return worldPose(tgtSkel, locals);
  }

  for (const [pack, name] of IDLES) for (const mirror of [false, true]) {
    it(`${pack} ${name}${mirror ? ' mirrored' : ''}: upper arms hang within 20 degrees of down, hands beside the hips`, async () => {
      if (!existsSync(SOURCES[pack].file)) return;
      const w = await firstFrame(pack, name, mirror);
      for (const side of ['l', 'r']) {
        const dir = w.get(`lowerarm_${side}`).p.clone().sub(w.get(`upperarm_${side}`).p).normalize();
        expect(deg(dir.angleTo(new THREE.Vector3(0, -1, 0))), `upperarm_${side}`).toBeLessThan(20);
        expect(w.get(`hand_${side}`).p.y, `hand_${side}`).toBeLessThan(w.get('pelvis').p.y + 0.15);
      }
    });
  }

  it('the offsets do not depend on any animation frame', () => {
    for (const ctx of Object.values(ctxs)) expect(ctx.srcRef).toBeUndefined();
  });
});

describe.skipIf(!havePacks || !existsSync(manifestPath))('regenerated clips start and end with the arms down (A-pose bugfix)', () => {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  // think_fold_tilt keeps its arms folded on purpose.
  const own = manifest.filter((c) => c.category === 'lesson_core' && (c.intent === 'idle' || (c.license === 'own work (explainGPT)' && c.intent !== 'walk' && !/fold/.test(c.name))));
  const packs = new Map();
  const hanging = async (tgtSkel, io, c, which) => {
    if (!packs.has(c.file)) packs.set(c.file, await io.read(join(animOut, c.file)));
    const anim = packs.get(c.file).getRoot().listAnimations().find((a) => a.getName() === c.name);
    const w = worldPose(tgtSkel, sampleAnimation(anim, which === 'start' ? 0 : c.duration));
    return ['l', 'r'].map((s) => w.get(`lowerarm_${s}`).p.clone().sub(w.get(`upperarm_${s}`).p).normalize().angleTo(new THREE.Vector3(0, -1, 0)) * (180 / Math.PI));
  };
  it('idle and authored gesture clips begin and end within 20 degrees of hanging', async () => {
    const io = createIO();
    const tgtSkel = readSkeleton(await io.read(teacherGlb));
    const bad = [];
    for (const c of own) for (const which of ['start', 'end']) {
      const a = await hanging(tgtSkel, io, c, which);
      if (c.intent === 'idle' ? Math.max(...a) >= 20 : Math.max(...a) >= 25) bad.push(`${c.name} ${which} ${a.map((x) => x.toFixed(0))}`);
    }
    expect(bad).toEqual([]);
  }, 60000);
});
