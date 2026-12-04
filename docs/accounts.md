# Accounts and stored chats

Email sign-in, chats that survive a reload and a new device, and settings that follow the account. The requirements
are in `.kiro/specs/accounts-persistence/`.

## Data

One DynamoDB table, `userId` (partition) and `sessionId` (sort). `userId` is `user:<cognito sub>` or
`guest:<identity id>`, always built from the verified token or signature, never from the request.

| Item | `sessionId` | Attributes |
|---|---|---|
| a chat | the thread id (8 to 64 of `A-Za-z0-9_-`) | `updatedAt` (ms), `title`, `messageCount`, `data` (the JSON body), `ttl` for guests only |
| settings | `prefs` | `prefsAt`, `data`, `ttl` for guests only |

- Guest items expire 30 days after the last save. Signed-in items have no `ttl` and stay until the user deletes them.
- `byUpdated` is a global index on `userId` and `updatedAt`. It holds `title`, `messageCount` and `ttl` and never the body.
  The list reads it newest first. Settings have no `updatedAt`, so they are not in it.
- A user may hold 200 chats. A new chat past that gets `409 thread_limit` ("delete an old chat"), saving an existing
  one still works. The count is read from the index, so two saves at the same moment can overshoot by one.
- Titles are the `topic` of the body, stripped of markup and cut at 100 characters. Turn text is stripped paragraph by
  paragraph so the blank lines the web app uses to rebuild a lesson message survive.

### Chats saved before this version

They have `updatedAt` and `data` but no `title`, `messageCount` and, for signed-in users, a 30 day `ttl`. The list route
fills in the missing title and count from the body the first time it lists them, and removes the `ttl` of a signed-in
user's chat when it does. A chat nobody lists before its `ttl` passes is deleted by DynamoDB as before, so a returning
user should open Chats within the 30 days after the deploy. The update is conditional on `updatedAt`, so it never
overwrites a save that landed in between.

## Routes

All under `sessions` (one Lambda, one role). Each has a `/guest` twin unless noted. Same JWT or IAM authorizers as the
rest of the API, same rate limit scopes (`sessions`, `prefs`, `purge`).

| Route | Notes |
|---|---|
| `GET /api/threads?limit=&cursor=` | `{ threads: [{ sessionId, title, messageCount, updatedAt }], next? }`, newest first, 50 at most. `next` is an opaque cursor that carries no user id. |
| `GET /api/sessions/{id}` | `{ sessionId, updatedAt, body }`, 404 for missing and for someone else's (same answer) |
| `PUT /api/sessions/{id}` | body is the session body. `?create=1` refuses to replace a chat that exists (`409 exists`), used when guest chats move to an account |
| `DELETE /api/sessions/{id}` | 404 when there is nothing to delete |
| `DELETE /api/threads` | no guest twin. Deletes every item of the caller, settings included. Returns `{ deleted, done }` and stops after about 6 s, so call it until `done` is true |
| `GET /api/prefs`, `PUT /api/prefs` | captions, rate, voice, policy and layout. 404 when none are saved. Unknown keys are dropped |

The guest twin of `DELETE /api/sessions/{id}` is there because guests can list their chats and need to delete them.

## Web app

- `ai/auth.ts`: sign up, confirm, resend (30 s apart), forgot and reset password, delete user, sign out with a revoke.
  The refresh token (30 days) and the email are in `localStorage`. The id and access tokens stay in memory and are
  refreshed a minute before they expire, by a timer and on demand. A refresh token Cognito rejects signs the visitor
  out. A network failure does not, and such a visitor never falls back to guest credentials, because a thread saved
  under the guest identity would be lost to the account.
- `ai/threads.ts`: the thread store. Every change is written to `localStorage` first and then queued in
  `ai/outbox.ts`, which keeps the queue in storage and retries with a wait of 2 s, 4 s, 8 s up to 60 s (the server's
  `retry-after` wins). Saves wait 2 s so typing does not send a request per message, and the end of a beat, an answer or a
  lesson sends at once. A chat with a queued change shows "not saved yet", in the chat header and in the Chats drawer.
  Requests the server will always refuse (400, 404, 409 `thread_limit`) are dropped and the chat is marked with the reason.
- The Chats drawer reads the first page from the server when it opens and shows "Load more" while there is a cursor.
  Without the server it shows the chats on the device. A chat opens from the local copy, else from the server.
- Opening a chat restores its messages and, when it has a saved lesson, offers "Continue the lesson from beat n" (or
  "Play the lesson again" if it had finished) as a suggestion chip. The lesson plays from there with the status
  "saved lesson".
- Guest chats move to the account on sign-in: each is copied under the account's keys with a queued `?create=1` upload,
  and then the guest copies on the device are deleted. A chat that fails to upload stays queued. The guest's server
  copies cannot be read once the visitor is signed in, and expire after 30 days.
- A guest keeps up to 50 chats in full on the device. A signed-in user keeps the 30 newest bodies and reads the rest
  from the server. A chat with a queued change is never dropped from the device.
- Sign out sends what is queued, revokes the refresh token, clears the account's chats from the device and starts an
  empty chat. Delete my account asks for the email, locks the queue, purges on the server, deletes the Cognito user and
  does the same clean-up.
- `ai/prefs-sync.ts`: after sign-in the account's saved settings are applied (a new account takes the device's), and a
  change is sent 2 s later. Volumes and mute stay per device.

## Checking it without AWS

`node tools/accounts-check.mjs` starts a fake Cognito (`tools/lib/fake-cognito.mjs`, speaks the AWS JSON protocol to
the real SDK clients), a dev backend with in-memory tables, and the built web app, and drives the whole flow in headless
Chrome: sign up with the mailed code, reload, restore from the server alone, rename, delete, offline saves, token refresh,
sign out, password reset, a second device and account deletion. Screenshots go to `assets-src/accounts-check`. It uses
ports 5198, 8790 and 8791 and takes several minutes on a busy machine. `--dist <dir>` keeps the web build there for the
next run, and `--verbose` prints the API calls.

The dev backend trusts the sub in a token and the identity in a signature only with `DEV_TRUST_UNSIGNED_JWT=1`. It still
refuses to start outside `NODE_ENV=development` and listens on loopback only.
