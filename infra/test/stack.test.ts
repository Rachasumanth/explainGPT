import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { ExplainGptStack } from '../lib/stack';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

let template: Template;
let json: Record<string, any>;

beforeAll(() => {
  // An empty list skips esbuild bundling, which `npm run synth` already exercises.
  const app = new App({ context: { 'aws:cdk:bundling-stacks': [] } });
  template = Template.fromStack(new ExplainGptStack(app, 'Test', { repoRoot, voiceBuildDir: join(repoRoot, 'infra/test/no-voice-build') }));
  json = template.toJSON();
  // Synthesising the stack takes about 6 s alone and over 10 s when the machine is busy.
}, 60_000);

const resources = (type: string) => Object.values(json.Resources as Record<string, any>).filter((r) => r.Type === type);

describe('api routes', () => {
  const routes = () => resources('AWS::ApiGatewayV2::Route').map((r) => r.Properties);

  it('exposes every route from the spec, with a guest twin for each API route', () => {
    const keys = routes().map((r) => r.RouteKey).sort();
    expect(keys).toEqual(
      [
        'GET /health',
        'POST /api/lesson', 'POST /api/lesson/outline', 'POST /api/lesson/beat', 'POST /api/doubt', 'POST /api/chat', 'POST /api/byok/test', 'GET /api/media', 'GET /api/sessions/{id}', 'PUT /api/sessions/{id}',
        'DELETE /api/sessions/{id}', 'GET /api/threads', 'DELETE /api/threads', 'GET /api/prefs', 'PUT /api/prefs',
        'POST /guest/api/lesson', 'POST /guest/api/lesson/outline', 'POST /guest/api/lesson/beat', 'POST /guest/api/doubt', 'POST /guest/api/chat', 'POST /guest/api/byok/test', 'GET /guest/api/media', 'GET /guest/api/sessions/{id}', 'PUT /guest/api/sessions/{id}',
        'DELETE /guest/api/sessions/{id}', 'GET /guest/api/threads', 'GET /guest/api/prefs', 'PUT /guest/api/prefs',
        'GET /tts/health', 'GET /tts/voices', 'POST /tts/synthesize',
        'GET /guest/tts/health', 'GET /guest/tts/voices', 'POST /guest/tts/synthesize',
      ].sort(),
    );
  });

  it('leaves only GET /health without authorization', () => {
    const open = routes().filter((r) => r.AuthorizationType === 'NONE').map((r) => r.RouteKey);
    expect(open).toEqual(['GET /health']);
  });

  it('uses the JWT authorizer on /api and IAM on /guest/api', () => {
    for (const r of routes()) {
      if (/ \/guest\/(api|tts)\//.test(r.RouteKey)) expect(r.AuthorizationType).toBe('AWS_IAM');
      else if (/ \/(api|tts)\//.test(r.RouteKey)) expect(r.AuthorizationType).toBe('JWT');
    }
  });

  // SEC-011: the site reaches the API through CloudFront on its own origin, so only the dev server needs CORS.
  it('allows only the local dev origin for CORS, since production is same origin', () => {
    const [api] = resources('AWS::ApiGatewayV2::Api');
    expect(api.Properties.CorsConfiguration.AllowOrigins).toEqual(['http://localhost:5173']);
  });

  it('allows DELETE in CORS, and routes every thread and prefs route to the sessions function (SEC-801, SEM-801)', () => {
    const [api] = resources('AWS::ApiGatewayV2::Api');
    expect(api.Properties.CorsConfiguration.AllowMethods).toContain('DELETE');
    const lambdaOf = (key: string) => {
      const route = resources('AWS::ApiGatewayV2::Route').find((r) => r.Properties.RouteKey === key)!;
      const integrationId = JSON.stringify(route.Properties.Target).match(/"Ref":"([^"]+)"/)![1]!;
      return JSON.stringify(json.Resources[integrationId].Properties.IntegrationUri);
    };
    const sessions = lambdaOf('GET /api/sessions/{id}');
    for (const key of ['DELETE /api/sessions/{id}', 'GET /api/threads', 'DELETE /api/threads', 'GET /api/prefs', 'PUT /api/prefs', 'GET /guest/api/threads', 'PUT /guest/api/prefs']) {
      expect(lambdaOf(key), key).toBe(sessions);
    }
  });

  it('gives the purge route no guest twin and a tighter throttle than any other sessions route', () => {
    const keys = routes().map((r) => r.RouteKey);
    expect(keys).not.toContain('DELETE /guest/api/threads');
    const [stage] = resources('AWS::ApiGatewayV2::Stage');
    const s = stage.Properties.RouteSettings as Record<string, { ThrottlingRateLimit: number }>;
    expect(s['DELETE /api/threads']!.ThrottlingRateLimit).toBeLessThan(s['GET /api/threads']!.ThrottlingRateLimit);
    for (const key of ['GET /guest/api/threads', 'GET /guest/api/prefs', 'DELETE /guest/api/sessions/{id}']) {
      expect(s[key]!.ThrottlingRateLimit).toBeLessThan(s[key.replace('/guest', '')]!.ThrottlingRateLimit);
    }
  });

  it('throttles the default stage and each guest route harder than its user twin', () => {
    const [stage] = resources('AWS::ApiGatewayV2::Stage');
    expect(stage.Properties.DefaultRouteSettings.ThrottlingRateLimit).toBeGreaterThan(0);
    const settings = stage.Properties.RouteSettings as Record<string, { ThrottlingRateLimit: number }>;
    for (const path of ['/api/lesson', '/api/lesson/outline', '/api/lesson/beat', '/api/doubt', '/api/chat', '/api/media', '/tts/health', '/tts/voices', '/tts/synthesize']) {
      const method = path.endsWith('media') || path.endsWith('health') || path.endsWith('voices') ? 'GET' : 'POST';
      expect(settings[`${method} /guest${path}`]!.ThrottlingRateLimit).toBeLessThan(settings[`${method} ${path}`]!.ThrottlingRateLimit);
    }
  });

  it('sends /api/chat to the ai function with the same throttle as /api/doubt (SEC-204)', () => {
    const [stage] = resources('AWS::ApiGatewayV2::Stage');
    const settings = stage.Properties.RouteSettings as Record<string, { ThrottlingRateLimit: number; ThrottlingBurstLimit: number }>;
    expect(settings['POST /api/chat']).toEqual(settings['POST /api/doubt']);
    expect(settings['POST /guest/api/chat']).toEqual(settings['POST /guest/api/doubt']);
    // Both routes must reach the same integration, which is the ai function that holds the provider secret.
    const lambdaOf = (key: string) => {
      const route = resources('AWS::ApiGatewayV2::Route').find((r) => r.Properties.RouteKey === key)!;
      const integrationId = JSON.stringify(route.Properties.Target).match(/"Ref":"([^"]+)"/)![1]!;
      return JSON.stringify(json.Resources[integrationId].Properties.IntegrationUri);
    };
    expect(lambdaOf('POST /api/chat')).toBe(lambdaOf('POST /api/doubt'));
    expect(lambdaOf('POST /guest/api/chat')).toBe(lambdaOf('POST /guest/api/doubt'));
  });

  it('sends the outline and beat routes to the ai function behind the same authorizers (DS-1, DS-2)', () => {
    const lambdaOf = (key: string) => {
      const route = resources('AWS::ApiGatewayV2::Route').find((r) => r.Properties.RouteKey === key)!;
      const integrationId = JSON.stringify(route.Properties.Target).match(/"Ref":"([^"]+)"/)![1]!;
      return JSON.stringify(json.Resources[integrationId].Properties.IntegrationUri);
    };
    for (const prefix of ['', '/guest']) {
      expect(lambdaOf(`POST ${prefix}/api/lesson/outline`)).toBe(lambdaOf(`POST ${prefix}/api/lesson`));
      expect(lambdaOf(`POST ${prefix}/api/lesson/beat`)).toBe(lambdaOf(`POST ${prefix}/api/lesson`));
    }
    const auth = Object.fromEntries(routes().map((r) => [r.RouteKey, r.AuthorizationType]));
    expect(auth['POST /api/lesson/outline']).toBe('JWT');
    expect(auth['POST /api/lesson/beat']).toBe('JWT');
    expect(auth['POST /guest/api/lesson/outline']).toBe('AWS_IAM');
    expect(auth['POST /guest/api/lesson/beat']).toBe('AWS_IAM');
  });

  it('lets the beat route burst wider than the outline route, because one outline is followed by up to 8 beats', () => {
    const [stage] = resources('AWS::ApiGatewayV2::Stage');
    const s = stage.Properties.RouteSettings as Record<string, { ThrottlingRateLimit: number; ThrottlingBurstLimit: number }>;
    expect(s['POST /api/lesson/beat']!.ThrottlingBurstLimit).toBeGreaterThan(s['POST /api/lesson/outline']!.ThrottlingBurstLimit);
    expect(s['POST /guest/api/lesson/beat']!.ThrottlingRateLimit).toBeLessThan(s['POST /api/lesson/beat']!.ThrottlingRateLimit);
    expect(s['POST /api/lesson/outline']).toEqual(s['POST /api/lesson']);
  });

  // BY-3, SEM-701: the key test is an ordinary AI route. It reaches the same function, behind the same authorizers, with a
  // throttle that is tighter than a lesson's and no wider for guests than for users. No new IAM statement is needed,
  // because the key comes in the request and the provider is reached over the internet.
  it('puts /api/byok/test on the ai function behind the usual authorizers with a tight throttle', () => {
    const lambdaOf = (key: string) => {
      const route = resources('AWS::ApiGatewayV2::Route').find((r) => r.Properties.RouteKey === key)!;
      const integrationId = JSON.stringify(route.Properties.Target).match(/"Ref":"([^"]+)"/)![1]!;
      return JSON.stringify(json.Resources[integrationId].Properties.IntegrationUri);
    };
    expect(lambdaOf('POST /api/byok/test')).toBe(lambdaOf('POST /api/chat'));
    expect(lambdaOf('POST /guest/api/byok/test')).toBe(lambdaOf('POST /guest/api/chat'));
    const auth = Object.fromEntries(routes().map((r) => [r.RouteKey, r.AuthorizationType]));
    expect(auth['POST /api/byok/test']).toBe('JWT');
    expect(auth['POST /guest/api/byok/test']).toBe('AWS_IAM');
    const [stage] = resources('AWS::ApiGatewayV2::Stage');
    const s = stage.Properties.RouteSettings as Record<string, { ThrottlingRateLimit: number; ThrottlingBurstLimit: number }>;
    expect(s['POST /api/byok/test']!.ThrottlingRateLimit).toBeLessThanOrEqual(s['POST /api/lesson']!.ThrottlingRateLimit);
    expect(s['POST /guest/api/byok/test']!.ThrottlingRateLimit).toBeLessThan(s['POST /api/byok/test']!.ThrottlingRateLimit);
  });

  it('keeps the ai function out of a VPC, because the student key goes to a provider over the internet (BY-5)', () => {
    for (const f of resources('AWS::Lambda::Function')) expect(f.Properties.VpcConfig).toBeUndefined();
  });

  it('writes access logs without headers or bodies', () => {
    const [stage] = resources('AWS::ApiGatewayV2::Stage');
    const format = stage.Properties.AccessLogSettings.Format as string;
    expect(format).not.toMatch(/header|body|querystring|Authorization/i);
  });
});

