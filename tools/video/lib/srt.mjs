const pad = (n, w = 2) => String(n).padStart(w, '0');

export function srtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
}

/** Splits narration into caption-sized pieces at sentence ends, then at commas when a sentence is long. */
export function captionChunks(text, maxChars = 84) {
  const sentences = text.match(/[^.!?]+[.!?]+["')]*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
  const out = [];
  for (const s of sentences) {
    if (s.length <= maxChars) { out.push(s); continue; }
    let cur = '';
    for (const part of s.split(/(?<=,)\s+/)) {
      if (cur && (cur + ' ' + part).length > maxChars) { out.push(cur); cur = part; } else cur = cur ? `${cur} ${part}` : part;
    }
    if (cur) out.push(cur);
  }
  return out;
}

/** Cue times follow the characters of each chunk over the real length of the spoken audio. */
export function cuesFor(text, startSec, durationSec) {
  const chunks = captionChunks(text);
  const total = chunks.reduce((n, c) => n + c.length, 0) || 1;
  let at = startSec;
  return chunks.map((c) => {
    const len = (c.length / total) * durationSec;
    const cue = { start: at, end: at + len, text: c };
    at += len;
    return cue;
  });
}

export function toSrt(cues) {
  return cues.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join('\n');
}
