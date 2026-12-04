import { CognitoIdentityClient, GetCredentialsForIdentityCommand, GetIdCommand } from '@aws-sdk/client-cognito-identity';
import {
  CognitoIdentityProviderClient,
  ConfirmForgotPasswordCommand,
  ConfirmSignUpCommand,
  DeleteUserCommand,
  ForgotPasswordCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  RevokeTokenCommand,
  SignUpCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startFakeCognito } from '../lib/fake-cognito.mjs';

let fake;
let idp;
let identity;
beforeAll(async () => {
  fake = await startFakeCognito();
  const cfg = { region: 'us-east-1', endpoint: fake.url, credentials: { accessKeyId: 'x', secretAccessKey: 'y' } };
  idp = new CognitoIdentityProviderClient(cfg);
  identity = new CognitoIdentityClient(cfg);
});
afterAll(() => fake.close());

const mailTo = async (to) => (await (await fetch(`${fake.url}/__mail?to=${encodeURIComponent(to)}`)).json()).at(-1);
const name = async (p) => p.then(() => 'ok', (e) => e.name);
const login = (email, password) => idp.send(new InitiateAuthCommand({ AuthFlow: 'USER_PASSWORD_AUTH', ClientId: 'fakeclient', AuthParameters: { USERNAME: email, PASSWORD: password } }));
const payload = (t) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString());

describe('fake cognito speaks to the real SDK clients', () => {
  it('signs up, mails a code, confirms and signs in', async () => {
    const email = 'ann@example.com';
    await idp.send(new SignUpCommand({ ClientId: 'fakeclient', Username: email, Password: 'passw0rd-long', UserAttributes: [{ Name: 'email', Value: email }] }));
    expect(await name(login(email, 'passw0rd-long'))).toBe('UserNotConfirmedException');
    expect(await name(idp.send(new ConfirmSignUpCommand({ ClientId: 'fakeclient', Username: email, ConfirmationCode: '000000' })))).toBe('CodeMismatchException');
    const first = await mailTo(email);
    await idp.send(new ResendConfirmationCodeCommand({ ClientId: 'fakeclient', Username: email }));
    const second = await mailTo(email);
    expect(second.code).not.toBe(first.code);
    await idp.send(new ConfirmSignUpCommand({ ClientId: 'fakeclient', Username: email, ConfirmationCode: second.code }));
    const out = await login(email, 'passw0rd-long');
    expect(payload(out.AuthenticationResult.IdToken)).toMatchObject({ aud: 'fakeclient', email, token_use: 'id' });
    expect(payload(out.AuthenticationResult.AccessToken).token_use).toBe('access');
  });

  it('answers a wrong password and an unknown email the same way, and refuses weak passwords and repeats', async () => {
    expect(await name(login('ann@example.com', 'wrong-password1'))).toBe('NotAuthorizedException');
    expect(await name(login('nobody@example.com', 'wrong-password1'))).toBe('NotAuthorizedException');
    expect(await name(idp.send(new SignUpCommand({ ClientId: 'fakeclient', Username: 'new@example.com', Password: 'short' })))).toBe('InvalidPasswordException');
    expect(await name(idp.send(new SignUpCommand({ ClientId: 'fakeclient', Username: 'ann@example.com', Password: 'passw0rd-long' })))).toBe('UsernameExistsException');
  });

  it('refreshes with the refresh token until it is revoked', async () => {
    const { AuthenticationResult: r } = await login('ann@example.com', 'passw0rd-long');
    const refreshed = await idp.send(new InitiateAuthCommand({ AuthFlow: 'REFRESH_TOKEN_AUTH', ClientId: 'fakeclient', AuthParameters: { REFRESH_TOKEN: r.RefreshToken } }));
    expect(refreshed.AuthenticationResult.IdToken).toBeTruthy();
    await idp.send(new RevokeTokenCommand({ ClientId: 'fakeclient', Token: r.RefreshToken }));
    expect(await name(idp.send(new InitiateAuthCommand({ AuthFlow: 'REFRESH_TOKEN_AUTH', ClientId: 'fakeclient', AuthParameters: { REFRESH_TOKEN: r.RefreshToken } })))).toBe('NotAuthorizedException');
  });

  it('resets a password with a mailed code, and sends nothing for an unknown address', async () => {
    await idp.send(new ForgotPasswordCommand({ ClientId: 'fakeclient', Username: 'ann@example.com' }));
    const { code, kind } = await mailTo('ann@example.com');
    expect(kind).toBe('reset');
    expect(await name(idp.send(new ConfirmForgotPasswordCommand({ ClientId: 'fakeclient', Username: 'ann@example.com', ConfirmationCode: '111111', Password: 'new-passw0rd-long' })))).toBe('CodeMismatchException');
    await idp.send(new ConfirmForgotPasswordCommand({ ClientId: 'fakeclient', Username: 'ann@example.com', ConfirmationCode: code, Password: 'new-passw0rd-long' }));
    expect(await name(login('ann@example.com', 'passw0rd-long'))).toBe('NotAuthorizedException');
    expect(await name(login('ann@example.com', 'new-passw0rd-long'))).toBe('ok');
    expect(await name(idp.send(new ForgotPasswordCommand({ ClientId: 'fakeclient', Username: 'ghost@example.com' })))).toBe('ok');
    expect(await mailTo('ghost@example.com')).toBeUndefined();
  });

  it('deletes a user with the access token', async () => {
    const { AuthenticationResult: r } = await login('ann@example.com', 'new-passw0rd-long');
    await idp.send(new DeleteUserCommand({ AccessToken: r.AccessToken }));
    expect(await name(login('ann@example.com', 'new-passw0rd-long'))).toBe('NotAuthorizedException');
  });

  it('issues guest identities whose access key names the identity', async () => {
    const { IdentityId } = await identity.send(new GetIdCommand({ IdentityPoolId: 'us-east-1:pool' }));
    const out = await identity.send(new GetCredentialsForIdentityCommand({ IdentityId }));
    expect(out.Credentials.AccessKeyId).toBe(IdentityId);
    expect(await name(identity.send(new GetCredentialsForIdentityCommand({ IdentityId: 'us-east-1:unknown' })))).toBe('ResourceNotFoundException');
  });

  it('issues tokens with the lifetime set through the control endpoint', async () => {
    await fetch(`${fake.url}/__config`, { method: 'POST', body: JSON.stringify({ ttlSec: 30 }) });
    await idp.send(new SignUpCommand({ ClientId: 'fakeclient', Username: 'bo@example.com', Password: 'passw0rd-long' }));
    await idp.send(new ConfirmSignUpCommand({ ClientId: 'fakeclient', Username: 'bo@example.com', ConfirmationCode: (await mailTo('bo@example.com')).code }));
    const { AuthenticationResult: r } = await login('bo@example.com', 'passw0rd-long');
    const p = payload(r.IdToken);
    expect(p.exp - p.iat).toBe(30);
  });
});