describe('data and secrets', () => {
  it('creates a media cache table with TTL that is not kept when the stack is deleted', () => {
    const tables = resources('AWS::DynamoDB::Table').filter((t) => t.Properties.KeySchema.length === 1);
    expect(tables).toHaveLength(2);
    for (const t of tables) expect(t.Properties.TimeToLiveSpecification).toEqual({ AttributeName: 'ttl', Enabled: true });
    expect(tables.every((t) => t.DeletionPolicy === 'Delete')).toBe(true);
  });

  it('creates sessions and ratelimit tables with TTL', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [{ AttributeName: 'userId', KeyType: 'HASH' }, { AttributeName: 'sessionId', KeyType: 'RANGE' }],
      TimeToLiveSpecification: { AttributeName: 'ttl', Enabled: true },
    });
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [{ AttributeName: 'pk', KeyType: 'HASH' }],
      TimeToLiveSpecification: { AttributeName: 'ttl', Enabled: true },
    });
  });

  const sessionsTable = () => Object.entries(json.Resources as Record<string, any>).find(([, r]) => r.Type === 'AWS::DynamoDB::Table' && r.Properties.KeySchema.length === 2)!;

  it('keeps the sessions table when the stack is deleted or replaced, and protects it (AC-12)', () => {
    const [, sessions] = sessionsTable();
    expect(sessions.DeletionPolicy).toBe('Retain');
    expect(sessions.UpdateReplacePolicy).toBe('Retain');
    expect(sessions.Properties.DeletionProtectionEnabled).toBe(true);
    expect(sessions.Properties.PointInTimeRecoverySpecification).toEqual({ PointInTimeRecoveryEnabled: true });
  });

  // The table is deployed already. These are the properties CloudFormation cannot change in place, so a change to any of
  // them replaces the table and the data does not follow. Update this test only on purpose, and plan a migration first.
  it('does not touch what would make CloudFormation replace the deployed sessions table', () => {
    const [id, sessions] = sessionsTable();
    expect(id).toMatch(/^DataSessions[0-9A-F]{8}$/);
    expect(id).toBe('DataSessionsF705E00F');
    const p = sessions.Properties;
    expect(p.KeySchema).toEqual([{ AttributeName: 'userId', KeyType: 'HASH' }, { AttributeName: 'sessionId', KeyType: 'RANGE' }]);
    expect(p).not.toHaveProperty('TableName');
    expect(p).not.toHaveProperty('LocalSecondaryIndexes');
    expect(p.BillingMode).toBe('PAY_PER_REQUEST');
    expect(p.TimeToLiveSpecification).toEqual({ AttributeName: 'ttl', Enabled: true });
  });

  it('lists threads through one global index on userId and updatedAt that holds no thread body (AC-9)', () => {
    const [, sessions] = sessionsTable();
    expect(sessions.Properties.GlobalSecondaryIndexes).toEqual([
      {
        IndexName: 'byUpdated',
        KeySchema: [{ AttributeName: 'userId', KeyType: 'HASH' }, { AttributeName: 'updatedAt', KeyType: 'RANGE' }],
        Projection: { ProjectionType: 'INCLUDE', NonKeyAttributes: ['title', 'messageCount', 'ttl'] },
      },
    ]);
    expect(sessions.Properties.AttributeDefinitions).toContainEqual({ AttributeName: 'updatedAt', AttributeType: 'N' });
  });

  it('protects the user pool and leaves what would replace it alone (AC-12)', () => {
    const [id, pool] = Object.entries(json.Resources as Record<string, any>).find(([, r]) => r.Type === 'AWS::Cognito::UserPool')!;
    expect(id).toBe('AuthUsersE210B9B0');
    expect(pool.DeletionPolicy).toBe('Retain');
    expect(pool.UpdateReplacePolicy).toBe('Retain');
    expect(pool.Properties.DeletionProtection).toBe('ACTIVE');
    // Sign-in aliases, custom schema attributes and the name decide what a pool is. Changing them replaces it.
    expect(pool.Properties.UsernameAttributes).toEqual(['email']);
    expect(pool.Properties).not.toHaveProperty('Schema');
    expect(pool.Properties.UserPoolName).toBe('explaingpt-users');
    // Cognito's own sender. Switching to SES is a separate, documented change (docs/deploy.md).
    expect(pool.Properties).not.toHaveProperty('EmailConfiguration');
  });

  it('creates the providers secret by name, with no key values in the template', () => {
    template.hasResourceProperties('AWS::SecretsManager::Secret', { Name: 'explaingpt/providers' });
    const text = JSON.stringify(json);
    for (const re of [/gsk_[A-Za-z0-9]{20,}/, /nvapi-/, /sk-or-v1/, /AKIA[0-9A-Z]{16}/, /cfut_/, /mstrl_/]) expect(text).not.toMatch(re);
  });
});

