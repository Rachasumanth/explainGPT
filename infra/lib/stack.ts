import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';
import { Api, LOCAL_ORIGIN } from './api';
import { Auth } from './auth';
import { Data, PROVIDERS_SECRET_NAME } from './data';
import { CLOUDFRONT, type Hosting } from './hosting';
import { Web } from './web';

export interface ExplainGptProps extends StackProps {
  repoRoot: string;
  /** Where the site is served from. CloudFront unless the app is synthesised with `-c hosting=amplify`, see `hosting.ts`. */
  hosting?: Hosting;
  /** Test hook, see `Voice`. */
  voiceBuildDir?: string;
}

export class ExplainGptStack extends Stack {
  constructor(scope: Construct, id: string, props: ExplainGptProps) {
    super(scope, id, props);

    const hosting = props.hosting ?? CLOUDFRONT;
    const cloudfront = hosting.mode === 'cloudfront';

    const data = new Data(this, 'Data', { originVerify: cloudfront });
    const auth = new Auth(this, 'Auth');
    const api = new Api(this, 'Api', {
      repoRoot: props.repoRoot,
      auth,
      sessions: data.sessions,
      rateLimit: data.rateLimit,
      mediaCache: data.mediaCache,
      providersSecret: data.providersSecret,
      originVerifyValue: data.originVerifyValue,
      corsOrigins: hosting.mode === 'amplify' ? [hosting.siteOrigin, LOCAL_ORIGIN] : [LOCAL_ORIGIN],
      voiceBuildDir: props.voiceBuildDir,
    });

    // Public identifiers only. Nothing secret is exported. tools/deploy/write-env.mjs reads these names.
    new CfnOutput(this, 'HostingMode', { value: hosting.mode });
    new CfnOutput(this, 'ApiUrl', {
      value: api.httpApi.apiEndpoint,
      description: cloudfront ? 'Direct API Gateway URL. The site uses SiteUrl instead.' : 'The browser calls this URL directly, across origins.',
    });
    new CfnOutput(this, 'ApiHost', { value: api.host, description: 'Host API Gateway sees. Guest requests through CloudFront are signed for it.' });
    new CfnOutput(this, 'Region', { value: this.region });
    new CfnOutput(this, 'UserPoolId', { value: auth.userPool.userPoolId });
    new CfnOutput(this, 'UserPoolClientId', { value: auth.client.userPoolClientId });
    new CfnOutput(this, 'IdentityPoolId', { value: auth.identityPool.ref });
    new CfnOutput(this, 'ProvidersSecretName', { value: PROVIDERS_SECRET_NAME });

    if (hosting.mode === 'amplify') {
      // Amplify Hosting serves the site and tools/deploy publishes it, so there is no bucket or distribution here.
      new CfnOutput(this, 'SiteUrl', { value: hosting.siteOrigin });
      return;
    }

    // The site is uploaded by tools/deploy, not by CDK: the web build needs these outputs, so it can only run after the stack exists.
    const web = new Web(this, 'Web', { apiHost: api.host, originVerifyValue: data.originVerifyValue! });
    new CfnOutput(this, 'SiteUrl', { value: `https://${web.distribution.distributionDomainName}` });
    new CfnOutput(this, 'SiteBucket', { value: web.bucket.bucketName });
    new CfnOutput(this, 'DistributionId', { value: web.distribution.distributionId });
  }
}
