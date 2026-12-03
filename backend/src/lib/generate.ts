import type { ZodError } from 'zod';
import type { Cascade } from '../providers/cascade';
import { parseModelJsonTail, type TailRule } from './json-repair';
import { buildChatRequest, buildDoubtRequest, buildLessonRequest } from './prompts';
import {
  ChatReplySchema,
  DoubtAnswerSchema,
  LessonSchema,
  type ChatBody,
  type ChatReply,
  type DoubtAnswer,
  type DoubtRequest,
  type Lesson,
  type LessonRequest,
  type ResponseMeta,
} from './schema';

// The text goes back to the model on the repair retry, so keep it to paths and messages, no values.
export function describeIssues(err: ZodError): string {
  return err.issues
    .slice(0, 8)
    .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('; ');
}

function parserFor<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: ZodError } }, tail: TailRule) {
  return (text: string): T => {
    const result = schema.safeParse(parseModelJsonTail(text, tail));
    if (!result.success) throw new Error(describeIssues(result.error));
    return result.data;
  };
}

export async function generateLesson(cascade: Cascade, body: LessonRequest): Promise<{ lesson: Lesson; meta: ResponseMeta }> {
  const { value, meta } = await cascade.run(buildLessonRequest(body), parserFor<Lesson>(LessonSchema, { lists: ['beats'] }));
  return { lesson: value, meta };
}

export async function generateDoubt(cascade: Cascade, body: DoubtRequest): Promise<{ answer: DoubtAnswer; meta: ResponseMeta }> {
  const { value, meta } = await cascade.run(buildDoubtRequest(body), parserFor<DoubtAnswer>(DoubtAnswerSchema, { text: ['answer'] }));
  return { answer: value, meta };
}

export async function generateChat(cascade: Cascade, body: ChatBody): Promise<{ reply: ChatReply; meta: ResponseMeta }> {
  const { value, meta } = await cascade.run(buildChatRequest(body), parserFor<ChatReply>(ChatReplySchema, { text: ['text'] }));
  return { reply: value, meta };
}
