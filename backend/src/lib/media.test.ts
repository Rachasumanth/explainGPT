import { describe, expect, it } from 'vitest';
import { createMediaService, memoryMediaCache, pickUnsplash, sharesStem } from './media';

const KEYS = ['key-one', 'key-two', 'key-three'];

function photo(over: Record<string, unknown> = {}) {
  return {
    id: 'p1', width: 4000, height: 2500,
    description: null, alt_description: 'a rocket on the launch pad',
    tags: [{ title: 'rocket' }],
    urls: { regular: 'https://images.unsplash.com/photo-1?w=1080' },
    links: { html: 'https://unsplash.com/photos/p1', download_location: 'https://api.unsplash.com/photos/p1/download?ixid=abc' },
    user: { name: 'Ada Lovelace', links: { html: 'https://unsplash.com/@ada' } },
    ...over,
  };
}

interface Call { url: string; auth: string }

function harness(handler: (call: Call, n: number) => Response | Promise<Response>, opts: { keys?: string[]; t?: { now: number } } = {}) {
  const calls: Call[] = [];
  const t = opts.t ?? { now: 1_000_000 };
  const fetchFn = (async (input: any, init: any) => {
    const call = { url: String(input), auth: String(init?.headers?.authorization ?? '') };
    calls.push(call);
    return handler(call, calls.length);
  }) as typeof fetch;
  const media = createMediaService({ keys: async () => opts.keys ?? KEYS, fetch: fetchFn, cache: memoryMediaCache(() => t.now), now: () => t.now });
  return { media, calls, t };
}

const search = (results: unknown[]) => new Response(JSON.stringify({ results }), { status: 200 });
const isSearch = (c: Call) => c.url.startsWith('https://api.unsplash.com/search/photos');
const isDownload = (c: Call) => c.url.includes('/download');

describe('unsplash provider', () => {
  it('returns a hotlinked photo with attribution links that carry the utm parameters', async () => {
    const { media, calls } = harness((c) => (isSearch(c) ? search([photo()]) : new Response('{}')));
    const image = await media.findBoardImage('rocket launch');
    expect(image).toEqual({
      url: 'https://images.unsplash.com/photo-1?w=1080',
      width: 4000, height: 2500,
      alt: 'a rocket on the launch pad',
      author: 'Ada Lovelace',
      authorUrl: 'https://unsplash.com/@ada?utm_source=explaingpt&utm_medium=referral',
      sourceUrl: 'https://unsplash.com/photos/p1?utm_source=explaingpt&utm_medium=referral',
      provider: 'unsplash',
    });
    const url = new URL(calls[0]!.url);
    expect(url.searchParams.get('query')).toBe('rocket launch');
    expect(url.searchParams.get('content_filter')).toBe('high');
    expect(calls[0]!.auth).toMatch(/^Client-ID key-/);
  });

  it('registers the use once through download_location', async () => {
    const { media, calls } = harness((c) => (isSearch(c) ? search([photo()]) : new Response('{}')));
    await media.findBoardImage('rocket launch');
    expect(calls.filter(isDownload)).toHaveLength(1);
    expect(calls.filter(isDownload)[0]!.url).toBe('https://api.unsplash.com/photos/p1/download?ixid=abc');
  });

  it('does not fail the image when the tracking call fails', async () => {
    const { media } = harness((c) => (isSearch(c) ? search([photo()]) : new Response('no', { status: 500 })));
    expect(await media.findBoardImage('rocket')).not.toBeNull();
  });

  it('rotates keys round robin across searches', async () => {
    const { media, calls } = harness((c) => (isSearch(c) ? search([photo()]) : new Response('{}')));
    await media.findBoardImage('rocket one');
    await media.findBoardImage('rocket two');
    await media.findBoardImage('rocket three');
    expect(calls.filter(isSearch).map((c) => c.auth)).toEqual(['Client-ID key-one', 'Client-ID key-two', 'Client-ID key-three']);
  });

  it('cools a key down on 403 and tries the next one, then skips it later', async () => {
    const { media, calls } = harness((c) => {
      if (c.auth === 'Client-ID key-one' && isSearch(c)) return new Response('Rate Limit Exceeded', { status: 403 });
      return isSearch(c) ? search([photo()]) : new Response('{}');
    });
    expect(await media.findBoardImage('rocket one')).not.toBeNull();
    expect(calls.filter(isSearch).map((c) => c.auth)).toEqual(['Client-ID key-one', 'Client-ID key-two']);
    await media.findBoardImage('rocket two');
    expect(calls.filter(isSearch).slice(2).map((c) => c.auth)).not.toContain('Client-ID key-one');
  });

  it('serves the same query from cache for 24 hours, and still registers each use', async () => {
    const { media, calls, t } = harness((c) => (isSearch(c) ? search([photo()]) : new Response('{}')));
    await media.findBoardImage('rocket launch');
    await media.findBoardImage('Launch  rocket');
    expect(calls.filter(isSearch)).toHaveLength(1);
    expect(calls.filter(isDownload)).toHaveLength(2);
    t.now += 23 * 3600_000;
    await media.findBoardImage('rocket launch');
    expect(calls.filter(isSearch)).toHaveLength(1);
    t.now += 2 * 3600_000;
    await media.findBoardImage('rocket launch');
    expect(calls.filter(isSearch)).toHaveLength(2);
  });

  it('shares one search between parallel beats that ask for the same picture', async () => {
    const { media, calls } = harness((c) => (isSearch(c) ? search([photo()]) : new Response('{}')));
    await Promise.all([media.findBoardImage('rocket launch'), media.findBoardImage('rocket launch')]);
    expect(calls.filter(isSearch)).toHaveLength(1);
  });
});

