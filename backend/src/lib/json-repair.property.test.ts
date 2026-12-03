import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { JsonRepairError, parseModelJson, parseModelJsonDetailed, parseModelJsonTail, repairJson } from './json-repair';
import { validateDirection } from '../director/validate';

// JSON has no negative zero, so compare against what JSON itself would read back.
const canon = (v: unknown) => JSON.parse(JSON.stringify(v));

const jsonObject = fc.dictionary(fc.string({ maxLength: 8 }), fc.jsonValue(), { maxKeys: 6 });

// Strings that look like the markup the repair code reacts to.
const nastyString = fc.oneof(
  fc.string(),
  fc.constantFrom('<think>x</think>', '<thinking>', '```json', '```', '{', '}', '[', ']', '\\', '"', ',}', ' '),
);
const nastyObject = fc.dictionary(fc.string({ maxLength: 8 }), nastyString, { maxKeys: 5 });

describe('parseModelJson invariants', () => {
  it('round trips any JSON object', () => {
    fc.assert(fc.property(jsonObject, (v) => {
      expect(parseModelJson(JSON.stringify(v))).toEqual(canon(v));
    }));
  });

  it('round trips objects whose strings contain markup, braces and fences', () => {
    fc.assert(fc.property(nastyObject, (v) => {
      expect(parseModelJson(JSON.stringify(v))).toEqual(canon(v));
    }));
  });

  it('finds the object inside prose and a code fence', () => {
    fc.assert(fc.property(nastyObject, fc.constantFrom('', 'json', 'JSON'), (v, lang) => {
      const wrapped = `Here is the lesson:\n\`\`\`${lang}\n${JSON.stringify(v, null, 2)}\n\`\`\`\nHope that helps.`;
      expect(parseModelJson(wrapped)).toEqual(canon(v));
    }));
  });

  it('ignores a reasoning block in front of the answer', () => {
    fc.assert(fc.property(jsonObject, fc.string().filter((s) => !s.includes('</think>')), (v, thought) => {
      expect(parseModelJson(`<think>${thought}</think>\n${JSON.stringify(v)}`)).toEqual(canon(v));
    }));
  });

  it('only ever fails with JsonRepairError, whatever the input', () => {
    fc.assert(fc.property(fc.string({ maxLength: 300 }), (s) => {
      try {
        parseModelJson(s);
      } catch (err) {
        expect(err).toBeInstanceOf(JsonRepairError);
      }
    }));
  });

  it('recovers a parseable object or fails cleanly from any truncation', () => {
    fc.assert(fc.property(nastyObject, fc.nat(), (v, cut) => {
      const full = JSON.stringify(v);
      const prefix = full.slice(0, cut % (full.length + 1));
      try {
        const out = parseModelJson(prefix);
        expect(typeof out).toBe('object');
      } catch (err) {
        expect(err).toBeInstanceOf(JsonRepairError);
      }
    }));
  });

  it('repairing twice gives the same text as repairing once', () => {
    fc.assert(fc.property(nastyObject, fc.nat(), (v, cut) => {
      const full = JSON.stringify(v);
      let once: string;
      try {
        once = repairJson(full.slice(0, cut % (full.length + 1)));
        JSON.parse(once);
      } catch {
        return; // nothing recoverable, so there is nothing to compare
      }
      expect(repairJson(once)).toBe(once);
    }));
  });
});

describe('output that was cut off', () => {
  const word = fc.stringMatching(/^[A-Za-z]{2,9}$/);
  const sentence = fc.array(word, { minLength: 2, maxLength: 7 }).map((w) => `${w.join(' ')}.`);
  // The director validator capitalises the first letter of a line.
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const directionText = fc.record({ title: word, lines: fc.array(fc.record({ text: sentence, emotion: fc.constantFrom('happy', 'curious', 'neutral') }), { minLength: 1, maxLength: 6 }) });

  it('reports every proper prefix of an object as truncated, or refuses it', () => {
    fc.assert(fc.property(jsonObject, fc.nat(), (v, n) => {
      const text = JSON.stringify(v);
      const cut = text.slice(0, n % text.length);
      try {
        expect(parseModelJsonDetailed(cut).truncated).toBe(true);
      } catch (err) {
        expect(err).toBeInstanceOf(JsonRepairError);
      }
    }), { numRuns: 300 });
  });

  it('never plays half of a line: whatever the cut point, kept lines are whole lines of the original', () => {
    fc.assert(fc.property(directionText, fc.nat(), (v, n) => {
      const text = JSON.stringify(v);
      const cut = text.slice(0, 1 + (n % (text.length - 1)));
      let kept: string[] = [];
      try {
        kept = validateDirection(parseModelJsonTail(cut, { lists: ['lines'] })).value.lines.map((l) => l.text);
      } catch (err) {
        expect(['DirectionError', 'JsonRepairError']).toContain((err as Error).name);
        return;
      }
      const whole = v.lines.map((l) => cap(l.text));
      for (const t of kept) expect(whole).toContain(t);
      // and they come from the front of the list, in order
      expect(kept).toEqual(whole.slice(0, kept.length));
    }), { numRuns: 500 });
  });

  it('keeps every line when the cut falls after the lines are done', () => {
    fc.assert(fc.property(directionText, (v) => {
      const text = JSON.stringify({ ...v, image: { query: 'rocket launch', caption: 'cut here' } });
      const cut = text.slice(0, text.indexOf('"image"') + 12);
      expect(validateDirection(parseModelJsonTail(cut, { lists: ['lines'] })).value.lines.map((l) => l.text)).toEqual(v.lines.map((l) => cap(l.text)));
    }));
  });

  it('keeps the closing brackets cheap: deep nesting with many commas stays fast and small', () => {
    const depth = 6000;
    const text = `{"a":${'['.repeat(depth)}${'1,'.repeat(6000)}`;
    const started = Date.now();
    try {
      parseModelJson(text);
    } catch (err) {
      expect(err).toBeInstanceOf(JsonRepairError);
    }
    expect(Date.now() - started).toBeLessThan(1500);
  });
});
