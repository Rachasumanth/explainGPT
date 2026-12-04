import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseHosting } from '../lib/hosting';
import { ExplainGptStack } from '../lib/stack';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SITE = 'https://main.d2xkym054aq3dw.amplifyapp.com';

let json: Record<string, any>;
let text: string;

beforeAll(() => {
  // Same path as `cdk -c hosting=amplify -c siteOrigin=...`: the context goes through parseHosting like bin/app.ts does.
  const app = new App({ context: { 'aws:cdk:bundling-stacks': [], hosting: 'amplify', siteOrigin: SITE } });
  const hosting = parseHosting({ hosting: app.node.tryGetContext('hosting'), siteOrigin: app.node.tryGetContext('siteOrigin') });
  json = Template.fromStack(new ExplainGptStack(app, 'Amplify', { repoRoot, hosting, voiceBuildDir: join(repoRoot, 'infra/test/no-voice-build') })).toJSON();
  text = JSON.stringify(json);
}, 60_000);

const resources = (type: string) => Object.values(json.Resources as Record<string, any>).filter((r) => r.Type === type);

describe('hosting=amplify', () => {
  it('has no CloudFront resources and no site bucket', () => {
    for (const type of ['AWS::CloudFront::Distribution', 'AWS::CloudFront::Function', 'AWS::CloudFront::OriginAccessControl', 'AWS::CloudFront::ResponseHeadersPolicy', 'AWS::CloudFront::CachePolicy', 'AWS::S3::Bucket', 'AWS::S3::BucketPolicy']) {
      expect(resources(type), type).toHaveLength(0);
    }
  });

  // SEC-011: exactly the Amplify site and the dev server, no wildcard.
  it('lets API Gateway answer CORS for exactly the site origin and localhost', () => {
    const [api] = resources('AWS::ApiGatewayV2::Api');
    const cors = api.Properties.CorsConfiguration;
    expect(cors.AllowOrigins).toEqual([SITE, 'http://localhost:5173']);
    expect(cors.AllowCredentials).toBeUndefined();
    expect(cors.AllowMethods.sort()).toEqual(['DELETE', 'GET', 'OPTIONS', 'POST', 'PUT']);
  });

  it('allows the headers the browser sends and exposes the ones it reads', () => {
    const cors = resources('AWS::ApiGatewayV2::Api')[0].Properties.CorsConfiguration;
    // Guest requests carry a SigV4 signature, signed in the browser. Without these every guest call fails its preflight.
    for (const h of ['content-type', 'authorization', 'x-amz-date', 'x-amz-security-token']) expect(cors.AllowHeaders).toContain(h);
    // The voice puts word times and duration in headers. A cross origin page reads none of them unless they are exposed.
    for (const h of ['x-word-times', 'x-audio-ms', 'retry-after']) expect(cors.ExposeHeaders).toContain(h);
  });

  it('turns the viewer address path off: no secret, no header, no function reading either', () => {
    const secrets = resources('AWS::SecretsManager::Secret');
    expect(secrets.map((s) => s.Properties.Name)).toEqual(['explaingpt/providers']);
    expect(text).not.toMatch(/ORIGIN_VERIFY|x-origin-verify|x-viewer-ip|OriginVerify/i);
    for (const f of resources('AWS::Lambda::Function')) expect(f.Properties.Environment?.Variables?.ORIGIN_VERIFY_SECRET).toBeUndefined();
  });

  it('keeps access logs on API Gateway sourceIp, which is the caller when nothing sits in front', () => {
    const [stage] = resources('AWS::ApiGatewayV2::Stage');
    expect(stage.Properties.AccessLogSettings.Format).toContain('$context.identity.sourceIp');
  });

  it('keeps the same routes, authorizers and throttles as the CloudFront stack', () => {
    const routes = resources('AWS::ApiGatewayV2::Route').map((r) => r.Properties);
    expect(routes).toHaveLength(34);
    expect(routes.filter((r) => r.AuthorizationType === 'NONE').map((r) => r.RouteKey)).toEqual(['GET /health']);
    for (const r of routes) {
      if (/ \/guest\//.test(r.RouteKey)) expect(r.AuthorizationType).toBe('AWS_IAM');
      else if (/ \/(api|tts)\//.test(r.RouteKey)) expect(r.AuthorizationType).toBe('JWT');
    }
    const [stage] = resources('AWS::ApiGatewayV2::Stage');
    expect(Object.keys(stage.Properties.RouteSettings)).toHaveLength(33);
  });

  it('keeps one execution role per function with no wildcard action or resource, and guests on guest routes only', () => {
    const functions = resources('AWS::Lambda::Function');
    const roles = new Set(functions.map((f) => JSON.stringify(f.Properties.Role)));
    expect(roles.size).toBe(functions.length);
    for (const p of resources('AWS::IAM::Policy')) {
      for (const st of p.Properties.PolicyDocument.Statement as any[]) {
        for (const v of [st.Action, st.Resource].flat()) expect(String(JSON.stringify(v))).not.toMatch(/"\*"|:\*"$/);
      }
    }
    const guest = resources('AWS::IAM::Policy').find((p) => JSON.stringify(p.Properties.Roles ?? []).includes('GuestRole'))!;
    const arns = JSON.stringify(guest.Properties.PolicyDocument.Statement);
    expect(arns).toContain('/guest/api/*');
    expect(arns).toContain('/guest/tts/*');
    expect(arns.match(/execute-api:Invoke/g)).toHaveLength(1);
    expect(arns.match(/\*\/\*\/[a-z/*]+/g)!.sort()).toEqual(['*/*/guest/api/*', '*/*/guest/tts/*']);
  });

  it('exports what the web build and the deploy script read, and no bucket or distribution', () => {
    expect(Object.keys(json.Outputs).sort()).toEqual(
      ['ApiHost', 'ApiUrl', 'HostingMode', 'IdentityPoolId', 'ProvidersSecretName', 'Region', 'SiteUrl', 'UserPoolClientId', 'UserPoolId'],
    );
    expect(json.Outputs.HostingMode.Value).toBe('amplify');
    expect(json.Outputs.SiteUrl.Value).toBe(SITE);
    // The browser calls this one across origins, so it must be the API Gateway endpoint and not the site.
    expect(json.Outputs.ApiUrl.Value['Fn::GetAtt'][1]).toBe('ApiEndpoint');
  });

  it('runs the same runtimes and keeps the 14 day log retention', () => {
    expect(resources('AWS::Lambda::Function').filter((f) => String(f.Properties.Runtime).startsWith('nodejs')).every((f) => f.Properties.Runtime === 'nodejs22.x')).toBe(true);
    for (const g of resources('AWS::Logs::LogGroup')) expect(g.Properties.RetentionInDays).toBe(14);
  });
});

describe('parseHosting', () => {
  it('defaults to CloudFront and refuses a stray siteOrigin', () => {
    expect(parseHosting({})).toEqual({ mode: 'cloudfront' });
    expect(parseHosting({ hosting: 'cloudfront' })).toEqual({ mode: 'cloudfront' });
    expect(() => parseHosting({ siteOrigin: SITE })).toThrow(/siteOrigin only applies/);
  });

  it('takes amplify with a bare https origin', () => {
    expect(parseHosting({ hosting: 'amplify', siteOrigin: SITE })).toEqual({ mode: 'amplify', siteOrigin: SITE });
    expect(parseHosting({ hosting: 'amplify', siteOrigin: 'https://app.example.com' })).toEqual({ mode: 'amplify', siteOrigin: 'https://app.example.com' });
  });

  it.each([
    undefined,
    '',
    'http://main.d2xkym054aq3dw.amplifyapp.com',
    `${SITE}/`,
    `${SITE}/index.html`,
    `${SITE}:8443`,
    'https://*.amplifyapp.com',
    '*',
    'https://Main.d2xkym054aq3dw.amplifyapp.com',
    'https://localhost',
    `${SITE}?x=1`,
    'https://user@main.d2xkym054aq3dw.amplifyapp.com',
  ])('refuses siteOrigin %j, because API Gateway matches origins exactly', (siteOrigin) => {
    expect(() => parseHosting({ hosting: 'amplify', siteOrigin })).toThrow(/siteOrigin/);
  });

  it('refuses an unknown hosting value instead of falling back', () => {
    expect(() => parseHosting({ hosting: 'amplfy', siteOrigin: SITE })).toThrow(/cloudfront or amplify/);
  });
});
