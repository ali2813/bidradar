# syntax=docker/dockerfile:1.7
#
# One Dockerfile, two images:
#   --target backend → api, worker, mock-sam and the one-shot migrate job (same image, different command)
#   --target web     → static React build served by nginx, which also proxies /api
#
# Backend services run TypeScript directly with Node's built-in type stripping (Node >= 22.18),
# so there is no compile step. See docs/adr/0003-native-typescript-on-node.md.

ARG NODE_VERSION=22-alpine

FROM node:${NODE_VERSION} AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /repo
# Copy only manifests first so dependency layers are cached until a package.json changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/core/package.json packages/core/
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY apps/mock-sam/package.json apps/mock-sam/
COPY apps/web/package.json apps/web/

# ---------- backend: production deps + source ----------
FROM base AS backend
ENV NODE_ENV=production
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod
COPY tsconfig.base.json ./
COPY packages/core ./packages/core
COPY apps/api ./apps/api
COPY apps/worker ./apps/worker
COPY apps/mock-sam ./apps/mock-sam
USER node
EXPOSE 3000
CMD ["node", "apps/api/src/index.ts"]

# ---------- web build ----------
FROM base AS web-build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter @bidradar/web...
COPY tsconfig.base.json ./
# The web app's demo mode reuses core's scoring and mock-sam's fixtures, so they're part of its build.
COPY packages/core ./packages/core
COPY apps/mock-sam ./apps/mock-sam
COPY apps/web ./apps/web
RUN pnpm --filter @bidradar/web build

# ---------- web: nginx serving the SPA ----------
FROM nginx:1.31-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
