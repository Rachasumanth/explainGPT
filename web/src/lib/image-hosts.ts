/** Only these hosts may feed the board canvas (BI-6, SEC-602). The API client drops other URLs and the board refuses them again. */
export const IMAGE_HOSTS: readonly string[] = ['images.unsplash.com', 'upload.wikimedia.org'];

export function isAllowedImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && IMAGE_HOSTS.includes(u.hostname);
  } catch {
    // Not a parseable URL, so not an allowed one.
    return false;
  }
}
