## What changed

<!-- What and why, in a few bullets. Link the issue or ADR if there is one. -->

-

## How it was verified

<!-- What you ran and what you saw: commands, test names, numbers, screenshots.
     Say plainly what could NOT be verified before merge. -->

- [ ] `pnpm lint && pnpm typecheck && pnpm test:unit`
- [ ] `pnpm test:e2e` against `docker compose up` (or CI green on the latest commit)
- [ ] Manual check:

## QA notes

<!-- For whoever reviews or tests this. -->

- **Risk:** low / medium / high, and why
- **What to test by hand:**
- **Test data / accounts:**
- **Edge cases:**
- **Not covered by automated tests:**
- **Rollback:**