describe('choosing a photo', () => {
  it('prefers landscape and skips flagged photos', () => {
    const portrait = photo({ id: 'a', width: 1000, height: 2000, alt_description: 'rocket' });
    const flagged = photo({ id: 'b', sensitive: true });
    const wide = photo({ id: 'c', user: { name: 'Wide', links: { html: 'https://unsplash.com/@w' } } });
    expect(pickUnsplash([portrait, flagged, wide], 'rocket')!.image.author).toBe('Wide');
    expect(pickUnsplash([portrait, flagged], 'rocket')!.image.width).toBe(1000);
  });

  it('needs the description, alt text or a tag to share a stem with the query', () => {
    const off = photo({ alt_description: 'a cat on a sofa', tags: [{ title: 'cat' }] });
    expect(pickUnsplash([off], 'rocket')).toBeUndefined();
    expect(sharesStem('clouds in the sky', 'a single cloud')).toBe(true);
    expect(sharesStem('water cycle', 'a glass of water')).toBe(true);
    expect(sharesStem('the', 'the')).toBe(false);
  });

  it('drops photos whose urls leave the allow list or are not https', () => {
    expect(pickUnsplash([photo({ urls: { regular: 'https://evil.example.com/p.jpg' } })], 'rocket')).toBeUndefined();
    expect(pickUnsplash([photo({ urls: { regular: 'http://images.unsplash.com/p.jpg' } })], 'rocket')).toBeUndefined();
    expect(pickUnsplash([photo({ user: { name: 'X', links: { html: 'https://evil.example.com/@x' } } })], 'rocket')).toBeUndefined();
  });

  it('strips markup from alt text and author names', () => {
    const p = photo({ alt_description: 'rocket <img src=x onerror=alert(1)> pad', user: { name: '<b>Eve</b>', links: { html: 'https://unsplash.com/@eve' } } });
    const { image } = pickUnsplash([p], 'rocket')!;
    expect(image.alt).not.toContain('<');
    expect(image.author).toBe('Eve');
  });
});

describe('wikimedia fallback', () => {
  const wiki = (title = 'File:Rocket launch.jpg') =>
    new Response(JSON.stringify({ query: { pages: { a: { index: 1, title, imageinfo: [{ thumburl: 'https://upload.wikimedia.org/r.jpg', thumbwidth: 640, thumbheight: 400, descriptionurl: 'https://commons.wikimedia.org/wiki/File:R.jpg', extmetadata: { LicenseShortName: { value: 'CC BY 4.0' }, Artist: { value: 'Bo' } } }] } } } }), { status: 200 });

  it('is used when every unsplash key is rejected', async () => {
    const { media, calls } = harness((c) => (c.url.includes('unsplash') ? new Response('', { status: 429 }) : wiki()));
    const image = await media.findBoardImage('rocket launch');
    expect(image).toMatchObject({ provider: 'wikimedia', author: 'Bo, CC BY 4.0', authorUrl: 'https://commons.wikimedia.org/wiki/File:R.jpg' });
    expect(calls.filter(isSearch)).toHaveLength(3);
  });

  it('is used when unsplash has no keys, and when unsplash has no relevant photo', async () => {
    const noKeys = harness(() => wiki(), { keys: [] });
    expect((await noKeys.media.findBoardImage('rocket launch'))?.provider).toBe('wikimedia');
    const offTopic = harness((c) => (isSearch(c) ? search([photo({ alt_description: 'a dog', tags: [] })]) : wiki()));
    expect((await offTopic.media.findBoardImage('rocket launch'))?.provider).toBe('wikimedia');
  });

  it('answers null, and caches the miss, when nothing is found anywhere', async () => {
    const { media, calls } = harness(() => new Response(JSON.stringify({ query: { pages: {} } }), { status: 200 }), { keys: [] });
    expect(await media.findBoardImage('qwertyuiop')).toBeNull();
    expect(await media.findBoardImage('qwertyuiop')).toBeNull();
    expect(calls).toHaveLength(1);
  });

  it('never throws when the network is down', async () => {
    const { media } = harness(() => { throw new TypeError('offline'); });
    expect(await media.findBoardImage('rocket')).toBeNull();
  });

  it('forgets a miss quickly when it only happened because no unsplash key was stored yet', async () => {
    const t = { now: 1_000_000 };
    let keys: string[] = [];
    const cache = memoryMediaCache(() => t.now);
    let n = 0;
    const fetchFn = (async (url: string) => {
      n++;
      if (String(url).startsWith('https://api.unsplash.com/search/photos')) return search([photo()]);
      return new Response(JSON.stringify({ query: { pages: {} } }), { status: 200 });
    }) as unknown as typeof fetch;
    const media = createMediaService({ keys: async () => keys, fetch: fetchFn, cache, now: () => t.now });
    expect((await media.findBoardImage('rocket'))?.url ?? null).toBeNull();
    keys = KEYS;
    t.now += 90_000; // the operator stores the keys a minute and a half later
    expect((await media.findBoardImage('rocket'))?.url).toMatch(/^https:\/\/images\.unsplash\.com\//);
    expect(n).toBeGreaterThan(1);
  });
});