describe('iam', () => {
  // CDK's own singleton helpers (BucketDeployment, log retention, ...) get logical ids starting with
  // "Custom". They are not ours to tighten: BucketDeployment hardcodes Resource "*" for CloudFront
  // invalidation and has no option to scope it. Everything the tests below check is our four functions.
  const isCdkHelper = (logicalId: string) => logicalId.startsWith('Custom');
  const ours = (type: string) =>
    Object.entries(json.Resources as Record<string, any>)
      .filter(([id, r]) => r.Type === type && !isCdkHelper(id))
      .map(([, r]) => r);
  const statements = () => ours('AWS::IAM::Policy').flatMap((p) => p.Properties.PolicyDocument.Statement as any[]);

  it('has one execution role per function, and nothing else uses them', () => {
    const fns = ours('AWS::Lambda::Function');
    expect(fns).toHaveLength(5);
    const roles = new Set(fns.map((f) => JSON.stringify(f.Properties.Role)));
    expect(roles.size).toBe(5);
  });

  it('never grants a wildcard resource or wildcard action to a function', () => {
    for (const s of statements()) {
      const actions = ([] as string[]).concat(s.Action);
      expect(actions.some((a) => a === '*' || a.endsWith(':*'))).toBe(false);
      expect(JSON.stringify(s.Resource)).not.toBe('"*"');
    }
  });

  // The site is uploaded by tools/deploy, so the stack has no BucketDeployment helper with its wildcard statements.
  it('has no CDK helper functions or wildcard resources at all', () => {
    const helpers = Object.keys(json.Resources as Record<string, any>).filter(isCdkHelper);
    expect(helpers).toEqual([]);
    const all = Object.values(json.Resources as Record<string, any>)
      .filter((r) => r.Type === 'AWS::IAM::Policy')
      .flatMap((p) => p.Properties.PolicyDocument.Statement as any[]);
    expect(all.filter((s) => JSON.stringify(s.Resource) === '"*"')).toEqual([]);
  });

  it('gives the voice function no permissions beyond its own logs', () => {
    const voice = Object.entries(json.Resources as Record<string, any>).find(([, r]) => r.Type === 'AWS::Lambda::Function' && r.Properties.Runtime === 'python3.12')!;
    const roleId = (voice[1].Properties.Role['Fn::GetAtt'] as string[])[0]!;
    const policies = resources('AWS::IAM::Policy').filter((p) => JSON.stringify(p.Properties.Roles).includes(roleId));
    expect(policies).toEqual([]);
    const role = json.Resources[roleId];
    expect(JSON.stringify(role.Properties.ManagedPolicyArns)).toContain('AWSLambdaBasicExecutionRole');
  });

  const writers = (table: string) =>
    statements().filter((s) => ([] as string[]).concat(s.Action).includes('dynamodb:PutItem') && JSON.stringify(s.Resource).includes(table));

  it('limits the sessions function to named item calls on the sessions table and Query on its one index', () => {
    const own = statements().filter((s) => JSON.stringify(s.Resource).includes('DataSessions'));
    expect(own).toHaveLength(2);
    const [table, index] = own.sort((a, b) => JSON.stringify(a.Resource).length - JSON.stringify(b.Resource).length) as [any, any];
    expect(([] as string[]).concat(table.Action).sort()).toEqual(
      ['dynamodb:BatchWriteItem', 'dynamodb:DeleteItem', 'dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:Query', 'dynamodb:UpdateItem'],
    );
    expect(JSON.stringify(table.Resource)).not.toContain('index');
    expect(([] as string[]).concat(index.Action)).toEqual(['dynamodb:Query']);
    expect(JSON.stringify(index.Resource)).toContain('/index/byUpdated');
  });

  it('lets only the ai and media functions touch the media cache, with GetItem and PutItem only', () => {
    const cache = writers('DataMediaCache');
    expect(cache).toHaveLength(2);
    for (const s of cache) expect(([] as string[]).concat(s.Action).sort()).toEqual(['dynamodb:GetItem', 'dynamodb:PutItem']);
    // Nothing else may write to it, and the sessions table is not in these statements.
    expect(writers('DataSessions')).toHaveLength(1);
  });

  it('lets only the ai and media functions read the secret (the media function needs the Unsplash keys in it)', () => {
    const readers = statements().filter((s) => ([] as string[]).concat(s.Action).includes('secretsmanager:GetSecretValue'));
    expect(readers).toHaveLength(2);
    for (const s of readers) expect(JSON.stringify(s.Resource)).toContain('DataProvidersSecret');
  });

  it('lets guests invoke only guest routes', () => {
    const invoke = statements().filter((s) => s.Action === 'execute-api:Invoke');
    expect(invoke).toHaveLength(1);
    const resourcesText = JSON.stringify(invoke[0].Resource);
    expect(resourcesText).toContain('/guest/api/*');
    expect(resourcesText).toContain('/guest/tts/*');
    expect(resourcesText.replace(/\/guest\/(api|tts)\/\*/g, '')).not.toMatch(/\/api|\/tts/);
  });

  it('enables guest identities and keeps classic flow off', () => {
    template.hasResourceProperties('AWS::Cognito::IdentityPool', { AllowUnauthenticatedIdentities: true, AllowClassicFlow: false });
  });
});

