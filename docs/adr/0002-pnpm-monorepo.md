# 0002 · pnpm workspaces monorepo

**Status:** accepted

## Context

Four runnable apps (api, worker, web, mock-sam) share one domain: the DB schema, the SAM client, scoring and ingest. Separate repos would mean publishing packages or copy-pasting.

## Decision

One repo, pnpm workspaces (`apps/*`, `packages/*`). Shared logic lives in `packages/core`; apps depend on it as `workspace:*`.

## Consequences

- One `pnpm install`, one lockfile, one PR can change the schema and every consumer.
- pnpm's strict `node_modules` stops a package from using a dependency it didn't declare.
- The Docker build copies every `package.json` first, installs, then copies source, so dependency layers stay cached until a manifest changes.
- `packages/core` imports Node-only modules (pg, nodemailer), so the browser app must not import it. The web app has its own small `format.ts` instead.
