// Decides whether a message from an idle chat is a request for a lesson (which starts the planner right away so the
// opener plays within 3 seconds) or a plain chat message for /api/chat. The chat reply can still start a lesson itself.
const LESSON_START = /^(?:(?:please|can you|could you|will you|would you)\s+)*(?:explain|teach(?:\s+(?:me|us))?|tell\s+(?:me|us)\s+about|walk\s+(?:me|us)\s+through|give\s+(?:me|us)\s+a\s+lesson|(?:a\s+)?lesson\s+(?:on|about))\b/i;
const HOW_WORKS = /^how\s+(?:does|do|did|is|are)\s+\S+/i;
// "How are you", "how do you do" are small talk.
const SMALL_TALK = /^how\s+(?:are|is|do|did|does)\s+(?:you|u|ya|it\s+going|things)\b/i;

export function isLessonRequest(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 500) return false;
  if (LESSON_START.test(t)) return true;
  return HOW_WORKS.test(t) && !SMALL_TALK.test(t);
}
