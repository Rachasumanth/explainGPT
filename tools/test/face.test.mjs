import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { EXPRESSIONS, RUNTIME } from '../face/expressions.mjs';
import { authorClip } from '../face/author.mjs';
import { arkitNames, buildBlink, buildBrowFlash, buildClip, buildLibrary, expand, thin } from '../face/generate.mjs';
import { readPack } from '../face/glb.mjs';
import { TEACHER_EMOTIONS, loadSpecs, parseClip, readFaceLibrary } from '../face/library.mjs';
import { animOut } from '../lib/paths.mjs';

const valid = arkitNames();

describe('face expressions', () => {
  it('uses the 52 ARKit names the head mesh carries', () => {
    expect(valid.size).toBe(52);
    expect(valid.has('jawOpen')).toBe(true);
  });

  it('defines the twelve required expressions with two to four variants of 1.5 to 4 seconds', () => {
    expect(Object.keys(EXPRESSIONS).sort()).toEqual(['amazed', 'curious', 'empathetic', 'enthusiastic', 'focused', 'happy', 'neutral', 'pondering', 'reassuring', 'serious', 'skeptical', 'warm_welcome']);
    for (const [name, def] of Object.entries(EXPRESSIONS)) {
      expect(def.variants.length, name).toBeGreaterThanOrEqual(2);
      expect(def.variants.length, name).toBeLessThanOrEqual(4);
      for (const v of def.variants) { expect(v.duration).toBeGreaterThanOrEqual(1.5); expect(v.duration).toBeLessThanOrEqual(4); }
    }
  });

  it('expands left/right pairs and rejects names the head does not have', () => {
    expect(expand({ browDown: 0.4 }, valid)).toEqual({ browDownLeft: 0.4, browDownRight: 0.4 });
    expect(() => expand({ notAShape: 1 }, valid)).toThrow(/not an ARKit/);
  });

  it('builds clips that stay within 0..1 and loop without a seam', () => {
    for (const [name, def] of Object.entries(EXPRESSIONS)) for (const v of def.variants) {
      const clip = buildClip(name, v, def, valid);
      for (const [ch, t] of Object.entries(clip.tracks)) {
        expect(valid.has(ch), ch).toBe(true);
        expect(t.values.every((x) => x >= 0 && x <= 1), `${clip.name} ${ch}`).toBe(true);
        expect(t.values[0], `${clip.name} ${ch}`).toBeCloseTo(t.values[t.values.length - 1], 3);
        expect(t.times[t.times.length - 1]).toBeCloseTo(v.duration, 5);
      }
    }
  });

  it('has micro-motion: held expressions are not constant', () => {
    const clip = buildClip('happy', EXPRESSIONS.happy.variants[1], EXPRESSIONS.happy, valid);
    expect(new Set(clip.tracks.mouthSmileLeft.values).size).toBeGreaterThan(2);
  });

  it('is deterministic', () => {
    const a = JSON.stringify(buildClip('happy', EXPRESSIONS.happy.variants[0], EXPRESSIONS.happy, valid));
    const b = JSON.stringify(buildClip('happy', EXPRESSIONS.happy.variants[0], EXPRESSIONS.happy, valid));
    expect(a).toBe(b);
  });

  it('blinks in 120 ms and flashes brows in additive clips', () => {
    const blink = buildBlink();
    expect(blink.duration).toBeCloseTo(0.12, 5);
    expect(blink.additive).toBe(true);
    expect(RUNTIME.blink.intervalSeconds).toEqual([2, 6]);
    const flash = buildBrowFlash('both', { browInnerUp: 0.5 }, valid);
    expect(flash.additive).toBe(true);
    expect(flash.tracks.browInnerUp.values[0]).toBe(0);
  });

  it('thin keeps the end keys and drops keys on a straight line', () => {
    const t = thin({ a: { times: [0, 1, 2, 3], values: [0, 0.5, 1, 0.2] } });
    expect(t.a.times[0]).toBe(0);
    expect(t.a.times.at(-1)).toBe(3);
    expect(t.a.times).not.toContain(1);
  });
});

const targets = [...valid].sort();
const specs = loadSpecs();
const clipOf = (needle) => authorClip(specs.find((x) => x.name.includes(needle)), targets);
const at = (clip, ch, t) => {
  const i = clip.times.findIndex((x) => x >= t);
  return clip.channels[ch][i < 0 ? clip.times.length - 1 : i];
};
const apex = (clip, ch) => Math.max(...clip.channels[ch]);
const dist = (a, b) => {
  const n = Math.min(a.times.length, b.times.length);
  let sum = 0;
  for (const ch of targets) for (let i = 0; i < n; i++) sum += Math.abs(a.channels[ch][i] - b.channels[ch][i]);
  return sum / (n * 20);
};

