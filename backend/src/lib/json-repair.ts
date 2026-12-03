// Models wrap JSON in prose or fences, leave trailing commas, put raw newlines in
// strings, or get cut off by a token limit. This recovers those cases and nothing else.

const CLOSER_FOR: Record<string, string> = { '{': '}', '[': ']' };
const VALID_ESCAPES = new Set(['"', '\\', '/', 'b', 'f', 'n', 'r', 't', 'u']);

export class JsonRepairError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JsonRepairError';
  }
}

const THINK_OPEN = /<think(?:ing)?>/i;

// Reasoning models emit <think> blocks before the answer, and those may contain braces.
// Only blocks that start before the first brace outside a block are removed. A literal
// "<think>" inside a JSON string value belongs to the data and must survive.
function stripNoise(raw: string): string {
  let text = raw.replace(/^\uFEFF/, '');
  for (;;) {
    const open = THINK_OPEN.exec(text);
    if (!open) return text;
    const brace = text.indexOf('{');
    if (brace >= 0 && brace < open.index) return text;
    const close = /<\/think(?:ing)?>/i.exec(text.slice(open.index + open[0].length));
    if (!close) return text.slice(0, open.index);
    text = text.slice(0, open.index) + text.slice(open.index + open[0].length + close.index + close[0].length);
  }
}

