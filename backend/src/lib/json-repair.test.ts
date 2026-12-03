import { describe, expect, it } from 'vitest';
import { JsonRepairError, parseModelJson, parseModelJsonDetailed, parseModelJsonTail } from './json-repair';

describe('parseModelJson', () => {
  it('parses clean JSON untouched', () => {
    expect(parseModelJson('{"a":1,"b":[1,2]}')).toEqual({ a: 1, b: [1, 2] });
  });

  it('unwraps code fences and surrounding prose', () => {
    expect(parseModelJson('Sure! Here it is:\n```json\n{"a":1}\n```\nEnjoy.')).toEqual({ a: 1 });
    expect(parseModelJson('Result: {"a":{"b":2}} hope that helps')).toEqual({ a: { b: 2 } });
  });

  it('removes trailing commas', () => {
    expect(parseModelJson('{"a":[1,2,],"b":{"c":1,},}')).toEqual({ a: [1, 2], b: { c: 1 } });
  });

  it('escapes raw newlines and tabs inside strings', () => {
    expect(parseModelJson('{"a":"line1\nline2\tx"}')).toEqual({ a: 'line1\nline2\tx' });
  });

  it('drops invalid escapes but keeps the character', () => {
    expect(parseModelJson("{\"a\":\"it\\'s\"}")).toEqual({ a: "it's" });
  });

  it('ignores braces inside strings', () => {
    expect(parseModelJson('{"a":"}{ not a brace","b":1}')).toEqual({ a: '}{ not a brace', b: 1 });
  });

  it('ignores reasoning blocks that contain braces', () => {
    expect(parseModelJson('<think>maybe {"x": </think>{"a":1}')).toEqual({ a: 1 });
  });

  it('closes brackets when output is cut off', () => {
    expect(parseModelJson('{"a":[1,2,3')).toEqual({ a: [1, 2, 3] });
    expect(parseModelJson('{"a":{"b":"text')).toEqual({ a: { b: 'text' } });
  });

  it('falls back to the last complete element when cut mid key', () => {
    expect(parseModelJson('{"a":1,"b":2,"c')).toEqual({ a: 1, b: 2 });
    expect(parseModelJson('{"a":[{"x":1},{"x":2},{"x":')).toEqual({ a: [{ x: 1 }, { x: 2 }] });
    expect(parseModelJson('{"a":1,"b":')).toEqual({ a: 1 });
  });

  it('repairs a mismatched closer', () => {
    expect(parseModelJson('{"a":[1,2}')).toEqual({ a: [1, 2] });
  });

  it('stops at the first complete object', () => {
    expect(parseModelJson('{"a":1} {"b":2}')).toEqual({ a: 1 });
  });

  it('throws when there is no object', () => {
    expect(() => parseModelJson('I cannot help with that.')).toThrow(JsonRepairError);
    expect(() => parseModelJson('')).toThrow(JsonRepairError);
  });
});

describe('literal markup inside string values', () => {
  const data = { note: 'wrap it in <think>tags</think> like so', code: '```js\nlet a = {};```' };

  it('keeps <think> text and code fences in well-formed JSON', () => {
    expect(parseModelJson(JSON.stringify(data))).toEqual(data);
  });

  it('keeps them when the output also needs repair', () => {
    expect(parseModelJson(JSON.stringify(data).replace(/}$/, ',}'))).toEqual(data);
  });

  it('still drops a reasoning block that comes before the answer', () => {
    expect(parseModelJson('<think>maybe {"x":0}</think>{"a":1}')).toEqual({ a: 1 });
    expect(() => parseModelJson('<thinking>unfinished {"x":0}')).toThrow(JsonRepairError);
  });
});

describe('truncated output', () => {
  const cutLessonLines = '{"title":"T","lines":[{"text":"First line is whole."},{"text":"Second line is whole."},{"text":"Third line is cu';

  it('says so, and not for output that merely has prose around it', () => {
    expect(parseModelJsonDetailed(cutLessonLines).truncated).toBe(true);
    expect(parseModelJsonDetailed('{"a":1}').truncated).toBe(false);
    expect(parseModelJsonDetailed('Sure! {"a":1} Hope that helps.').truncated).toBe(false);
    expect(parseModelJsonDetailed('```json\n{"a":1,}\n```').truncated).toBe(false);
  });

  it('drops the item that was cut in the middle, and only that one', () => {
    const v = parseModelJsonTail(cutLessonLines, { lists: ['lines'] }) as { lines: { text: string }[] };
    expect(v.lines.map((l) => l.text)).toEqual(['First line is whole.', 'Second line is whole.']);
  });

  it('keeps every item when the cut is after a finished one', () => {
    const v = parseModelJsonTail('{"title":"T","lines":[{"text":"One."},{"text":"Two."}', { lists: ['lines'] }) as { lines: unknown[] };
    expect(v.lines).toHaveLength(2);
  });

  it('keeps a whole list when the cut came after it', () => {
    const v = parseModelJsonTail('{"lines":[{"text":"One."},{"text":"Two."}],"image":{"query":"rock', { lists: ['lines'] }) as { lines: unknown[] };
    expect(v.lines).toHaveLength(2);
  });

  it('refuses a spoken answer that stops in the middle of a sentence', () => {
    expect(() => parseModelJsonTail('{"answer":"Light bends because it slows do', { text: ['answer'] })).toThrow(JsonRepairError);
    expect(() => parseModelJsonTail('{"answer":"Light bends.","emotion":"hap', { text: ['answer'] })).not.toThrow();
  });

  it('does not touch output that arrived whole', () => {
    expect(parseModelJsonTail('{"lines":[1,2,3]}', { lists: ['lines'], text: ['lines'] })).toEqual({ lines: [1, 2, 3] });
  });

  it('leaves prototype keys alone when it drops an item', () => {
    const v = parseModelJsonTail('{"lines":[1,2,3,4],"__proto__":{"polluted":1},"x":"cut', { lists: ['x'] }) as any;
    expect(v.polluted).toBeUndefined();
    expect(({} as any).polluted).toBeUndefined();
  });
});
