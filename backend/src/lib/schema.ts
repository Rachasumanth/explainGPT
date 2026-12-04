// Shared by backend and web, so this file imports nothing except zod.
// Model output is untrusted and often slightly off, so display-only fields are
// coerced or truncated instead of failing the whole lesson. Structural fields
// (beat count, narration) still fail, which triggers the repair retry.
import { z } from 'zod';
import { UserLlmSchema } from './byok';

export const EMOTIONS = [
  'neutral', 'happy', 'curious', 'focused', 'amazed', 'empathetic',
  'enthusiastic', 'skeptical', 'pondering', 'reassuring', 'warm_welcome', 'serious',
] as const;
export const GESTURES = [
  'explain', 'point_equipment', 'point_board', 'demonstrate', 'idle', 'frame_two_hands',
  'compare_hands', 'lean_inspect', 'open_welcome', 'count_steps', 'reassure', 'wave_greet',
] as const;
export const ZONES = [
  'home', 'board_left', 'board_center', 'board_right',
  'table_left', 'table_center', 'table_right', 'present_close',
] as const;
// The design doc lists `facing` without values. These three cover the camera targets.
export const FACINGS = ['student', 'board', 'equipment'] as const;
export const LAYOUTS = ['bullets', 'formula', 'diagram', 'compare', 'table', 'chart', 'image'] as const;
export const CHART_TYPES = ['bar', 'line'] as const;
export const EFFECT_IDS = [
  'liquid_wave', 'vapor_plume', 'rain_streaks', 'flame_flicker', 'spark_arc', 'glow_pulse',
  'rotate_orbit', 'explode_parts', 'bubble_rise', 'magnet_field_lines', 'light_ray',
  'wave_ripple', 'electron_flow', 'grow_scale', 'highlight_outline', 'label_pop',
] as const;
export const EQUIPMENT_ACTIONS = ['show', 'highlight', 'rotate', 'explode', 'effect', 'reset'] as const;

// Camera shots and light moods the chat route may ask for. The web app maps each id to a pose or a light setting.
export const CAMERA_SHOTS = [
  'overview', 'two_shot', 'hero_angle', 'face_closeup', 'board_focus', 'ots_board', 'ots_tool', 'lab_bench',
] as const;
export const LIGHTING_MOODS = ['neutral', 'cozy', 'bright', 'cool', 'dramatic'] as const;

export const PROMPT_MAX_CHARS = 4000;
export const DOUBT_MAX_WORDS = 120;
export const CHAT_MAX_WORDS = 120;
export const CHAT_QUERY_MAX = 60;

export type Emotion = (typeof EMOTIONS)[number];
export type Gesture = (typeof GESTURES)[number];
export type Zone = (typeof ZONES)[number];

// A tag is "<", an optional "/", a letter or "!", then everything up to the next ">". The scan below is the regex
// /<\/?[a-zA-Z!][^>]*>/ written with indexOf. The regex rescans to the end of the text from every "<a" that has no
// closing ">", which is quadratic: 20 000 of them took 0.7 s and 100 000 took 17 s (SEC-102).
function isTagStart(c: string | undefined): boolean {
  return c !== undefined && ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '!');
}

function replaceTags(input: string): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    const lt = input.indexOf('<', i);
    if (lt < 0) break;
    const at = input[lt + 1] === '/' ? lt + 2 : lt + 1;
    if (!isTagStart(input[at])) {
      out += input.slice(i, lt + 1);
      i = lt + 1;
      continue;
    }
    const gt = input.indexOf('>', at);
    // No ">" anywhere after this point, so no later "<" can close either.
    if (gt < 0) break;
    out += `${input.slice(i, lt)} `;
    i = gt + 1;
  }
  return out + input.slice(i);
}

const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** Cuts at `max` UTF-16 units without leaving half of a surrogate pair at the end. */
export function safeSlice(input: string, max: number): string {
  if (input.length <= max) return input;
  const last = input.charCodeAt(max - 1);
  return input.slice(0, last >= 0xd800 && last <= 0xdbff ? max - 1 : max);
}

