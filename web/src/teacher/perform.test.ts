import { describe, expect, it } from 'vitest';
import manifest from '../../public/anim/body_manifest.json';
import type { ClipMeta } from './intents';
import { pickBodyClip, queryTokens, rankBodyClips, stem } from './perform';

const library = manifest as ClipMeta[];
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const top = (q: string) => rankBodyClips(q, library)[0]?.meta;

describe('query words', () => {
  it('drops filler and reduces inflections to one form', () => {
    expect(queryTokens('Please, can you do a little dance for me?')).toEqual(['danc']);
    expect(stem('dancing')).toBe(stem('dance'));
    expect(stem('sitting')).toBe('sit');
    expect(stem('jumping')).toBe(stem('jump'));
    expect(stem('waving')).toBe(stem('wave'));
    expect(queryTokens('sit down in a chair')).toEqual(['sit']);
  });
  it('gives nothing for a request that is only filler', () => {
    expect(queryTokens('please do it now')).toEqual([]);
    expect(rankBodyClips('please do it now', library)).toEqual([]);
  });
});

describe('matching a request against the library', () => {
  it('finds a dance for "dance"', () => {
    const c = top('dance')!;
    expect(`${c.name} ${c.keywords} ${c.description}`.toLowerCase()).toContain('danc');
  });
  it('gives a dance that can be held a loop, not a one-off flip', () => {
    const held = rankBodyClips('dance', library, { hold: true })[0]!.meta;
    expect(held.loop).toBe(true);
    for (let i = 0; i < 30; i++) expect(pickBodyClip('dance', library, seeded(i + 1), undefined, { hold: true })!.loop).toBe(true);
    expect(rankBodyClips('dance', library).slice(0, 2).every((r) => r.meta.fit === 'good')).toBe(true);
  });
  it('prefers a seated clip for "sit"', () => {
    expect(top('sit down')!.category).toBe('seated');
    expect(top('can you sit cross legged')!.category).toBe('seated');
  });
  it('finds waves and bows for greetings', () => {
    expect(top('wave hello')!.keywords).toMatch(/wave/);
    expect(top('wave hello')!.lesson).toBe(true);
    expect(`${top('take a bow')!.name} ${top('take a bow')!.keywords}`).toMatch(/bow/);
  });
  it('finds a jump, a cartwheel and a shrug', () => {
    expect((top('jump')?.description ?? '').toLowerCase()).toMatch(/jump|leap/);
    expect(top('do a cartwheel')!.name).toBe('casual_daily_cartwheel');
    expect(`${top('shrug')!.name} ${top('shrug')!.description}`.toLowerCase()).toMatch(/shrug/);
  });
  it('returns nothing for words the library does not know', () => {
    expect(pickBodyClip('xyzzy plugh', library, seeded(1))).toBeUndefined();
  });
  it('ranks the best score first and ignores the order of the words', () => {
    const a = rankBodyClips('wave right hand', library);
    const b = rankBodyClips('hand right wave', library);
    expect(a.map((r) => r.meta.name)).toEqual(b.map((r) => r.meta.name));
    for (let i = 1; i < a.length; i++) expect(a[i - 1]!.score).toBeGreaterThanOrEqual(a[i]!.score);
  });
  it('lets a clip that matches every word beat one that matches a single word', () => {
    const [first] = rankBodyClips('wave right hand confident', library);
    expect((first?.meta.description ?? '').toLowerCase()).toContain('wave');
  });
  it('does not give the same clip twice in a row when several fit equally well', () => {
    const rng = seeded(3);
    let prev: string | undefined;
    let changed = 0;
    for (let i = 0; i < 30; i++) {
      const c = pickBodyClip('dance', library, rng, prev)!;
      if (prev && c.name !== prev) changed++;
      prev = c.name;
    }
    expect(changed).toBeGreaterThan(5);
  });
  it('ranks a clip that does not fit its description below one that does', () => {
    const a = { name: 'wave_a', intent: 'open', duration: 1, strokeTime: 0.5, loop: false, keywords: 'wave hello', category: 'greeting', fit: 'good' } as ClipMeta;
    const b = { ...a, name: 'wave_b', fit: 'weak' } as ClipMeta;
    expect(rankBodyClips('wave', [b, a])[0]!.meta.name).toBe('wave_a');
  });
});