describe('logging and hosting', () => {
  it('keeps every log group for 14 days', () => {
    const groups = resources('AWS::Logs::LogGroup');
    expect(groups.length).toBeGreaterThanOrEqual(5);
    for (const g of groups) expect(g.Properties.RetentionInDays).toBe(14);
  });

  it('serves a private bucket through CloudFront over https only', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: { BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true },
    });
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({ DefaultCacheBehavior: Match.objectLike({ ViewerProtocolPolicy: 'redirect-to-https' }) }),
    });
  });

  it('exports only public identifiers, and every one the web build and deploy scripts read', () => {
    expect(Object.keys(json.Outputs).sort()).toEqual(
      ['ApiHost', 'ApiUrl', 'DistributionId', 'HostingMode', 'IdentityPoolId', 'ProvidersSecretName', 'Region', 'SiteBucket', 'SiteUrl', 'UserPoolClientId', 'UserPoolId'],
    );
  });
});

describe('hosting mode, default', () => {
  it('is CloudFront unless the app is told otherwise, and says so in the outputs', () => {
    expect(json.Outputs.HostingMode.Value).toBe('cloudfront');
    expect(resources('AWS::CloudFront::Distribution')).toHaveLength(1);
    expect(resources('AWS::S3::Bucket')).toHaveLength(1);
  });
});

