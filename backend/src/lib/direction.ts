// Contract for the agentic director. The backend agents produce these shapes, the web runtime plays them.
// Shared with web/ like schema.ts, so it imports nothing except zod and schema.ts.
// Everything a model names (shot, lighting, object, action, part, clip query) is checked against a fixed
// premade library here or in the validator, so a bad answer degrades to a default instead of breaking a beat.
import { z } from 'zod';
import { EMOTIONS, GESTURES, ZONES, SlideSchema, lenientArray, safeSlice, stripHtml } from './schema';

export const SHOTS = [
  'wide', 'overview', 'two_shot', 'front', 'hero_angle', 'teacher_close', 'face_closeup',
  'board', 'board_focus', 'ots_board', 'table', 'lab_bench', 'ots_tool', 'object_closeup', 'student_pov', 'orbit_360',
] as const;
export type Shot = (typeof SHOTS)[number];

export const LIGHTING_PRESETS = [
  'classroom_day', 'warm_welcome', 'presentation', 'focus_spot', 'dramatic_reveal', 'lab_cool', 'cozy_evening',
] as const;
export type LightingPreset = (typeof LIGHTING_PRESETS)[number];

/** What the beat shows besides the teacher. `none` means board only. */
export const VISUAL_KINDS = ['object', 'image', 'diagram', 'none'] as const;

const clean = (max: number) => z.string().transform((s) => safeSlice(stripHtml(s), max));
const pick = <const T extends readonly [string, ...string[]]>(values: T, fallback: T[number]) =>
  z.preprocess((v) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/[\s-]+/g, '_') : v), z.enum(values).catch(fallback));
const opt = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === null ? undefined : v), s.optional().catch(undefined));

// ---- planner agent: one fast call, the whole lesson at a glance ----

export const OutlineBeatSchema = z.object({
  title: clean(80).pipe(z.string().min(1)),
  goal: clean(200).default(''),
  // Over the limit or one bad item must not wipe the list: keep the first five usable points.
  keyPoints: lenientArray(clean(120).pipe(z.string().min(1)), 5),
  visual: pick(VISUAL_KINDS, 'none'),
  /** Plain words for the object finder. The finder decides if anything in the catalog really is that. */
  objectQuery: opt(clean(60)),
  imageQuery: opt(clean(60)),
});

export const OutlineSchema = z.object({
  title: clean(100).pipe(z.string().min(1)),
  summary: clean(400).default(''),
  beats: z.preprocess((v) => (Array.isArray(v) ? v.slice(0, 8) : v), z.array(OutlineBeatSchema).min(3).max(8)),
});

// ---- object finder: picks from candidates the backend retrieved, or nothing ----

export const ObjectChoiceSchema = z.object({
  /** Catalog id from the candidate list, or null when none of them is the thing being taught. */
  objectId: z.preprocess((v) => (v === '' ? null : v), z.string().max(80).nullable().catch(null)),
  reason: clean(160).default(''),
});

// ---- beat director: one call per beat, run in parallel after the outline ----

export const EquipmentCueSchema = z.object({
  /** Action id from the object's action manifest, e.g. `separate_stage`, `ignite`, `cutaway`, `explode`, `highlight`. */
  action: clean(40).pipe(z.string().min(1)),
  part: opt(clean(40)),
  params: opt(z.record(z.string().max(30), z.union([z.string().max(60), z.number(), z.boolean()]))),
});

export const LineSchema = z.object({
  /** One or two spoken sentences. */
  text: clean(400).pipe(z.string().min(2)),
  emotion: pick(EMOTIONS, 'neutral'),
  gesture: pick(GESTURES, 'explain'),
  /** Free text matched against the body clip library, overrides `gesture` when it finds something. */
  bodyQuery: opt(clean(60)),
  /** Camera for this line. Leave empty to let the camera operator decide from the rules. */
  shot: opt(pick(SHOTS, 'front')),
  look: opt(z.enum(['student', 'board', 'equipment'])),
  zone: opt(pick(ZONES, 'home')),
  equipment: lenientArray(EquipmentCueSchema, 3),
  /** Index of a board bullet to highlight while this line plays. */
  highlight: opt(z.number().int().min(0).max(20)),
});

export const BeatDirectionSchema = z.object({
  title: clean(80).pipe(z.string().min(1)),
  lighting: pick(LIGHTING_PRESETS, 'presentation'),
  slide: SlideSchema,
  objectId: opt(z.string().max(80).nullable()),
  image: opt(z.object({ query: clean(60), caption: clean(120).default('') })),
  lines: z.preprocess((v) => (Array.isArray(v) ? v.slice(0, 8) : v), z.array(LineSchema).min(1).max(8)),
});

export type Outline = z.output<typeof OutlineSchema>;
export type OutlineBeat = z.output<typeof OutlineBeatSchema>;
export type ObjectChoice = z.output<typeof ObjectChoiceSchema>;
export type BeatDirection = z.output<typeof BeatDirectionSchema>;
export type Line = z.output<typeof LineSchema>;
export type EquipmentCue = z.output<typeof EquipmentCueSchema>;

/** Resolved image the backend attaches after searching Unsplash. Hotlinked, with the attribution Unsplash requires. */
export const BoardImageSchema = z.object({
  url: z.string().url().max(600),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: clean(200).default(''),
  author: clean(80),
  authorUrl: z.string().url().max(300),
  sourceUrl: z.string().url().max(300),
  provider: z.enum(['unsplash', 'wikimedia']),
});
export type BoardImage = z.output<typeof BoardImageSchema>;
