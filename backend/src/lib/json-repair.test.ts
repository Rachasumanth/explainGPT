import { describe, expect, it } from 'vitest';
import { JsonRepairError, parseModelJson } from './json-repair';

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
