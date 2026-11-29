import cookie from '@fastify/cookie';
import type { Config, Db, runIngestCycle } from '@bidradar/core';
import Fastify, { type FastifyServerOptions } from 'fastify';
import { z } from 'zod';
import { adminRoutes } from './routes/admin.ts';
import { authRoutes } from './routes/auth.ts';
import { metaRoutes } from './routes/meta.ts';
import { opportunityRoutes } from './routes/opportunities.ts';
import { profileRoutes } from './routes/profile.ts';
import { testHookRoutes } from './routes/test-hooks.ts';

export interface AppDeps {
  db: Db;
  config: Config;
  /** Everything an ingest + alert cycle needs (SAM client, mailer, ...). */
  ingest: Parameters<typeof runIngestCycle>[0];
}

export async function buildApp(deps: AppDeps, logger: FastifyServerOptions['logger'] = true) {
  const app = Fastify({ logger, trustProxy: true });
  await app.register(cookie);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof z.ZodError) {
      return reply.code(400).send({
        error: 'validation_error',
        message: err.issues[0]?.message ?? 'Invalid request',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) req.log.error({ err }, 'request failed');
    return reply.code(status).send({
      error: status >= 500 ? 'internal_error' : 'request_error',
      message: status >= 500 ? 'Something went wrong' : (err as Error).message,
    });
  });

  app.setNotFoundHandler((_req, reply) =>
    reply.code(404).send({ error: 'not_found', message: 'Route not found' }),
  );

  await metaRoutes(app, deps);
  await authRoutes(app, deps);
  await profileRoutes(app, deps);
  await opportunityRoutes(app, deps);
  await adminRoutes(app, deps);
  if (deps.config.TEST_HOOKS) {
    await testHookRoutes(app, deps);
    app.log.warn('TEST_HOOKS enabled: /api/test/* endpoints are live');
  }
  return app;
}