describe('runtimes (PR-2)', () => {
  it('runs every Node function on Node.js 22', () => {
    const node = resources('AWS::Lambda::Function').filter((f) => String(f.Properties.Runtime).startsWith('nodejs'));
    expect(node).toHaveLength(4);
    for (const f of node) expect(f.Properties.Runtime).toBe('nodejs22.x');
  });

  it('runs the voice on Python 3.12 for x86_64, because its wheels are built for manylinux x86_64', () => {
    const [voice] = resources('AWS::Lambda::Function').filter((f) => f.Properties.Runtime === 'python3.12');
    expect(voice.Properties.Architectures).toEqual(['x86_64']);
    expect(voice.Properties.MemorySize).toBe(1536);
    expect(voice.Properties.Timeout).toBeLessThanOrEqual(29);
  });
});

describe('cloudfront (PR-1, PR-5)', () => {
  const dist = () => resources('AWS::CloudFront::Distribution')[0].Properties.DistributionConfig;
  const behaviors = () => [dist().DefaultCacheBehavior, ...(dist().CacheBehaviors as any[])];
  const policyOf = (id: string) => json.Resources[id].Properties;
  const refId = (v: any) => v.Ref as string;

  it('is the only distribution, and sends API and voice paths to API Gateway on the same origin', () => {
    expect(resources('AWS::CloudFront::Distribution')).toHaveLength(1);
    const patterns = (dist().CacheBehaviors as any[]).map((b) => b.PathPattern).sort();
    expect(patterns).toEqual(['/api/*', '/guest/api/*', '/guest/tts/*', '/health', '/tts/*']);
    const apiOrigin = (dist().Origins as any[]).find((o) => o.CustomOriginConfig);
    expect(JSON.stringify(apiOrigin.DomainName)).toContain('execute-api');
    expect(apiOrigin.CustomOriginConfig.OriginProtocolPolicy).toBe('https-only');
    for (const b of dist().CacheBehaviors as any[]) expect(b.TargetOriginId).toBe(apiOrigin.Id);
  });

  it('never caches API calls and never forwards the viewer Host header to API Gateway', () => {
    const [disabled, allViewerExceptHost] = ['4135ea2d-6df8-44a3-9df3-4b5a84be39ad', 'b689b0a8-53d0-40ab-baf2-68738e2966ac'];
    for (const b of dist().CacheBehaviors as any[]) {
      expect(b.CachePolicyId).toBe(disabled);
      expect(b.OriginRequestPolicyId).toBe(allViewerExceptHost);
      expect(b.ViewerProtocolPolicy).toBe('https-only');
    }
    const byPath = Object.fromEntries((dist().CacheBehaviors as any[]).map((b) => [b.PathPattern, b]));
    expect(byPath['/api/*'].AllowedMethods).toContain('POST');
    expect(byPath['/api/*'].AllowedMethods).toContain('PUT');
    expect(byPath['/health'].AllowedMethods).toEqual(['GET', 'HEAD']);
  });

  // SEC-002. The per-IP rate limit needs the viewer address. The origin secret is what lets the backend believe it.
  describe('viewer address and origin secret', () => {
    const apiOrigin = () => (dist().Origins as any[]).find((o) => o.CustomOriginConfig);
    const apiBehaviors = () => dist().CacheBehaviors as any[];
    const functions = () => resources('AWS::CloudFront::Function').map((f) => f.Properties);

    it('runs one viewer-request function on every API behavior and on no site behavior', () => {
      expect(functions()).toHaveLength(1);
      const fnRef = JSON.stringify(apiBehaviors()[0].FunctionAssociations);
      for (const b of apiBehaviors()) {
        expect(b.FunctionAssociations).toHaveLength(1);
        expect(b.FunctionAssociations[0].EventType).toBe('viewer-request');
        expect(JSON.stringify(b.FunctionAssociations)).toBe(fnRef);
      }
      expect(dist().DefaultCacheBehavior.FunctionAssociations).toBeUndefined();
    });

    it('sets x-viewer-ip from the viewer address, without reading a header the viewer could send', () => {
      const code = functions()[0].FunctionCode as string;
      expect(code).toContain("request.headers['x-viewer-ip'] = { value: event.viewer.ip }");
      expect(code).not.toMatch(/request\.headers\[[^\]]+\]\.value/);
    });

    it('keeps Authorization and the SigV4 headers flowing and Host out, through the managed policy', () => {
      const allViewerExceptHost = 'b689b0a8-53d0-40ab-baf2-68738e2966ac';
      for (const b of apiBehaviors()) expect(b.OriginRequestPolicyId).toBe(allViewerExceptHost);
    });

    it('adds the secret origin header to the API origin as a secret reference, not as text', () => {
      const headers = apiOrigin().OriginCustomHeaders as { HeaderName: string; HeaderValue: string }[];
      expect(headers).toHaveLength(1);
      expect(headers[0]!.HeaderName).toBe('x-origin-verify');
      expect(JSON.stringify(headers[0]!.HeaderValue)).toContain('{{resolve:secretsmanager:');
      expect((dist().Origins as any[]).filter((o) => o.OriginCustomHeaders)).toHaveLength(1);
    });

    it('generates the value in Secrets Manager, so no value is in the template', () => {
      const secrets = resources('AWS::SecretsManager::Secret').filter((r) => r.Properties.Name !== 'explaingpt/providers');
      expect(secrets).toHaveLength(1);
      const gen = secrets[0].Properties.GenerateSecretString;
      expect(gen.PasswordLength).toBeGreaterThanOrEqual(32);
      expect(gen.ExcludePunctuation).toBe(true);
      expect(gen.SecretStringTemplate).toBeUndefined();
      expect(secrets[0].Properties.SecretString).toBeUndefined();
    });

    it('hands the same reference to the three Lambdas that count rate limits, and to no other', () => {
      const origin = (apiOrigin().OriginCustomHeaders as any[])[0].HeaderValue;
      const withSecret = resources('AWS::Lambda::Function').filter((f) => f.Properties.Environment?.Variables?.ORIGIN_VERIFY_SECRET);
      expect(withSecret).toHaveLength(3);
      for (const f of withSecret) {
        expect(f.Properties.Environment.Variables.ORIGIN_VERIFY_SECRET).toEqual(origin);
        expect(f.Properties.Environment.Variables.RATELIMIT_TABLE).toBeDefined();
      }
    });

    it('does not let any function read the origin secret at run time, it is configuration', () => {
      const text = JSON.stringify(resources('AWS::IAM::Policy').map((p) => p.Properties.PolicyDocument));
      expect(text).not.toContain('OriginVerify');
    });

    it('never sends the secret header back to the browser', () => {
      for (const r of resources('AWS::CloudFront::ResponseHeadersPolicy')) expect(JSON.stringify(r.Properties)).not.toContain('x-origin-verify');
    });
  });

  it('serves the site from the private bucket with a cache that holds untagged files for 60 s at most', () => {
    const def = dist().DefaultCacheBehavior;
    expect(def.ViewerProtocolPolicy).toBe('redirect-to-https');
    const cache = policyOf(refId(def.CachePolicyId)).CachePolicyConfig;
    expect(cache.DefaultTTL).toBe(60);
    expect(cache.MaxTTL).toBe(365 * 24 * 3600);
    expect(resources('AWS::CloudFront::OriginAccessControl')).toHaveLength(1);
  });

  it('sends the same security headers on every behavior', () => {
    const ids = new Set(behaviors().map((b) => JSON.stringify(b.ResponseHeadersPolicyId)));
    expect(ids.size).toBe(1);
    const cfg = policyOf(refId(behaviors()[0].ResponseHeadersPolicyId)).ResponseHeadersPolicyConfig;
    const sec = cfg.SecurityHeadersConfig;
    expect(sec.StrictTransportSecurity.AccessControlMaxAgeSec).toBeGreaterThanOrEqual(31536000);
    expect(sec.ContentTypeOptions.Override).toBe(true);
    expect(sec.ReferrerPolicy.ReferrerPolicy).toBe('strict-origin-when-cross-origin');
    expect(sec.FrameOptions.FrameOption).toBe('DENY');
  });

  it('limits the Content-Security-Policy to self, Cognito, Unsplash and Wikimedia, with no framing and no eval', () => {
    const cfg = policyOf(refId(behaviors()[0].ResponseHeadersPolicyId)).ResponseHeadersPolicyConfig;
    const csp = JSON.stringify(cfg.SecurityHeadersConfig.ContentSecurityPolicy.ContentSecurityPolicy);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain('https://images.unsplash.com');
    expect(csp).toContain('https://upload.wikimedia.org');
    expect(csp).toContain('cognito-identity.');
    expect(csp).toContain('cognito-idp.');
    expect(csp).toContain("object-src 'none'");
    // Every https host named in the policy, which is how a stray CDN or analytics host would show up.
    const hosts = [...csp.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1]);
    expect(hosts.sort()).toEqual(['cognito-identity.', 'cognito-idp.', 'images.unsplash.com', 'upload.wikimedia.org']);
    const script = csp.match(/script-src ([^;"]*)/)![1]!;
    expect(script).not.toMatch(/'unsafe-inline'|'unsafe-eval'|https?:|\*/);
  });

  it('keeps the CSP out of the old BucketDeployment path: the site is uploaded by the deploy script', () => {
    expect(resources('Custom::CDKBucketDeployment')).toHaveLength(0);
  });
});

describe('first deploy ordering', () => {
  it('creates every throttled route before the stage that names it', () => {
    const stages = template.findResources('AWS::ApiGatewayV2::Stage');
    const routes = template.findResources('AWS::ApiGatewayV2::Route');
    const keyToId = new Map(Object.entries(routes).map(([id, r]) => [(r as any).Properties.RouteKey, id]));
    for (const stage of Object.values(stages) as any[]) {
      const deps = new Set<string>([].concat(stage.DependsOn ?? []));
      for (const key of Object.keys(stage.Properties.RouteSettings ?? {})) {
        const id = keyToId.get(key);
        expect(id, key).toBeDefined();
        expect(deps.has(id!), `stage must depend on ${key}`).toBe(true);
      }
    }
  });
});
