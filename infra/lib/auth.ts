import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import { AccountRecovery, CfnIdentityPool, CfnIdentityPoolRoleAttachment, UserPool, UserPoolClient } from 'aws-cdk-lib/aws-cognito';
import { Effect, PolicyStatement, Role, WebIdentityPrincipal } from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export class Auth extends Construct {
  readonly userPool: UserPool;
  readonly client: UserPoolClient;
  readonly identityPool: CfnIdentityPool;
  readonly guestRole: Role;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    this.userPool = new UserPool(this, 'Users', {
      userPoolName: 'explaingpt-users',
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      signInCaseSensitive: false,
      accountRecovery: AccountRecovery.EMAIL_ONLY,
      passwordPolicy: { minLength: 10, requireLowercase: true, requireDigits: true, requireUppercase: false, requireSymbols: false },
      // In place update. The pool holds the accounts, so it also refuses to be deleted by a stray API call.
      deletionProtection: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    this.client = this.userPool.addClient('Web', {
      userPoolClientName: 'explaingpt-web',
      generateSecret: false, // a browser cannot keep a secret
      // USER_PASSWORD_AUTH is what a plain SDK client can call. SRP stays on for clients that implement it.
      authFlows: { userPassword: true, userSrp: true },
      preventUserExistenceErrors: true,
      enableTokenRevocation: true,
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(30),
    });

    this.identityPool = new CfnIdentityPool(this, 'Identities', {
      identityPoolName: 'explaingpt_identities',
      allowUnauthenticatedIdentities: true,
      allowClassicFlow: false,
      cognitoIdentityProviders: [
        { clientId: this.client.userPoolClientId, providerName: this.userPool.userPoolProviderName, serverSideTokenCheck: true },
      ],
    });

    const assumedBy = (amr: 'authenticated' | 'unauthenticated') =>
      new WebIdentityPrincipal('cognito-identity.amazonaws.com', {
        StringEquals: { 'cognito-identity.amazonaws.com:aud': this.identityPool.ref },
        'ForAnyValue:StringLike': { 'cognito-identity.amazonaws.com:amr': amr },
      });

    this.guestRole = new Role(this, 'GuestRole', { assumedBy: assumedBy('unauthenticated'), description: 'Anonymous visitors. Can only call the guest API routes.' });
    // Signed-in users call the API with their JWT, so this role intentionally has no permissions.
    const userRole = new Role(this, 'SignedInRole', { assumedBy: assumedBy('authenticated'), description: 'Signed-in identity pool role, no AWS permissions.' });

    new CfnIdentityPoolRoleAttachment(this, 'Roles', {
      identityPoolId: this.identityPool.ref,
      roles: { unauthenticated: this.guestRole.roleArn, authenticated: userRole.roleArn },
    });
  }

  allowGuestInvoke(executeApiArns: string[]): void {
    this.guestRole.addToPolicy(new PolicyStatement({ effect: Effect.ALLOW, actions: ['execute-api:Invoke'], resources: executeApiArns }));
  }
}
