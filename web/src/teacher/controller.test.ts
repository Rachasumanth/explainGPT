import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AnimationClip, BufferGeometry, Mesh, MeshBasicMaterial, Object3D, Quaternion, QuaternionKeyframeTrack, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import blendshapes from '../../public/models/teacher/blendshapes.json';
import type { LoadedBodyClip, StageSpot, TeacherHandle } from '../scene/api';
import { createTeacherController, type LookTarget } from './controller';
import { buildTimeline, createLipSync } from './lipsync';

const publicDir = join(__dirname, '../../public');
const fetchJson = async (url: string) => JSON.parse(readFileSync(join(publicDir, url.replace(/^\//, '')), 'utf8')) as unknown;
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

const names = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_05', 'neck_01', 'head', 'clavicle_l', 'thigh_l'] as const;
const parentOf: Record<string, string | undefined> = {
  pelvis: 'root', spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', spine_05: 'spine_03', neck_01: 'spine_05', head: 'neck_01', clavicle_l: 'spine_03', thigh_l: 'pelvis',
};

function quatTrack(node: string, from: Quaternion, to = from, duration = 1) {
  return new QuaternionKeyframeTrack(`${node}.quaternion`, [0, duration], [...from.toArray(), ...to.toArray()]);
}

function clip(name: string, duration: number, tracks: Array<[string, Quaternion]>) {
  return new AnimationClip(name, duration, tracks.map(([n, q]) => quatTrack(n, q, q, duration)));
}

const q = (axisAngle: number) => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), axisAngle);
const ID = new Quaternion();

function makeTeacher(opts: { loadClips?: boolean } = {}) {
  const root = new Object3D();
  root.name = 'teacher';
  const bones = new Map<string, Object3D>();
  for (const n of names) {
    const o = new Object3D();
    o.name = n;
    bones.set(n, o);
  }
  // `root` bone is a child of the character root, as in the real glb.
  root.add(bones.get('root')!);
  for (const n of names) {
    const p = parentOf[n];
    if (p) bones.get(p)!.add(bones.get(n)!);
  }
  bones.get('head')!.position.set(0, 0.2, 0);
  bones.get('spine_01')!.position.set(0, 1, 0);

  const mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial());
  const dict: Record<string, number> = {};
  (blendshapes as { meshes: Record<string, string[]>; head: string }).meshes[(blendshapes as { head: string }).head]!.forEach((n, i) => (dict[n] = i));
  mesh.morphTargetDictionary = dict;
  mesh.morphTargetInfluences = new Array<number>(Object.keys(dict).length).fill(0);
  root.add(mesh);

  const meta = (name: string, intent: string, extra: object = {}) => ({
    name, intent, duration: 1.2, strokeTime: 0.5, loop: false, source: 't', license: 't', file: `${name}.glb`, ...extra,
  });
  const clips = new Map<string, LoadedBodyClip>();
  const add = (name: string, intent: string, tracks: Array<[string, Quaternion]>, extra: object = {}) => {
    clips.set(name, { meta: meta(name, intent, extra), clip: clip(name, 1.2, tracks) });
  };
  if (opts.loadClips !== false) {
    add('idle_relaxed', 'idle', [['spine_01', q(0.0)], ['spine_03', q(0.0)]], { loop: true });
    add('idle_a', 'idle', [['spine_01', q(0.01)]], { loop: true });
    add('walk_formal', 'walk', [['thigh_l', q(0.5)], ['spine_03', q(0.1)], ['pelvis', q(0.0)]], { loop: true, speed: 1 });
    add('walk_stop', 'walk', [['thigh_l', q(0.0)]]);
    add('emphasize_talk_a', 'emphasize', [['spine_03', q(0.8)], ['thigh_l', q(-0.9)]]);
  }

  const release = vi.fn();
  const teacher: TeacherHandle = {
    root,
    clips,
    clipsReady: Promise.resolve(),
    failedClips: [],
    releaseDefaultIdle: release,
    place: () => undefined,
  };
  return { teacher, bones, mesh, dict, release, clips };
}

const zones = {
  home: { position: new Vector3(0, 0, 0), yaw: 0 },
  board_left: { position: new Vector3(0, 0, 2.34), yaw: Math.PI },
  board_center: { position: new Vector3(3, 0, 0), yaw: 0 },
  board_right: { position: new Vector3(0, 0, 0), yaw: 0 },
  table_left: { position: new Vector3(0, 0, 0), yaw: 0 },
  table_center: { position: new Vector3(0, 0, 0), yaw: 0 },
  table_right: { position: new Vector3(0, 0, 0), yaw: 0 },
  present_close: { position: new Vector3(0, 0, 0), yaw: 0 },
} satisfies Record<string, StageSpot>;

function make(o: { loadClips?: boolean; targets?: (t: LookTarget) => Vector3 | null } = {}) {
  const t = makeTeacher({ loadClips: o.loadClips });
  const c = createTeacherController({
    teacher: t.teacher,
    zones,
    targets: o.targets ?? (() => null),
    animUrl: '/anim',
    rng: seeded(5),
    fetchJson,
    now: () => clock,
  });
  let clock = 0;
  const run = (seconds: number, onFrame?: (time: number) => void) => {
    const dt = 1 / 60;
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      clock += dt * 1000;
      c.update({ dt });
      onFrame?.(clock);
    }
  };
  return { ...t, c, run, now: () => clock };
}

