import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { handTravel, packClipTravel } from '../anim/hand-travel.mjs';
import { readSkeleton, sampleAnimation, worldPose } from '../anim/skeleton.mjs';
import { createIO } from '../lib/gltf-io.mjs';
import { animOut, modelsOut } from '../lib/paths.mjs';

const teacherGlb = join(modelsOut, 'teacher', 'teacher.glb');
const manifestPath = join(animOut, 'body_manifest.json');
const ready = existsSync(teacherGlb) && existsSync(manifestPath);
const io = createIO();

describe.skipIf(!existsSync(teacherGlb))('handTravel', () => {
  let skel;
  beforeAll(async () => { skel = readSkeleton(await io.read(teacherGlb)); });

  it('is zero for a pose that does not change', () => {
    expect(handTravel(skel, 2, () => new Map())).toBe(0);
  });

  it('is the distance between the two hand positions of a two sample clip, for whichever hand moves furthest', () => {
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    const moved = (bone) => new Map([[bone, { q: turn.clone().multiply(skel.bones.get(bone).rest.q) }]]);
    for (const [bone, hand] of [['upperarm_r', 'hand_r'], ['upperarm_l', 'hand_l']]) {
      const a = worldPose(skel).get(hand).p;
      const b = worldPose(skel, moved(bone)).get(hand).p;
      const reach = a.distanceTo(worldPose(skel).get(bone).p);
      const travel = handTravel(skel, 2, (t) => (t === 0 ? new Map() : moved(bone)), { samples: 2 });
      expect(travel).toBeCloseTo(a.distanceTo(b), 6);
      expect(travel).toBeGreaterThan(0.2);
      expect(travel).toBeLessThanOrEqual(2 * reach);
    }
  });
});

// How far a hand moves is what makes a gesture or a dance readable on screen. These floors come from the clip survey after the
// body library was regenerated: every clip that should move its arms is above them with room to spare, the ones below are listed
// by name with the reason, so a new clip that barely moves its hands fails instead of shipping.
const FLOOR = { walk: 0.25, gesture: 0.15, talk: 0.15, greeting: 0.15, dance: 0.6 };

// Clips whose point is a head turn, a nod, a bow or a held pose. Their hands stay still on purpose.
const STILL_ON_PURPOSE = {
  affirm: 'nod',
  affirm_nod: 'nod',
  reassure_nod: 'nod and a small hand settle',
  think_fold_tilt: 'arms folded, head tilt',
  posture_listen_mx_looking_behind: 'head turn',
  mgv_014732: 'leans towards the board, hands at the sides',
  mgv_020233_p1: 'holds a phone at the ear',
  bandai_dataset_1_bow_masculinity_001: 'bow',
  bandai_dataset_1_bow_proud_001: 'bow',
  conv_reassure_mx_standing_idle_02_looking: 'looks around with a bow',
  walk_stop: 'settles from a walk into standing',
};

const classesOf = (c) => {
  const out = [];
  if (c.category === 'dance' || /danc/i.test(c.description)) out.push('dance');
  if (c.category === 'lesson_core' && c.intent === 'walk') out.push('walk');
  if (c.lesson && c.intent !== 'idle' && c.intent !== 'walk') out.push('gesture');
  if (c.category === 'talk_gesture' || c.name.startsWith('emphasize_talk')) out.push('talk');
  if (c.category === 'greeting') out.push('greeting');
  return out;
};

describe.skipIf(!ready)('hand travel of the body library', () => {
  const rows = [];
  beforeAll(async () => {
    const skel = readSkeleton(await io.read(teacherGlb));
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const packs = new Map();
    for (const c of manifest) {
      if (!packs.has(c.file)) packs.set(c.file, await io.read(join(animOut, c.file)));
      const anim = packs.get(c.file).getRoot().listAnimations().find((a) => a.getName() === c.name);
      rows.push({ clip: c, classes: classesOf(c), travel: packClipTravel(skel, anim) });
    }
  }, 120000);

  for (const [cls, floor] of Object.entries(FLOOR)) {
    it(`${cls} clips move a hand at least ${floor * 100} cm`, () => {
      const members = rows.filter((r) => r.classes.includes(cls) && !STILL_ON_PURPOSE[r.clip.name]);
      expect(members.length).toBeGreaterThan(cls === 'dance' ? 3 : 5);
      const low = members.filter((r) => r.travel < floor).map((r) => `${r.clip.name} ${(r.travel * 100).toFixed(0)} cm`);
      expect(low).toEqual([]);
    });
  }

  it('lists only exemptions that still exist and still need one', () => {
    const byName = new Map(rows.map((r) => [r.clip.name, r]));
    for (const name of Object.keys(STILL_ON_PURPOSE)) expect(byName.has(name), `${name} is not in the library`).toBe(true);
    // An exemption for a clip that moves its hands enough anyway is a stale excuse.
    const stale = Object.keys(STILL_ON_PURPOSE).filter((n) => byName.get(n).classes.length && byName.get(n).classes.every((c) => byName.get(n).travel >= FLOOR[c]));
    expect(stale).toEqual([]);
  });

  it('keeps the two looping dances loopable: first and last pose agree', async () => {
    const skel = readSkeleton(await io.read(teacherGlb));
    for (const name of ['mgv_002578', 'mgv_009404_p1']) {
      const { clip } = rows.find((r) => r.clip.name === name);
      expect(clip.loop).toBe(true);
      const anim = (await io.read(join(animOut, clip.file))).getRoot().listAnimations().find((x) => x.getName() === name);
      const a = worldPose(skel, sampleAnimation(anim, 0));
      const b = worldPose(skel, sampleAnimation(anim, clip.duration));
      for (const bone of ['hand_l', 'hand_r', 'head', 'foot_l', 'foot_r']) expect(a.get(bone).p.distanceTo(b.get(bone).p), `${name} ${bone}`).toBeLessThan(0.03);
    }
  });
});
