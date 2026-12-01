import { RemovalPolicy } from 'aws-cdk-lib';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { Secret } from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';

export const PROVIDERS_SECRET_NAME = 'explaingpt/providers';

export class Data extends Construct {
  readonly sessions: Table;
  readonly rateLimit: Table;
  readonly providersSecret: Secret;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    this.sessions = new Table(this, 'Sessions', {
      partitionKey: { name: 'userId', type: AttributeType.STRING },
      sortKey: { name: 'sessionId', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'ttl',
      // Student data. Deleting the stack should not delete it.
      removalPolicy: RemovalPolicy.RETAIN,
    });

    this.rateLimit = new Table(this, 'RateLimit', {
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'ttl',
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // Created empty on purpose. Put the real JSON in by hand after deploy, so key values never
    // pass through this repo, the CloudFormation template or CDK context. See docs/backend.md.
    this.providersSecret = new Secret(this, 'ProvidersSecret', {
      secretName: PROVIDERS_SECRET_NAME,
      description: 'JSON object of provider key lists, same names as .env.example',
      generateSecretString: { secretStringTemplate: '{}', generateStringKey: 'unused', excludePunctuation: true, passwordLength: 8 },
      removalPolicy: RemovalPolicy.RETAIN,
    });
  }
}
