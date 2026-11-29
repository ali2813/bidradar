# Phase 2 · CI pipeline — what to learn from it

**Files:** `.github/workflows/ci.yml`, `.github/workflows/sam-contract.yml`, `.github/dependabot.yml`, `eslint.config.js`, `apps/web/src/demo/fake-api.ts`

## 1. The pipeline shape

```
checks ─┐
        ├──► e2e: api ─┐
images ─┘    e2e: ui  ─┼──► report ──► pages (main only)
             e2e: resilience ┘
```

- **checks** (format, lint, types, unit tests, both web builds) and **images** (Docker build) don't depend on each other, so they run at the same time.
- **e2e** waits for both. No point starting browsers if the code doesn't type-check or the images don't build.
- `concurrency: cancel-in-progress` kills the old run when you push again to the same branch.

> "The fast checks and the image build run in parallel; e2e only starts when both pass, so a type error fails in about a minute instead of after ten."

## 2. Build once, test many

The `images` job builds the backend and web images once, saves them with `docker save | gzip`, and uploads them as an artifact. Each e2e job downloads and `docker load`s them, then `docker compose up --no-build`.

Every test job runs the **exact same image bytes**. That's also how a release should work: the image you tested is the image you deploy (phase 3 pushes it to a registry instead of an artifact).

**Try it:** open a run's summary page and compare the time of `images` with the "Load images" step in an e2e job.

## 3. One stack per job instead of `--shard`

`--shard=1/3` splits tests evenly across machines, but our `resilience` tests break the mock SAM.gov on purpose. On a shared stack they have to run last (that's why the local config makes `resilience` depend on `api` and `ui`).

In CI each job starts its **own** stack, so nothing is shared. `PW_ISOLATED_STACK=true` drops the ordering and the three projects run side by side. Each job still runs `setup` first, because it's a dependency of every project.

**Try it:** read `playwright.config.ts` and find `isolatedStack`. Explain to someone why the dependency graph changes between local and CI.

## 4. Merging reports

In CI each job uses the **blob** reporter, which writes the raw results. When run with `--project`, the file is named `report-<project>.zip`, so the three blobs never collide. The `report` job downloads all three and runs:

```bash
pnpm exec playwright merge-reports --reporter html,junit ./all-blob-reports
```

You get one HTML report, with traces for failures, plus JUnit XML that most CI dashboards understand. The `github` reporter also adds failure annotations right on the PR's changed lines.

## 5. Waiting for the stack properly

The workflow polls the real entry points (`/api/health` through nginx, mock SAM.gov, Mailpit) until they answer, with a timeout. That's better than `sleep 30`: it's as fast as possible and it fails loudly with `docker compose ps` output. Container logs are uploaded only when a job fails.

## 6. GitHub Pages: live demo + latest report

`pages.yml` runs after every green CI run on `main`, and once a day. It publishes:

- `/`: the **demo build** of the web app (backend faked in the browser, see section 8) with a fresh snapshot of **real SAM.gov bids**. `pnpm sam:snapshot` fetches them using the `SAM_API_KEY` secret, so the key never reaches the browser; the page only gets `demo-data.json`. On a quota day the demo falls back to synthetic bids instead of breaking.
- `/report/`: the Playwright report from the latest green CI run, fetched across workflows with `download-artifact`'s `run-id`.

Build and deploy are separate jobs. Our first deploy failed because `deploy-pages` looked up an artifact uploaded seconds earlier in the same job and didn't find it yet; splitting the jobs is GitHub's recommended layout.

It uses `id-token: write`: the deploy action proves which workflow it is with a short-lived OIDC token instead of a stored secret. Phase 3 uses the same idea to deploy to AWS with no access keys stored in GitHub.

## 7. Contract test against the real SAM.gov

The mock is ours, so it can drift from the real API. `sam-contract.yml` runs weekly, calls the real API, and validates the response with the **same Zod schema** the ingest uses. It also checks **behavior**: page 1 must return the next notices. A shape check alone missed that we had paging wrong (`offset` is a page index); the first snapshot of real data exposed it. Without a `SAM_API_KEY` secret it skips cleanly, so forks don't go red.

> "Mocks make tests fast; a scheduled contract test makes sure the mock is still telling the truth."

## 8. Demo mode

`pnpm build:demo` builds the web app with `--mode demo`. In that mode `main.tsx` swaps `window.fetch` for an in-browser fake API (`src/demo/fake-api.ts`). It uses the same fixtures as the mock SAM.gov and the same scoring code as the real API, so scores match the full stack exactly. It also switches to hash routing, since static hosts can't rewrite deep links.

In a normal build, `import.meta.env.VITE_DEMO` is replaced with a constant and the demo code is dropped entirely. Check: the production bundle doesn't contain the demo accounts.

## 9. Keeping dependencies fresh

Dependabot opens weekly PRs for npm packages, GitHub Actions versions and Docker base images, with minor and patch bumps grouped into one PR. The full pipeline runs on each one, so an upgrade is merged only if everything still passes.

## Exercises

1. Make a PR that breaks a unit test on purpose. Which jobs run, and which are skipped?
2. Add `SAM_API_KEY` as a repo secret (Settings → Secrets and variables → Actions) and run "SAM.gov contract check" by hand from the Actions tab.
3. Protect `main`: require the `E2E (api)`, `E2E (ui)`, `E2E (resilience)` and `Lint, types, unit tests, builds` checks before merging.
4. Add a fourth matrix entry that runs the UI tests on `devices['Pixel 7']` (mobile).
