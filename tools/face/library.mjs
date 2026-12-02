// Reads the face part of .kiro/specs/teacher-animation/clip-library.json and turns each entry into an authoring spec.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../lib/paths.mjs';

export const LIBRARY_PATH = join(repoRoot, '.kiro', 'specs', 'teacher-animation', 'clip-library.json');

export const TEACHER_EMOTIONS = ['neutral', 'happy', 'curious', 'focused', 'amazed', 'empathetic', 'enthusiastic', 'skeptical', 'pondering', 'reassuring', 'warm_welcome', 'serious'];

export function readFaceLibrary(path = LIBRARY_PATH) {
  return JSON.parse(readFileSync(path, 'utf8')).face;
}

// Library emotion label to the recipe that draws it.
const ARCHETYPE = { disgusted: 'disgust' };

/**
 * Phase, speaker and strength come from the name. `kf_k1/k2/k3/full` are the onset, apex, release and full arc of one
 * expression, `_hold` clips are short loopable apexes, `proc_*` clips are single arcs, the speech clips talk.
 */
export function parseClip(entry) {
  const n = entry.name;
  const archetype = ARCHETYPE[entry.emotion] ?? entry.emotion;
  const spec = {
    name: n,
    description: entry.description,
    emotion: entry.emotion,
    teacherEmotion: entry.teacherEmotion,
    kind: entry.kind,
    duration: entry.duration,
    keywords: entry.keywords,
    archetype,
    phase: 'arc',
    subject: undefined,
    intensity: 1,
    side: 0,
  };
  let m;
  if ((m = /kf_(k1|k2|k3|full)_subject_(\d+)_s(\d+)_/.exec(n))) {
    spec.phase = m[1];
    spec.subject = Number(m[2]);
  } else if ((m = /_rav_\w+?_(\d\d)_(\d\d)_(\d\d)_(\d\d)_(\d\d)_(\d\d)_(\d\d)_hold$/.exec(n))) {
    // RAVDESS file naming: modality, channel, emotion, intensity (02 is strong), statement, repetition, actor.
    spec.phase = 'hold';
    spec.intensity = m[4] === '02' ? 1.12 : 0.88;
    spec.subject = Number(m[7]);
  } else if (/_hold$/.test(n)) {
    spec.phase = 'hold';
    spec.subject = Number(/_(\d+)_hold$/.exec(n)?.[1] ?? 0);
    spec.intensity = /_high_/.test(n) ? 1.12 : 0.9;
  } else if (entry.kind === 'emotional_speech') {
    spec.phase = 'speech';
    spec.intensity = /_high_/.test(n) ? 1.12 : /_normal_/.test(n) ? 0.92 : 1;
    spec.subject = Number(/subject[_ ](\d+)|rav_(\d+)/.exec(entry.description)?.slice(1).find(Boolean) ?? 0);
  } else if (/proc_\d+_/.test(n)) {
    spec.phase = 'proc';
    spec.subject = Number(/_(\d\d)_/.exec(n.replace(/^face_proc_\d+_/, ''))?.[1] ?? 0);
  }
  const d = entry.description.toLowerCase();
  if (/\bleft\b/.test(d)) spec.side = 1;
  if (/\bright\b/.test(d)) spec.side = -1;
  if (/mirrored/.test(d)) spec.side = -1;
  return spec;
}

/**
 * Phrases in the description shade the base expression: "suppressed" lowers it and presses the lips, "tender" warms it,
 * "mockery" makes it lopsided. Each hit is a small change, the sum is what makes the 100 keyframe clips differ in meaning.
 */
export function nuanceFor(description) {
  const d = description.toLowerCase();
  const out = { scale: 1, asym: 0, lidDroop: 0, warm: 0, gazeDown: 0, gazeSide: 0, press: 0, tense: 0, lift: 0, fade: 0, slow: 1, smirk: 0, tags: [] };
  const hit = (re, tag, fn) => { if (re.test(d)) { out.tags.push(tag); fn(); } };
  hit(/suppress|restrain|reserved|low-key|detach|measured|resolute|guarded|cold|indiffer|rational|quiet|subdued|calm\b|defensive/, 'restrained', () => { out.scale *= 0.7; out.press += 0.12; });
  hit(/extreme|sudden|fright|panic|frozen|suffocat|deep|despair|grief|hard-to-conceal|shock|terror/, 'intense', () => { out.scale *= 1.22; });
  hit(/mock|sarcas|sly|mischiev|bitter|disbelief|smug/, 'smirk', () => { out.asym += 0.5; out.smirk += 0.35; });
  hit(/tired|weary|sleep|relieved/, 'tired', () => { out.lidDroop += 0.22; out.slow *= 1.25; });
  hit(/moved|touched|tender|nostalg|peaceful|blissful|accept|lenient|friendly|delight|reminiscen|pride|satisf|sweet|relaxed/, 'warm', () => { out.warm += 0.18; out.gazeDown += 0.05; out.slow *= 1.15; });
  hit(/shame|regret|guilt|bashful|fluster|hesitat|nervous|unease|uneasy|courtesy|conformity|evasion|puzzled|uncertain|wary|wariness/, 'unsure', () => { out.gazeDown += 0.18; out.gazeSide += 0.15; out.press += 0.1; out.tense += 0.08; });
  hit(/surpris|astonish|bewilder|alert/, 'startled', () => { out.lift += 0.15; });
  hit(/firm|crisp|decisive|resolute|serious|focus|appraisal|observation|reflective/, 'steady', () => { out.tense += 0.1; out.gazeSide += 0.05; });
  hit(/→/, 'fades', () => { out.fade = 0.5; });
  hit(/yet|blend|conflict/, 'mixed', () => { out.asym += 0.25; });
  return out;
}

export function loadSpecs(path) {
  return readFaceLibrary(path).map(parseClip);
}
