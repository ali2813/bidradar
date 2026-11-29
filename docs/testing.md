# Testing

## Layers

```
            ▲ fewer, slower, broader
  resilience │  8 tests — break the mock SAM.gov on purpose
          ui │ 28 tests — real browser, user-visible behavior
         api │ 38 tests — HTTP contract, auth, validation, permissions, email
        unit │ 61 tests — pure logic: scoring, parsing, retries, time zones
            ▼ more, faster, narrower
```

Each rule is tested at the lowest layer that can prove it. Scoring math is unit-tested in milliseconds; the UI tests only check that the score and its reasons _show up_.

## Playwright project graph

```
setup ──► api ─────┐
     └──► ui  ─────┴──► resilience
```

- **setup** (`tests/setup/global.setup.ts`): resets the DB and the mock, ingests fixture notices, creates two personas (contractor, admin) and saves their signed-in state to `tests/.auth/`. The contractor signs in through the real login form once; the admin signs in over the API.
- **api / ui** run in parallel after setup.
- **resilience** changes shared state (quota, injected faults), so it waits for everything else and runs serially.

## Conventions

- **Locators by role and label** (`getByRole`, `getByLabel`). They match what users and screen readers see, so tests break when accessibility breaks. `data-testid` only where there's no good role (countdown, deadline text).
- **Every test that changes data makes its own user** (`contractor`, `signedInUser` fixtures). Shared personas are for read-only tests. Parallel tests never fight over a saved list or an inbox.
- **No arbitrary sleeps.** Web-first assertions and `expect.poll` wait for real conditions. The one exception: proving an email was _not_ sent needs a short wait, and it's commented.
- **Don't depend on page 1.** Other tests add notices; filter to what you need instead of assuming position (a real flake we hit, see below).
- **Control time instead of waiting for it.** `page.clock` pins "now" for countdowns; `timezoneId` runs the browser in Pacific time.

## Fixtures

| Fixture             | What you get                                                              |
| ------------------- | ------------------------------------------------------------------------- |
| `api`               | unauthenticated `BidRadarApi`                                             |
| `contractor`        | fresh user + API client with its own cookie jar                           |
| `signedInUser`      | fresh user, already signed in inside `page`                               |
| `contractorProfile` | option fixture: `test.use({ contractorProfile: buildProfile({...}) })`    |
| `hooks`             | `/api/test/*`: reset, ingest now, create user                             |
| `mockSam`           | add/amend notices, set the quota, inject 500/timeout/malformed/not-JSON   |
| `mailpit`           | read the inbox of one recipient                                           |
| `pages`             | page objects: login, register, nav, opportunities, detail, profile, admin |

## Bugs the suite caught while it was being written

1. **Register sent new users to the wrong page.** `navigate('/profile')` after sign-up raced the "already signed in → /opportunities" redirect and lost. Fixed by deciding the redirect in one place.
2. **Sign out added a pointless `?next=`.** Clearing the user re-rendered the protected page first, which redirected with `next`. Fixed with an explicit signed-out state.
3. **"Include closed" checkbox didn't stick.** Controls were bound straight to the URL, and the router applies URL updates in a transition, so the checkbox snapped back for a moment. Fixed with a local draft state.
4. **Alert test got two emails.** Two parallel tests shared a trade, and state alone is only 25 points, so one user matched the other test's notice. Fixed by isolating trade + state + threshold.
5. **"Not eligible" card missing.** The test assumed the 0-score bid was on page 1; other tests had added notices. Fixed by filtering.

## A bug the mock hid, and real data found

**SAM.gov's `offset` is a page index, not a record index.** The client, the ingest and the mock all treated it as a record index (`offset=100` = "skip 100 records"). Against the mock that worked perfectly, because the mock had the same misunderstanding, and the fixtures fit on one page anyway. The first daily snapshot against the real API logged `Wrote 40 construction bids (of 1000 notices, 2 request(s))`: the second request asked for page 1000, got nothing, and everything after the first page was silently skipped.

The fix, and what keeps it fixed:

- The client takes a `page` and sends it as `offset`; the mock now pages the same way.
- A unit test checks the query string; a mock test checks that pages don't overlap.
- A resilience test adds 150 notices so the ingest needs two pages, and asserts all 150 arrive and the mock saw `offset=0` then `offset=1`. With the old code it fails with `Expected: 150, Received: 100`.
- The weekly contract check now verifies **behavior**, not just shape: page 1 must return the next notices, none repeated from page 0.

Lesson: a mock encodes your assumptions about the real system. A schema check confirms the data's shape; only real data, or a contract test that exercises behavior, confirms those assumptions.

## Debugging

```bash
pnpm exec playwright test --ui                 # time-travel UI mode
pnpm exec playwright test tests/ui/auth.spec.ts --headed
pnpm exec playwright show-trace test-results/<test>/trace.zip
```

Environment variables: `WEB_URL`, `API_URL`, `MOCK_SAM_URL`, `MAILPIT_URL`, `PW_CHROMIUM_EXECUTABLE` (use an installed Chrome), `PW_VIDEO=off`, `PW_START_SERVERS=true` (let Playwright start mock-sam, api and web).

## In CI

`.github/workflows/ci.yml` runs `api`, `ui` and `resilience` as three parallel jobs, each against its own Docker Compose stack (`PW_ISOLATED_STACK=true` drops the resilience ordering, since nothing is shared). Each job writes a blob report; the `report` job merges them into one HTML report plus JUnit XML, and `main` publishes it at `/report/` on GitHub Pages. CI runs with `retries: 2` and 2 workers; a test that only passes on retry shows up as **flaky** in the report.
