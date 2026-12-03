// PR-5. Cognito is called straight from the browser (guest credentials and sign-in), so those two regional endpoints are
// the only hosts besides the site itself that scripts may reach. `blob:` and `data:` are what three.js uses for embedded
// textures. 'wasm-unsafe-eval' is for the meshopt decoder, which is WebAssembly. Inline styles come from the `<style>` in
// index.html and from the HUD, scripts stay strict.
//
// `apiOrigin` is for hosting without CloudFront: the browser then calls API Gateway across origins, so that one origin
// joins connect-src. Behind CloudFront the API is the site's own origin and `'self'` already covers it.
// tools/deploy/amplify.mjs builds the same string for Amplify, and a test keeps the two equal.
export function contentSecurityPolicy(region: string, apiOrigin?: string): string {
  const connect = [
    "'self'",
    'data:',
    'blob:',
    ...(apiOrigin ? [apiOrigin] : []),
    `https://cognito-identity.${region}.amazonaws.com`,
    `https://cognito-idp.${region}.amazonaws.com`,
  ];
  return [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://upload.wikimedia.org",
    "font-src 'self'",
    "media-src 'self' blob:",
    `connect-src ${connect.join(' ')}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
