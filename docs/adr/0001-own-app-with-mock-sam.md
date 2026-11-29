# 0001 · Build our own app, with a mock SAM.gov

**Status:** accepted

## Context

The goal is a portfolio that shows test automation _and_ the infrastructure around it. Public demo apps (SauceDemo, OrangeHRM, Conduit) are easy to start with, but you can't reset their data, see their database, deploy them, or break their dependencies on purpose — and every portfolio already has them.

## Decision

Build a small but real product (BidRadar) and stand up a **mock SAM.gov** (`apps/mock-sam`) that speaks the same Opportunities v2 shape as the real API.

The mock adds what the real service can't give a test suite:

- dates relative to "now", so the data never goes stale
- an admin API to add or amend notices
- a configurable daily quota that returns real-looking 429s
- injected faults: HTTP 500, slow responses, malformed JSON, HTML maintenance pages
- a request log, so tests can assert how the client behaved (e.g. retries)

## Consequences

- Tests are deterministic and can run offline and in CI.
- We own the mock, so it can drift from the real API. The SAM client validates responses with Zod; pointing it at the real API (`SAM_API_BASE_URL=https://api.sam.gov`) is the drift check. Phase 2 adds a scheduled contract check against the real API. It checks behavior as well as shape, after the mock and the client shared a wrong assumption about paging (see docs/testing.md).
- More code to maintain than using a demo site — which is the point.
