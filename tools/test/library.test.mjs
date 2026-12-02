import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { asfDocument, parseAmc, parseAsf } from '../anim/amc.mjs';
import { bvhDocument, eulerQuaternion, parseBvh } from '../anim/bvh.mjs';
import { loadLibrary } from '../anim/library-build.mjs';
import { LIB_GESTURES } from '../anim/library-gestures.mjs';
import { RECIPES } from '../anim/library-map.mjs';
import { FITS, INTENTS, manifestSchema } from '../anim/manifest-schema.mjs';
import { planPacks } from '../anim/pack-plan.mjs';
import { readSkeleton, sampleAnimation, worldPose } from '../anim/skeleton.mjs';
import { pickWindow } from '../anim/windows.mjs';
import { createIO } from '../lib/gltf-io.mjs';
import { animOut, repoRoot } from '../lib/paths.mjs';

const library = loadLibrary();
const licensesDoc = readFileSync(join(repoRoot, 'docs', 'asset-licenses.md'), 'utf8');

describe('clip library recipes', () => {
  it('has a recipe for each of the 197 body clips and none for names that are not in the library', () => {
    expect(library).toHaveLength(197);
    expect(library.filter((c) => !RECIPES[c.name]).map((c) => c.name)).toEqual([]);
    const names = new Set(library.map((c) => c.name));
    expect(Object.keys(RECIPES).filter((n) => !names.has(n))).toEqual([]);
  });
  it('uses only sources and library gestures that exist', () => {
    for (const [name, r] of Object.entries(RECIPES)) {
      expect(['bandai', 'cmu', 'pack', 'author', 'gesture'], name).toContain(r.kind);
      if (r.kind === 'author') expect(LIB_GESTURES[r.key], `${name} -> ${r.key}`).toBeTypeOf('function');
      if (r.fit) expect(FITS).toContain(r.fit);
    }
  });
  it('marks the 25 Bandai Namco clips of the library as Bandai sources', () => {
    const bandai = library.filter((c) => c.sourcing === 'bandai-namco-motion-dataset').map((c) => c.name);
    expect(bandai).toHaveLength(25);
    for (const n of bandai) expect(RECIPES[n].kind, n).toBe('bandai');
  });
  it('builds gesture keys that stay inside the clip', () => {
    for (const [key, gen] of Object.entries(LIB_GESTURES)) {
      for (const T of [1.2, 4.7, 12]) {
        const spec = gen(T);
        for (const k of spec.keys) { expect(k.t, key).toBeGreaterThanOrEqual(-1e-9); expect(k.t, `${key} ${T}`).toBeLessThanOrEqual(T + 1e-6); }
      }
    }
  });
});

