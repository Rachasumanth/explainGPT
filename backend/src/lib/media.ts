import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { KeyPool } from '../providers/key-pool';
import { BoardImageSchema, type BoardImage } from './direction';
import { safeSlice, stripHtml } from './schema';
import { HttpError, logEvent } from './http';

// Hosts the browser is ever pointed at. Anything else returned by the upstream API is dropped (SEC-602).
const WIKIMEDIA_IMAGE_HOSTS = ['upload.wikimedia.org'] as const;
const WIKIMEDIA_PAGE_HOSTS = ['commons.wikimedia.org'] as const;
const UNSPLASH_IMAGE_HOSTS = ['images.unsplash.com'] as const;
const UNSPLASH_PAGE_HOSTS = ['unsplash.com'] as const;
export const ALLOWED_IMAGE_HOSTS = [...WIKIMEDIA_IMAGE_HOSTS, ...UNSPLASH_IMAGE_HOSTS] as const;
export const ALLOWED_PAGE_HOSTS = [...WIKIMEDIA_PAGE_HOSTS, ...UNSPLASH_PAGE_HOSTS] as const;

const API = 'https://commons.wikimedia.org/w/api.php';
const FREE_LICENSE = /^(cc0|public domain|pd\b|cc[ -]by|cc[ -]by-sa|attribution)/i;

export interface MediaItem {
  title: string;
  thumbUrl: string;
  width: number;
  height: number;
  pageUrl: string;
  license: string;
  artist?: string;
}

export function cleanQuery(raw: string | null | undefined): string {
  const q = (raw ?? '').replace(/[\u0000-\u001f<>"{}|\\^`]/g, ' ').replace(/\s+/g, ' ').trim();
  if (q.length < 2 || q.length > 100) throw new HttpError(400, 'invalid_query', 'q must be 2 to 100 characters.');
  return q;
}

export function hostAllowed(url: string, hosts: readonly string[]): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && hosts.includes(u.hostname);
  } catch {
    return false;
  }
}

// Metadata from Commons is HTML and can be long. stripHtml is linear, the regex that was here was not.
const plain = (v: unknown) => (typeof v === 'string' ? safeSlice(stripHtml(v), 120) : undefined);