const infl = (m: { mesh: Mesh; dict: Record<string, number> }, name: string) => m.mesh.morphTargetInfluences![m.dict[name]!]!;

describe('teacher controller body', () => {
  it('keeps the scene idle until an idle clip exists, then takes over', async () => {
    const t = make({ loadClips: false });
    t.run(0.5);
    expect(t.release).not.toHaveBeenCalled();
    t.clips.set('idle_relaxed', { meta: { name: 'idle_relaxed', intent: 'idle', duration: 1, strokeTime: 0.5, loop: true, source: '', license: '', file: '' }, clip: clip('idle_relaxed', 1, [['spine_01', ID]]) });
    t.run(0.1);
    expect(t.release).toHaveBeenCalledTimes(1);
  });

  it('walks to a zone at the stride speed, turns to face it, and resolves', async () => {
    const t = make();
    t.run(0.2);
    const arrived = t.c.walkTo('board_center');
    let seconds = 0;
    t.run(6, () => {
      if (t.teacher.root.position.x < 3 - 1e-6) seconds += 1 / 60;
    });
    await expect(arrived).resolves.toBe(true);
    expect(t.teacher.root.position.x).toBeCloseTo(3, 3);
    // 3 m at 1 m/s plus a turn from facing +Z to facing +X.
    expect(seconds).toBeGreaterThan(3);
    expect(seconds).toBeLessThan(4.5);
    expect(t.teacher.root.rotation.y).toBeCloseTo(0, 2);
  });

  it('resolves false for a walk that was replaced', async () => {
    const t = make();
    t.run(0.2);
    const first = t.c.walkTo('board_center');
    t.run(0.5);
    const second = t.c.walkTo('board_left');
    await expect(first).resolves.toBe(false);
    t.run(8);
    await expect(second).resolves.toBe(true);
    expect(t.teacher.root.position.z).toBeCloseTo(2.34, 2);
    expect(t.teacher.root.rotation.y).toBeCloseTo(Math.PI, 1);
  });

  it('finishes at once when already at the zone', async () => {
    const t = make();
    t.run(0.2);
    const p = t.c.walkTo('home');
    t.run(1);
    await expect(p).resolves.toBe(true);
  });

  it('plays a gesture on the upper body while the legs keep walking', () => {
    const t = make();
    t.run(0.2);
    void t.c.walkTo('board_center');
    t.run(0.8);
    const legs = t.bones.get('thigh_l')!;
    const spine = t.bones.get('spine_03')!;
    const walkLeg = legs.quaternion.clone();
    t.c.gesture('explain');
    t.run(0.5);
    // spine_03 follows the gesture (0.8 rad about x), the leg stays on the walk cycle (0.5 rad), not the gesture's -0.9.
    const angle = (quat: Quaternion) => 2 * Math.atan2(quat.x, quat.w);
    expect(angle(spine.quaternion)).toBeGreaterThan(0.6);
    expect(angle(legs.quaternion)).toBeCloseTo(0.5, 1);
    expect(angle(walkLeg)).toBeCloseTo(0.5, 1);
  });

  it('plays a gesture on the whole body when standing, then returns to idle', () => {
    const t = make();
    t.run(0.3);
    const legs = t.bones.get('thigh_l')!;
    t.c.gesture('explain');
    t.run(0.6);
    const angle = (quat: Quaternion) => 2 * Math.atan2(quat.x, quat.w);
    expect(angle(legs.quaternion)).toBeLessThan(-0.5);
    t.run(2.5);
    expect(Math.abs(angle(t.bones.get('spine_03')!.quaternion))).toBeLessThan(0.2);
  });

  it('times a gesture so its stroke lands on a stressed word', () => {
    const t = make();
    t.run(0.3);
    const tl = buildTimeline('Photosynthesis happens inside the leaves of every green plant. Chlorophyll absorbs sunlight.');
    const word = tl.words[tl.stress[1]!.wordIndex]!;
    t.c.gesture('explain', { timeline: tl });
    const spine = t.bones.get('spine_03')!;
    let startedAt: number | undefined;
    t.run(6, (ms) => {
      if (startedAt === undefined && 2 * Math.atan2(spine.quaternion.x, spine.quaternion.w) > 0.05) startedAt = ms;
    });
    expect(startedAt).toBeDefined();
    // The clip starts strokeTime (0.5 s) before the word, give or take the 0.2 s fade and the frame step.
    expect(startedAt!).toBeGreaterThan(word.startMs - 500 - 100);
    expect(startedAt!).toBeLessThan(word.startMs - 500 + 350);
  });

  it('drops queued gestures on settle', () => {
    const t = make();
    t.run(0.3);
    t.c.gesture('explain', { timeline: buildTimeline('Photosynthesis happens inside the leaves of every green plant. Chlorophyll absorbs sunlight.') });
    t.c.settle();
    t.run(6);
    const angle = 2 * Math.atan2(t.bones.get('spine_03')!.quaternion.x, t.bones.get('spine_03')!.quaternion.w);
    expect(Math.abs(angle)).toBeLessThan(0.1);
  });
});

