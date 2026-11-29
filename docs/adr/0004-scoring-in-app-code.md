# 0004 · Score in application code, not SQL

**Status:** accepted (revisit at ~50k open notices)

## Context

A fit score depends on both the notice and the viewing user's profile, and comes with human-readable reasons.

## Decision

Filter in SQL (state, NAICS prefix, set-aside, open/closed, search), then score, sort and paginate in TypeScript (`packages/core/src/domain/scoring.ts`).

## Consequences

- One pure function holds every rule; it's unit-tested exhaustively and the UI shows its reasons verbatim.
- The API loads every row that passes the SQL filters before paginating. Fine for thousands of open construction notices; at tens of thousands, move to a precomputed `user_scores` table refreshed on ingest and profile change, or a SQL expression for the score.
- The alert worker reuses the same function, so the email and the screen can never disagree about a score.
