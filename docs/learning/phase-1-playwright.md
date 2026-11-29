# Phase 1 · Playwright framework — what to learn from it

## 1. Projects and dependencies

**File:** `playwright.config.ts`

Projects aren't only "browsers". Here they are _stages_: `setup → api + ui → resilience`. Dependencies replace `globalSetup`, and you get traces and reports for setup too.

**Try it:** `pnpm exec playwright test --project=api` runs setup and then the API tests. Notice setup ran automatically.

## 2. Fixtures instead of beforeEach

**File:** `tests/support/fixtures.ts`

A fixture is set up only if a test asks for it, and it cleans up after itself. `contractor` creates a user, opens a _separate_ request context (its own cookie jar), signs in, hands it to the test, then disposes it.

`contractorProfile` is an **option fixture**: a file can override it with `test.use({ contractorProfile: … })` and every fixture that depends on it picks that up (see `tests/ui/profile.spec.ts`).

**Try it:** write a `adminApi` fixture that returns a `BidRadarApi` signed in with `ADMIN_STATE`, and use it in `tests/api/admin.spec.ts`.

## 3. Saved sign-in state

**Files:** `tests/setup/global.setup.ts`, `tests/support/env.ts`

Sign in once, save cookies with `storageState`, then reuse them with `test.use({ storageState })`. Read-only UI tests start already signed in.

Two ways are shown: through the real login form (contractor), and over the API (admin, faster).

## 4. Signing in a browser through the API

`page.context().request` shares cookies with the browser. Posting to `/api/auth/login` with it signs the page in without touching the UI. Cookies are scoped by **host, not port**, so a cookie from `localhost:3000` also applies to `localhost:8080`.

## 5. Page objects with accessible locators

**Folder:** `tests/pages/`

Locators use roles and labels: `getByRole('search', { name: 'Filter opportunities' }).getByLabel('State')`. If someone removes a `<label>`, the test fails, which is right: screen-reader users just lost that field too.

`OpportunitiesPage.card(title)` returns a small component object scoped to one card. Tests read like `card.saveButton.click()`.

## 6. API testing

**Folder:** `tests/api/`

- Assert **status codes and error bodies**, not just "it worked".
- Data-driven tests: loops over cases (`for (const … of invalid)`) generate one named test each.
- Security behavior is testable: same error for wrong password vs unknown email, a replayed cookie after logout is rejected, sessions are `HttpOnly`.

## 7. Time and time zones

**File:** `tests/ui/deadlines.spec.ts`

- `test.use({ timezoneId: 'America/Los_Angeles' })` runs the browser in Pacific time.
- `page.clock.setFixedTime(…)` pins `Date.now()` so "Closes in 3 days" is deterministic.
- `page.clock.install()` + `fastForward('02:00')` moves time forward while the page is open, including its timers.

> "Deadlines are where bid tools hurt users, so I pinned the clock and the time zone instead of hoping the test runs at the right moment."

## 8. Testing failure on purpose

**File:** `tests/resilience/ingest.spec.ts`

Each test sets up a failure in the mock, triggers an ingest, and asserts both the outcome _and_ that users are unaffected. The mock's request log proves retries happened: `[500, 500, 200]`.

## 9. Email as a test surface

**Files:** `tests/support/clients/mailpit.ts`, `tests/api/alerts.spec.ts`

Unique recipient per test → read only that inbox → no cross-talk. `expect.poll` waits for the email instead of sleeping.

## 10. Flakes we hit, and the fixes

These are in `docs/testing.md`. Learn them; they're the best interview stories in this repo:

- a redirect race on sign-up (app bug)
- a controlled checkbox snapping back during a router transition (app bug)
- two parallel tests matching each other's alerts (test isolation)
- a test that assumed a result was on page 1 (test design)

## Exercises

1. Add a `mobile` project using `devices['Pixel 7']` that runs only `tests/ui/opportunities.spec.ts`. Does anything break on the narrow layout?
2. Add an API test that a session expires: set `SESSION_TTL_HOURS=0.001` for a separate API instance, or add a test hook that expires a session.
3. Use Playwright's agents (`npx playwright init-agents --loop=claude`) to plan tests for the Saved page, then review what they generate against these conventions.
