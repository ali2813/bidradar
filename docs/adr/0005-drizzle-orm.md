# 0005 · Drizzle instead of Prisma

**Status:** accepted

## Context

We need a typed query layer and versioned migrations for Postgres.

## Decision

Drizzle ORM with drizzle-kit for migrations.

## Consequences

- Pure TypeScript: no generated client step and no downloaded engine binaries, which keeps Docker images and locked-down CI simple.
- Queries read like SQL, so it's obvious what hits the database. Postgres features are easy to reach when needed (e.g. `RETURNING (xmax = 0)` to tell an insert from an update in an upsert).
- Migrations are plain `.sql` files committed in `packages/core/drizzle/` and applied by a one-shot `migrate` container before the API starts. Reviewable in a PR like any other change.
- Fewer batteries included than Prisma (no Studio by default); acceptable here.
