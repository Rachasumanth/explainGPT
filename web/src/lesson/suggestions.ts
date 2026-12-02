import type { Lesson } from '../lib/schema';
import { STARTERS } from './starters';

const MAX_TITLE = 36;

function short(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > MAX_TITLE ? `${t.slice(0, MAX_TITLE - 1).trimEnd()}…` : t;
}

/** Chips for the current beat. They are sent as doubts while the lesson is open. */
export function afterBeat(lesson: Lesson, beatIndex: number): string[] {
  const beat = lesson.beats[beatIndex];
  if (!beat) return [];
  const last = beatIndex >= lesson.beats.length - 1;
  return [
    `Explain ${short(beat.title)} more simply`,
    'Can you give a real-life example?',
    last ? `Quiz me on ${short(lesson.title)}` : 'What happens next?',
  ];
}

export function afterAnswer(): string[] {
  return ['Can you say that more simply?', 'Give me an example', 'Why does that happen?'];
}

export function afterLesson(lesson: Lesson): string[] {
  return [`Quiz me on ${short(lesson.title)}`, `Tell me a fun fact about ${short(lesson.title)}`, 'Say hi & tell a fun joke'];
}

/** Starter labels for the idle chat, three of them, skipping the one just used. */
export function starterChips(except?: string): string[] {
  return STARTERS.map((s) => s.label).filter((l) => l !== except).slice(0, 3);
}
