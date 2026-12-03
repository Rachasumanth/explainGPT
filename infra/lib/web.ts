import { Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import {
  AllowedMethods,
  CachePolicy,
  CacheCookieBehavior,
  CacheHeaderBehavior,
  CacheQueryStringBehavior,
  Distribution,
  Function as CloudFrontFunction,
  FunctionCode,
  FunctionEventType,
  FunctionRuntime,
  HeadersFrameOption,
  HeadersReferrerPolicy,
  HttpVersion,
  OriginRequestPolicy,
  ResponseHeadersPolicy,
  ViewerProtocolPolicy,
  type BehaviorOptions,
} from 'aws-cdk-lib/aws-cloudfront';
import { HttpOrigin, S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { BlockPublicAccess, Bucket, BucketEncryption } from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

interface WebProps {
  /** Host name of the HTTP API, for example `abc123.execute-api.us-east-1.amazonaws.com`. */
  apiHost: string;
  /** Dynamic reference to the secret header value. See `Data.originVerifyValue`. */
  originVerifyValue: string;
}

// Paths that go to API Gateway. `/guest/...` is the IAM twin that anonymous visitors sign requests for.
export const API_PATHS = ['/api/*', '/guest/api/*', '/tts/*', '/guest/tts/*'];

export const ORIGIN_VERIFY_HEADER = 'x-origin-verify';
export const VIEWER_IP_HEADER = 'x-viewer-ip';

// Runs on every API request before the origin request policy. It sets the header unconditionally, so a viewer cannot
// send its own. `event.viewer.ip` is the address CloudFront saw the request come from.
//
// This is not the CloudFront-Viewer-Address header on purpose. The origin request policy that forwards that header
// (AllViewerAndCloudFrontHeaders-2022-06, or a custom "all viewer" one) also forwards the viewer's Host, and API
// Gateway answers 403 to a Host that is not its own. A custom allow list cannot carry Authorization (CloudFront
// only lets the cache policy forward it, and the cache is off here). The managed AllViewerExceptHostHeader policy
// keeps both working, and it forwards headers that a viewer-request function adds.
export const VIEWER_IP_FUNCTION_CODE = `function handler(event) {
  var request = event.request;
  request.headers['${VIEWER_IP_HEADER}'] = { value: event.viewer.ip };
  return request;
}`;

// PR-5. Cognito is called straight from the browser (guest credentials and sign-in), so those two regional endpoints are
// the only hosts besides the site itself that scripts may reach. `blob:` and `data:` are what three.js uses for embedded
// textures. 'wasm-unsafe-eval' is for the meshopt decoder, which is WebAssembly. Inline styles come from the `<style>` in
// index.html and from the HUD, scripts stay strict.
export function contentSecurityPolicy(region: string): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://upload.wikimedia.org",
    "font-src 'self'",
    "media-src 'self' blob:",
    `connect-src 'self' data: blob: https://cognito-identity.${region}.amazonaws.com https://cognito-idp.${region}.amazonaws.com`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export class Web extends Construct {
  readonly bucket: Bucket;
  readonly distribution: Distribution;

  constructor(scope: Construct, id: string, props: WebProps) {
    super(scope, id);

    this.bucket = new Bucket(this, 'Site', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      encryption: BucketEncryption.S3_MANAGED,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const headers = new ResponseHeadersPolicy(this, 'Headers', {
      comment: 'explainGPT security headers',
      securityHeadersBehavior: {
        contentSecurityPolicy: { contentSecurityPolicy: contentSecurityPolicy(Stack.of(this).region), override: true },
        strictTransportSecurity: { accessControlMaxAge: Duration.days(365), includeSubdomains: true, override: true },
        contentTypeOptions: { override: true },
        referrerPolicy: { referrerPolicy: HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, override: true },
        frameOptions: { frameOption: HeadersFrameOption.DENY, override: true },
      },
      customHeadersBehavior: {
        // The mic button uses speech recognition. Nothing else needs a sensor.
        customHeaders: [{ header: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)', override: true }],
      },
    });

    // Hashed files under /assets carry `max-age=31536000` from the upload script and CloudFront honours it up to a year.
    // Anything without a Cache-Control header, index.html included, is held for 60 s at most (PR-5).
    const sitePolicy = new CachePolicy(this, 'SiteCache', {
      comment: 'explainGPT site: 60 s unless the object says otherwise',
      defaultTtl: Duration.seconds(60),
      minTtl: Duration.seconds(0),
      maxTtl: Duration.days(365),
      headerBehavior: CacheHeaderBehavior.none(),
      cookieBehavior: CacheCookieBehavior.none(),
      queryStringBehavior: CacheQueryStringBehavior.none(),
      enableAcceptEncodingGzip: true,
      enableAcceptEncodingBrotli: true,
    });

    const viewerIp = new CloudFrontFunction(this, 'ViewerIp', {
      comment: 'explainGPT: pass the viewer address to the API in x-viewer-ip',
      code: FunctionCode.fromInline(VIEWER_IP_FUNCTION_CODE),
      runtime: FunctionRuntime.JS_2_0,
    });

    const api: BehaviorOptions = {
      // The origin header makes x-viewer-ip believable to the backend: a caller who skips CloudFront does not have the
      // value. It is a dynamic reference that CloudFormation resolves, not text in the template.
      origin: new HttpOrigin(props.apiHost, {
        readTimeout: Duration.seconds(30),
        customHeaders: { [ORIGIN_VERIFY_HEADER]: props.originVerifyValue },
      }),
      functionAssociations: [{ function: viewerIp, eventType: FunctionEventType.VIEWER_REQUEST }],
      viewerProtocolPolicy: ViewerProtocolPolicy.HTTPS_ONLY,
      allowedMethods: AllowedMethods.ALLOW_ALL,
      cachePolicy: CachePolicy.CACHING_DISABLED,
      // Everything the viewer sent except Host. API Gateway needs its own Host, and guest signatures are made for it.
      originRequestPolicy: OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
      responseHeadersPolicy: headers,
      compress: false,
    };

    this.distribution = new Distribution(this, 'Cdn', {
      comment: 'explainGPT site, API and voice on one origin',
      defaultRootObject: 'index.html',
      httpVersion: HttpVersion.HTTP2_AND_3,
      // The TLS floor stays at CloudFront's default until a custom domain and certificate exist.
      defaultBehavior: {
        // Origin access control keeps the bucket private. Only this distribution can read it.
        origin: S3BucketOrigin.withOriginAccessControl(this.bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: sitePolicy,
        responseHeadersPolicy: headers,
        compress: true,
      },
      additionalBehaviors: {
        ...Object.fromEntries(API_PATHS.map((p) => [p, api])),
        '/health': { ...api, allowedMethods: AllowedMethods.ALLOW_GET_HEAD },
      },
    });
  }
}