describe('BVH and Acclaim readers', () => {
  const bvh = `HIERARCHY
ROOT Hips
{
  OFFSET 0 1 0
  CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation
  JOINT Spine
  {
    OFFSET 0 0.5 0
    CHANNELS 3 Zrotation Xrotation Yrotation
    End Site
    {
      OFFSET 0 0.1 0
    }
  }
}
MOTION
Frames: 2
Frame Time: 0.5
0 1 0 0 0 0 0 0 0
1 1 0 90 0 0 0 0 90
`;
  it('reads joints, channels and frames', () => {
    const b = parseBvh(bvh);
    expect(b.joints.map((j) => j.name)).toEqual(['Hips', 'Spine', 'Spine_end']);
    expect(b.frames).toBe(2);
    expect(b.width).toBe(9);
    expect(b.data[9]).toBe(1);
  });
  it('applies rotation channels in the order they are listed', () => {
    const q = eulerQuaternion(['Zrotation', 'Xrotation', 'Yrotation'], [90, 0, 0]);
    expect(new THREE.Vector3(1, 0, 0).applyQuaternion(q).y).toBeCloseTo(1, 5);
    const first = eulerQuaternion(['Xrotation', 'Zrotation'], [90, 90]);
    const same = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
    expect(first.angleTo(same)).toBeLessThan(1e-6);
  });
  it('turns a BVH into a document the retargeter can sample, in metres', () => {
    const doc = bvhDocument(parseBvh(bvh), { scale: 1, fps: 2 });
    const skel = readSkeleton(doc);
    const anim = doc.getRoot().listAnimations()[0];
    const at = (t) => worldPose(skel, sampleAnimation(anim, t));
    expect(at(0).get('Hips').p.y).toBeCloseTo(1, 5);
    expect(at(0.5).get('Hips').p.x).toBeCloseTo(1, 5);
    // 90 degrees about Z turns the spine offset (0, 0.5, 0) to point along -X.
    expect(at(0.5).get('Spine').p.x).toBeCloseTo(1 - 0.5, 4);
  });

  const asf = `:version 1.10
:units
  length 0.45
:root
   order TX TY TZ RX RY RZ
   axis XYZ
:bonedata
  begin
     id 1
     name arm
     direction 1 0 0
     length 2
     axis 0 0 0  XYZ
    dof rz
  end
  begin
     id 2
     name hand
     direction 1 0 0
     length 1
     axis 0 0 0  XYZ
    dof rz
  end
:hierarchy
  begin
    root arm
    arm hand
  end
`;
  it('builds the Acclaim skeleton in metres and bends it by the channel values', () => {
    const a = parseAsf(asf);
    expect(a.bones.get('arm').children).toEqual(['hand']);
    const frames = parseAmc('#c\n:FULLY-SPECIFIED\n:DEGREES\n1\nroot 0 0 0 0 0 0\narm 0\nhand 0\n2\nroot 0 0 0 0 0 0\narm 90\nhand 0\n');
    expect(frames).toHaveLength(2);
    const doc = asfDocument(a, frames, { fps: 1, srcFps: 1 });
    const skel = readSkeleton(doc);
    const anim = doc.getRoot().listAnimations()[0];
    const unit = 2.54 / 0.45 / 100;
    expect(worldPose(skel, sampleAnimation(anim, 0)).get('hand').p.x).toBeCloseTo(2 * unit, 5);
    const bent = worldPose(skel, sampleAnimation(anim, 1)).get('hand').p;
    expect(bent.y).toBeCloseTo(2 * unit, 4);
    expect(bent.x).toBeCloseTo(0, 4);
  });
});

describe('windows and packs', () => {
  const info = { dur: 10, rate: 10, height: Array.from({ length: 101 }, (_, i) => 1 + (i === 60 ? 0.5 : 0)), energy: Array.from({ length: 101 }, (_, i) => (i > 30 && i < 50 ? 5 : 0.1)) };
  it('picks the window by what the clip does', () => {
    expect(pickWindow(info, 2, 'start')).toBe(0);
    expect(pickWindow(info, 2, 'end')).toBe(8);
    expect(pickWindow(info, 2, 3.5)).toBe(3.5);
    const jump = pickWindow(info, 2, 'jump');
    expect(jump).toBeLessThanOrEqual(6);
    expect(jump + 2).toBeGreaterThanOrEqual(6);
    const active = pickWindow(info, 2, 'active');
    expect(active).toBeGreaterThanOrEqual(2.8);
    expect(active).toBeLessThanOrEqual(4.1);
    expect(Math.abs(pickWindow(info, 2, 'active', 1) - active)).toBeGreaterThanOrEqual(2);
  });
  it('puts every clip in exactly one pack, and the idle clips in the first', () => {
    const entries = library.map((c) => ({ name: c.name, intent: c.intent, category: c.category })).concat([{ name: 'idle_relaxed', intent: 'idle', category: 'lesson_core' }, { name: 'trace_x', intent: 'trace', category: 'lesson_core' }, { name: 'walk_x', intent: 'walk', category: 'lesson_core' }]);
    const plan = planPacks(entries);
    const all = plan.flatMap((p) => [...p.names]);
    expect(all).toHaveLength(entries.length);
    expect(new Set(all).size).toBe(entries.length);
    expect(plan[0].id).toBe('core');
    for (const e of entries.filter((x) => x.intent === 'idle' || x.category === 'core_teacher')) expect(plan[0].names.has(e.name), e.name).toBe(true);
    expect(plan.length).toBeGreaterThanOrEqual(12);
    expect(plan.length).toBeLessThanOrEqual(18);
  });
});

