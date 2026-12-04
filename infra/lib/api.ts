import { join } from 'node:path';
import { Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import { CfnStage, CorsHttpMethod, HttpApi, HttpMethod, HttpNoneAuthorizer, HttpRoute, HttpRouteKey } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpIamAuthorizer, HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { Table } from 'aws-cdk-lib/aws-dynamodb';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { Architecture, type IFunction, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { ISecret } from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { Auth } from './auth';
import { SESSIONS_BY_UPDATED } from './data';
import { Voice } from './voice';

export const LOCAL_ORIGIN = 'http://localhost:5173';
// PR-2: Node 20 is deprecated by AWS, so the functions run Node 22. The esbuild target below must match.
export const LAMBDA_RUNTIME = Runtime.NODEJS_22_X;

interface ApiProps {
  repoRoot: string;
  auth: Auth;
  sessions: Table;
  rateLimit: Table;
  mediaCache: Table;
  providersSecret: ISecret;
  /** Dynamic reference to the value CloudFront sends as `x-origin-verify`. See `Data.originVerifyValue`. Unset without CloudFront. */
  originVerifyValue?: string;
  /** Browser origins API Gateway answers CORS for. Behind CloudFront only the dev server needs one. */
  corsOrigins: string[];
  // Used only to find the voice package. Tests point it at a fixture.
  voiceBuildDir?: string;
}

type Group = 'ai' | 'sessions' | 'media' | 'health' | 'voice';

interface RouteDef {
  method: HttpMethod;
  path: string;
  group: Group;
  // Requests per second and burst allowed for this route on the guest and user variants.
  user?: { rate: number; burst: number };
  guest?: { rate: number; burst: number };
  /** No `/guest` twin. For routes that only make sense for an account. */
  userOnly?: boolean;
}

const ROUTES: RouteDef[] = [
  { method: HttpMethod.POST, path: '/api/lesson', group: 'ai', user: { rate: 3, burst: 6 }, guest: { rate: 1, burst: 3 } },
  // The outline starts a lesson, so it has the lesson throttle. The beat route is called up to 8 times per lesson,
  // three at a time from the browser, so it gets a wider one. Its rate limit counter has 8 times the lesson budget (SEC-503).
  { method: HttpMethod.POST, path: '/api/lesson/outline', group: 'ai', user: { rate: 3, burst: 6 }, guest: { rate: 1, burst: 3 } },
  { method: HttpMethod.POST, path: '/api/lesson/beat', group: 'ai', user: { rate: 8, burst: 16 }, guest: { rate: 3, burst: 6 } },
  // POST /api/doubt also answers `mode: "direction"` bodies with a short BeatDirection (DS-9). Same route, same throttle.
  { method: HttpMethod.POST, path: '/api/doubt', group: 'ai', user: { rate: 5, burst: 10 }, guest: { rate: 2, burst: 4 } },
  // Same throttle as doubt (SEC-204). The ai function counts it under its own rate-limit scope.
  { method: HttpMethod.POST, path: '/api/chat', group: 'ai', user: { rate: 5, burst: 10 }, guest: { rate: 2, burst: 4 } },
  // Tests the student's own provider key with one tiny request (BY-3). It makes an outbound call to a provider, so it is
  // throttled harder than the lesson routes, and it has the same auth and counter scope rules as every AI route (SEM-701).
  { method: HttpMethod.POST, path: '/api/byok/test', group: 'ai', user: { rate: 2, burst: 4 }, guest: { rate: 1, burst: 2 } },
  { method: HttpMethod.GET, path: '/api/media', group: 'media', user: { rate: 10, burst: 20 }, guest: { rate: 3, burst: 6 } },
  { method: HttpMethod.GET, path: '/api/sessions/{id}', group: 'sessions', user: { rate: 10, burst: 20 }, guest: { rate: 3, burst: 6 } },
  { method: HttpMethod.PUT, path: '/api/sessions/{id}', group: 'sessions', user: { rate: 10, burst: 20 }, guest: { rate: 3, burst: 6 } },
  // Threads and prefs (AC-9, AC-10, AC-11). Guests get the list, delete and prefs twins and only ever see their own id (SEM-801).
  { method: HttpMethod.DELETE, path: '/api/sessions/{id}', group: 'sessions', user: { rate: 10, burst: 20 }, guest: { rate: 3, burst: 6 } },
  { method: HttpMethod.GET, path: '/api/threads', group: 'sessions', user: { rate: 5, burst: 10 }, guest: { rate: 2, burst: 4 } },
  // Account deletion removes every item of the caller (SEC-804). It runs once per account, so the throttle is tight.
  { method: HttpMethod.DELETE, path: '/api/threads', group: 'sessions', user: { rate: 1, burst: 3 }, userOnly: true },
  { method: HttpMethod.GET, path: '/api/prefs', group: 'sessions', user: { rate: 5, burst: 10 }, guest: { rate: 2, burst: 4 } },
  { method: HttpMethod.PUT, path: '/api/prefs', group: 'sessions', user: { rate: 5, burst: 10 }, guest: { rate: 2, burst: 4 } },
  // The Piper voice (Python). Same auth as every other route, so the web app signs these requests like the rest.
  // The throttle is per route and shared by all callers, so it caps the cost of the 1.5 GB function.
  { method: HttpMethod.GET, path: '/tts/health', group: 'voice', user: { rate: 10, burst: 20 }, guest: { rate: 5, burst: 10 } },
  { method: HttpMethod.GET, path: '/tts/voices', group: 'voice', user: { rate: 5, burst: 10 }, guest: { rate: 2, burst: 4 } },
  { method: HttpMethod.POST, path: '/tts/synthesize', group: 'voice', user: { rate: 10, burst: 20 }, guest: { rate: 5, burst: 10 } },
];

export class Api extends Construct {
  readonly httpApi: HttpApi;
  readonly voice: Voice;
  readonly host: string;

  constructor(scope: Construct, id: string, props: ApiProps) {
    super(scope, id);

    const entry = (name: string) => join(props.repoRoot, 'backend/src/entry', `${name}.ts`);
    // The per-IP rate limit trusts CloudFront-Viewer-Address only on requests that carry this value (SEC-002).
    const common = { env: { NODE_ENV: 'production' } };
    // Without the secret the backend never believes x-viewer-ip and uses API Gateway's sourceIp, which is the caller.
    const originEnv: Record<string, string> = props.originVerifyValue ? { ORIGIN_VERIFY_SECRET: props.originVerifyValue } : {};

    const fn = (name: Exclude<Group, 'voice'>, opts: { memory: number; timeout: Duration; env?: Record<string, string> }) => {
      const logGroup = new LogGroup(this, `${name}Logs`, { retention: RetentionDays.TWO_WEEKS, removalPolicy: RemovalPolicy.DESTROY });
      return new NodejsFunction(this, `${name}Fn`, {
        entry: entry(name),
        projectRoot: props.repoRoot,
        depsLockFilePath: join(props.repoRoot, 'package-lock.json'),
        handler: 'handler',
        runtime: LAMBDA_RUNTIME,
        architecture: Architecture.ARM_64,
        memorySize: opts.memory,
        timeout: opts.timeout,
        logGroup,
        environment: { ...common.env, ...opts.env },
        bundling: { minify: true, target: 'node22', sourceMap: false },
      });
    };

    // API Gateway cuts an HTTP API call off at 30 s, and the provider cascade stops itself at 26 s.
    const mediaEnv = { MEDIA_CACHE_TABLE: props.mediaCache.tableName, PROVIDERS_SECRET_ID: props.providersSecret.secretArn };
    const ai = fn('ai', { memory: 512, timeout: Duration.seconds(29), env: { RATELIMIT_TABLE: props.rateLimit.tableName, ...originEnv, ...mediaEnv } });
    const sessions = fn('sessions', { memory: 256, timeout: Duration.seconds(10), env: { SESSIONS_TABLE: props.sessions.tableName, SESSIONS_INDEX: SESSIONS_BY_UPDATED, RATELIMIT_TABLE: props.rateLimit.tableName, ...originEnv } });
    const media = fn('media', { memory: 256, timeout: Duration.seconds(10), env: { RATELIMIT_TABLE: props.rateLimit.tableName, ...originEnv, ...mediaEnv } });
    const health = fn('health', { memory: 128, timeout: Duration.seconds(3) });
    this.voice = new Voice(this, 'Voice', { repoRoot: props.repoRoot, buildDir: props.voiceBuildDir });

    // One role per function, scoped to the named table or secret and to the calls it makes.
    const allow = (f: NodejsFunction, actions: string[], resources: string[]) =>
      f.addToRolePolicy(new PolicyStatement({ effect: Effect.ALLOW, actions, resources }));
    const countRate = (f: NodejsFunction) => allow(f, ['dynamodb:UpdateItem'], [props.rateLimit.tableArn]);
    countRate(ai);
    countRate(sessions);
    countRate(media);
    // Both read the one secret, because the Unsplash access keys live next to the provider keys (UNSPLASH_ACCESS_KEYS).
    allow(ai, ['secretsmanager:GetSecretValue'], [props.providersSecret.secretArn]);
    allow(media, ['secretsmanager:GetSecretValue'], [props.providersSecret.secretArn]);
    // The beat route resolves board images in the ai function, /api/media does it in the media function (BI-4).
    allow(ai, ['dynamodb:GetItem', 'dynamodb:PutItem'], [props.mediaCache.tableArn]);
    allow(media, ['dynamodb:GetItem', 'dynamodb:PutItem'], [props.mediaCache.tableArn]);
    // Threads and prefs share the table. Query on the table is for the purge and Query on the index is for the list.
    // BatchWriteItem is the purge, and UpdateItem clears the TTL of threads saved before accounts kept them.
    allow(sessions, ['dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:UpdateItem', 'dynamodb:DeleteItem', 'dynamodb:BatchWriteItem', 'dynamodb:Query'], [props.sessions.tableArn]);
    allow(sessions, ['dynamodb:Query'], [`${props.sessions.tableArn}/index/${SESSIONS_BY_UPDATED}`]);

    this.httpApi = new HttpApi(this, 'Http', {
      apiName: 'explaingpt',
      description: 'explainGPT backend',
      // Behind CloudFront the browser reaches the API on the site's own origin, so only the Vite dev server needs CORS.
      // Without CloudFront the site origin is listed too and the browser calls this API cross origin (SEC-011).
      corsPreflight: {
        allowOrigins: props.corsOrigins,
        allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.PUT, CorsHttpMethod.DELETE, CorsHttpMethod.OPTIONS],
        // The SigV4 headers are what guest (IAM) requests carry.
        allowHeaders: ['content-type', 'authorization', 'x-amz-date', 'x-amz-security-token', 'x-amz-content-sha256'],
        // A cross origin page can only read these. The voice sends word times and duration in headers, and the client
        // honours retry-after on a 429.
        exposeHeaders: ['x-word-times', 'x-audio-ms', 'x-preset', 'retry-after'],
        maxAge: Duration.hours(1),
      },
    });

    const jwt = new HttpJwtAuthorizer('JwtAuthorizer', props.auth.userPool.userPoolProviderUrl, {
      jwtAudience: [props.auth.client.userPoolClientId],
      identitySource: ['$request.header.Authorization'],
    });
    const iam = new HttpIamAuthorizer();

    const handlers: Record<Group, IFunction> = { ai, sessions, media, health, voice: this.voice.fn };
    // CloudFormation takes RouteSettings as raw JSON, so CDK does not fix the casing. PascalCase is required.
    const routeSettings: Record<string, { ThrottlingRateLimit: number; ThrottlingBurstLimit: number }> = {};

    const routes: HttpRoute[] = [];
    const add = (def: RouteDef, prefix: '' | '/guest', authorizer: HttpJwtAuthorizer | HttpIamAuthorizer, limit?: { rate: number; burst: number }) => {
      const path = `${prefix}${def.path}`;
      const route = new HttpRoute(this, `${def.method}${path}`.replace(/[^A-Za-z0-9]/g, ''), {
        httpApi: this.httpApi,
        routeKey: HttpRouteKey.with(path, def.method),
        integration: new HttpLambdaIntegration(`Int${def.group}${def.method}${path}`.replace(/[^A-Za-z0-9]/g, ''), handlers[def.group]),
        authorizer,
      });
      routes.push(route);
      if (limit) routeSettings[`${def.method} ${path}`] = { ThrottlingRateLimit: limit.rate, ThrottlingBurstLimit: limit.burst };
    };

    for (const def of ROUTES) {
      add(def, '', jwt, def.user);
      if (!def.userOnly) add(def, '/guest', iam, def.guest);
    }

    // The only route without an authorizer.
    new HttpRoute(this, 'GetHealth', {
      httpApi: this.httpApi,
      routeKey: HttpRouteKey.with('/health', HttpMethod.GET),
      integration: new HttpLambdaIntegration('IntHealth', health),
      authorizer: new HttpNoneAuthorizer(),
    });

    props.auth.allowGuestInvoke([
      this.httpApi.arnForExecuteApi('*', '/guest/api/*', '*'),
      this.httpApi.arnForExecuteApi('*', '/guest/tts/*', '*'),
    ]);

    // Host that API Gateway sees. CloudFront sends it as Host, and guest requests are signed for it (see docs/deploy.md).
    this.host = `${this.httpApi.apiId}.execute-api.${Stack.of(this).region}.${Stack.of(this).urlSuffix}`;

    const accessLogs = new LogGroup(this, 'AccessLogs', { retention: RetentionDays.TWO_WEEKS, removalPolicy: RemovalPolicy.DESTROY });
    const stage = this.httpApi.defaultStage!.node.defaultChild as CfnStage;
    stage.defaultRouteSettings = { throttlingRateLimit: 20, throttlingBurstLimit: 40 };
    stage.routeSettings = routeSettings;
    // RouteSettings name routes by key, and CloudFormation rejects a key whose route does not exist yet.
    // Nothing else orders the stage after the routes, so the first deploy failed without this.
    for (const r of routes) stage.node.addDependency(r);
    // No headers, query strings or bodies, so tokens and prompts cannot reach the logs.
    stage.accessLogSettings = {
      destinationArn: accessLogs.logGroupArn,
      format: JSON.stringify({
        requestId: '$context.requestId', ip: '$context.identity.sourceIp', routeKey: '$context.routeKey',
        status: '$context.status', latencyMs: '$context.responseLatency', authError: '$context.authorizer.error',
        integrationError: '$context.integrationErrorMessage',
      }),
    };
  }
}