describe('teacher controller crossfades', () => {
  // The bind pose is the A-pose with flat hands. A crossfade whose weights sum to less than 1 shows it, so every clip here holds
  // spine_03 away from the bind rotation and the test watches that it never gets back near it.
  const angle = (quat: Quaternion) => 2 * Math.atan2(quat.x, quat.w);
  function soak(act: (t: ReturnType<typeof make>, step: (sec: number) => void) => void) {
    const t = make();
    for (const [name, c] of t.clips) c.clip = clip(name, 1.2, [['spine_03', q(name.startsWith('emphasize') ? 0.8 : 0.3)]]);
    t.run(0.3);
    let min = Infinity;
    const spine = t.bones.get('spine_03')!;
    act(t, (sec) => t.run(sec, () => (min = Math.min(min, angle(spine.quaternion)))));
    return min;
  }

  it('never dips towards the bind pose when a gesture ends, repeats or is cut', () => {
    const min = soak((t, step) => {
      for (let i = 0; i < 6; i++) {
        t.c.gesture('explain');
        step(0.1);
        t.c.gesture('explain');
        step(3);
        t.c.settle();
        step(0.05);
        void t.c.perform({ intent: 'idle' });
        step(0.3);
      }
      step(20);
    });
    expect(min).toBeGreaterThan(0.29);
  });

  it('never dips towards the bind pose when a walk starts and stops', () => {
    const min = soak((t, step) => {
      void t.c.walkTo('board_center');
      step(4);
      t.c.gesture('explain');
      step(2);
      void t.c.walkTo('home');
      step(8);
    });
    expect(min).toBeGreaterThan(0.29);
  });
});