// A code fence only counts when it opens the JSON, so "```" inside a string value is left alone.
function startOfJson(text: string): number {
  const fence = text.match(/```(?:json|JSON)?\s*(?=\{)/);
  const from = fence ? (fence.index ?? 0) + fence[0].length : 0;
  return text.indexOf('{', from);
}

interface Snapshot {
  outLength: number;
  stack: string[];
}

// Only the most recent commas are kept as places to cut back to. Each one copies the open-bracket stack, so keeping
// all of them cost depth times commas: 5 000 nested arrays with 5 000 commas, about 16 KB of output, held 25 million
// entries. The last comma that works is nearly always one of the last few, because every comma after a valid prefix works.
const MAX_SAFE_POINTS = 64;

export interface Repaired {
  text: string;
  /** The input ended before the first top-level object closed, so the text was completed by guessing. */
  truncated: boolean;
  /**
   * Truncated, but between two items of the top-level object or of one of its arrays: a closed string, object or array
   * with nothing half written after it. A cut inside the last item of a list (a beat or a line) is not complete, even
   * when the repair closed that item, because the keys after the cut are missing.
   */
  tailComplete: boolean;
}

// Returns text that is more likely to parse. Stops at the end of the first complete top-level object.
export function repairJson(input: string): string {
  return repairJsonDetailed(input).text;
}

export function repairJsonDetailed(input: string): Repaired {
  const text = stripNoise(input);
  const start = startOfJson(text);
  if (start < 0) throw new JsonRepairError('no JSON object found in model output');

  const out: string[] = [];
  const stack: string[] = [];
  const safePoints: Snapshot[] = [];
  let inString = false;
  let finished = false;

  const dropTrailingComma = () => {
    for (let i = out.length - 1; i >= 0; i--) {
      const ch = out[i]!;
      if (/\s/.test(ch)) continue;
      if (ch === ',') out.splice(i, 1);
      return;
    }
  };

  for (let i = start; i < text.length && !finished; i++) {
    const ch = text[i]!;

    if (inString) {
      if (ch === '\\') {
        const next = text[i + 1];
        if (next !== undefined && VALID_ESCAPES.has(next)) {
          out.push(ch, next);
        } else if (next !== undefined) {
          out.push(next); // a stray escape like \' is dropped, the character stays
        }
        i++;
      } else if (ch === '"') {
        inString = false;
        out.push(ch);
      } else if (ch === '\n') out.push('\\n');
      else if (ch === '\r') continue;
      else if (ch === '\t') out.push('\\t');
      else if (ch < ' ') continue;
      else out.push(ch);
      continue;
    }

    if (ch === '"') {
      inString = true;
      out.push(ch);
    } else if (ch === '{' || ch === '[') {
      stack.push(ch);
      out.push(ch);
    } else if (ch === '}' || ch === ']') {
      const opener = ch === '}' ? '{' : '[';
      const depth = stack.lastIndexOf(opener);
      if (depth < 0) continue; // closer with no opener
      dropTrailingComma();
      // Close anything left open between here and the matching opener.
      while (stack.length - 1 > depth) {
        dropTrailingComma();
        out.push(CLOSER_FOR[stack.pop()!]!);
      }
      stack.pop();
      out.push(ch);
      if (stack.length === 0) finished = true;
    } else if (ch === ',') {
      safePoints.push({ outLength: out.length, stack: [...stack] });
      if (safePoints.length > MAX_SAFE_POINTS) safePoints.shift();
      out.push(ch);
    } else {
      out.push(ch);
    }
  }

  if (finished) return { text: out.join(''), truncated: false, tailComplete: true };

  // Truncated output. First try closing everything that is open.
  const closeAll = (parts: string[], open: string[]): string => {
    const copy = [...parts];
    for (let i = copy.length - 1; i >= 0; i--) {
      const c = copy[i]!;
      if (/\s/.test(c)) continue;
      if (c === ',') copy.splice(i, 1);
      break;
    }
    return copy.join('') + [...open].reverse().map((o) => CLOSER_FOR[o]).join('');
  };

  const lastSignificant = [...out].reverse().find((c) => !/\s/.test(c));
  const tailComplete = !inString && stack.length <= 2 && (lastSignificant === '}' || lastSignificant === ']' || lastSignificant === '"');
  const tail = inString ? [...out, '"'] : out;
  const naive = closeAll(tail, stack);
  if (isParseable(naive)) return { text: naive, truncated: true, tailComplete };

  // The cut landed mid key or mid value. Go back to the last complete element.
  for (let i = safePoints.length - 1; i >= 0; i--) {
    const sp = safePoints[i]!;
    const candidate = closeAll(out.slice(0, sp.outLength), sp.stack);
    // Cut back to a comma. A comma between items leaves finished items. A comma inside the last item leaves that item
    // with only some of its keys.
    if (isParseable(candidate)) return { text: candidate, truncated: true, tailComplete: sp.stack.length <= 2 };
  }
  return { text: naive, truncated: true, tailComplete: false };
}

function isParseable(s: string): boolean {
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
}

export interface ParsedModelJson {
  value: unknown;
  truncated: boolean;
  tailComplete: boolean;
}

// Strict parse first, on the untouched text, so well-formed output is never rewritten.
export function parseModelJsonDetailed(raw: string): ParsedModelJson {
  const trimmed = raw.replace(/^\uFEFF/, '').trim();
  const fenced = trimmed.match(/^```(?:json|JSON)?\s*\n?([\s\S]*?)\n?```\s*$/);
  for (const candidate of fenced ? [trimmed, fenced[1]!] : [trimmed]) {
    try {
      return { value: JSON.parse(candidate), truncated: false, tailComplete: true };
    } catch {
      // try the next candidate, then repair
    }
  }
  const repaired = repairJsonDetailed(raw);
  try {
    return { value: JSON.parse(repaired.text), truncated: repaired.truncated, tailComplete: repaired.tailComplete };
  } catch (err) {
    throw new JsonRepairError(`could not parse model JSON: ${(err as Error).message}`);
  }
}

export function parseModelJson(raw: string): unknown {
  return parseModelJsonDetailed(raw).value;
}

export interface TailRule {
  /** Keys whose array may lose its last item when the output was cut off. Lines and beats. */
  lists?: readonly string[];
  /** Keys that hold the spoken text itself. A cut inside one of them is a half sentence, so it fails. */
  text?: readonly string[];
}

// A provider that runs out of tokens stops in the middle of the last thing it wrote, and repairJson closes the
// brackets so the result parses. For a list the cut item is dropped, because a half line or beat would be played as if
// it were whole. For the one spoken answer there is nothing to drop, so the output fails and the cascade asks again.
export function parseModelJsonTail(raw: string, rule: TailRule): unknown {
  const { value, truncated, tailComplete } = parseModelJsonDetailed(raw);
  if (!truncated || tailComplete || typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const keys = Object.keys(value);
  const last = keys[keys.length - 1];
  if (last === undefined) return value;
  const item = (value as Record<string, unknown>)[last];
  if (rule.lists?.includes(last) && Array.isArray(item)) return { ...value, [last]: item.slice(0, -1) };
  if (rule.text?.includes(last)) throw new JsonRepairError(`the output was cut off in the middle of "${last}". Write a shorter answer and finish the JSON.`);
  return value;
}
