# 0003 · Run TypeScript directly on Node

**Status:** accepted

## Context

Backend services are TypeScript. The usual options are compiling with `tsc` to `dist/`, bundling with esbuild, or running through a loader like `tsx`.

## Decision

Use Node's built-in type stripping (on by default since Node 22.18): `node src/index.ts`. `tsc --noEmit` is only the type checker.

To make that work, the code sticks to _erasable_ TypeScript (`erasableSyntaxOnly` in `tsconfig.base.json`): no `enum`, no `namespace`, no constructor parameter properties. Relative imports include the `.ts` extension.

## Consequences

- No build step for backend services, no source maps to manage, stack traces point at real lines.
- The same image runs api, worker, mock-sam and migrate; only the command differs.
- **Gotcha:** Node refuses to strip types inside `node_modules`. Workspace packages work because pnpm symlinks them and Node resolves the real path (`packages/core`). Tools that _copy_ packages into `node_modules` (e.g. `pnpm deploy`) break this, so the image keeps the workspace layout.
- The web app still uses Vite to build, since browsers can't run TypeScript.