describe('teacher controller perform', () => {
  const lib = (name: string, intent: string, extra: object = {}) => ({
    name, intent, duration: 1.2, strokeTime: 0.5, loop: false, source: 't', license: 't', file: `${name}.glb`,
    keywords: name.replace(/_/g, ' '), description: name.replace(/_/g, ' '), category: 'dance', fit: 'good' as const, ...extra,
  });
  // A library with one clip that is loaded and two that only exist in the manifest, the way a lazy pack looks.
  function withLibrary() {
    const t = make();
    const lazy = new Map([
      ['dance_spin', { meta: lib('dance_spin', 'expand', { loop: true, lesson: false }), clip: clip('dance_spin', 1.2, [['spine_03', q(0.9)]]) }],
      ['sit_floor', { meta: lib('sit_floor', 'idle', { loop: true, category: 'seated', lesson: false }), clip: clip('sit_floor', 1.2, [['spine_03', q(-0.9)]]) }],
    ]);
    const asked: string[] = [];
    Object.assign(t.teacher, {
      library: [...t.clips.values()].map((c) => c.meta).concat([...lazy.values()].map((c) => c.meta)),
      ensureClip: async (name: string) => {
        asked.push(name);
        const c = lazy.get(name);
        if (c) t.clips.set(name, c);
        return t.clips.get(name);
      },
    });
    const bend = () => t.bones.get('spine_03')!.quaternion.angleTo(ID);
    return { ...t, asked, bend };
  }

  it('plays the best matching clip, loading its pack first, and returns its name', async () => {
    const t = withLibrary();
    t.run(0.3);
    const name = await t.c.perform({ bodyQuery: 'please dance' });
    expect(name).toBe('dance_spin');
    expect(t.asked).toEqual(['dance_spin']);
    t.run(0.5);
    expect(t.bend()).toBeGreaterThan(0.5);
  });

  it('plays a clip once and returns to idle, or loops it while held', async () => {
    const once = withLibrary();
    once.run(0.3);
    await once.c.perform({ bodyQuery: 'dance' });
    once.run(4);
    expect(once.bend()).toBeLessThan(0.1);

    const held = withLibrary();
    held.run(0.3);
    await held.c.perform({ bodyQuery: 'dance', hold: true });
    held.run(6);
    expect(held.bend()).toBeGreaterThan(0.5);
  });

  it('ends a hold when the next request comes, and keeps it through settle()', async () => {
    const t = withLibrary();
    t.run(0.3);
    await t.c.perform({ bodyQuery: 'sit', hold: true });
    t.run(3);
    expect(t.bend()).toBeGreaterThan(0.5);
    t.c.settle();
    t.run(1);
    expect(t.bend()).toBeGreaterThan(0.5);
    t.c.gesture('explain');
    t.run(5);
    expect(t.bend()).toBeLessThan(0.1);
  });

  it('drops a clip whose pack arrives after the line was cancelled', async () => {
    const t = withLibrary();
    t.run(0.3);
    const ensure = (t.teacher as { ensureClip: (n: string) => Promise<unknown> }).ensureClip;
    let arrive!: () => void;
    const gate = new Promise<void>((r) => (arrive = r));
    (t.teacher as { ensureClip: unknown }).ensureClip = async (n: string) => {
      await gate;
      return ensure(n);
    };
    const asked = t.c.perform({ bodyQuery: 'please dance', hold: true });
    // A stop, a pause or the next beat settles the teacher while the pack is still on its way.
    t.c.settle();
    arrive();
    expect(await asked).toBeNull();
    t.run(1);
    expect(t.bend()).toBeLessThan(0.1);
  });

  it('returns null when nothing matches or the pack cannot be loaded', async () => {
    const t = withLibrary();
    t.run(0.3);
    expect(await t.c.perform({ bodyQuery: 'xyzzy' })).toBeNull();
    expect(await t.c.perform({})).toBeNull();
    (t.teacher as { ensureClip?: unknown }).ensureClip = async () => undefined;
    expect(await t.c.perform({ bodyQuery: 'dance' })).toBeNull();
  });

  it('works from the loaded clips when the teacher has no library list', async () => {
    const t = make();
    t.run(0.3);
    expect(await t.c.perform({ bodyQuery: 'walk' })).toMatch(/walk/);
  });

  it('answers a structured gesture request with the clip it chose', async () => {
    const t = make();
    t.run(0.3);
    expect(await t.c.perform({ gesture: 'explain' })).toBe('emphasize_talk_a');
    expect(await t.c.perform({ intent: 'reassure' })).toBeNull();
  });
});