export function stripHtml(input: string): string {
  let prev: string;
  let out = input;
  // Tags are replaced by a space, so a removal cannot glue "<" and a letter together and one pass is normally
  // enough. The loop stays as a guard and ends after at most one more pass.
  do {
    prev = out;
    out = replaceTags(out);
  } while (out !== prev);
  // A lone surrogate is not text. It would reach the browser, the voice and the next prompt as a broken character.
  return out.replace(LONE_SURROGATE, '').replace(/\s+/g, ' ').trim();
}

// Narration is read aloud, so markdown markers would be spoken or break lip sync.
function stripMarkdown(input: string): string {
  return input.replace(/[*_`#>~]+/g, '').replace(/\s+/g, ' ').trim();
}

const nullToUndefined = (v: unknown) => (v === null ? undefined : v);

// z.coerce.number() turns "", null, [], false and " " into 0, which then looks like a real value. A model that
// sends no number gets no number: only a number, or a string that is one, comes through.
const looseNumber = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v),
  z.number().finite(),
);

function text(max: number) {
  return z.string().transform((s) => safeSlice(stripHtml(s), max));
}

function speakable(max: number) {
  return z.string().transform((s) => safeSlice(stripMarkdown(stripHtml(s)), max));
}

function optional<T extends z.ZodType>(schema: T) {
  return z.preprocess(nullToUndefined, schema.optional());
}

// Keeps valid items and drops the rest, for lists where one bad row should not sink the slide.
export function lenientArray<T extends z.ZodType>(item: T, max: number) {
  return z.preprocess(
    (v) => (Array.isArray(v) ? v : []),
    z.array(z.unknown()).transform((items) => {
      const out: z.output<T>[] = [];
      for (const raw of items) {
        const parsed = item.safeParse(raw);
        if (parsed.success) out.push(parsed.data);
        if (out.length >= max) break;
      }
      return out;
    }),
  );
}

function enumOr<const T extends readonly [string, ...string[]]>(values: T, fallback: T[number]) {
  return z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/[\s-]+/g, '_') : v),
    z.enum(values).catch(fallback),
  );
}

const cell = z.union([z.string(), z.number()]).transform((v) => safeSlice(stripHtml(String(v)), 80));

const diagramNode = z.preprocess(
  (v) => (typeof v === 'string' ? { id: v, label: v } : v),
  z.object({ id: text(40).pipe(z.string().min(1)), label: text(60) }),
);
const diagramEdge = z.object({ from: text(40), to: text(40), label: optional(text(40)) });

const column = z.object({ heading: text(60).default(''), items: lenientArray(text(120), 6) });

export const SlideSchema = z
  .object({
    layout: enumOr(LAYOUTS, 'bullets'),
    title: text(80),
    subtitle: optional(text(120)),
    bullets: lenientArray(text(140), 8),
    formula: optional(text(120)),
    diagramNodes: lenientArray(diagramNode, 10),
    diagramEdges: lenientArray(diagramEdge, 14),
    leftColumn: optional(column),
    rightColumn: optional(column),
    tableHeaders: lenientArray(cell, 6),
    tableRows: lenientArray(z.array(cell).transform((r) => r.slice(0, 6)), 8),
    chartType: z.preprocess(nullToUndefined, z.enum(CHART_TYPES).optional().catch(undefined)),
    chartData: lenientArray(
      z.object({ label: text(30), value: looseNumber }),
      12,
    ),
    imageKeyword: optional(text(60)),
    highlightIndex: z.preprocess(nullToUndefined, z.number().int().min(0).max(20).optional().catch(undefined)),
  })
  .transform((slide) => {
    // The board renderer draws edges by node id, so dangling edges would crash it.
    const ids = new Set(slide.diagramNodes.map((n) => n.id));
    return { ...slide, diagramEdges: slide.diagramEdges.filter((e) => ids.has(e.from) && ids.has(e.to)) };
  });

export const TeacherActionSchema = z.object({
  emotion: enumOr(EMOTIONS, 'neutral'),
  gesture: enumOr(GESTURES, 'explain'),
  zone: enumOr(ZONES, 'home'),
  facing: enumOr(FACINGS, 'student'),
  pointTarget: optional(text(60)),
  intensity: z.preprocess(nullToUndefined, z.number().min(0).max(1).default(0.5).catch(0.5)),
});

const EquipmentActionSchema = z.object({
  action: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
    z.enum(EQUIPMENT_ACTIONS),
  ),
  effectId: z.preprocess(nullToUndefined, z.enum(EFFECT_IDS).optional().catch(undefined)),
  params: z.preprocess(
    nullToUndefined,
    z.record(z.string().max(40), z.union([z.string().max(80), z.number(), z.boolean()])).optional().catch(undefined),
  ),
});

export const EquipmentPlanSchema = z.object({
  query: text(80),
  actions: lenientArray(EquipmentActionSchema, 6),
});

export const BeatSchema = z.object({
  id: z.coerce.string().default(''),
  title: text(80),
  narration: speakable(1200).pipe(z.string().min(20)),
  slide: SlideSchema,
  teacher: TeacherActionSchema,
  equipment: z.preprocess(nullToUndefined, EquipmentPlanSchema.optional().catch(undefined)),
  audio: z.preprocess(
    nullToUndefined,
    z
      .object({
        speakingRate: looseNumber.pipe(z.number().min(0.7).max(1.3)).catch(1),
        mood: text(30).default('neutral'),
      })
      .optional()
      .catch(undefined),
  ),
});

export const LESSON_MIN_BEATS = 4;
export const LESSON_MAX_BEATS = 8;

export const LessonSchema = z
  .object({
    title: text(100).pipe(z.string().min(1)),
    summary: text(400).default(''),
    // Models sometimes overshoot the beat count. Extra beats at the end are cheaper to drop than to retry.
    beats: z.preprocess(
      (v) => (Array.isArray(v) ? v.slice(0, LESSON_MAX_BEATS) : v),
      z.array(BeatSchema).min(LESSON_MIN_BEATS).max(LESSON_MAX_BEATS),
    ),
  })
  .transform((lesson) => ({
    ...lesson,
    // Model-supplied ids collide or repeat, and the web state machine keys on them.
    beats: lesson.beats.map((b, i) => ({ ...b, id: `b${i + 1}` })),
  }));

function limitWords(input: string, max: number): string {
  const words = input.split(/\s+/).filter(Boolean);
  if (words.length <= max) return input;
  const cut = words.slice(0, max).join(' ');
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  // Prefer ending on a full sentence if that keeps most of the answer.
  if (lastStop > cut.length * 0.6) return cut.slice(0, lastStop + 1);
  return cut.replace(/[,;:\s]+$/, '') + '.';
}

export const DoubtAnswerSchema = z.object({
  answer: speakable(2000)
    .pipe(z.string().min(1))
    .transform((s) => limitWords(s, DOUBT_MAX_WORDS)),
  emotion: enumOr(EMOTIONS, 'neutral'),
  gesture: enumOr(GESTURES, 'explain'),
  followUpSlide: z.preprocess(nullToUndefined, SlideSchema.optional().catch(undefined)),
});

// Unknown or malformed values for optional enum fields mean "no change", not a default value.
function optionalEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/[\s-]+/g, '_') : undefined),
    z.enum(values).optional().catch(undefined),
  );
}

function shortQuery(max: number) {
  return z.preprocess(
    (v) => (typeof v === 'string' ? safeSlice(stripMarkdown(stripHtml(v)), max) || undefined : undefined),
    z.string().optional().catch(undefined),
  );
}

// What the teacher does besides talking. Everything is optional, and anything outside the lists is dropped (SEC-202).
export const ChatActionSchema = z.object({
  bodyQuery: shortQuery(CHAT_QUERY_MAX),
  faceQuery: shortQuery(CHAT_QUERY_MAX),
  emotion: optionalEnum(EMOTIONS),
  camera: optionalEnum(CAMERA_SHOTS),
  lighting: optionalEnum(LIGHTING_MOODS),
  // Loop the body clip until the next request, for dance or a held pose.
  hold: z.preprocess(nullToUndefined, z.boolean().optional().catch(undefined)),
  // Topic of a lesson to start. Only set when the student asked to be taught something.
  startLesson: shortQuery(500),
});

export const ChatReplySchema = z.object({
  text: speakable(2000)
    .pipe(z.string().min(1))
    .transform((s) => limitWords(s, CHAT_MAX_WORDS)),
  action: z.preprocess(nullToUndefined, ChatActionSchema.optional().catch(undefined)),
  suggestions: lenientArray(text(80).pipe(z.string().min(1)), 3),
});

const userText = (max = PROMPT_MAX_CHARS) => z.string().trim().min(1).max(max);

// The student's own provider key (BYOK). Every AI route accepts it, and it is only ever used for that one request.
const userLlm = UserLlmSchema.optional();

export const LessonRequestSchema = z.object({
  topic: userText(500),
  // An empty level means "not given", so the prompt keeps its default instead of sending an empty one.
  level: z.string().trim().max(30).transform((v) => v || undefined).optional(),
  userLlm,
});

export const DoubtRequestSchema = z.object({
  question: userText(),
  topic: userText(500),
  lessonTitle: z.string().trim().max(100).optional(),
  beat: z.object({
    index: z.number().int().min(0).max(LESSON_MAX_BEATS),
    title: z.string().max(100),
    narration: z.string().max(1500),
  }),
  // Characters of narration already spoken when the student paused.
  spokenChars: z.number().int().min(0).max(1500).optional(),
  // Name of the 3D node the student clicked, if any.
  target: z.string().trim().max(100).optional(),
  history: z
    .array(z.object({ role: z.enum(['student', 'teacher']), text: z.string().max(1000) }))
    .max(6)
    .optional(),
  userLlm,
});

export const ChatRequestSchema = z.object({
  message: userText(),
  // Name of the 3D node the student clicked, if any.
  target: z.string().trim().max(100).optional(),
  history: z
    .array(z.object({ role: z.enum(['student', 'teacher']), text: z.string().max(1000) }))
    .max(6)
    .optional(),
  userLlm,
});

export const UsageSchema = z.object({
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  totalTokens: z.number().int().nonnegative().optional(),
});

export const ResponseMetaSchema = z.object({
  provider: z.string(),
  model: z.string(),
  // Time spent by the provider that answered, including its repair retry.
  latencyMs: z.number().int().nonnegative(),
  // Wall clock since the cascade started, including failed attempts.
  totalMs: z.number().int().nonnegative(),
  usage: UsageSchema,
  fallbackFrom: z.array(z.object({ provider: z.string(), reason: z.string() })),
  // Set when the answer came from the student's own key (BY-7).
  byok: z.boolean().optional(),
});

export const LessonResponseSchema = z.object({ lesson: LessonSchema, meta: ResponseMetaSchema });
export const DoubtResponseSchema = z.object({ answer: DoubtAnswerSchema, meta: ResponseMetaSchema });
export const ChatResponseSchema = z.object({ reply: ChatReplySchema, meta: ResponseMetaSchema });

export const SessionTurnSchema = z.object({
  role: z.enum(['student', 'teacher']),
  text: z.string().max(PROMPT_MAX_CHARS),
  at: z.number().int().nonnegative(),
});

export const SessionBodySchema = z.object({
  topic: z.string().max(500),
  lesson: LessonSchema.optional(),
  beatIndex: z.number().int().min(0).max(LESSON_MAX_BEATS).optional(),
  turns: z.array(SessionTurnSchema).max(200),
});

export type Slide = z.output<typeof SlideSchema>;
export type Beat = z.output<typeof BeatSchema>;
export type Lesson = z.output<typeof LessonSchema>;
export type DoubtAnswer = z.output<typeof DoubtAnswerSchema>;
export type ChatAction = z.output<typeof ChatActionSchema>;
export type ChatReply = z.output<typeof ChatReplySchema>;
export type ChatBody = z.output<typeof ChatRequestSchema>;
export type CameraShot = (typeof CAMERA_SHOTS)[number];
export type LightingMood = (typeof LIGHTING_MOODS)[number];
export type LessonRequest = z.output<typeof LessonRequestSchema>;
export type DoubtRequest = z.output<typeof DoubtRequestSchema>;
export type ResponseMeta = z.output<typeof ResponseMetaSchema>;
export type Usage = z.output<typeof UsageSchema>;
export type SessionBody = z.output<typeof SessionBodySchema>;
