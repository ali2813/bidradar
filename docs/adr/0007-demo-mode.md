# 0007 · A backend-free demo build

**Status:** accepted

## Context

A portfolio needs a link people can click without running Docker. Hosting the full stack costs money and needs a database; GitHub Pages and similar hosts only serve static files.

## Decision

`vite build --mode demo` produces a static build of the real web app where `window.fetch('/api/…')` is answered by an in-browser fake (`apps/web/src/demo/fake-api.ts`).

- It reuses the mock SAM.gov's fixtures and `@bidradar/core`'s scoring code, so the demo can't disagree with the real API about a score.
- It uses hash routing (`#/opportunities`) because static hosts can't rewrite deep links.
- State lives in memory; a reload resets it.
- A banner says it's a demo with synthetic data.

## Consequences

- Free, always-on demo on GitHub Pages. `pages.yml` bakes in a daily snapshot of **real** SAM.gov construction bids (`packages/core/scripts/snapshot-sam.ts`), fetched in CI so the API key never reaches the browser. Without a snapshot the demo uses the synthetic fixtures.
- The fake API is a second implementation of the routes. It only covers what the UI calls, and the e2e suite runs against the real API, not the fake.
- In normal builds, Vite replaces `import.meta.env.VITE_DEMO` with a constant and the demo code is removed. The production bundle never contains it.
