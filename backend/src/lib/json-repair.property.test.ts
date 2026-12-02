import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { JsonRepairError, parseModelJson, repairJson } from './json-repair';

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
