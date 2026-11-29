# 0006 · Test data strategy

**Status:** accepted

## Context

Tests run in parallel against one database and one mock SAM.gov. Shared mutable data is the #1 source of flaky suites.

## Decision

1. **Test hooks.** With `TEST_HOOKS=true` the API exposes `/api/test/reset`, `/api/test/ingest` and `/api/test/users`. They make setup fast (no clicking through sign-up for every test) and deterministic (ingest on demand instead of waiting for the worker). The API refuses to start with hooks on in production.
2. **Reset once, not per test.** The setup project resets the DB and the mock, then ingests fixtures. Individual tests don't reset; they isolate.
3. **Fresh user per mutating test.** Fixtures create a uniquely-emailed user. Anything a test saves, edits or receives by email belongs to that user only.
4. **Personas for read-only tests.** A contractor and an admin are created once and their signed-in state is saved, so read-only UI tests skip sign-in entirely.
5. **Stable references.** Tests find fixture notices by SAM `noticeId` (stable) rather than our database UUIDs (regenerated on every reset).
6. **Quarantine shared-state tests.** Anything that changes the mock's global behavior (quota, faults) lives in the `resilience` project, which runs alone after everything else and resets the mock when done.

## Consequences

- The suite runs at any worker count; it was verified repeatedly at 4 workers.
- Test hooks are an extra API surface. They're registered only when the flag is on, and that's checked at startup.
