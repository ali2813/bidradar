# Phase 0 · Foundation — what to learn from it

Read a section, open the files it points at, then do the "Try it". Each section ends with a line you can use in an interview.

## 1. Monorepo with pnpm workspaces

**Files:** `pnpm-workspace.yaml`, `package.json`, `apps/*/package.json`, `packages/core`

Several apps share one domain package. `"@bidradar/core": "workspace:*"` links the local folder instead of downloading from npm.

**Try it:** `pnpm --filter @bidradar/api typecheck` runs one package's script. `pnpm -r typecheck` runs it everywhere.

> "Shared domain logic lives in one package, so the API, the worker and the email alerts all score bids with the same function."

## 2. Docker: one Dockerfile, two images

**Files:** `Dockerfile`, `.dockerignore`

- **Multi-stage build:** `base` installs pnpm and copies manifests; `backend` installs prod deps and source; `web-build` runs Vite; `web` is just nginx plus static files. The final web image has no Node at all.
- **Layer caching:** manifests are copied before source, so `pnpm install` only re-runs when a `package.json` changes.
- **`--mount=type=cache`** keeps the pnpm store between builds.
- **`USER node`:** containers don't run as root.

**Try it:** change a line in `apps/api/src/app.ts` and rebuild with `docker compose build api`. Watch which steps say `CACHED`.

> "The backend image is built once and runs four roles; only the command changes."

## 3. Docker Compose: healthchecks and startup order

**File:** `docker-compose.yml`

- `depends_on` with `condition: service_healthy` waits for Postgres to _accept connections_, not just start.
- `migrate` is a **one-shot** job; the API uses `condition: service_completed_successfully`, so it never starts against an unmigrated database.
- `x-backend` plus YAML anchors (`<<: *backend`) avoid repeating the same config four times.

**Try it:** `docker compose up`, then `docker compose ps`. Stop Postgres (`docker compose stop postgres`) and hit http://localhost:3000/api/health. You should get a 503 with `db: down`.

> "Startup order is enforced with healthchecks, and migrations run as a separate job, the same pattern as a Kubernetes init job."

## 4. nginx as a reverse proxy

**File:** `docker/nginx.conf`

The browser talks only to nginx. `/api/*` is forwarded to the API container; everything else serves the SPA, with `try_files … /index.html` so client-side routes survive a refresh. Same origin means the session cookie works without CORS.

**Try it:** open http://localhost:8080/some/unknown/page and refresh. You get the app's "Page not found" view, not an nginx 404.

## 5. Migrations

**Files:** `packages/core/src/db/schema.ts`, `packages/core/drizzle/*.sql`

Change the schema in TypeScript, run `pnpm db:generate`, and drizzle-kit writes a SQL migration you commit and review.

**Try it:** add a `phone` column to `profiles`, run `pnpm db:generate`, read the new SQL file, then delete both changes.

## 6. Configuration

**File:** `packages/core/src/config.ts`

Every service reads one Zod-validated config. Bad values fail at startup with a clear message, not at 2 AM in a request handler. `TEST_HOOKS=true` with `NODE_ENV=production` refuses to start.

**Try it:** `SAM_API_BASE_URL=not-a-url node apps/api/src/index.ts`

## 7. The mock SAM.gov

**Files:** `apps/mock-sam/src/server.ts`, `fixtures.ts`

It answers like the real Opportunities v2 API, and lets tests control it through `/__admin/*`.

**Try it:**

```bash
curl "localhost:4010/opportunities/v2/search?api_key=DEMO-KEY&postedFrom=01/01/2026&postedTo=12/31/2027&limit=2"
curl -X POST localhost:4010/__admin/faults -H 'content-type: application/json' -d '{"mode":"http500","count":2}'
```

Then click "Run ingest now" on Feed health as admin and watch the retries in `curl localhost:4010/__admin/requests`.

> "I mocked the external dependency so I could test the failure modes I care about (quotas, timeouts, contract changes), not just the happy path."
