import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../../public/anim/face_manifest.json';
import { loadFaceLibrary, parseFacePack } from './clips';
import { sampleClip } from './face';

const publicDir = join(__dirname, '../../public');
const fetchJson = async (url: string) => JSON.parse(readFileSync(join(publicDir, url.replace(/^\//, '')), 'utf8')) as unknown;
const fetchBinary = async (url: string) => {
  const b = readFileSync(join(publicDir, url.replace(/^\//, '')));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

describe('face pack parsing', () => {
  it('reads every clip of a pack with its duration and weights in 0..1', () => {
    const pack = manifest.packs[0]!;
    const clips = parseFacePack(fetchBinarySync(pack.file));
    expect(clips).toHaveLength(pack.clips);
    for (const c of clips) {
      const info = manifest.clips.find((m) => m.name === c.name)!;
      expect(c.duration).toBeCloseTo(info.duration, 5);
      expect(Object.keys(c.tracks).length).toBeGreaterThan(3);
      for (const t of Object.values(c.tracks)) for (const v of t.values) expect(v >= 0 && v <= 1).toBe(true);
    }
  });

  it('rejects data that is not a glb', () => {
    expect(() => parseFacePack(new ArrayBuffer(64))).toThrow(/glb/);
  });
});

function fetchBinarySync(file: string): ArrayBuffer {
  const b = readFileSync(join(publicDir, 'anim', file));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

describe('face library', () => {
  it('has a clip for every teacher emotion as soon as the core pack is loaded', async () => {
    const lib = await loadFaceLibrary('/anim', fetchJson, fetchBinary);
    for (const e of manifest.expressions) {
      const mine = lib.expressions.filter((c) => c.expression === e);
      expect(mine.length, e).toBeGreaterThanOrEqual(2);
      // The library has taken over from the fallback clips.
      expect(mine.every((c) => c.emotion !== undefined), e).toBe(true);
    }
    expect(lib.clips.get('blink')).toBeDefined();
    expect(lib.clips.get('brow_flash_both')).toBeDefined();
  });

  it('loads the other packs in the background and ends up with all 127 clips', async () => {
    const lib = await loadFaceLibrary('/anim', fetchJson, fetchBinary);
    await lib.settled;
    expect(lib.expressions).toHaveLength(127);
    expect(lib.catalog).toHaveLength(127);
    expect(new Set(lib.expressions.map((c) => c.expression))).toEqual(new Set(manifest.expressions));
  });

  it('ensure loads only the packs that hold the emotion', async () => {
    const requested: string[] = [];
    const lib = await loadFaceLibrary('/anim', fetchJson, async (url) => {
      requested.push(url);
      // Hold the background loading back so only ensure() can load more.
      if (!url.includes('pack_00')) await new Promise(() => undefined);
      return fetchBinary(url);
    });
    void lib.ensure('serious');
    await new Promise((r) => setTimeout(r, 20));
    const serious = manifest.packs.find((p) => p.teacherEmotions.includes('serious') && !p.core)!;
    expect(requested).toContain(`/anim/${serious.file}`);
    expect(requested.filter((u) => u.includes('pack_00'))).toHaveLength(1);
  });

  it('keeps working when a pack fails to load', async () => {
    const lib = await loadFaceLibrary('/anim', fetchJson, async (url) => {
      if (url.includes('pack_05')) throw new Error('offline');
      return fetchBinary(url);
    });
    await lib.settled;
    expect(lib.expressions.length).toBe(127 - manifest.packs[5]!.clips);
  });

  it('falls back to the base expressions when no pack can be read', async () => {
    const lib = await loadFaceLibrary('/anim', fetchJson, async () => {
      throw new Error('offline');
    });
    await lib.settled;
    for (const e of manifest.expressions) expect(lib.expressions.some((c) => c.expression === e), e).toBe(true);
    expect(lib.expressions.every((c) => c.emotion === undefined)).toBe(true);
  });

  it('plays the loaded loop clips without a seam', async () => {
    const lib = await loadFaceLibrary('/anim', fetchJson, fetchBinary);
    const rng = seeded(3);
    const hold = lib.expressions.map((m) => lib.clips.get(m.name)!).filter((c) => c.loop);
    expect(hold.length).toBeGreaterThan(5);
    for (const c of hold.slice(0, 6)) {
      const a = sampleClip(c, 0.001 + rng() * 0);
      const b = sampleClip(c, c.duration + 0.001);
      for (const k of Object.keys(a)) expect(b[k]).toBeCloseTo(a[k]!, 2);
    }
  });
});