describe('teacher controller face', () => {
  it('shows the emotion on the mesh once the face clips are loaded', async () => {
    const t = make();
    await t.c.ready;
    t.c.setEmotion('happy');
    t.run(1);
    expect(infl(t, 'mouthSmileLeft')).toBeGreaterThan(0.2);
  });

  it('blinks on its own', async () => {
    const t = make();
    await t.c.ready;
    let peak = 0;
    t.run(10, () => (peak = Math.max(peak, infl(t, 'eyeBlinkLeft'))));
    expect(peak).toBeGreaterThan(0.9);
  });

  it('moves the mouth while a lip sync session is attached and closes it after', async () => {
    const t = make();
    await t.c.ready;
    const session = createLipSync('The water cycle moves water around the planet.', 1, t.now());
    t.c.attachLip(session);
    let peak = 0;
    t.run(2, () => (peak = Math.max(peak, infl(t, 'jawOpen'))));
    expect(peak).toBeGreaterThan(0.25);
    t.c.attachLip(null);
    t.run(1);
    expect(infl(t, 'jawOpen')).toBeLessThan(0.1);
  });

  it('flashes the brows on a stressed word', async () => {
    const t = make();
    await t.c.ready;
    const session = createLipSync('Photosynthesis happens inside the leaves of every green plant.', 1, t.now());
    t.c.attachLip(session);
    let base = 0;
    let peak = 0;
    t.run(0.05, () => (base = Math.max(base, infl(t, 'browInnerUp'))));
    t.run(3, () => (peak = Math.max(peak, infl(t, 'browInnerUp'))));
    expect(peak).toBeGreaterThan(base + 0.1);
  });

  it('turns the head and eyes toward a target', async () => {
    const target = new Vector3(2, 1.2, 0);
    const t = make({ targets: (k) => (k === 'board' ? target : null) });
    await t.c.ready;
    t.run(0.5);
    const before = t.bones.get('head')!.getWorldDirection(new Vector3()).clone();
    t.c.lookAt('board');
    t.run(2);
    const after = t.bones.get('head')!.getWorldDirection(new Vector3());
    // +X is to the character's left when it faces +Z, so the nose swings toward +X.
    expect(after.x).toBeGreaterThan(before.x + 0.2);
    expect(infl(t, 'eyeLookOutLeft') + infl(t, 'eyeLookInLeft')).toBeGreaterThanOrEqual(0);
  });
});

