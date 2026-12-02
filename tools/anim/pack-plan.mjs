// Which pack each clip goes into, 16 packs. The first one ("core") has what the teacher needs to stand there alive: every idle
// clip and the core teacher clips of the library. The lesson clips (picked by intent) follow in two packs, "lesson_gestures" and
// "lesson_walk", which the app fetches right after core. The rest are library categories, big ones split into several packs, loaded on demand.
const SPLIT = { daily: 3, conversational: 3, locomotion: 2 };

export function planPacks(entries) {
  const packs = [{ id: 'core', names: new Set() }];
  const rest = new Map();
  const lesson = new Map();
  for (const e of entries) {
    if (e.category === 'core_teacher' || e.intent === 'idle') packs[0].names.add(e.name);
    else if (e.category === 'lesson_core') { const id = e.intent === 'walk' ? 'lesson_walk' : 'lesson_gestures'; if (!lesson.has(id)) lesson.set(id, new Set()); lesson.get(id).add(e.name); }
    else { if (!rest.has(e.category)) rest.set(e.category, []); rest.get(e.category).push(e); }
  }
  // Dance and reaction are three clips each, they share one pack.
  const merged = new Map();
  for (const [cat, list] of rest) {
    const key = cat === 'dance' || cat === 'reaction' ? 'reaction_dance' : cat;
    merged.set(key, [...(merged.get(key) ?? []), ...list]);
  }
  for (const [id, names] of lesson) packs.push({ id, names });
  for (const [cat, list] of [...merged].sort((a, b) => a[0].localeCompare(b[0]))) {
    const parts = SPLIT[cat] ?? 1;
    const size = Math.ceil(list.length / parts);
    for (let i = 0; i < parts; i++) {
      const chunk = list.slice(i * size, (i + 1) * size);
      if (chunk.length) packs.push({ id: parts > 1 ? `${cat}_${i + 1}` : cat, names: new Set(chunk.map((c) => c.name)) });
    }
  }
  return packs;
}
