// A stand-in for the two Cognito services the web app calls (user pool and identity pool), for local checks of the
// sign-in flows without an AWS account. It speaks the AWS JSON 1.1 wire format, so the real SDK clients work against it
// with `endpoint` set. Tokens are unsigned: the dev backend reads them only with DEV_TRUST_UNSIGNED_JWT=1.
//
// Test controls on the same port:
//   GET  /__mail?to=<email>   emails "sent" so far, with their codes (the inbox)
//   GET  /__calls             every API call by target and auth flow
//   GET  /__users             users by email: confirmed, sub
//   POST /__config {ttlSec}   lifetime of the tokens issued from now on
import { createServer } from 'node:http';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

const POLICY = { minLength: 10 };

function problem(name, message) {
  return Object.assign(new Error(message), { awsName: name });
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

export function startFakeCognito({ port = 0, clientId = 'fakeclient', ttlSec = 3600, region = 'us-east-1' } = {}) {
  const state = { ttlSec, users: new Map(), refresh: new Map(), identities: new Set(), mail: [], calls: [], deleted: [] };

  const now = () => Math.floor(Date.now() / 1000);

  function token(user, use) {
    const base = { sub: user.sub, iss: `https://cognito-idp.${region}.amazonaws.com/fake`, token_use: use, iat: now(), exp: now() + state.ttlSec, jti: randomUUID() };
    return `${b64({ alg: 'none', typ: 'JWT' })}.${b64(use === 'id' ? { ...base, aud: clientId, email: user.email, 'cognito:username': user.sub } : { ...base, client_id: clientId, username: user.sub })}.fake`;
  }

  function mail(to, kind, code) {
    state.mail.push({ to, kind, code, at: Date.now() });
  }

  const newCode = (user, kind) => {
    user.code = String(randomInt(100000, 1000000));
    user.codeKind = kind;
    mail(user.email, kind, user.code);
  };

  const keyOf = (email) => String(email ?? '').trim().toLowerCase();
  const weak = (pw) => typeof pw !== 'string' || pw.length < POLICY.minLength || !/[a-z]/.test(pw) || !/[0-9]/.test(pw);
  const delivery = (email) => ({ CodeDeliveryDetails: { Destination: email.replace(/^(.).*(@.*)$/, '$1***$2'), DeliveryMedium: 'EMAIL', AttributeName: 'email' } });

  function userFromAccessToken(t) {
    try {
      const payload = JSON.parse(Buffer.from(String(t).split('.')[1], 'base64url').toString('utf8'));
      if (payload.token_use !== 'access' || payload.exp < now()) return undefined;
      return [...state.users.values()].find((u) => u.sub === payload.sub);
    } catch {
      return undefined;
    }
  }

  const handlers = {
    // ---- user pool ---------------------------------------------------------------------------------------
    SignUp(b) {
      const email = keyOf(b.Username);
      if (weak(b.Password)) throw problem('InvalidPasswordException', 'Password did not conform with policy');
      if (state.users.has(email)) throw problem('UsernameExistsException', 'User already exists');
      const user = { email, password: b.Password, sub: randomUUID(), confirmed: false };
      state.users.set(email, user);
      newCode(user, 'confirm');
      return { UserConfirmed: false, UserSub: user.sub, ...delivery(email) };
    },
    ConfirmSignUp(b) {
      const user = state.users.get(keyOf(b.Username));
      if (!user || user.codeKind !== 'confirm' || user.code !== b.ConfirmationCode) throw problem('CodeMismatchException', 'Invalid verification code provided, please try again.');
      user.confirmed = true;
      user.code = undefined;
      return {};
    },
    ResendConfirmationCode(b) {
      const user = state.users.get(keyOf(b.Username));
      if (user && !user.confirmed) newCode(user, 'confirm');
      return delivery(keyOf(b.Username) || 'x@x');
    },
    InitiateAuth(b) {
      state.calls.push({ target: 'InitiateAuth', flow: b.AuthFlow });
      if (b.AuthFlow === 'REFRESH_TOKEN_AUTH') {
        const rec = state.refresh.get(b.AuthParameters?.REFRESH_TOKEN);
        const user = rec && !rec.revoked ? [...state.users.values()].find((u) => u.sub === rec.sub) : undefined;
        if (!user) throw problem('NotAuthorizedException', 'Invalid Refresh Token');
        return { AuthenticationResult: { IdToken: token(user, 'id'), AccessToken: token(user, 'access'), ExpiresIn: state.ttlSec, TokenType: 'Bearer' } };
      }
      if (b.AuthFlow !== 'USER_PASSWORD_AUTH') throw problem('InvalidParameterException', 'Unsupported flow');
      const user = state.users.get(keyOf(b.AuthParameters?.USERNAME));
      if (!user || user.password !== b.AuthParameters?.PASSWORD) throw problem('NotAuthorizedException', 'Incorrect username or password.');
      if (!user.confirmed) throw problem('UserNotConfirmedException', 'User is not confirmed.');
      const refresh = `rt-${randomBytes(18).toString('base64url')}`;
      state.refresh.set(refresh, { sub: user.sub, revoked: false });
      return { AuthenticationResult: { IdToken: token(user, 'id'), AccessToken: token(user, 'access'), RefreshToken: refresh, ExpiresIn: state.ttlSec, TokenType: 'Bearer' } };
    },
    ForgotPassword(b) {
      const user = state.users.get(keyOf(b.Username));
      // preventUserExistenceErrors: an unknown address looks like success, and nothing is sent.
      if (user?.confirmed) newCode(user, 'reset');
      return delivery(keyOf(b.Username) || 'x@x');
    },
    ConfirmForgotPassword(b) {
      const user = state.users.get(keyOf(b.Username));
      if (!user || user.codeKind !== 'reset' || user.code !== b.ConfirmationCode) throw problem('CodeMismatchException', 'Invalid verification code provided, please try again.');
      if (weak(b.Password)) throw problem('InvalidPasswordException', 'Password does not conform to policy');
      user.password = b.Password;
      user.code = undefined;
      for (const rec of state.refresh.values()) if (rec.sub === user.sub) rec.revoked = true;
      return {};
    },
    DeleteUser(b) {
      const user = userFromAccessToken(b.AccessToken);
      if (!user) throw problem('NotAuthorizedException', 'Access Token has expired');
      state.users.delete(user.email);
      for (const rec of state.refresh.values()) if (rec.sub === user.sub) rec.revoked = true;
      state.deleted.push(user.email);
      return {};
    },
    RevokeToken(b) {
      const rec = state.refresh.get(b.Token);
      if (rec) rec.revoked = true;
      return {};
    },
    // ---- identity pool -----------------------------------------------------------------------------------
    GetId() {
      const id = `${region}:${randomUUID()}`;
      state.identities.add(id);
      return { IdentityId: id };
    },
    GetCredentialsForIdentity(b) {
      if (!state.identities.has(b.IdentityId)) throw problem('ResourceNotFoundException', 'Identity does not exist.');
      // The access key id is the identity id, so the dev backend can tell guests apart from the signature.
      return {
        IdentityId: b.IdentityId,
        Credentials: { AccessKeyId: b.IdentityId, SecretKey: randomBytes(20).toString('base64'), SessionToken: randomBytes(24).toString('base64'), Expiration: now() + 3600 },
      };
    },
  };

  const server = createServer(async (req, res) => {
    const cors = {
      'access-control-allow-origin': req.headers.origin ?? '*',
      'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*',
      'access-control-allow-methods': 'POST, GET, OPTIONS',
      'access-control-expose-headers': 'x-amzn-errortype',
      'access-control-max-age': '600',
    };
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { ...cors, 'content-type': 'application/x-amz-json-1.1', ...headers });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') return void (res.writeHead(204, cors), res.end());
    const url = new URL(req.url ?? '/', 'http://localhost');
    let raw = '';
    for await (const chunk of req) raw += chunk;

    if (url.pathname === '/__mail') return send(200, state.mail.filter((m) => !url.searchParams.get('to') || m.to === keyOf(url.searchParams.get('to'))));
    if (url.pathname === '/__calls') return send(200, state.calls);
    if (url.pathname === '/__users') return send(200, [...state.users.values()].map((u) => ({ email: u.email, confirmed: u.confirmed, sub: u.sub })));
    if (url.pathname === '/__deleted') return send(200, state.deleted);
    if (url.pathname === '/__config' && req.method === 'POST') {
      const cfg = JSON.parse(raw || '{}');
      if (Number.isFinite(cfg.ttlSec) && cfg.ttlSec > 0) state.ttlSec = cfg.ttlSec;
      return send(200, { ttlSec: state.ttlSec });
    }

    const target = String(req.headers['x-amz-target'] ?? '').split('.')[1];
    const handler = handlers[target];
    if (!handler) return send(400, { __type: 'UnknownOperationException', message: `No such operation ${target}` }, { 'x-amzn-errortype': 'UnknownOperationException' });
    try {
      const body = raw ? JSON.parse(raw) : {};
      if (target !== 'InitiateAuth') state.calls.push({ target });
      send(200, handler(body));
    } catch (err) {
      const name = err.awsName ?? 'InternalErrorException';
      send(400, { __type: name, message: err.awsName ? err.message : 'internal error' }, { 'x-amzn-errortype': name });
    }
  });

  return new Promise((resolve) =>
    server.listen(port, '127.0.0.1', () => {
      const actual = server.address().port;
      resolve({ url: `http://127.0.0.1:${actual}`, port: actual, state, close: () => new Promise((r) => (server.closeAllConnections?.(), server.close(r))) });
    }),
  );
}