describe('face library authoring', () => {
  it('has the 127 clips of clip-library.json with the same names, labels and durations', () => {
    const lib = readFaceLibrary();
    expect(lib).toHaveLength(127);
    expect(specs.map((x) => x.name)).toEqual(lib.map((c) => c.name));
    for (const c of lib) {
      const s = parseClip(c);
      expect(s.duration).toBe(c.duration);
      expect(TEACHER_EMOTIONS).toContain(c.teacherEmotion);
    }
    expect(new Set(lib.map((c) => c.teacherEmotion))).toEqual(new Set(TEACHER_EMOTIONS));
  });

  it('writes only real ARKit channels within 0..1 and times that end at the duration', () => {
    for (const s of specs) {
      const c = authorClip(s, targets);
      expect(c.times.at(-1), s.name).toBe(s.duration);
      for (const [ch, values] of Object.entries(c.channels)) {
        expect(valid.has(ch)).toBe(true);
        expect(values.length).toBe(c.times.length);
        expect(Math.min(...values), `${s.name} ${ch}`).toBeGreaterThanOrEqual(0);
        expect(Math.max(...values), `${s.name} ${ch}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('is deterministic', () => {
    for (const s of specs.slice(0, 12)) expect(JSON.stringify(authorClip(s, targets))).toBe(JSON.stringify(authorClip(s, targets)));
  });

  it('loops hold and apex clips without a seam', () => {
    for (const s of specs.filter((x) => x.phase === 'hold' || x.phase === 'k2')) {
      const c = authorClip(s, targets);
      expect(c.loop).toBe(true);
      for (const values of Object.values(c.channels)) expect(values.at(-1)).toBeCloseTo(values[0], 3);
    }
  });

  it('gives onset, apex and release clips of one label their own shape in time', () => {
    const onset = clipOf('kf_k1_subject_01_s0113_smile');
    expect(at(onset, 'mouthSmileLeft', 0)).toBeLessThan(0.02);
    expect(at(onset, 'mouthSmileLeft', onset.times.at(-1))).toBeGreaterThan(0.45);
    const release = clipOf('kf_k3_subject_05_s0552_smile');
    expect(at(release, 'mouthSmileLeft', 0)).toBeGreaterThan(at(release, 'mouthSmileLeft', release.times.at(-1)) + 0.15);
    const full = clipOf('kf_full_subject_13_s1317_smile');
    expect(at(full, 'mouthSmileLeft', 0)).toBeLessThan(0.05);
    expect(apex(full, 'mouthSmileLeft')).toBeGreaterThan(0.45);
    expect(at(full, 'mouthSmileLeft', full.duration)).toBeLessThan(apex(full, 'mouthSmileLeft') * 0.3);
  });

  it('moves lids, brows, cheeks and mouth corners together, not one slider', () => {
    const smile = clipOf('kf_full_subject_13_s1317_smile');
    for (const ch of ['mouthSmileLeft', 'cheekSquintLeft', 'eyeSquintLeft']) expect(apex(smile, ch), ch).toBeGreaterThan(0.15);
    const fear = clipOf('kf_full_subject_02_s0259_fear');
    for (const ch of ['browInnerUp', 'eyeWideLeft', 'jawOpen', 'mouthStretchLeft']) expect(apex(fear, ch), ch).toBeGreaterThan(0.2);
    const pain = clipOf('proc_28_pain_agony_01_tightly_shut');
    for (const ch of ['eyeBlinkLeft', 'browDownLeft', 'noseSneerLeft']) expect(apex(pain, ch), ch).toBeGreaterThan(0.3);
    const disgust = clipOf('proc_16_disgusted_repulsed_01_wrinkled');
    for (const ch of ['noseSneerLeft', 'mouthUpperUpLeft', 'browDownLeft']) expect(apex(disgust, ch), ch).toBeGreaterThan(0.25);
  });

  it('puts the strongest brow lift on the named side and mirrors it', () => {
    const left = clipOf('proc_26_skeptical_suspicious_01_left_high');
    const mirrored = clipOf('proc_26_skeptical_suspicious_10_left_high_brow_skeptical_arch_mirrored');
    expect(apex(left, 'browOuterUpLeft')).toBeGreaterThan(apex(left, 'browOuterUpRight') + 0.2);
    expect(apex(mirrored, 'browOuterUpRight')).toBeGreaterThan(apex(mirrored, 'browOuterUpLeft') + 0.2);
  });

  it('talks in the emotional speech clips: the jaw opens and closes many times while the smile stays', () => {
    const speech = specs.filter((x) => x.kind === 'emotional_speech');
    expect(speech).toHaveLength(4);
    for (const s of speech) {
      const c = authorClip(s, targets);
      const jaw = c.channels.jawOpen;
      let reversals = 0;
      for (let i = 2; i < jaw.length; i++) if ((jaw[i] - jaw[i - 1]) * (jaw[i - 1] - jaw[i - 2]) < -1e-6) reversals++;
      expect(reversals, s.name).toBeGreaterThan(12);
      expect(apex(c, 'jawOpen')).toBeGreaterThan(0.4);
      const smileMid = c.channels.mouthSmileLeft[Math.floor(jaw.length / 2)];
      expect(smileMid, s.name).toBeGreaterThan(0.2);
    }
  });

  it('makes different subjects of one label and phase real variations, not copies', () => {
    const groups = new Map();
    for (const s of specs) {
      const key = `${s.emotion}/${s.phase}/${s.teacherEmotion}`;
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
    let pairs = 0;
    for (const members of groups.values()) {
      const clips = members.map((m) => authorClip(m, targets));
      for (let a = 0; a < clips.length; a++) for (let b = a + 1; b < clips.length; b++) {
        pairs++;
        expect(dist(clips[a], clips[b]), `${members[a].name} vs ${members[b].name}`).toBeGreaterThan(0.004);
      }
    }
    expect(pairs).toBeGreaterThan(40);
  });
});

describe('face packs', () => {
  let built;
  beforeAll(async () => { built = await buildLibrary(valid); }, 60000);

  it('builds 8 to 12 packs under 6 MB that read back as the authored clips', { timeout: 60000 }, async () => {
    const { authored, packs } = built;
    expect(packs.length).toBeGreaterThanOrEqual(8);
    expect(packs.length).toBeLessThanOrEqual(12);
    expect(packs.reduce((s, p) => s + p.bytes.length, 0)).toBeLessThan(6 * 1024 * 1024);
    expect(packs[0].core).toBe(true);
    const names = [];
    for (const p of packs) {
      const read = await readPack(p.bytes);
      expect(read.targets).toEqual(targets);
      for (const c of read.clips) {
        names.push(c.name);
        const src = authored.find((a) => a.spec.name === c.name).clip;
        for (const [ch, tr] of Object.entries(c.tracks)) {
          expect(valid.has(ch)).toBe(true);
          const worst = Math.max(...tr.values.map((v, i) => Math.abs(v - src.channels[ch][i])));
          expect(worst, `${c.name} ${ch}`).toBeLessThan(1e-4);
        }
      }
    }
    expect(names.sort()).toEqual(specs.map((x) => x.name).sort());
  });

  it('keeps two clips for every teacher emotion in the first pack', async () => {
    const { packs } = built;
    const core = (await readPack(packs[0].bytes)).clips.map((c) => specs.find((s) => s.name === c.name).teacherEmotion);
    for (const e of TEACHER_EMOTIONS) expect(core.filter((x) => x === e).length, e).toBeGreaterThanOrEqual(2);
  });

  it('writes identical bytes on a second run', { timeout: 60000 }, async () => {
    const a = built;
    const b = await buildLibrary(valid);
    a.packs.forEach((p, i) => expect(Buffer.compare(Buffer.from(p.bytes), Buffer.from(b.packs[i].bytes))).toBe(0));
  });
});

const manifest = join(animOut, 'face_manifest.json');
describe.skipIf(!existsSync(manifest))('face_manifest.json', () => {
  const m = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : null;

  it('lists every library clip with its pack and a file on disk', () => {
    expect(m.clips).toHaveLength(127);
    for (const p of m.packs) expect(existsSync(join(animOut, p.file)), p.file).toBe(true);
    for (const c of m.clips) {
      expect(m.packs.some((p) => p.file === c.pack)).toBe(true);
      expect(c.expression).toBe(c.teacherEmotion);
      expect(c.license).toBeTruthy();
      expect(c.source).toBeTruthy();
    }
    expect(m.totalPackBytes).toBeLessThan(6 * 1024 * 1024);
    expect(existsSync(join(animOut, m.base.file))).toBe(true);
  });

  it('has the same clips as the library file', () => {
    const lib = readFaceLibrary();
    expect(m.clips.map((c) => [c.name, c.emotion, c.teacherEmotion, c.duration])).toEqual(lib.map((c) => [c.name, c.emotion, c.teacherEmotion, c.duration]));
  });
});
