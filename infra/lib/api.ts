import { join } from 'node:path';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import { CfnStage, CorsHttpMethod, HttpApi, HttpMethod, HttpNoneAuthorizer, HttpRoute, HttpRouteKey } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpIamAuthorizer, HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { Table } from 'aws-cdk-lib/aws-dynamodb';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { ISecret } from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { Auth } from './auth';

export const LOCAL_ORIGIN = 'http://localhost:5173';
// Steering pins Node 20. AWS deprecated it on 2026-04-30 and blocks new functions from 2027-07-29,
// so move this to NODEJS_22_X or NODEJS_24_X before then.
export const LAMBDA_RUNTIME = Runtime.NODEJS_20_X;

interface ApiProps {
  repoRoot: string;
  auth: Auth;
  sessions: Table;
  rateLimit: Table;
  mediaCache: Table;
  providersSecret: ISecret;
  // CORS allows exactly the CloudFront site and the local Vite dev server.
  siteOrigin: string;
}

type Group = 'ai' | 'sessions' | 'media' | 'health';

interface RouteDef {
  method: HttpMethod;
  path: string;
  group: Group;
  // Requests per second and burst allowed for this route on the guest and user variants.
  user?: { rate: number; burst: number };
  guest?: { rate: number; burst: number };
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
  { method: HttpMethod.GET, path: '/api/media', group: 'media', user: { rate: 10, burst: 20 }, guest: { rate: 3, burst: 6 } },
  { method: HttpMethod.GET, path: '/api/sessions/{id}', group: 'sessions', user: { rate: 10, burst: 20 }, guest: { rate: 3, burst: 6 } },
  { method: HttpMethod.PUT, path: '/api/sessions/{id}', group: 'sessions', user: { rate: 10, burst: 20 }, guest: { rate: 3, burst: 6 } },
];

export class Api extends Construct {
  readonly httpApi: HttpApi;

  constructor(scope: Construct, id: string, props: ApiProps) {
    super(scope, id);

    const entry = (name: string) => join(props.repoRoot, 'backend/src/entry', `${name}.ts`);
    const common = { env: { NODE_ENV: 'production' } };

    const fn = (name: Group, opts: { memory: number; timeout: Duration; env?: Record<string, string> }) => {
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
        bundling: { minify: true, target: 'node20', sourceMap: false },
      });
    };

    // API Gateway cuts an HTTP API call off at 30 s, and the provider cascade stops itself at 26 s.
    const mediaEnv = { MEDIA_CACHE_TABLE: props.mediaCache.tableName, PROVIDERS_SECRET_ID: props.providersSecret.secretArn };
    const ai = fn('ai', { memory: 512, timeout: Duration.seconds(29), env: { RATELIMIT_TABLE: props.rateLimit.tableName, ...mediaEnv } });
    const sessions = fn('sessions', { memory: 256, timeout: Duration.seconds(10), env: { SESSIONS_TABLE: props.sessions.tableName, RATELIMIT_TABLE: props.rateLimit.tableName } });
    const media = fn('media', { memory: 256, timeout: Duration.seconds(10), env: { RATELIMIT_TABLE: props.rateLimit.tableName, ...mediaEnv } });
    const health = fn('health', { memory: 128, timeout: Duration.seconds(3) });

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
    allow(sessions, ['dynamodb:GetItem', 'dynamodb:PutItem'], [props.sessions.tableArn]);

    this.httpApi = new HttpApi(this, 'Http', {
      apiName: 'explaingpt',
      description: 'explainGPT backend',
      corsPreflight: {
        allowOrigins: [props.siteOrigin, LOCAL_ORIGIN],
        allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.PUT, CorsHttpMethod.OPTIONS],
        // The SigV4 headers are what guest (IAM) requests carry.
        allowHeaders: ['content-type', 'authorization', 'x-amz-date', 'x-amz-security-token', 'x-amz-content-sha256'],
        maxAge: Duration.hours(1),
      },
    });

    const jwt = new HttpJwtAuthorizer('JwtAuthorizer', props.auth.userPool.userPoolProviderUrl, {
      jwtAudience: [props.auth.client.userPoolClientId],
      identitySource: ['$request.header.Authorization'],
    });
    const iam = new HttpIamAuthorizer();

    const handlers: Record<Group, NodejsFunction> = { ai, sessions, media, health };
    // CloudFormation takes RouteSettings as raw JSON, so CDK does not fix the casing. PascalCase is required.
    const routeSettings: Record<string, { ThrottlingRateLimit: number; ThrottlingBurstLimit: number }> = {};

    const add = (def: RouteDef, prefix: '' | '/guest', authorizer: HttpJwtAuthorizer | HttpIamAuthorizer, limit?: { rate: number; burst: number }) => {
      const path = `${prefix}${def.path}`;
      new HttpRoute(this, `${def.method}${path}`.replace(/[^A-Za-z0-9]/g, ''), {
        httpApi: this.httpApi,
        routeKey: HttpRouteKey.with(path, def.method),
        integration: new HttpLambdaIntegration(`Int${def.group}${def.method}${path}`.replace(/[^A-Za-z0-9]/g, ''), handlers[def.group]),
        authorizer,
      });
      if (limit) routeSettings[`${def.method} ${path}`] = { ThrottlingRateLimit: limit.rate, ThrottlingBurstLimit: limit.burst };
    };

    for (const def of ROUTES) {
      add(def, '', jwt, def.user);
      add(def, '/guest', iam, def.guest);
    }

    // The only route without an authorizer.
    new HttpRoute(this, 'GetHealth', {
      httpApi: this.httpApi,
      routeKey: HttpRouteKey.with('/health', HttpMethod.GET),
      integration: new HttpLambdaIntegration('IntHealth', health),
      authorizer: new HttpNoneAuthorizer(),
    });

    props.auth.allowGuestInvoke(this.httpApi.arnForExecuteApi('*', '/guest/api/*', '*'));

    const accessLogs = new LogGroup(this, 'AccessLogs', { retention: RetentionDays.TWO_WEEKS, removalPolicy: RemovalPolicy.DESTROY });
    const stage = this.httpApi.defaultStage!.node.defaultChild as CfnStage;
    stage.defaultRouteSettings = { throttlingRateLimit: 20, throttlingBurstLimit: 40 };
    stage.routeSettings = routeSettings;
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
