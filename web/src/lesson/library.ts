import { TEMPLATE_TOPICS } from './template-data';
import { templateById } from './templates';
import type { Lesson } from '../lib/schema';

export const LIBRARY_SUBJECTS = ['Physics', 'Chemistry', 'Biology', 'Earth science', 'Astronomy', 'Electronics', 'Math'] as const;
export type LibrarySubject = (typeof LIBRARY_SUBJECTS)[number];

// The template data has no subject field, and it is not worth changing its shape for one screen.
const SUBJECT_OF: Record<string, LibrarySubject> = {
  'water-cycle': 'Earth science',
  photosynthesis: 'Biology',
  gravity: 'Physics',
  circuits: 'Electronics',
  cell: 'Biology',
  atom: 'Chemistry',
  'acids-bases': 'Chemistry',
  light: 'Physics',
  sound: 'Physics',
  'solar-system': 'Astronomy',
  fractions: 'Math',
  'newtons-laws': 'Physics',
};

export interface LibraryItem {
  id: string;
  title: string;
  summary: string;
  beats: number;
}

export interface LibraryGroup {
  subject: LibrarySubject;
  items: LibraryItem[];
}

/** Template lessons grouped by subject, in the fixed subject order. Subjects with no lesson are left out. */
export function libraryGroups(): LibraryGroup[] {
  return LIBRARY_SUBJECTS.map((subject) => ({
    subject,
    items: TEMPLATE_TOPICS.filter((t) => SUBJECT_OF[t.id] === subject).map((t) => ({ id: t.id, title: t.title, summary: t.summary, beats: t.beats.length })),
  })).filter((g) => g.items.length > 0);
}

export function libraryLesson(id: string): Lesson | undefined {
  return templateById(id);
}
