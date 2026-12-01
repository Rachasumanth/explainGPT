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

// Reasoning models emit <think> blocks before the answer, and those may contain braces.
function stripNoise(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '')
    .replace(/<think(?:ing)?>[\s\S]*$/i, '');
}

function startOfJson(text: string): number {
  const fence = text.match(/```(?:json|JSON)?\s*\n?/);
  const from = fence ? (fence.index ?? 0) + fence[0].length : 0;
  const brace = text.indexOf('{', from);
  return brace;
}

interface Snapshot {
  outLength: number;
  stack: string[];
}

// Returns text that is more likely to parse. Stops at the end of the first complete top-level object.
export function repairJson(input: string): string {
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
      out.push(ch);
    } else {
      out.push(ch);
    }
  }

  if (finished) return out.join('');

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

  const tail = inString ? [...out, '"'] : out;
  const naive = closeAll(tail, stack);
  if (isParseable(naive)) return naive;

  // The cut landed mid key or mid value. Go back to the last complete element.
  for (let i = safePoints.length - 1; i >= 0; i--) {
    const sp = safePoints[i]!;
    const candidate = closeAll(out.slice(0, sp.outLength), sp.stack);
    if (isParseable(candidate)) return candidate;
  }
  return naive;
}

function isParseable(s: string): boolean {
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
}

// Strict parse first so well-formed output is never touched.
export function parseModelJson(raw: string): unknown {
  const stripped = stripNoise(raw).trim();
  const fenced = stripped.match(/^```(?:json|JSON)?\s*\n?([\s\S]*?)\n?```\s*$/);
  const direct = fenced ? fenced[1]! : stripped;
  try {
    return JSON.parse(direct);
  } catch {
    // fall through to repair
  }
  const repaired = repairJson(raw);
  try {
    return JSON.parse(repaired);
  } catch (err) {
    throw new JsonRepairError(`could not parse model JSON: ${(err as Error).message}`);
  }
}
