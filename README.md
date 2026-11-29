# BidRadar

[![CI](https://github.com/ali2813/bidradar/actions/workflows/ci.yml/badge.svg)](https://github.com/ali2813/bidradar/actions/workflows/ci.yml)

**[Live demo](https://ali2813.github.io/bidradar/)** · **[Latest test report](https://ali2813.github.io/bidradar/report/)**

**Finds federal construction bids and scores how well each one fits a contractor's trades, location and certifications.**

BidRadar is a full-stack app built like a production system so the testing and infrastructure around it can be real too: a TypeScript monorepo, Docker Compose, a background worker, a mock of the SAM.gov API with fault injection, and a Playwright suite covering the API, the UI and failure handling.

![Opportunities list](docs/images/opportunities.png)

> Local and CI runs use a **mock SAM.gov** with synthetic notices — no real solicitations. Not affiliated with SAM.gov or GSA.
> The live demo shows **real construction bids from the SAM.gov public API, refreshed daily**. A scheduled job fetches them with the API key kept in CI; the browser only gets a JSON snapshot, and the API is faked client-side with the same scoring code. Sign in as `admin@bidradar.dev` / `demo1234` to see the admin view.

## What it does

- **Ingests** recent contract notices from SAM.gov (or the mock) on a schedule, keeps construction ones (NAICS 23xxxx) and upserts them safely.
- **Scores** every bid 0–100 for each contractor and shows why: trade match, work location, and whether the set-aside (8(a), HUBZone, SDVOSB, WOSB…) is one they qualify for.
- **Alerts** contractors by email when a new bid clears their score threshold. One digest per run, never the same bid twice.
- **Feed health** page for admins: every ingest run with status, counts and errors (rate limits, contract breaks).

| Detail with score breakdown       | Feed health                                 |
| --------------------------------- | ------------------------------------------- |
| ![Detail](docs/images/detail.png) | ![Feed health](docs/images/feed-health.png) |

## Architecture

```mermaid
flowchart LR
  user([Browser]) --> web[web<br/>React + nginx]
  web -- /api --> api[api<br/>Fastify]
  api --> db[(Postgres)]
  worker[worker<br/>scheduled ingest] --> db
  worker -- Opportunities API --> sam[SAM.gov<br/>or mock-sam]
  api -. test hooks / admin ingest .-> sam
  worker -- SMTP --> mail[Mailpit]
  api -- SMTP --> mail
  migrate[migrate<br/>one-shot] --> db
```

| Service    | Port | What it is                                                                          |
| ---------- | ---- | ----------------------------------------------------------------------------------- |
| `web`      | 8080 | React SPA served by nginx; proxies `/api` so the browser sees one origin            |
| `api`      | 3000 | Fastify REST API: auth (DB sessions), profile, scored opportunities, admin          |
| `worker`   | —    | Pulls SAM.gov every N minutes, upserts notices, emails alert digests                |
| `mock-sam` | 4010 | SAM.gov Opportunities v2 look-alike: quotas, 500s, timeouts, bad payloads on demand |
| `migrate`  | —    | Applies SQL migrations, then exits; API and worker wait for it                      |
| `postgres` | 5432 | Database                                                                            |
| `mailpit`  | 8025 | Catches all email; has a web inbox and an API the tests read                        |

More detail: [docs/architecture.md](docs/architecture.md).

## Quick start (Docker)

```bash
docker compose up --build
```

Open http://localhost:8080 and create an account, or use the Mailpit inbox at http://localhost:8025. Fill in your profile (trades, states, certifications) and the list re-scores.

## Run the tests

```bash
pnpm install
pnpm exec playwright install chromium   # once
pnpm test:unit                          # Vitest: scoring, SAM client, parsing (~2s)
pnpm test:e2e                           # Playwright against the running compose stack
pnpm test:report                        # open the HTML report
```

| Layer      | Tool                  | Where              | What it covers                                                                                                      |
| ---------- | --------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Unit       | Vitest                | `**/src/*.test.ts` | scoring rules, set-aside eligibility, SAM client retry/429/contract, date/time-zone formatting                      |
| API        | Playwright `request`  | `tests/api`        | auth and sessions, validation, filters, sorting, pagination, permissions, alert emails                              |
| UI         | Playwright browser    | `tests/ui`         | sign-up/sign-in flows, filters in the URL, saving bids, profile → score changes, time zones with a controlled clock |
| Resilience | Playwright + mock-sam | `tests/resilience` | idempotent re-ingest, amended notices, 429 quota, retries on 500/timeouts, contract breaks                          |

How the suite is organized and why: [docs/testing.md](docs/testing.md).

### Without Docker

You need Postgres 16 locally (`bidradar`/`bidradar`, database `bidradar`).

```bash
pnpm install
pnpm db:migrate
TEST_HOOKS=true NODE_ENV=test pnpm dev      # web :5173, api :3000, worker, mock-sam :4010
WEB_URL=http://localhost:5173 pnpm test:e2e
```

## Use the real SAM.gov

Get a free key at SAM.gov → Account Details → Public API Key, then:

```bash
SAM_API_BASE_URL=https://api.sam.gov SAM_API_KEY=your-key docker compose up
```

A personal key with no SAM.gov role is limited to 10 requests a day; the ingest stops cleanly on a 429 and records it on the Feed health page.

## Project layout

```
apps/
  api/        Fastify API (routes, auth, test hooks)
  web/        React + Vite front end
  worker/     scheduled ingest + alerts
  mock-sam/   SAM.gov stand-in with admin + fault injection
packages/
  core/       shared domain: DB schema + migrations, SAM client, scoring, ingest, alerts
tests/
  setup/      global setup: reset, ingest, personas, saved sign-in state
  api/ ui/ resilience/
  pages/      page objects
  support/    fixtures, API clients (BidRadar, mock-sam, Mailpit), test data
docs/
  adr/        why things are the way they are
  learning/   what each phase teaches, with exercises
```

## Roadmap

| Phase                    | Status | Scope                                                                                                                   |
| ------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------- |
| 0 · Foundation           | ✅     | Monorepo, app, mock SAM.gov, Docker Compose                                                                             |
| 1 · Playwright framework | ✅     | Projects, fixtures, page objects, saved auth, API + UI + resilience tests                                               |
| 2 · CI pipeline          | ✅     | GitHub Actions: lint → unit → build images once → e2e per project on its own stack → merged report + live demo on Pages |
| 3 · Infra as code        | ⏳     | Terraform (Floci locally, one AWS Free-plan deploy), OIDC, short-lived envs, GitLab CI copy                             |
| 4 · Advanced quality     | ⏳     | Visual, accessibility (axe), k6 performance, ZAP security, flaky-test quarantine                                        |
| 5 · AI layer             | ⏳     | AI bid-PDF reader with evals, hidden-instruction (prompt injection) tests, MCP server                                   |

## Learning notes

Each phase has a write-up of what it teaches, where to look in the code, and exercises:

- [Phase 0 · Foundation](docs/learning/phase-0-foundation.md): monorepo, Docker multi-stage builds, Compose healthchecks, nginx, migrations, config, the mock SAM.gov
- [Phase 1 · Playwright](docs/learning/phase-1-playwright.md): projects, fixtures, saved auth, page objects, API tests, clock and time zones, failure testing
- [Phase 2 · CI](docs/learning/phase-2-ci.md): parallel jobs, build once / test many, one stack per job, merged reports, Pages, contract tests, Dependabot

## Decisions

- [0001 Build our own app with a mock SAM.gov](docs/adr/0001-own-app-with-mock-sam.md)
- [0002 pnpm workspaces monorepo](docs/adr/0002-pnpm-monorepo.md)
- [0003 Run TypeScript directly on Node](docs/adr/0003-native-typescript-on-node.md)
- [0004 Score in application code](docs/adr/0004-scoring-in-app-code.md)
- [0005 Drizzle instead of Prisma](docs/adr/0005-drizzle-orm.md)
- [0006 Test data strategy](docs/adr/0006-test-data-strategy.md)
- [0007 A backend-free demo build](docs/adr/0007-demo-mode.md)
- [0008 Visual design: an estimator's marked-up plan set](docs/adr/0008-visual-design.md)
