import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BeatDirectionSchema, SHOTS } from '../lib/direction';
import { COMMON_ACTIONS, DirectionError, validateDirection } from './validate';
import { ROCKET } from './testing';

const noise = fc.jsonValue({ maxDepth: 3 });
const word = fc.constantFrom('rotate', 'ignite', 'liftoff', 'separate_stage', 'explode', 'highlight', 'label', 'self_destruct', 'Ignite ', '__proto__', '');
const partName = fc.constantFrom('part_engine', 'engine', 'Engine bell', 'fairing', 'part_stage_1', 'moon_roof', '', 'constructor');
const shot = fc.oneof(fc.constantFrom(...SHOTS), fc.constantFrom('dutch angle', 'TABLE', 'Lab-Bench'), noise);

const cue = fc.oneof(
  fc.record({ action: word, part: fc.option(partName, { nil: undefined }) }),
  noise,
);
const line = fc.record(
  {
    text: fc.oneof(fc.string({ maxLength: 120 }), noise),
    emotion: noise,
    gesture: noise,
    shot,
    look: noise,
    zone: noise,
    bodyQuery: noise,
    highlight: fc.oneof(fc.integer({ min: -3, max: 30 }), noise),
    equipment: fc.oneof(fc.array(cue, { maxLength: 6 }), noise),
  },
  { requiredKeys: [] },
);
const direction = fc.record(
  {
    title: noise,
    lighting: noise,
    slide: fc.oneof(fc.record({ layout: noise, title: fc.string({ maxLength: 40 }), bullets: fc.array(fc.string({ maxLength: 30 }), { maxLength: 6 }) }, { requiredKeys: [] }), noise),
    objectId: fc.oneof(fc.constantFrom('rocket', 'rock', ''), noise),
    image: noise,
    lines: fc.oneof(fc.array(line, { maxLength: 10 }), noise),
  },
  { requiredKeys: [] },
);
const anything = fc.oneof(direction, noise);
const objects = fc.constantFrom(undefined, ROCKET);

const positions = fc.constantFrom(undefined, { index: 0, total: 5 }, { index: 3, total: 5 });

function run(raw: unknown, object: typeof ROCKET | undefined, position?: { index: number; total: number }) {
  try {
    return { ok: validateDirection(raw, { object, position }) };
  } catch (err) {
    return { err };
  }
}

describe('validateDirection properties', () => {
  it('INV-DS-1: returns a contract-valid direction or throws DirectionError, nothing else', () => {
    fc.assert(
      fc.property(anything, objects, (raw, object) => {
        const r = run(raw, object);
        if ('err' in r) expect(r.err).toBeInstanceOf(DirectionError);
        else expect(BeatDirectionSchema.safeParse(r.ok.value).success).toBe(true);
      }),
      { numRuns: 400 },
    );
  });

  it('INV-DS-2: only actions and parts from the manifest, and nothing about an object when none was chosen', () => {
    const actions = new Set<string>([...COMMON_ACTIONS, ...ROCKET.actions.map((a) => a.id)]);
    const parts = new Set(ROCKET.parts.map((p) => p.id));
    fc.assert(
      fc.property(direction, objects, (raw, object) => {
        const r = run(raw, object);
        if ('err' in r) return;
        const { value } = r.ok;
        if (!object) expect(value.objectId).toBeUndefined();
        for (const l of value.lines) {
          if (!object) {
            expect(l.equipment).toEqual([]);
            expect(l.look).not.toBe('equipment');
            expect(['table', 'lab_bench', 'ots_tool', 'object_closeup']).not.toContain(l.shot);
          }
          for (const c of l.equipment) {
            expect(actions.has(c.action)).toBe(true);
            if (c.part !== undefined) expect(parts.has(c.part)).toBe(true);
            if (['highlight', 'isolate', 'label'].includes(c.action)) expect(c.part).toBeDefined();
          }
        }
      }),
      { numRuns: 400 },
    );
  });

  it('INV-DS-3: dropped never exceeds cues, and validating the output again changes nothing', () => {
    fc.assert(
      fc.property(direction, objects, positions, (raw, object, position) => {
        const r = run(raw, object, position);
        if ('err' in r) return;
        expect(r.ok.stats.dropped).toBeLessThanOrEqual(r.ok.stats.cues);
        const again = validateDirection(r.ok.value, { object, position });
        expect(again.value).toEqual(r.ok.value);
        expect(again.stats.dropped).toBe(0);
      }),
      { numRuns: 400 },
    );
  });

  it('INV-DS-4: prototype keys in the answer never reach the direction or Object.prototype', () => {
    const poisoned = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"title":"T","lighting":"presentation",' +
        '"slide":{"layout":"bullets","title":"S","__proto__":{"polluted":true}},' +
        '"lines":[{"text":"Hi there friend.","__proto__":{"polluted":true},"equipment":[{"action":"rotate","__proto__":{"polluted":true},"params":{"__proto__":{"polluted":true},"speed":2}}]}]}',
    );
    const { value } = validateDirection(poisoned, { object: ROCKET });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(value).sort()).toEqual(['image', 'lighting', 'lines', 'objectId', 'slide', 'title'].filter((k) => k in value).sort());
    expect(JSON.stringify(value)).not.toContain('polluted');
    expect(value.lines[0]!.equipment[0]).toEqual({ action: 'rotate', params: { speed: 2 } });
  });
});
