import { HttpError } from './http';

// Hosts the browser is ever pointed at. Anything else returned by the upstream API is dropped.
export const ALLOWED_IMAGE_HOSTS = ['upload.wikimedia.org'] as const;
export const ALLOWED_PAGE_HOSTS = ['commons.wikimedia.org'] as const;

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

const plain = (v: unknown) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) : undefined);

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
    if (!hostAllowed(thumbUrl, ALLOWED_IMAGE_HOSTS) || !hostAllowed(pageUrl, ALLOWED_PAGE_HOSTS)) continue;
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