const manifestPath = join(animOut, 'body_manifest.json');
describe.skipIf(!existsSync(manifestPath))('the built body library (TA-15 to TA-22)', () => {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const byName = new Map(manifest.map((c) => [c.name, c]));
  it('contains every library clip with its name, category and intent, and a duration within 15%', () => {
    for (const c of library) {
      const m = byName.get(c.name);
      expect(m, c.name).toBeDefined();
      expect(m.category, c.name).toBe(c.category);
      expect(m.intent, c.name).toBe(c.intent);
      expect(Math.abs(m.duration - c.duration) / c.duration, c.name).toBeLessThanOrEqual(0.15);
      expect(m.description).toBe(c.description);
    }
  });
  it('validates against the manifest schema and keeps the intents it knows', () => {
    manifestSchema.parse(manifest);
    for (const m of manifest) expect(INTENTS).toContain(m.intent);
  });
  it('records a real source and license on every clip, and lists each of them in docs/asset-licenses.md', () => {
    const licenses = new Set(manifest.map((m) => m.license));
    for (const l of licenses) expect(['CC0-1.0', 'own work (explainGPT)', 'CC-BY-NC-4.0', 'CMU-mocap (free for all uses, no direct resale)'], l).toContain(l);
    for (const m of manifest) {
      expect(m.source.length, m.name).toBeGreaterThan(20);
      if (m.license === 'CC-BY-NC-4.0') expect(m.source, m.name).toMatch(/Bandai Namco/);
      if (m.license.startsWith('CMU')) expect(m.source, m.name).toMatch(/CMU Graphics Lab/);
    }
    expect(licensesDoc).toContain('Bandai Namco Research Motion Dataset');
    expect(licensesDoc).toContain('CC BY-NC 4.0');
    expect(licensesDoc).toContain('CMU Graphics Lab Motion Capture Database');
  });
  it('bundles the clips into 12 to 18 packs, idle and core clips in the first, under 25 MB', () => {
    const files = [...new Set(manifest.map((m) => m.file))];
    expect(files.length).toBeGreaterThanOrEqual(12);
    expect(files.length).toBeLessThanOrEqual(18);
    expect(files.reduce((n, f) => n + statSync(join(animOut, f)).size, 0)).toBeLessThan(25 * 1024 * 1024);
    for (const m of manifest.filter((x) => x.intent === 'idle' || x.category === 'core_teacher')) expect(m.pack, m.name).toBe('core');
    expect(manifest[0].pack).toBe('core');
  });
  it('stores every clip as an animation of its pack, with a track for the pelvis', async () => {
    const io = createIO();
    for (const file of new Set(manifest.map((m) => m.file))) {
      const doc = await io.read(join(animOut, file));
      const anims = new Map(doc.getRoot().listAnimations().map((a) => [a.getName(), a]));
      for (const m of manifest.filter((x) => x.file === file)) {
        const a = anims.get(m.name);
        expect(a, `${m.name} in ${file}`).toBeDefined();
        expect(a.listChannels().some((ch) => ch.getTargetNode().getName() === 'pelvis' && ch.getTargetPath() === 'translation'), m.name).toBe(true);
      }
    }
  });
  it('marks clips that are only loosely related to their description as weak, and keeps them out of the lesson', () => {
    for (const m of manifest) if (m.fit === 'weak') expect(m.lesson, m.name).toBe(false);
  });
});
