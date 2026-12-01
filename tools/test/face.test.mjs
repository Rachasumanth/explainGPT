import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXPRESSIONS, RUNTIME } from '../face/expressions.mjs';
import { arkitNames, buildBlink, buildBrowFlash, buildClip, expand, thin } from '../face/generate.mjs';
import { animOut } from '../lib/paths.mjs';

const valid = arkitNames();

describe('face expressions', () => {
  it('uses the 52 ARKit names the head mesh carries', () => {
    expect(valid.size).toBe(52);
    expect(valid.has('jawOpen')).toBe(true);
  });

  it('defines the twelve required expressions with two to four variants of 1.5 to 4 seconds', () => {
    expect(Object.keys(EXPRESSIONS).sort()).toEqual(['amazed', 'curious', 'empathetic', 'enthusiastic', 'focused', 'happy', 'neutral', 'pondering', 'reassuring', 'serious', 'skeptical', 'warm_welcome']);
    for (const [name, def] of Object.entries(EXPRESSIONS)) {
      expect(def.variants.length, name).toBeGreaterThanOrEqual(2);
      expect(def.variants.length, name).toBeLessThanOrEqual(4);
      for (const v of def.variants) { expect(v.duration).toBeGreaterThanOrEqual(1.5); expect(v.duration).toBeLessThanOrEqual(4); }
    }
  });

  it('expands left/right pairs and rejects names the head does not have', () => {
    expect(expand({ browDown: 0.4 }, valid)).toEqual({ browDownLeft: 0.4, browDownRight: 0.4 });
    expect(() => expand({ notAShape: 1 }, valid)).toThrow(/not an ARKit/);
  });

  it('builds clips that stay within 0..1 and loop without a seam', () => {
    for (const [name, def] of Object.entries(EXPRESSIONS)) for (const v of def.variants) {
      const clip = buildClip(name, v, def, valid);
      for (const [ch, t] of Object.entries(clip.tracks)) {
        expect(valid.has(ch), ch).toBe(true);
        expect(t.values.every((x) => x >= 0 && x <= 1), `${clip.name} ${ch}`).toBe(true);
        expect(t.values[0], `${clip.name} ${ch}`).toBeCloseTo(t.values[t.values.length - 1], 3);
        expect(t.times[t.times.length - 1]).toBeCloseTo(v.duration, 5);
      }
    }
  });

  it('has micro-motion: held expressions are not constant', () => {
    const clip = buildClip('happy', EXPRESSIONS.happy.variants[1], EXPRESSIONS.happy, valid);
    expect(new Set(clip.tracks.mouthSmileLeft.values).size).toBeGreaterThan(2);
  });

  it('is deterministic', () => {
    const a = JSON.stringify(buildClip('happy', EXPRESSIONS.happy.variants[0], EXPRESSIONS.happy, valid));
    const b = JSON.stringify(buildClip('happy', EXPRESSIONS.happy.variants[0], EXPRESSIONS.happy, valid));
    expect(a).toBe(b);
  });

  it('blinks in 120 ms and flashes brows in additive clips', () => {
    const blink = buildBlink();
    expect(blink.duration).toBeCloseTo(0.12, 5);
    expect(blink.additive).toBe(true);
    expect(RUNTIME.blink.intervalSeconds).toEqual([2, 6]);
    const flash = buildBrowFlash('both', { browInnerUp: 0.5 }, valid);
    expect(flash.additive).toBe(true);
    expect(flash.tracks.browInnerUp.values[0]).toBe(0);
  });

  it('thin keeps the end keys and drops keys on a straight line', () => {
    const t = thin({ a: { times: [0, 1, 2, 3], values: [0, 0.5, 1, 0.2] } });
    expect(t.a.times[0]).toBe(0);
    expect(t.a.times.at(-1)).toBe(3);
    expect(t.a.times).not.toContain(1);
  });
});

const manifest = join(animOut, 'face_manifest.json');
describe.skipIf(!existsSync(manifest))('face_manifest.json', () => {
  it('lists a file for every clip', () => {
    const m = JSON.parse(readFileSync(manifest, 'utf8'));
    expect(m.clips.length).toBeGreaterThanOrEqual(12 * 2);
    for (const c of m.clips) expect(existsSync(join(animOut, c.file)), c.file).toBe(true);
  });
});
