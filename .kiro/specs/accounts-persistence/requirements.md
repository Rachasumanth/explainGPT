# Email accounts and persistent storage

- **AC-1** WHEN a visitor chooses "Create account" THE SYSTEM SHALL ask for email and password (10+ characters, with a lowercase letter and a digit), create the user in Cognito, and show a field for the 6-digit code emailed to them.
- **AC-2** WHEN the code is entered THE SYSTEM SHALL confirm the account and sign the user in, and WHEN the code is lost THE SYSTEM SHALL offer "Resend code" (at most once per 30 s).
- **AC-3** WHEN a user signs in with email and password THE SYSTEM SHALL keep them signed in across visits with the refresh token (30 days) and refresh the access token before it expires.
- **AC-4** WHEN a user chooses "Forgot password" THE SYSTEM SHALL send a reset code and accept a new password with that code.
- **AC-5** WHEN a user signs out THE SYSTEM SHALL remove all tokens from the browser and return to guest mode, keeping nothing of the account on screen.
- **AC-6** WHEN a user chooses "Delete my account" and confirms by typing their email THE SYSTEM SHALL delete all their threads and preferences from the backend and then delete the Cognito user.
- **AC-7** WHEN a signed-in user's lesson or chat changes THE SYSTEM SHALL save the thread to the backend (debounced 2 s and at the end of each beat), and SHALL keep signed-in threads until the user deletes them (no expiry).
- **AC-8** WHEN a guest's thread is saved THE SYSTEM SHALL keep the 30 day expiry, and WHEN a guest signs in or signs up on that device THE SYSTEM SHALL upload their local threads to the account (ids unchanged, nothing overwritten) and then clear the guest copies.
- **AC-9** WHEN the Chats drawer opens THE SYSTEM SHALL list the user's threads from `GET /api/threads` (title, updated time, message count; newest first; 50 per page with a continuation token) and WHEN a thread is opened THE SYSTEM SHALL restore its messages and the lesson outline and beat position.
- **AC-10** WHEN a thread is renamed or deleted THE SYSTEM SHALL do it on the backend (`PUT`/`DELETE /api/sessions/{id}`), and WHEN the backend is unreachable THE SYSTEM SHALL keep the change locally and retry.
- **AC-11** WHEN a user changes preferences (voice, rate, captions, layout, policy) THE SYSTEM SHALL save them to `GET/PUT /api/prefs` and apply them on the next device they sign in on.
- **AC-12** WHEN the user table, sessions table and Cognito pool are deployed THE SYSTEM SHALL protect them from accidental loss: deletion protection on, point-in-time recovery on for the sessions table, retain on stack delete.
- **AC-13** WHEN a user has more than 200 threads THE SYSTEM SHALL refuse new ones with a clear message ("delete an old chat") instead of storing without limit.
- **AC-14** WHEN the browser is offline or the API fails THE SYSTEM SHALL keep working with local copies and show a small "not saved yet" mark until the save succeeds.

## Security
- **SEC-801 (CWE-639)** WHEN any thread, list, prefs or delete route runs THE SYSTEM SHALL use only the identity from the verified token and SHALL return the same 404 for a missing thread and for someone else's.
- **SEC-802 (CWE-307)** WHEN sign-in is abused THE SYSTEM SHALL rely on Cognito's lockout and `preventUserExistenceErrors`, and the UI SHALL show the same message for unknown email and wrong password.
- **SEC-803 (CWE-312)** WHEN tokens are stored in the browser THE SYSTEM SHALL keep them in `localStorage` only for the refresh token and in memory for the access token, and SHALL never put them in URLs or logs.
- **SEC-804 (CWE-200)** WHEN account data is deleted THE SYSTEM SHALL remove every item under the user's partition, not only the ones the client knows about.
- **SEC-805 (CWE-20)** WHEN a thread, title or pref is saved THE SYSTEM SHALL validate it with zod, cap thread size at 64 KB, titles at 100 characters, and strip markup.
- **SEM-801** WHEN a guest identity calls `/guest/api/*` THE SYSTEM SHALL allow threads and prefs only for that guest id, and guests SHALL NOT be able to list another id.

## Property-based invariants
- **INV-AC-1** WHEN any sequence of save, rename and delete operations is applied for several users THE SYSTEM SHALL never return or change an item for a different user than the caller.
- **INV-AC-2** WHEN threads are listed in pages THE SYSTEM SHALL return each thread exactly once, newest first, and the page sizes SHALL sum to the total.
