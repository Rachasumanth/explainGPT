import { join } from 'node:path';
import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';
import { Api } from './api';
import { Auth } from './auth';
import { Data, PROVIDERS_SECRET_NAME } from './data';
import { Web } from './web';

export interface ExplainGptProps extends StackProps {
  repoRoot: string;
}

export class ExplainGptStack extends Stack {
  constructor(scope: Construct, id: string, props: ExplainGptProps) {
    super(scope, id, props);

    const data = new Data(this, 'Data');
    const auth = new Auth(this, 'Auth');
    const web = new Web(this, 'Web', { webDistDir: join(props.repoRoot, 'web/dist') });
    const api = new Api(this, 'Api', {
      repoRoot: props.repoRoot,
      auth,
      sessions: data.sessions,
      rateLimit: data.rateLimit,
      mediaCache: data.mediaCache,
      providersSecret: data.providersSecret,
      siteOrigin: `https://${web.distribution.distributionDomainName}`,
    });

    // Public identifiers only. Nothing secret is exported.
    new CfnOutput(this, 'ApiUrl', { value: api.httpApi.apiEndpoint });
    new CfnOutput(this, 'SiteUrl', { value: `https://${web.distribution.distributionDomainName}` });
    new CfnOutput(this, 'SiteBucket', { value: web.bucket.bucketName });
    new CfnOutput(this, 'DistributionId', { value: web.distribution.distributionId });
    new CfnOutput(this, 'UserPoolId', { value: auth.userPool.userPoolId });
    new CfnOutput(this, 'UserPoolClientId', { value: auth.client.userPoolClientId });
    new CfnOutput(this, 'IdentityPoolId', { value: auth.identityPool.ref });
    new CfnOutput(this, 'ProvidersSecretName', { value: PROVIDERS_SECRET_NAME });
  }
}
