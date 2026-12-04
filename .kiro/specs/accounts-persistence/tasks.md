# Accounts and persistence tasks
- [x] table changes (PITR, protection, index, no ttl for users) and a safe migration for the existing table shape
- [x] backend routes, schemas, per-user cap, purge, prefs, tests (property tests INV-AC-1, INV-AC-2)
- [x] infra routes and stack tests
- [x] web auth flows: resend, forgot, reset, delete, silent refresh
- [x] thread sync outbox, list, restore, rename, delete, migration from guest
- [x] prefs sync
- [x] headless check of the full flow against a local backend with a fake Cognito
