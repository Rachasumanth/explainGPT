// The single place a director agent's output is checked against the premade lists and the chosen object's
// manifest (DS-6, SEC-502). It never trusts a name: anything unknown is dropped and counted, so the caller can
// decide to retry. Output is always built from known keys only, so nothing a model sends can ride along (SEC-101).
import { z } from 'zod';
import {
  BeatDirectionSchema,
  LIGHTING_PRESETS,
  SHOTS,
  type BeatDirection,
  type OutlineBeat,
} from '../lib/direction';
import { EMOTIONS, GESTURES, ZONES, safeSlice, stripHtml, type Slide } from '../lib/schema';
import { DoubtDirectionSchema, type DoubtDirection } from './api';
import type { CatalogObject } from './catalog';

// EC2-9: every object supports these.
export const COMMON_ACTIONS = ['highlight', 'isolate', 'explode', 'assemble', 'rotate', 'reset', 'label'] as const;
const NEEDS_PART = new Set<string>(['highlight', 'isolate', 'label']);
// Shots that look at the table. Without an object on it they would frame an empty table (DS-4).
const OBJECT_SHOTS = new Set<string>(['table', 'lab_bench', 'ots_tool', 'object_closeup']);
const LOOKS = ['student', 'board', 'equipment'] as const;

export const MAX_DOUBT_WORDS = 120;

export class DirectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DirectionError';
  }
}

export interface ValidationStats {
  /** Named things the agent asked for: shots, lighting, object id, equipment cues. */
  cues: number;
  dropped: number;
  problems: string[];
}

