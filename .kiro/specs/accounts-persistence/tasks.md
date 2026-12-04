# Accounts and persistence tasks
- [ ] table changes (PITR, protection, index, no ttl for users) and a safe migration for the existing table shape
- [ ] backend routes, schemas, per-user cap, purge, prefs, tests (property tests INV-AC-1, INV-AC-2)
- [ ] infra routes and stack tests
- [ ] web auth flows: resend, forgot, reset, delete, silent refresh
- [ ] thread sync outbox, list, restore, rename, delete, migration from guest
- [ ] prefs sync
- [ ] headless check of the full flow against a local backend with a fake Cognito
