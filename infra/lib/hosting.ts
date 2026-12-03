// Where the web app is served from. CloudFront is the default. Amplify Hosting exists for accounts that CloudFront has
// not verified yet: `cdk -c hosting=amplify -c siteOrigin=https://main.<app id>.amplifyapp.com`.
export type Hosting = { mode: 'cloudfront' } | { mode: 'amplify'; siteOrigin: string };

export const CLOUDFRONT: Hosting = { mode: 'cloudfront' };

// A bare https origin: lower case host, no port, path, query or wildcard. API Gateway matches CORS origins exactly, so
// anything that is not byte for byte what the browser sends would silently block every call.
const ORIGIN = /^https:\/\/[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

export function parseHosting(context: { hosting?: unknown; siteOrigin?: unknown }): Hosting {
  const { hosting, siteOrigin } = context;
  if (hosting === undefined || hosting === 'cloudfront') {
    if (siteOrigin !== undefined) throw new Error('siteOrigin only applies with -c hosting=amplify');
    return CLOUDFRONT;
  }
  if (hosting !== 'amplify') throw new Error(`hosting must be cloudfront or amplify, got ${JSON.stringify(hosting)}`);
  if (typeof siteOrigin !== 'string' || !ORIGIN.test(siteOrigin)) {
    throw new Error('hosting=amplify needs -c siteOrigin=https://<branch>.<app id>.amplifyapp.com (https, no path, no trailing slash)');
  }
  return { mode: 'amplify', siteOrigin };
}
