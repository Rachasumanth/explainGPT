// Which clip goes into which pack. The first pack holds two clips per teacher emotion so every emotion can show
// something as soon as it loads. The rest are grouped by emotion, so asking for one emotion needs one more request.
import { TEACHER_EMOTIONS } from './library.mjs';

export const PACK_GROUPS = [
  ['neutral', 'focused', 'curious'],
  ['happy', 'enthusiastic'],
  ['warm_welcome'],
  ['empathetic'],
  ['reassuring'],
  ['skeptical'],
  ['amazed'],
  ['serious'],
  ['pondering'],
];

// Looping apexes first, then arcs. One of each kind gives a sustained face and a moving one.
const PREFERENCE = [['hold', 'k2'], ['full', 'proc', 'speech', 'k1', 'k3']];

export function coreClips(specs) {
  const core = new Set();
  for (const emotion of TEACHER_EMOTIONS) {
    const mine = specs.filter((s) => s.teacherEmotion === emotion).sort((a, b) => a.name.localeCompare(b.name));
    for (const phases of PREFERENCE) {
      const hit = mine.find((s) => phases.includes(s.phase) && !core.has(s.name));
      if (hit) core.add(hit.name);
    }
    for (const s of mine) {
      if ([...core].filter((n) => mine.some((m) => m.name === n)).length >= 2) break;
      core.add(s.name);
    }
  }
  return core;
}

export function planPacks(specs) {
  const core = coreClips(specs);
  const packs = [{ id: 'core', core: true, names: specs.filter((s) => core.has(s.name)).map((s) => s.name), teacherEmotions: [...TEACHER_EMOTIONS] }];
  for (const group of PACK_GROUPS) {
    const names = specs.filter((s) => group.includes(s.teacherEmotion) && !core.has(s.name)).map((s) => s.name);
    if (names.length) packs.push({ id: group.join('_'), core: false, names, teacherEmotions: group });
  }
  return packs.map((p, i) => ({ ...p, file: `face_pack_${String(i).padStart(2, '0')}_${p.id}.glb` }));
}