export async function searchMedia(q: string, fetchFn: typeof fetch = fetch, timeoutMs = 5000): Promise<MediaItem[]> {
  const params = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: '10',
    gsrsearch: `filetype:bitmap ${q}`, prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '640',
    iiextmetadatafilter: 'LicenseShortName|Artist',
  });
  let res: Response;
  try {
    res = await fetchFn(`${API}?${params}`, {
      headers: { 'user-agent': 'explainGPT/0.1 (educational demo)', accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new HttpError(502, 'media_unavailable', 'Image search is not reachable.');
  }
  if (!res.ok) throw new HttpError(502, 'media_unavailable', 'Image search is not reachable.');

  const data = (await res.json().catch(() => ({}))) as { query?: { pages?: Record<string, any> } };
  const pages = Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const items: MediaItem[] = [];
  for (const p of pages) {
    const info = p?.imageinfo?.[0];
    const license = plain(info?.extmetadata?.LicenseShortName?.value);
    if (!info || !license || !FREE_LICENSE.test(license)) continue;
    const thumbUrl = String(info.thumburl ?? '');
    const pageUrl = String(info.descriptionurl ?? '');
    if (!hostAllowed(thumbUrl, WIKIMEDIA_IMAGE_HOSTS) || !hostAllowed(pageUrl, WIKIMEDIA_PAGE_HOSTS)) continue;
    items.push({
      title: (plain(p.title) ?? '').replace(/^File:/, ''),
      thumbUrl,
      width: Number(info.thumbwidth) || 0,
      height: Number(info.thumbheight) || 0,
      pageUrl,
      license,
      artist: plain(info.extmetadata?.Artist?.value),
    });
    if (items.length >= 6) break;
  }
  return items;
}

// ---- board images (BI-1 to BI-4): Unsplash first, Wikimedia Commons second, cached for 24 h ----

const UTM = 'utm_source=explaingpt&utm_medium=referral';
const DAY_SEC = 24 * 3600;
// A miss is cached too, so a query nobody can illustrate does not burn the 50 requests per hour per key.
const MISS_TTL_SEC = 3600;
// A search that failed (quota, network, secret) says nothing about the query. A short life keeps it from being
// remembered as "no picture exists" for an hour, in a table every container shares.
const DEGRADED_MISS_TTL_SEC = 60;
const DEGRADED_HIT_TTL_SEC = 600;
// The media Lambda has 10 s. Several keys at 4 s each, then Commons at 4 s more, would not fit.
const DEFAULT_BUDGET_MS = 7000;
// A cache that does not answer in time is treated like a cache that is down: the lookup goes upstream.
const CACHE_TIMEOUT_MS = 1500;
const KEY_COOLDOWN_LIMIT_MS = 10 * 60_000;
const KEY_COOLDOWN_AUTH_MS = 60 * 60_000;

export interface CacheEntry {
  image: BoardImage | null;
  // Unsplash wants a call to this URL each time the photo is used, so it is kept next to the image.
  download?: string;
}

export interface MediaCache {
  get(key: string): Promise<CacheEntry | undefined>;
  set(key: string, entry: CacheEntry, ttlSec: number): Promise<void>;
}

export function memoryMediaCache(now: () => number = Date.now, max = 500): MediaCache {
  const items = new Map<string, { entry: CacheEntry; expires: number }>();
  return {
    async get(key) {
      const hit = items.get(key);
      if (!hit) return undefined;
      if (hit.expires <= now()) {
        items.delete(key);
        return undefined;
      }
      return hit.entry;
    },
    async set(key, entry, ttlSec) {
      if (items.size >= max) items.delete(items.keys().next().value as string);
      items.set(key, { entry, expires: now() + ttlSec * 1000 });
    },
  };
}

// DynamoDB removes expired items late (up to 48 h), so the expiry is checked on read too.
export function dynamoMediaCache(table: string, now: () => number = Date.now, client = DynamoDBDocumentClient.from(new DynamoDBClient({}))): MediaCache {
  return {
    async get(key) {
      const res = await client.send(new GetCommand({ TableName: table, Key: { pk: `media#${key}` } }), { abortSignal: AbortSignal.timeout(CACHE_TIMEOUT_MS) });
      const item = res.Item;
      if (!item || typeof item.value !== 'string' || Number(item.expires) <= now()) return undefined;
      try {
        const parsed = JSON.parse(item.value) as { image: unknown; download?: unknown };
        if (parsed.image === null) return { image: null };
        // Re-validate on the way out. The table is ours, but the rule is "validate what you read back".
        const image = BoardImageSchema.safeParse(parsed.image);
        if (!image.success || !imageHostsAllowed(image.data)) return undefined;
        const download = typeof parsed.download === 'string' && hostAllowed(parsed.download, ['api.unsplash.com']) ? parsed.download : undefined;
        return { image: image.data, download };
      } catch {
        return undefined;
      }
    },
    async set(key, entry, ttlSec) {
      const expires = now() + ttlSec * 1000;
      await client.send(new PutCommand({
        TableName: table,
        Item: { pk: `media#${key}`, value: JSON.stringify(entry), expires, ttl: Math.ceil(expires / 1000) + 3600 },
      }), { abortSignal: AbortSignal.timeout(CACHE_TIMEOUT_MS) });
    },
  };
}

function imageHostsAllowed(img: BoardImage): boolean {
  const [imageHosts, pageHosts] = img.provider === 'unsplash' ? [UNSPLASH_IMAGE_HOSTS, UNSPLASH_PAGE_HOSTS] : [WIKIMEDIA_IMAGE_HOSTS, WIKIMEDIA_PAGE_HOSTS];
  return hostAllowed(img.url, imageHosts) && hostAllowed(img.authorUrl, pageHosts) && hostAllowed(img.sourceUrl, pageHosts);
}

const STOP_WORDS = new Set(['the', 'and', 'for', 'with', 'how', 'what', 'are', 'its', 'close', 'closeup', 'photo', 'image', 'picture', 'view', 'real', 'life']);

// Crude on purpose: "clouds" and "cloud", "melting" and "melt" must meet, nothing cleverer.
function stem(word: string): string {
  let w = word;
  if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 4 && w.endsWith('es')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  return w;
}

export function stemsOf(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of text.toLowerCase().split(/[^a-z0-9]+/)) {
    if (raw.length < 3 || STOP_WORDS.has(raw)) continue;
    out.add(stem(raw));
  }
  return out;
}

export function sharesStem(query: string, ...texts: (string | null | undefined)[]): boolean {
  const q = stemsOf(query);
  if (!q.size) return false;
  for (const t of texts) {
    if (!t) continue;
    for (const s of stemsOf(t)) if (q.has(s)) return true;
  }
  return false;
}

interface UnsplashPhoto {
  width?: unknown;
  height?: unknown;
  description?: unknown;
  alt_description?: unknown;
  sensitive?: unknown;
  tags?: { title?: unknown }[];
  urls?: { regular?: unknown };
  links?: { html?: unknown; download_location?: unknown };
  user?: { name?: unknown; links?: { html?: unknown } };
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const withUtm = (url: string) => `${url}${url.includes('?') ? '&' : '?'}${UTM}`;

export function toUnsplashImage(p: UnsplashPhoto): BoardImage | undefined {
  if (p.sensitive === true) return undefined;
  const width = Number(p.width);
  const height = Number(p.height);
  const photoPage = str(p.links?.html);
  const authorPage = str(p.user?.links?.html);
  const url = str(p.urls?.regular);
  if (!hostAllowed(url, UNSPLASH_IMAGE_HOSTS) || !hostAllowed(photoPage, UNSPLASH_PAGE_HOSTS) || !hostAllowed(authorPage, UNSPLASH_PAGE_HOSTS)) return undefined;
  const parsed = BoardImageSchema.safeParse({
    url,
    width: Math.round(width),
    height: Math.round(height),
    alt: str(p.alt_description) || str(p.description),
    author: str(p.user?.name) || 'Unknown',
    authorUrl: withUtm(authorPage),
    sourceUrl: withUtm(photoPage),
    provider: 'unsplash',
  });
  return parsed.success ? parsed.data : undefined;
}

function photoText(p: UnsplashPhoto): string[] {
  return [str(p.description), str(p.alt_description), ...(p.tags ?? []).map((t) => str(t.title))];
}

// BI-3: landscape first, never a flagged photo, and the text has to be about the query.
export function pickUnsplash(photos: UnsplashPhoto[], query: string): { photo: UnsplashPhoto; image: BoardImage } | undefined {
  const usable: { photo: UnsplashPhoto; image: BoardImage }[] = [];
  for (const photo of photos) {
    if (!sharesStem(query, ...photoText(photo))) continue;
    const image = toUnsplashImage(photo);
    if (image) usable.push({ photo, image });
  }
  return usable.find((u) => u.image.width > u.image.height) ?? usable[0];
}

class KeyRejected extends Error {
  constructor(readonly status: number) {
    super(`unsplash ${status}`);
  }
}

export interface MediaService {
  /** Returns null when nothing suitable was found. Never throws for upstream trouble. */
  findBoardImage(query: string): Promise<BoardImage | null>;
}

export interface MediaServiceConfig {
  keys: () => Promise<string[]>;
  fetch: typeof fetch;
  cache: MediaCache;
  now?: () => number;
  timeoutMs?: number;
  /** Time for one lookup across every key and both services. */
  budgetMs?: number;
}

export function createMediaService(cfg: MediaServiceConfig): MediaService {
  const now = cfg.now ?? Date.now;
  const timeoutMs = cfg.timeoutMs ?? 4000;
  const budgetMs = cfg.budgetMs ?? DEFAULT_BUDGET_MS;
  let pool: KeyPool | undefined;
  let poolSignature = '';
  let lastGoodKey: string | undefined;
  const inFlight = new Map<string, Promise<CacheEntry>>();

  async function unsplashSearch(query: string, apiKey: string, limitMs: number): Promise<UnsplashPhoto[]> {
    const params = new URLSearchParams({ query, per_page: '12', orientation: 'landscape', content_filter: 'high' });
    let res: Response;
    try {
      res = await cfg.fetch(`https://api.unsplash.com/search/photos?${params}`, {
        headers: { authorization: `Client-ID ${apiKey}`, 'accept-version': 'v1' },
        signal: AbortSignal.timeout(limitMs),
      });
    } catch {
      throw new Error('unsplash unreachable');
    }
    // 403 is how Unsplash reports an exhausted hourly quota, 429 is the generic form.
    if (res.status === 401 || res.status === 403 || res.status === 429) throw new KeyRejected(res.status);
    if (!res.ok) throw new Error(`unsplash ${res.status}`);
    const data = (await res.json().catch(() => ({}))) as { results?: unknown };
    return Array.isArray(data.results) ? (data.results as UnsplashPhoto[]) : [];
  }

  // The API guidelines ask for one call to download_location each time a photo is used (BI-2).
  // Failure here is not worth failing the beat.
  async function trackUse(location: string): Promise<void> {
    if (!hostAllowed(location, ['api.unsplash.com'])) return;
    // Any working key will do, and using the last good one leaves the search rotation alone.
    const keys = await cfg.keys().catch(() => [] as string[]);
    const apiKey = lastGoodKey && keys.includes(lastGoodKey) ? lastGoodKey : keys[0];
    if (!apiKey) return;
    try {
      const res = await cfg.fetch(location, { headers: { authorization: `Client-ID ${apiKey}`, 'accept-version': 'v1' }, signal: AbortSignal.timeout(2000) });
      await res.arrayBuffer().catch(() => undefined);
    } catch {
      // ignored on purpose
    }
  }

  // `degraded` is true when a service could not answer, as opposed to answering that it has nothing.
  async function fromUnsplash(query: string, deadline: number): Promise<{ entry: CacheEntry | null; degraded: boolean }> {
    let keys: string[];
    try {
      keys = await cfg.keys();
    } catch {
      return { entry: null, degraded: true };
    }
    // No keys yet (secret not filled) says nothing about the query either. Caching it as a real miss kept every
    // picture away for an hour after the first production deploy, until the keys were stored.
    if (!keys.length) return { entry: null, degraded: true };
    // The keys can change while the container lives (the secret is re-read). A pool built from the old list would
    // keep rotating keys that are gone and never see the new ones.
    const signature = keys.join('\n');
    if (!pool || signature !== poolSignature) {
      pool = new KeyPool(keys, now);
      poolSignature = signature;
    }
    const tried = new Set<number>();
    let degraded = false;
    for (let i = 0; i < keys.length; i++) {
      const left = deadline - now();
      if (left < 300) return { entry: null, degraded: true };
      const next = pool.next(tried);
      if (!next) return { entry: null, degraded: true };
      tried.add(next.index);
      try {
        const picked = pickUnsplash(await unsplashSearch(query, next.key.value, Math.min(timeoutMs, left)), query);
        lastGoodKey = next.key.value;
        if (!picked) return { entry: null, degraded };
        const download = str(picked.photo.links?.download_location);
        return { entry: { image: picked.image, download: hostAllowed(download, ['api.unsplash.com']) ? download : undefined }, degraded };
      } catch (err) {
        degraded = true;
        if (err instanceof KeyRejected) {
          pool.cool(next.index, err.status === 401 ? KEY_COOLDOWN_AUTH_MS : KEY_COOLDOWN_LIMIT_MS);
          if (lastGoodKey === next.key.value) lastGoodKey = undefined;
          logEvent('unsplash_key_rejected', { status: err.status, key: next.key.label });
          continue;
        }
        return { entry: null, degraded };
      }
    }
    return { entry: null, degraded };
  }

  async function fromWikimedia(query: string, deadline: number): Promise<{ image: BoardImage | null; degraded: boolean }> {
    const left = deadline - now();
    if (left < 300) return { image: null, degraded: true };
    let items: MediaItem[];
    try {
      items = await searchMedia(query, cfg.fetch, Math.min(timeoutMs, left));
    } catch {
      return { image: null, degraded: true };
    }
    const usable = items.filter((m) => sharesStem(query, m.title));
    const item = usable.find((m) => m.width > m.height) ?? usable[0];
    if (!item) return { image: null, degraded: false };
    const parsed = BoardImageSchema.safeParse({
      url: item.thumbUrl,
      width: item.width,
      height: item.height,
      alt: item.title,
      // The credit and license travel in the author string, because the contract has no license field.
      author: safeSlice([item.artist || 'Wikimedia Commons', item.license].join(', '), 80),
      authorUrl: item.pageUrl,
      sourceUrl: item.pageUrl,
      provider: 'wikimedia',
    });
    return { image: parsed.success ? parsed.data : null, degraded: false };
  }

  async function resolve(query: string, key: string): Promise<CacheEntry> {
    try {
      const hit = await cfg.cache.get(key);
      if (hit) return hit;
    } catch {
      // a broken cache only costs an upstream call
    }
    const deadline = now() + budgetMs;
    const unsplash = await fromUnsplash(query, deadline);
    let entry = unsplash.entry;
    let degraded = unsplash.degraded;
    if (!entry) {
      const wiki = await fromWikimedia(query, deadline);
      entry = { image: wiki.image };
      degraded ||= wiki.degraded;
    }
    logEvent('media_resolved', { provider: entry.image?.provider ?? 'none', degraded });
    const ttl = degraded ? (entry.image ? DEGRADED_HIT_TTL_SEC : DEGRADED_MISS_TTL_SEC) : entry.image ? DAY_SEC : MISS_TTL_SEC;
    await cfg.cache.set(key, entry, ttl).catch(() => undefined);
    return entry;
  }

  return {
    async findBoardImage(query) {
      const key = [...stemsOf(query)].sort().join(' ') || query.toLowerCase();
      // Parallel beats of one lesson often ask for the same picture.
      let pending = inFlight.get(key);
      if (!pending) {
        pending = resolve(query, key).finally(() => inFlight.delete(key));
        inFlight.set(key, pending);
      }
      const entry = await pending;
      if (entry.image && entry.download) await trackUse(entry.download);
      return entry.image;
    },
  };
}
