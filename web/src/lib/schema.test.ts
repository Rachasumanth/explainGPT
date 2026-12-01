import { describe, expect, it } from 'vitest';
import { DoubtAnswerSchema, LessonSchema, stripHtml } from './schema';

describe('shared schema', () => {
  it('is the backend schema', () => {
    expect(stripHtml('<b>hi</b> there')).toBe('hi there');
    const answer = DoubtAnswerSchema.parse({ answer: 'Because of gravity.', emotion: 'happy', gesture: 'explain' });
    expect(answer.emotion).toBe('happy');
  });

  it('rejects a lesson with too few beats', () => {
    expect(LessonSchema.safeParse({ title: 't', beats: [] }).success).toBe(false);
  });
});