export interface Validated<T> {
  value: T;
  stats: ValidationStats;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const norm = (v: unknown): string | undefined =>
  typeof v === 'string' ? v.slice(0, 80).trim().toLowerCase().replace(/[\s-]+/g, '_') : undefined;
const shown = (v: unknown) => JSON.stringify(typeof v === 'string' ? safeSlice(v, 30) : typeof v);
const inList = (list: readonly string[], v: string | undefined): v is string => v !== undefined && list.includes(v);

// Spoken text: no markup, no markdown markers, no emoji, no symbols a voice cannot read.
export function speakableText(v: unknown): string {
  if (typeof v !== 'string') return '';
  return safeSlice(
    stripHtml(safeSlice(v, 1000))
      .replace(/[*_`#>~|]+/g, '')
      // The rest of an emoji sequence: skin tones, joiners, variation selectors, keycaps and flag letters.
      .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200d\ufe0f\u20e3]/gu, '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
    400,
  );
}

// She cannot hear the student during a beat, so a line that opens by praising an answer is made up. Only the
// opening phrase goes, the rest of the sentence stays. Bounded alternations, anchored, so no backtracking cost.
const PRETEND_LISTENING = /^(?:(?:great|good|nice|excellent|perfect|awesome|wonderful|fantastic) (?:choice|answer|question|point|guess|start|idea|thinking|job|one)|exactly|precisely|spot on|that'?s (?:right|correct|it))[!.,;:\s]+/i;

export function withoutPretendedListening(text: string): string {
  const rest = text.replace(PRETEND_LISTENING, '');
  return rest.length >= 2 ? rest.charAt(0).toUpperCase() + rest.slice(1) : text;
}

function bodyQuery(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const q = v.slice(0, 120).replace(/[^a-zA-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  return q || undefined;
}

class Tally {
  cues = 0;
  dropped = 0;
  problems: string[] = [];
  keep() {
    this.cues++;
  }
  drop(problem: string) {
    this.cues++;
    this.dropped++;
    this.note(problem);
  }
  note(problem: string) {
    if (this.problems.length < 12) this.problems.push(problem);
  }
  stats(): ValidationStats {
    return { cues: this.cues, dropped: this.dropped, problems: this.problems };
  }
}

interface Resolver {
  actions: Set<string>;
  part(name: unknown): string | undefined;
}

function resolverFor(object: CatalogObject | undefined): Resolver | undefined {
  if (!object) return undefined;
  const actions = new Set<string>([...COMMON_ACTIONS, ...object.actions.map((a) => norm(a.id) ?? '')]);
  const byName = new Map<string, string>();
  for (const p of object.parts) {
    byName.set(stripPartPrefix(norm(p.id) ?? ''), p.id);
    const label = norm(p.label);
    if (label && !byName.has(label)) byName.set(label, p.id);
  }
  return { actions, part: (name) => byName.get(stripPartPrefix(norm(name) ?? '')) };
}

const stripPartPrefix = (s: string) => (s.startsWith('part_') ? s.slice(5) : s);

function cleanParams(v: unknown): Record<string, string | number | boolean> | undefined {
  if (!isRec(v)) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, val] of Object.entries(v).slice(0, 4)) {
    if (k === '__proto__' || k.length > 30) continue;
    if (typeof val === 'number' && Number.isFinite(val)) out[k] = val;
    else if (typeof val === 'boolean') out[k] = val;
    else if (typeof val === 'string') out[k] = safeSlice(stripHtml(val), 60);
  }
  return Object.keys(out).length ? out : undefined;
}

function cleanCues(raw: unknown, resolver: Resolver | undefined, tally: Tally, at: string): Rec[] {
  if (!Array.isArray(raw)) return [];
  const out: Rec[] = [];
  for (const item of raw.slice(0, 3)) {
    if (!isRec(item)) {
      tally.drop(`${at}: an equipment cue must be an object`);
      continue;
    }
    const action = norm(item.action);
    if (!resolver) {
      tally.drop(`${at}: no object is on the table, so equipment cues are not allowed`);
      continue;
    }
    if (!action || !resolver.actions.has(action)) {
      tally.drop(`${at}: unknown action ${shown(item.action)}`);
      continue;
    }
    let part: string | undefined;
    if (item.part !== undefined && item.part !== null && item.part !== '') {
      part = resolver.part(item.part);
      if (!part) {
        tally.drop(`${at}: unknown part ${shown(item.part)}`);
        continue;
      }
    }
    if (NEEDS_PART.has(action) && !part) {
      tally.drop(`${at}: action ${action} needs a part`);
      continue;
    }
    tally.keep();
    out.push({ action, ...(part ? { part } : {}), ...(cleanParams(item.params) ? { params: cleanParams(item.params) } : {}) });
  }
  if (raw.length > 3) tally.note(`${at}: at most 3 equipment cues per line`);
  return out;
}

// Invalid enum values are fixed up by the schema defaults. They are noted so a retry can say so, but they are not cues.
function checkEnum(list: readonly string[], raw: unknown, tally: Tally, label: string): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  const v = norm(raw);
  if (inList(list, v)) return v;
  tally.note(`${label}: ${shown(raw)} is not in the list`);
  return undefined;
}

function cleanLine(raw: unknown, i: number, resolver: Resolver | undefined, tally: Tally): Rec | undefined {
  const at = `line ${i + 1}`;
  if (!isRec(raw)) {
    tally.note(`${at}: must be an object`);
    return undefined;
  }
  const text = withoutPretendedListening(speakableText(raw.text));
  if (text.length < 2) {
    tally.note(`${at}: text is missing`);
    return undefined;
  }
  const line: Rec = { text };
  const emotion = checkEnum(EMOTIONS, raw.emotion, tally, `${at} emotion`);
  if (emotion) line.emotion = emotion;
  const gesture = checkEnum(GESTURES, raw.gesture, tally, `${at} gesture`);
  if (gesture) line.gesture = gesture;
  const zone = checkEnum(ZONES, raw.zone, tally, `${at} zone`);
  if (zone) line.zone = zone;
  const query = bodyQuery(raw.bodyQuery);
  if (query) line.bodyQuery = query;

  if (raw.shot !== undefined && raw.shot !== null && raw.shot !== '') {
    const shot = norm(raw.shot);
    if (!inList(SHOTS, shot)) tally.drop(`${at}: unknown shot ${shown(raw.shot)}`);
    else if (!resolver && OBJECT_SHOTS.has(shot)) tally.drop(`${at}: shot ${shot} frames the table, but no object is on it`);
    else {
      tally.keep();
      line.shot = shot;
    }
  }

  const look = norm(raw.look);
  if (inList(LOOKS, look)) line.look = look === 'equipment' && !resolver ? 'board' : look;
  else if (raw.look !== undefined && raw.look !== null) tally.note(`${at} look: ${shown(raw.look)} is not in the list`);

  line.equipment = cleanCues(raw.equipment, resolver, tally, at);
  if (typeof raw.highlight === 'number' && Number.isInteger(raw.highlight) && raw.highlight >= 0 && raw.highlight <= 20) line.highlight = raw.highlight;
  return line;
}

// Greetings belong to the first line of the first beat. Anywhere else they are fixed quietly, because a model that
// opens every beat with a wave makes the teacher greet the student six times.
function demoteGreetings(lines: Rec[], position: BeatContext['position']): void {
  if (!position) return;
  lines.forEach((line, i) => {
    if (position.index === 0 && i === 0) return;
    if (line.emotion === 'warm_welcome') line.emotion = 'happy';
    if (line.gesture === 'open_welcome' || line.gesture === 'wave_greet') line.gesture = 'explain';
  });
}

// "Stay where you are" is the default, so naming the zone she is already in says nothing.
function dropRepeatedZones(lines: Rec[]): void {
  let last: unknown;
  for (const line of lines) {
    if (line.zone !== undefined && line.zone === last) delete line.zone;
    else if (line.zone !== undefined) last = line.zone;
  }
}

function cleanLines(raw: unknown, max: number, resolver: Resolver | undefined, tally: Tally): Rec[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new DirectionError('lines: must be an array of 1 to 8 line objects');
  const lines: Rec[] = [];
  raw.slice(0, max).forEach((r, i) => {
    const line = cleanLine(r, i, resolver, tally);
    if (line) lines.push(line);
  });
  if (!lines.length) throw new DirectionError('lines: no line had usable text');
  if (raw.length > max) tally.note(`lines: at most ${max} lines`);
  return lines;
}

// highlight points at a bullet or a diagram node, so it has to exist on the slide.
function highlightLimit(slide: Slide): number {
  if (slide.layout === 'diagram') return slide.diagramNodes.length;
  if (slide.layout === 'bullets') return slide.bullets.length;
  if (slide.layout === 'compare') return Math.max(slide.leftColumn?.items.length ?? 0, slide.rightColumn?.items.length ?? 0);
  if (slide.layout === 'table') return slide.tableRows.length;
  return 0;
}

function describe(err: z.ZodError): string {
  return err.issues
    .slice(0, 6)
    .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('; ');
}

export interface BeatContext {
  /** Where the beat sits in the lesson. Without it the greeting rules below are not applied. */
  position?: { index: number; total: number };
  /** The object the finder chose. Undefined means board only. */
  object?: CatalogObject;
  /** Used to fill in what a weak model left out. */
  outlineBeat?: OutlineBeat;
}

export function validateDirection(raw: unknown, ctx: BeatContext = {}): Validated<BeatDirection> {
  if (!isRec(raw)) throw new DirectionError('the answer must be one JSON object');
  const tally = new Tally();
  const resolver = resolverFor(ctx.object);
  const lines = cleanLines(raw.lines, 8, resolver, tally);
  demoteGreetings(lines, ctx.position);
  dropRepeatedZones(lines);

  let lighting = raw.lighting;
  const lightingName = norm(lighting);
  if (inList(LIGHTING_PRESETS, lightingName)) {
    tally.keep();
    lighting = ctx.position && ctx.position.index > 0 && lightingName === 'warm_welcome' ? 'presentation' : lightingName;
  } else {
    if (lighting !== undefined && lighting !== null) tally.drop(`lighting: ${shown(lighting)} is not a preset`);
    lighting = undefined;
  }

  // The chosen object is known to the backend. The agent only echoes it, so a wrong echo is replaced, never believed.
  const echoed = typeof raw.objectId === 'string' && raw.objectId.trim() ? raw.objectId.trim() : undefined;
  if (echoed) {
    if (ctx.object && echoed === ctx.object.id) tally.keep();
    else tally.drop(`objectId: ${shown(echoed)} is not the object on the table`);
  }

  let slide: unknown = raw.slide;
  if (!isRec(slide)) {
    tally.note('slide: missing, built from the outline');
    slide = { layout: 'bullets', title: ctx.outlineBeat?.title ?? 'Slide', bullets: ctx.outlineBeat?.keyPoints ?? [] };
  }

  const image = isRec(raw.image) && typeof raw.image.query === 'string' && raw.image.query.trim()
    ? { query: raw.image.query, caption: typeof raw.image.caption === 'string' ? raw.image.caption : '' }
    : undefined;

  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title : (ctx.outlineBeat?.title ?? 'Next');
  const parsed = BeatDirectionSchema.safeParse({
    title,
    lighting,
    slide,
    objectId: ctx.object?.id ?? null,
    image,
    lines,
  });
  if (!parsed.success) throw new DirectionError(describe(parsed.error));

  const direction = parsed.data;
  const limit = highlightLimit(direction.slide);
  for (const line of direction.lines) {
    if (line.highlight !== undefined && line.highlight >= limit) {
      tally.note(`a highlight index is past the end of the slide (${limit} items)`);
      delete line.highlight;
    }
  }
  return { value: direction, stats: tally.stats() };
}

function limitWords(lines: Rec[], max: number): Rec[] {
  const out: Rec[] = [];
  let used = 0;
  for (const line of lines) {
    const words = String(line.text).split(' ');
    if (used + words.length <= max) {
      out.push(line);
      used += words.length;
      continue;
    }
    // Keep a partial last line only if it can end on a sentence, otherwise stop before it.
    const room = max - used;
    const cut = words.slice(0, Math.max(0, room)).join(' ');
    const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
    if (stop > 0) out.push({ ...line, text: cut.slice(0, stop + 1) });
    break;
  }
  return out;
}

export interface DoubtContext {
  object?: CatalogObject;
}

export function validateDoubtDirection(raw: unknown, ctx: DoubtContext = {}): Validated<DoubtDirection> {
  if (!isRec(raw)) throw new DirectionError('the answer must be one JSON object');
  const tally = new Tally();
  const resolver = resolverFor(ctx.object);
  const lines = limitWords(cleanLines(raw.lines, 3, resolver, tally), MAX_DOUBT_WORDS);
  if (!lines.length) throw new DirectionError('lines: the answer is empty or its first line is over 120 words');
  const parsed = DoubtDirectionSchema.safeParse({ slide: isRec(raw.slide) ? raw.slide : undefined, objectId: ctx.object?.id ?? null, lines });
  if (!parsed.success) throw new DirectionError(describe(parsed.error));
  return { value: parsed.data, stats: tally.stats() };
}

/** More than half of the cues were dropped, which DS-6 treats as a reason to retry the beat once. */
export function needsRetry(stats: ValidationStats): boolean {
  return stats.cues > 0 && stats.dropped * 2 > stats.cues;
}
