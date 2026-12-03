import { describe, expect, it } from 'vitest';
import { createMediaService, dynamoMediaCache, memoryMediaCache, searchMedia } from './media';

const photo = {
  id: 'p1', width: 4000, height: 2500, alt_description: 'a rocket on the launch pad', tags: [{ title: 'rocket' }],
  urls: { regular: 'https://images.unsplash.com/photo-1?w=1080' },
  links: { html: 'https://unsplash.com/photos/p1', download_location: 'https://api.unsplash.com/photos/p1/download' },
  user: { name: 'Ada', links: { html: 'https://unsplash.com/@ada' } },
};
const commons = (title = 'rocket') => new Response(JSON.stringify({ query: { pages: { 1: { index: 1, title: `File:${title}.jpg`, imageinfo: [{
  thumburl: 'https://upload.wikimedia.org/x/640px-r.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:r.jpg', thumbwidth: 640, thumbheight: 400,
  extmetadata: { LicenseShortName: { value: 'CC0' }, Artist: { value: 'Someone' } } }] } } } }));
const unsplash = (results: unknown[]) => new Response(JSON.stringify({ results }), { status: 200 });
const isUnsplash = (url: string) => url.startsWith('https://api.unsplash.com/search/photos');
const isCommons = (url: string) => url.startsWith('https://commons.wikimedia.org/');

function harness(handler: (url: string, auth: string) => Response | Promise<Response>, keys: () => Promise<string[]> | string[] = () => ['k1'], extra: { budgetMs?: number; timeoutMs?: number } = {}) {
  const t = { now: 1_000_000 };
  const urls: { url: string; auth: string }[] = [];
  const fetchFn = (async (input: any, init: any) => {
    const entry = { url: String(input), auth: String(init?.headers?.authorization ?? '') };
    urls.push(entry);
    return handler(entry.url, entry.auth);
  }) as typeof fetch;
  const media = createMediaService({ keys: async () => keys(), fetch: fetchFn, cache: memoryMediaCache(() => t.now), now: () => t.now, ...extra });
  const count = (pred: (u: string) => boolean) => urls.filter((u) => pred(u.url)).length;
  return { media, t, urls, count };
}

describe('board image cache', () => {
  it('does not remember "no picture" for an hour when the search itself failed', async () => {
    // Unsplash is out of quota and Commons is down: this says nothing about the query.
    const h = harness((url) => (isUnsplash(url) ? new Response('{}', { status: 403 }) : new Response('', { status: 503 })));
    expect(await h.media.findBoardImage('rocket launch')).toBeNull();
    const first = h.urls.length;

    h.t.now += 30_000;
    await h.media.findBoardImage('rocket launch');
    expect(h.urls.length).toBe(first); // still inside the short life

    h.t.now += 31_000;
    await h.media.findBoardImage('rocket launch');
    expect(h.urls.length).toBeGreaterThan(first); // asked again after a minute, not after an hour
  });

  it('still remembers a real miss for an hour', async () => {
    const h = harness((url) => (isUnsplash(url) ? unsplash([]) : new Response(JSON.stringify({ query: { pages: {} } }))));
    await h.media.findBoardImage('zzyzx quark');
    const first = h.urls.length;
    h.t.now += 30 * 60_000;
    await h.media.findBoardImage('zzyzx quark');
    expect(h.urls.length).toBe(first);
  });

  it('keeps a Commons picture found while Unsplash was rejecting for ten minutes, not a day', async () => {
    const h = harness((url) => (isUnsplash(url) ? new Response('{}', { status: 429 }) : isCommons(url) ? commons() : new Response('{}')));
    expect((await h.media.findBoardImage('rocket launch'))?.provider).toBe('wikimedia');
    const first = h.count(isCommons);
    h.t.now += 11 * 60_000;
    await h.media.findBoardImage('rocket launch');
    expect(h.count(isCommons)).toBe(first + 1);
  });
});

describe('unsplash key pool', () => {
  it('follows the key list when the secret changes', async () => {
    let keys = ['old-key'];
    const h = harness((url) => (isUnsplash(url) ? unsplash([photo]) : new Response('{}')), () => keys);
    await h.media.findBoardImage('rocket launch');
    keys = ['new-key-a', 'new-key-b'];
    await h.media.findBoardImage('rocket engine');
    const auths = h.urls.filter((u) => isUnsplash(u.url)).map((u) => u.auth);
    expect(auths[0]).toBe('Client-ID old-key');
    expect(auths[1]).toMatch(/^Client-ID new-key-/);
  });

  it('does not register a use with a key that is no longer configured', async () => {
    let keys = ['old-key'];
    const h = harness((url) => (isUnsplash(url) ? unsplash([photo]) : new Response('{}')), () => keys);
    await h.media.findBoardImage('rocket launch');
    keys = ['new-key'];
    h.t.now += 25 * 3600_000;
    await h.media.findBoardImage('rocket launch');
    const downloads = h.urls.filter((u) => u.url.includes('/download'));
    expect(downloads.at(-1)!.auth).toBe('Client-ID new-key');
  });

  it('falls back to Commons when the keys cannot be read, and never throws', async () => {
    const h = harness((url) => (isCommons(url) ? commons() : new Response('{}')), () => { throw new Error('secret unreadable'); });
    expect((await h.media.findBoardImage('rocket launch'))?.provider).toBe('wikimedia');
  });
});

describe('time budget', () => {
  it('gives up inside the budget when every service hangs, so the 10 s Lambda is never cut off', async () => {
    const fetchFn = (async (_i: any, init: any) => new Promise<Response>((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))))) as typeof fetch;
    const media = createMediaService({ keys: async () => ['a', 'b', 'c'], fetch: fetchFn, cache: memoryMediaCache(), budgetMs: 700, timeoutMs: 4000 });
    const started = Date.now();
    expect(await media.findBoardImage('rocket launch')).toBeNull();
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe('commons metadata', () => {
  it('reads long markup in linear time', async () => {
    const evil = '<a'.repeat(100_000);
    const fetchFn = (async () => new Response(JSON.stringify({ query: { pages: { 1: { index: 1, title: `File:${evil}.jpg`, imageinfo: [{
      thumburl: 'https://upload.wikimedia.org/x.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:x.jpg', thumbwidth: 6, thumbheight: 4,
      extmetadata: { LicenseShortName: { value: 'CC0' }, Artist: { value: evil } } }] } } } }))) as unknown as typeof fetch;
    const started = Date.now();
    const items = await searchMedia('rocket', fetchFn);
    expect(items).toHaveLength(1);
    expect(items[0]!.title.length).toBeLessThanOrEqual(120);
    expect(Date.now() - started).toBeLessThan(1500);
  });
});

describe('dynamo media cache', () => {
  it('puts a time limit on its table calls and writes a ttl past the entry life', async () => {
    const seen: { opts: any; item?: any }[] = [];
    const client = { send: async (cmd: any, opts: any) => (seen.push({ opts, item: cmd.input.Item }), {}) } as any;
    const cache = dynamoMediaCache('t', () => 1_000_000, client);
    await cache.get('rocket');
    await cache.set('rocket', { image: null }, 3600);
    for (const s of seen) expect(s.opts.abortSignal).toBeInstanceOf(AbortSignal);
    expect(seen[1]!.item.ttl).toBe(Math.ceil((1_000_000 + 3600 * 1000) / 1000) + 3600);
  });
});