describe('teacher controller gaze and body turn', () => {
  const deg = (r: number) => (r * 180) / Math.PI;
  const yawOf = (o: Object3D) => {
    const d = o.getWorldDirection(new Vector3());
    return deg(Math.atan2(d.x, d.z));
  };
  // Behind her right shoulder, like the board seen from where she stands in a lesson.
  const board = new Vector3(-3, 1.2, -3);
  const student = new Vector3(2, 1.2, 3);
  const aim = (k: LookTarget) => (k === 'board' ? board : k === 'student' ? student : null);

  it('turns her body into a three quarter stance for a held look at the board, and shares the rest over spine, neck and head', async () => {
    const t = make({ targets: aim });
    await t.c.ready;
    t.run(0.5);
    t.c.lookAt('board');
    t.run(4);
    const body = deg(t.teacher.root.rotation.y);
    expect(body).toBeLessThan(-50);
    expect(body).toBeGreaterThan(-70);
    const spine = yawOf(t.bones.get('spine_05')!);
    const neck = yawOf(t.bones.get('neck_01')!);
    const head = yawOf(t.bones.get('head')!);
    // Each step toward the head turns further the same way, the chest still partly to the class.
    expect(spine).toBeLessThan(body - 5);
    expect(spine).toBeGreaterThan(-135);
    expect(neck).toBeLessThanOrEqual(spine);
    expect(head).toBeLessThanOrEqual(neck);
    expect(Math.abs(head - spine)).toBeLessThanOrEqual(25);
    // The head ends up facing about where the board is.
    expect(head).toBeLessThan(-110);
  });

  it('turns her back to the class and does not leave the head cranked: it stays within 25 degrees of the chest the whole way', async () => {
    const t = make({ targets: aim });
    await t.c.ready;
    t.run(0.5);
    t.c.lookAt('board');
    let worst = 0;
    t.run(5, () => {
      worst = Math.max(worst, Math.abs(yawOf(t.bones.get('head')!) - yawOf(t.bones.get('spine_05')!)));
    });
    expect(worst).toBeLessThanOrEqual(25);
  });

  it('turns the body back to the class when the look returns to the student', async () => {
    const t = make({ targets: aim });
    await t.c.ready;
    t.run(0.5);
    t.c.lookAt('board');
    t.run(4);
    t.c.lookAt('student');
    t.run(4);
    expect(Math.abs(deg(t.teacher.root.rotation.y))).toBeLessThan(2);
  });

  it('keeps her body square for a glance at the board, swings the head and eyes, and goes back to the student', async () => {
    const t = make({ targets: aim });
    await t.c.ready;
    t.c.lookAt('student');
    t.run(1);
    const before = yawOf(t.bones.get('head')!);
    t.c.glance('board', 1000);
    let peak = 0;
    t.run(0.9, () => {
      peak = Math.max(peak, Math.abs(yawOf(t.bones.get('head')!) - before));
    });
    expect(peak).toBeGreaterThan(30);
    expect(Math.abs(deg(t.teacher.root.rotation.y))).toBeLessThan(0.5);
    t.run(2);
    expect(Math.abs(yawOf(t.bones.get('head')!) - before)).toBeLessThan(3);
  });

  it('ends a glance when the next look is set, and ignores a glance at what she already looks at', async () => {
    const t = make({ targets: aim });
    await t.c.ready;
    t.c.lookAt('student');
    t.run(1);
    const before = yawOf(t.bones.get('head')!);
    t.c.glance('board', 1500);
    t.c.lookAt('student');
    t.run(1);
    expect(Math.abs(yawOf(t.bones.get('head')!) - before)).toBeLessThan(3);
    t.c.glance('student', 1500);
    t.run(0.5);
    expect(Math.abs(yawOf(t.bones.get('head')!) - before)).toBeLessThan(3);
  });

  it('faces the student within 5 degrees inside 0.6 s', async () => {
    const t = make({ targets: aim });
    await t.c.ready;
    t.run(0.3);
    t.c.lookAt('student');
    t.run(0.6);
    const head = t.bones.get('head')!;
    const pos = head.getWorldPosition(new Vector3());
    const want = deg(Math.atan2(student.x - pos.x, student.z - pos.z));
    expect(Math.abs(yawOf(head) - want)).toBeLessThan(5);
  });

  it('drops the stance when she walks, and arrives at the zone yaw', async () => {
    const t = make({ targets: aim });
    await t.c.ready;
    t.run(0.5);
    t.c.lookAt('board');
    t.run(3);
    expect(Math.abs(deg(t.teacher.root.rotation.y))).toBeGreaterThan(40);
    t.c.lookAt('student');
    const arrived = t.c.walkTo('board_center');
    t.run(8);
    await expect(arrived).resolves.toBe(true);
    expect(t.teacher.root.rotation.y).toBeCloseTo(0, 2);
  });

  it('keeps one side for a board straight behind her, instead of flipping with every frame', async () => {
    const behind = new Vector3(0, 1.2, -3);
    const t = make({ targets: (k) => (k === 'board' ? behind : null) });
    await t.c.ready;
    t.run(0.5);
    t.c.lookAt('board');
    let flips = 0;
    let last = 0;
    for (let i = 0; i < 240; i++) {
      behind.x = i % 2 ? 0.02 : -0.02;
      t.run(1 / 60);
      const side = Math.sign(t.teacher.root.rotation.y);
      if (side !== 0 && last !== 0 && side !== last) flips++;
      if (side !== 0) last = side;
    }
    expect(flips).toBe(0);
    expect(Math.abs(deg(t.teacher.root.rotation.y))).toBeGreaterThan(40);
  });

  it('does not pile the turn up from frame to frame on a bone the clip does not key', async () => {
    const t = make({ targets: aim });
    await t.c.ready;
    t.run(0.5);
    // neck_01 has no track in any test clip, so only the layer writes it.
    t.c.lookAt('student');
    t.run(3);
    const a = yawOf(t.bones.get('neck_01')!);
    t.run(3);
    expect(Math.abs(yawOf(t.bones.get('neck_01')!) - a)).toBeLessThan(0.5);
  });
});
