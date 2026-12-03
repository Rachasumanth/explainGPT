// Where every scene and every narration line sits on the final timeline. Pure, so the test suite can check the story
// fits (narration never overlaps, nothing runs past its scene, the total stays inside 90 to 120 seconds).

/**
 * @param scenes  [{ id, seconds, narration: [{ text, mark?, offset?, seconds }] }], `seconds` of a line is its audio length
 * @param marks   { [sceneId]: { [mark]: seconds from scene start } }
 */
export function layout(scenes, marks, crossfade) {
  let cursor = 0;
  const placed = [];
  const lines = [];
  for (const [i, s] of scenes.entries()) {
    const start = cursor;
    placed.push({ id: s.id, start, end: start + s.seconds });
    for (const n of s.narration ?? []) {
      let at = n.offset ?? 0;
      if (n.mark) {
        const m = marks[s.id]?.[n.mark];
        if (m === undefined) throw new Error(`scene ${s.id}: narration refers to mark "${n.mark}" that the recording did not set`);
        at += m;
      }
      const t = start + Math.max(0, at);
      lines.push({ scene: s.id, text: n.text, start: t, end: t + n.seconds });
    }
    // The next scene starts while this one fades out.
    cursor = start + s.seconds - (i < scenes.length - 1 ? crossfade : 0);
  }
  const total = placed.at(-1)?.end ?? 0;
  return { placed, lines, total };
}

/** Problems with a layout, as sentences. An empty list means the story is sound. */
export function check(lay, { minTotal = 90, maxTotal = 120, gap = 0.25, maxWords = 300 } = {}) {
  const problems = [];
  const sorted = [...lay.lines].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start < sorted[i - 1].end + gap) problems.push(`narration "${sorted[i].text.slice(0, 30)}…" starts ${(sorted[i].start - sorted[i - 1].end).toFixed(2)}s after the previous line ends`);
  }
  for (const l of sorted) if (l.end > lay.total) problems.push(`narration "${l.text.slice(0, 30)}…" runs past the end of the video`);
  const words = lay.lines.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0);
  if (words >= maxWords) problems.push(`${words} narration words, the limit is under ${maxWords}`);
  if (lay.total < minTotal || lay.total > maxTotal) problems.push(`video is ${lay.total.toFixed(1)}s, it has to be ${minTotal} to ${maxTotal}s`);
  return problems;
}
